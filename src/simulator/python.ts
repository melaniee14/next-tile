/*
 * Converts between the block program tree and a small, kid-friendly subset of
 * Python:
 *
 *   tile.set_color("blue")
 *   wait(1)
 *   for i in range(3):
 *       tile.flash("white", 2)
 *   while True:
 *       tile.breathe("pink", 1)
 *
 * Only these forms are supported — enough to round-trip every block.
 */
import { BLOCK_BY_KIND, createStep, Step, ParamValue } from './blocks'
import { colorName, normalizeColor } from './color'

const INDENT = '    '

/** Blocks that are written without the `tile.` prefix. */
const GLOBAL_FUNCTIONS = new Set(['wait', 'print'])

export class PythonError extends Error {
  constructor(message: string, public line: number) {
    super(`Line ${line}: ${message}`)
  }
}

/* ---------- Blocks -> Python ---------- */

function formatValue(type: string, value: ParamValue) {
  if (type === 'color') return JSON.stringify(colorName(String(value)))
  if (type === 'text') return JSON.stringify(String(value))
  return String(value)
}

export function toPython(steps: Step[], depth = 0): string {
  const pad = INDENT.repeat(depth)
  const lines = steps.map((step) => {
    const def = BLOCK_BY_KIND[step.kind]
    if (step.kind === 'repeat' || step.kind === 'forever') {
      const head = step.kind === 'repeat' ? `for i in range(${step.params.times}):` : 'while True:'
      const body = step.children?.length ? toPython(step.children, depth + 1) : `${pad}${INDENT}pass`
      return `${pad}${head}\n${body}`
    }
    const args = def.params.map((p) => formatValue(p.type, step.params[p.name])).join(', ')
    const prefix = GLOBAL_FUNCTIONS.has(step.kind) ? '' : 'tile.'
    return `${pad}${prefix}${step.kind}(${args})`
  })
  return lines.join('\n')
}

/* ---------- Python -> Blocks ---------- */

type Line = { indent: number; text: string; number: number }

/** Removes a `# comment`, ignoring `#` inside strings (e.g. "#ff0000"). */
function stripComment(line: string) {
  let quote: string | null = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote) {
      if (ch === '\\') i++
      else if (ch === quote) quote = null
    } else if (ch === '"' || ch === "'") quote = ch
    else if (ch === '#') return line.slice(0, i)
  }
  return line
}

function splitArgs(src: string, lineNo: number): string[] {
  const args: string[] = []
  let quote: string | null = null
  let current = ''
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quote) {
      current += ch
      if (ch === '\\') current += src[++i] ?? ''
      else if (ch === quote) quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
    } else if (ch === ',') {
      args.push(current.trim())
      current = ''
    } else current += ch
  }
  if (quote) throw new PythonError('a string is missing its closing quote', lineNo)
  if (current.trim()) args.push(current.trim())
  else if (args.length) throw new PythonError('there is an extra comma', lineNo)
  return args
}

function parseLiteral(raw: string, lineNo: number): ParamValue {
  const str = /^(["'])(.*)\1$/.exec(raw)
  if (str) return str[2].replace(/\\(.)/g, '$1')
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw)
  throw new PythonError(`I don't understand the value ${raw} — use a number or "text in quotes"`, lineNo)
}

function parseCall(line: Line): Step {
  const match = /^(tile\.)?([a-z_]\w*)\s*\((.*)\)$/.exec(line.text)
  if (!match) throw new PythonError(`I don't understand "${line.text}"`, line.number)
  const [, prefix, kind, rawArgs] = match
  const def = BLOCK_BY_KIND[kind]
  if (!def || def.container) {
    throw new PythonError(`there is no command called ${prefix ?? ''}${kind}()`, line.number)
  }
  if (!prefix && !GLOBAL_FUNCTIONS.has(kind)) {
    throw new PythonError(`did you mean tile.${kind}(...)?`, line.number)
  }

  const params: Record<string, ParamValue> = {}
  splitArgs(rawArgs, line.number).forEach((arg, i) => {
    const kw = /^([a-z_]\w*)\s*=\s*(.+)$/.exec(arg)
    const paramDef = kw ? def.params.find((p) => p.name === kw[1]) : def.params[i]
    if (!paramDef) {
      throw new PythonError(
        kw ? `${kind}() has no setting called ${kw[1]}` : `${kind}() takes ${def.params.length} value(s)`,
        line.number,
      )
    }
    let value = parseLiteral(kw ? kw[2] : arg, line.number)
    if (paramDef.type === 'color') {
      const hex = normalizeColor(String(value))
      if (!hex) throw new PythonError(`${value} is not a color — try "red" or "#ff0000"`, line.number)
      value = hex
    } else if (paramDef.type === 'number') {
      if (typeof value !== 'number') throw new PythonError(`${paramDef.name} should be a number`, line.number)
      if (paramDef.min !== undefined && value < paramDef.min) value = paramDef.min
      if (paramDef.max !== undefined && value > paramDef.max) value = paramDef.max
    } else value = String(value)
    params[paramDef.name] = value
  })
  return createStep(kind, params)
}

function parseBlock(lines: Line[], start: number, indent: number): [Step[], number] {
  const steps: Step[] = []
  let i = start
  while (i < lines.length) {
    const line = lines[i]
    if (line.indent < indent) break
    if (line.indent > indent) throw new PythonError('this line is indented too much', line.number)

    const loop = /^for\s+\w+\s+in\s+range\((\d+)\)\s*:$/.exec(line.text)
    const forever = /^while\s+True\s*:$/.test(line.text)
    if (loop || forever) {
      const next = lines[i + 1]
      if (!next || next.indent <= indent) {
        throw new PythonError('a loop needs indented lines under it', line.number)
      }
      const [children, end] = parseBlock(lines, i + 1, next.indent)
      const step = loop ? createStep('repeat', { times: Math.max(1, Number(loop[1])) }) : createStep('forever')
      step.children = children
      steps.push(step)
      i = end
      continue
    }
    if (line.text.endsWith(':')) {
      throw new PythonError('only "for i in range(n):" and "while True:" loops are supported', line.number)
    }
    if (line.text !== 'pass' && !/^import\s|^from\s/.test(line.text)) steps.push(parseCall(line))
    i++
  }
  return [steps, i]
}

export function parsePython(source: string): Step[] {
  const lines: Line[] = []
  source.split('\n').forEach((raw, idx) => {
    const text = stripComment(raw.replace(/\t/g, INDENT)).trimEnd()
    if (!text.trim()) return
    lines.push({ indent: text.length - text.trimStart().length, text: text.trim(), number: idx + 1 })
  })
  if (!lines.length) return []
  if (lines[0].indent > 0) throw new PythonError('the first line should not be indented', lines[0].number)
  return parseBlock(lines, 0, 0)[0]
}
