/*
 * Block definitions, TileScript generation/parsing, and program tree helpers.
 *
 * The blocks, their fields and defaults match Nicolas's reference studio
 * (nexttile_studio.html, `Blocks.SPEC`): each block is one line of TileScript,
 * e.g. "Blink [all] [red] every [500] ms" -> `led all blink red 500`.
 * Field names (tile, color, ms, i, n, pct, text, unit) are the same as his,
 * so the Python converter in ./nexttile/py.ts can read our steps directly.
 */
import { COLORS, COLOR_LIST, PIXELS_PER_TILE, compileLed, parseMsTok, tokenize, ACT } from './tilescript'

export type ParamType = 'tile' | 'color' | 'number' | 'text' | 'unit'

export type ParamDef = {
  name: string
  type: ParamType
  min?: number
  max?: number
  /** 'any' allows decimals (used by wait). */
  step?: number | 'any'
  suffix?: string
  /** Tile fields: hide the "all tiles" option. */
  noAll?: boolean
}

export type BlockVariant = 'lights' | 'effects' | 'control'

export type BlockDef = {
  kind: string
  /** Name shown in the palette. */
  label: string
  /** Text on the block in the workspace. `{param}` marks where an input goes. */
  template: string
  category: string
  variant: BlockVariant
  params: ParamDef[]
  defaults: Record<string, ParamValue>
  /** Blocks like `repeat` hold other blocks inside them. */
  container?: boolean
  /** Turns the block's fields into one TileScript line. */
  gen: (f: Record<string, ParamValue>) => string
  /** One-line description for the help panel. */
  help: string
}

export type ParamValue = string | number

export type Step = {
  id: string
  kind: string
  params: Record<string, ParamValue>
  children?: Step[]
}

const T: ParamDef = { name: 'tile', type: 'tile' }
const C: ParamDef = { name: 'color', type: 'color' }
const MS = (min = 20): ParamDef => ({ name: 'ms', type: 'number', min, max: 60000, step: 10, suffix: 'ms' })
const N = (name: string, min: number, max: number, suffix?: string): ParamDef => ({ name, type: 'number', min, max, step: 1, suffix })
const TXT = (name: string): ParamDef => ({ name, type: 'text' })

type Spec = Omit<BlockDef, 'kind' | 'variant'>
const LIGHTS = 'Lights', EFFECTS = 'Effects', TIMING = 'Timing', LOOPS = 'Loops', CONTROL = 'Control tile', OTHER = 'Other'

const SPEC: Record<string, Spec> = {
  solid: { category: LIGHTS, label: "Set a tile's colour", template: 'Set {tile} to {color}', params: [T, C], defaults: { tile: 'all', color: 'red' },
    gen: (f) => `led ${f.tile} ${f.color}`, help: 'Light a whole tile (or all tiles) in one colour.' },
  off: { category: LIGHTS, label: 'Turn off', template: 'Turn off {tile}', params: [T], defaults: { tile: 'all' },
    gen: (f) => `led ${f.tile} off`, help: 'Turn a tile off.' },
  fade: { category: LIGHTS, label: 'Fade to a colour', template: 'Fade {tile} to {color} over {ms}', params: [T, C, MS()], defaults: { tile: 'all', color: 'purple', ms: 1000 },
    gen: (f) => `led ${f.tile} fade ${f.color} ${f.ms}`, help: 'Slowly change to a new colour.' },
  pixel: { category: LIGHTS, label: 'Set one pixel', template: 'Set pixel {i} of {tile} to {color}', params: [N('i', 0, 63), T, C], defaults: { tile: '1', i: 0, color: 'blue' },
    gen: (f) => `led ${f.tile} pixel ${f.i} ${f.color}`, help: `Light one of the ${PIXELS_PER_TILE} pixels around a tile (0 is at the top).` },
  flash: { category: LIGHTS, label: 'Flash', template: 'Flash {tile} {color} {n} times', params: [T, C, N('n', 1, 50)], defaults: { tile: 'all', color: 'white', n: 3 },
    gen: (f) => `led ${f.tile} flash ${f.color} ${f.n}`, help: 'Quick flashes, then back to what it was doing.' },
  dim: { category: LIGHTS, label: 'Dim a tile', template: 'Dim {tile} to {pct}', params: [T, N('pct', 0, 100, '%')], defaults: { tile: 'all', pct: 50 },
    gen: (f) => `led ${f.tile} dim ${f.pct}`, help: 'Make a tile brighter or dimmer.' },

  blink: { category: EFFECTS, label: 'Blink', template: 'Blink {tile} {color} every {ms}', params: [T, C, MS()], defaults: { tile: 'all', color: 'red', ms: 500 },
    gen: (f) => `led ${f.tile} blink ${f.color} ${f.ms}`, help: 'On and off, until the tile is told something else.' },
  breathe: { category: EFFECTS, label: 'Breathe', template: 'Breathe {tile} {color} every {ms}', params: [T, C, MS()], defaults: { tile: 'all', color: 'teal', ms: 2000 },
    gen: (f) => `led ${f.tile} breathe ${f.color} ${f.ms}`, help: 'Glow softly in and out.' },
  wave: { category: EFFECTS, label: 'Wave', template: 'Wave {tile} {color} every {ms}', params: [T, C, MS()], defaults: { tile: 'all', color: 'blue', ms: 1500 },
    gen: (f) => `led ${f.tile} wave ${f.color} ${f.ms}`, help: 'A wave of light rolls around the tile.' },
  chase: { category: EFFECTS, label: 'Chase', template: 'Chase {tile} {color} every {ms}', params: [T, C, MS()], defaults: { tile: 'all', color: 'orange', ms: 1000 },
    gen: (f) => `led ${f.tile} chase ${f.color} ${f.ms}`, help: 'A light runs around the ring.' },
  sparkle: { category: EFFECTS, label: 'Sparkle', template: 'Sparkle {tile} {color} every {ms}', params: [T, C, MS()], defaults: { tile: 'all', color: 'white', ms: 150 },
    gen: (f) => `led ${f.tile} sparkle ${f.color} ${f.ms}`, help: 'Random pixels twinkle.' },
  rainbow: { category: EFFECTS, label: 'Rainbow', template: 'Rainbow on {tile} every {ms}', params: [T, MS(100)], defaults: { tile: 'all', ms: 3000 },
    gen: (f) => `led ${f.tile} rainbow ${f.ms}`, help: 'Cycle through every colour.' },
  sunset: { category: EFFECTS, label: 'Sunset', template: 'Sunset on {tile} every {ms}', params: [T, MS(100)], defaults: { tile: 'all', ms: 4000 },
    gen: (f) => `led ${f.tile} sunset ${f.ms}`, help: 'Orange, red and purple, like a sunset.' },
  identify: { category: EFFECTS, label: 'Identify a tile', template: 'Identify {tile}', params: [T], defaults: { tile: '1' },
    gen: (f) => `led ${f.tile} identify`, help: 'Flash white so you can find which tile is which.' },

  wait: { category: TIMING, label: 'Wait', template: 'Wait {n} {unit}', params: [{ name: 'n', type: 'number', min: 0, max: 3600000, step: 'any' }, { name: 'unit', type: 'unit' }],
    defaults: { n: 1, unit: 's' }, gen: (f) => (f.unit === 's' ? `wait ${f.n}s` : `wait ${Math.round(Number(f.n))}`), help: 'Pause before the next block. Effects keep playing while you wait.' },
  waittouch: { category: TIMING, label: 'Wait for a touch', template: 'Wait for a touch on the pad', params: [], defaults: {},
    gen: () => 'wait touch', help: 'Pause until someone taps the pad on the control tile.' },

  repeat: { category: LOOPS, label: 'Repeat', template: 'Repeat {n} times', params: [N('n', 0, 100000)], defaults: { n: 3 }, container: true,
    gen: (f) => `repeat ${f.n}`, help: 'Run the blocks inside a number of times.' },
  forever: { category: LOOPS, label: 'Forever', template: 'Forever', params: [], defaults: {}, container: true,
    gen: () => 'forever', help: 'Run the blocks inside until you press Stop.' },

  show: { category: CONTROL, label: 'Show text', template: 'Show {text}', params: [TXT('text')], defaults: { text: 'Hello!' },
    gen: (f) => `show ${f.text}`, help: "Write on the control tile's screen." },
  bright: { category: CONTROL, label: 'Brightness for all', template: 'Brightness for all tiles {pct}', params: [N('pct', 0, 100, '%')], defaults: { pct: 60 },
    gen: (f) => `brightness ${f.pct}`, help: 'Set the brightness of every tile.' },
  stop: { category: CONTROL, label: 'Stop the script', template: 'Stop the script', params: [], defaults: {},
    gen: () => 'stop', help: 'End the script here.' },

  comment: { category: OTHER, label: 'Note', template: 'Note {text}', params: [TXT('text')], defaults: { text: 'what this part does' },
    gen: (f) => `# ${f.text}`, help: "A note for people reading the script. The tiles skip it." },
  raw: { category: OTHER, label: 'Code line', template: 'Code {text}', params: [TXT('text')], defaults: { text: 'led 1 red' },
    gen: (f) => String(f.text), help: 'Any line of TileScript, typed by hand.' },
}

export const CATEGORIES: { name: string; variant: BlockVariant }[] = [
  { name: LIGHTS, variant: 'lights' },
  { name: EFFECTS, variant: 'effects' },
  { name: TIMING, variant: 'control' },
  { name: LOOPS, variant: 'control' },
  { name: CONTROL, variant: 'control' },
  { name: OTHER, variant: 'control' },
]
const VARIANT = Object.fromEntries(CATEGORIES.map((c) => [c.name, c.variant])) as Record<string, BlockVariant>

export const BLOCKS: BlockDef[] = Object.entries(SPEC).map(([kind, s]) => ({ kind, variant: VARIANT[s.category], ...s }))
export const BLOCK_BY_KIND: Record<string, BlockDef> = Object.fromEntries(BLOCKS.map((b) => [b.kind, b]))

/* ---------- Creating steps ---------- */

let nextId = 0
export const newId = () => `s${Date.now().toString(36)}${(nextId++).toString(36)}`

export function createStep(kind: string, params?: Record<string, ParamValue>): Step {
  const def = BLOCK_BY_KIND[kind]
  if (!def) throw new Error(`Unknown block "${kind}"`)
  return { id: newId(), kind, params: { ...def.defaults, ...params }, ...(def.container ? { children: [] } : {}) }
}

/** Deep copy with fresh ids. */
export function cloneSteps(steps: Step[]): Step[] {
  return steps.map((s) => ({ ...s, id: newId(), params: { ...s.params }, children: s.children && cloneSteps(s.children) }))
}

/* ---------- Blocks -> TileScript ---------- */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

function fieldValue(step: Step, p: ParamDef): ParamValue {
  let v = step.params[p.name]
  if (p.type === 'number') {
    let n = Number(v)
    if (!isFinite(n)) n = Number(BLOCK_BY_KIND[step.kind].defaults[p.name]) || 0
    n = p.step === 'any' ? Math.max(p.min ?? 0, Math.round(n * 1000) / 1000) : clamp(Math.round(n), p.min ?? -Infinity, p.max ?? Infinity)
    return n
  }
  if (p.type === 'text') return String(v ?? '').replace(/[\r\n]+/g, ' ')
  return v
}

export function stepLine(step: Step): string {
  const def = BLOCK_BY_KIND[step.kind]
  const f = { ...step.params }
  for (const p of def.params) f[p.name] = fieldValue(step, p)
  return def.gen(f)
}

/** Blocks -> TileScript text, two spaces per loop level, `end` closing each loop. */
export function generateTileScript(steps: Step[]): string {
  const out: string[] = []
  const walk = (list: Step[], depth: number) => {
    for (const s of list) {
      const ind = '  '.repeat(depth)
      out.push(ind + stepLine(s))
      if (s.children) {
        walk(s.children, depth + 1)
        out.push(ind + 'end')
      }
    }
  }
  walk(steps, 0)
  return out.join('\n')
}

/* ---------- TileScript -> blocks (port of the reference `Blocks.parse`) ---------- */

export function colorName(r: number, g: number, b: number): string {
  if (r === 0 && g === 0 && b === 0) return 'off'
  for (const n of COLOR_LIST) {
    const c = COLORS[n]
    if (c[0] === r && c[1] === g && c[2] === b) return n
  }
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

function ledStep(t: string[]): Step | null {
  const res = compileLed(t)
  if (!res.ok) return null
  const a = res.a
  const tile = res.tgt === 0 ? 'all' : String(res.tgt)
  const color = a.rnd ? 'random' : colorName(a.r, a.g, a.b)
  switch (a.kind) {
    case ACT.OFF: return createStep('off', { tile })
    case ACT.SOLID: return createStep('solid', { tile, color })
    case ACT.FADE: return createStep('fade', { tile, color, ms: a.ms })
    case ACT.PIXEL: return createStep('pixel', { tile, i: a.idx, color })
    case ACT.FLASH: return createStep('flash', { tile, color, n: a.count })
    case ACT.DIM: return createStep('dim', { tile, pct: a.pct })
    case ACT.BLINK: return createStep('blink', { tile, color, ms: a.ms })
    case ACT.BREATHE: return createStep('breathe', { tile, color, ms: a.ms })
    case ACT.WAVE: return createStep('wave', { tile, color, ms: a.ms })
    case ACT.CHASE: return createStep('chase', { tile, color, ms: a.ms })
    case ACT.SPARKLE: return createStep('sparkle', { tile, color, ms: a.ms })
    case ACT.RAINBOW: return createStep('rainbow', { tile, ms: a.ms })
    case ACT.SUNSET: return createStep('sunset', { tile, ms: a.ms })
    case ACT.IDENT: return createStep('identify', { tile })
  }
  return null
}

/** TileScript text -> steps. Lines it doesn't recognise become "Code line" blocks, so nothing is lost. */
export function parseTileScript(text: string): { steps: Step[]; fixed: number } {
  const root: Step[] = []
  const stack: Step[][] = [root]
  const cur = () => stack[stack.length - 1]
  for (const raw of text.split('\n')) {
    const s = raw.replace(/\r/g, '').trim()
    if (!s) continue
    if (s[0] === '#') { cur().push(createStep('comment', { text: s.replace(/^#\s?/, '') })); continue }
    if (s.startsWith('//')) { cur().push(createStep('comment', { text: s.replace(/^\/\/\s?/, '') })); continue }
    if (s.includes('//')) { cur().push(createStep('raw', { text: s })); continue }
    const t = tokenize(s.toLowerCase())
    const n = t.length
    let b: Step | null = null
    if (t[0] === 'led') b = ledStep(t.slice(1))
    else if (t[0] === 'wait' && n === 2) {
      if (t[1] === 'touch') b = createStep('waittouch')
      else {
        const ms = parseMsTok(t[1])
        if (ms !== null) b = /(\d|\.)(s|sec)$/.test(t[1]) ? createStep('wait', { n: ms / 1000, unit: 's' }) : createStep('wait', { n: ms, unit: 'ms' })
      }
    } else if (t[0] === 'repeat' && (n === 2 || (n === 3 && t[2] === 'times')) && /^\d+$/.test(t[1])) {
      b = createStep('repeat', { n: parseInt(t[1], 10) })
      cur().push(b)
      stack.push(b.children!)
      continue
    } else if (t[0] === 'forever' || (t[0] === 'loop' && (n === 1 || (n === 2 && t[1] === 'forever')))) {
      b = createStep('forever')
      cur().push(b)
      stack.push(b.children!)
      continue
    } else if (t[0] === 'end' && n === 1) {
      if (stack.length > 1) { stack.pop(); continue }
    } else if (t[0] === 'stop' && n === 1) b = createStep('stop')
    else if (t[0] === 'brightness' && n === 2 && /^\d+$/.test(t[1])) b = createStep('bright', { pct: Math.min(100, parseInt(t[1], 10)) })
    else if (t[0] === 'show' || t[0] === 'say') b = createStep('show', { text: s.slice(t[0].length).replace(/^ +/, '') })
    cur().push(b || createStep('raw', { text: s }))
  }
  return { steps: root, fixed: stack.length - 1 }
}

type PyBlock = { type: string; f: Record<string, ParamValue>; kids?: PyBlock[] }
const toPyBlocks = (steps: Step[]): PyBlock[] => steps.map((s) => ({ type: s.kind, f: s.params, kids: s.children && toPyBlocks(s.children) }))

/** Same as parseTileScript, in the shape the reference Python converter expects. */
export const parseTileScriptForPy = (text: string) => ({ blocks: toPyBlocks(parseTileScript(text).steps) })

/** Highest tile number any block talks to. */
export function maxTileUsed(steps: Step[]): number {
  let m = 0
  const walk = (list: Step[]) => {
    for (const s of list) {
      const n = parseInt(String(s.params.tile ?? ''), 10)
      if (n > m) m = n
      if (s.children) walk(s.children)
    }
  }
  walk(steps)
  return m
}

/* ---------- Tree helpers (all immutable) ---------- */

export type Location = { parentId: string | null; index: number }

export function findLocation(tree: Step[], id: string, parentId: string | null = null): Location | null {
  for (let i = 0; i < tree.length; i++) {
    if (tree[i].id === id) return { parentId, index: i }
    const kids = tree[i].children
    if (kids) {
      const found = findLocation(kids, id, tree[i].id)
      if (found) return found
    }
  }
  return null
}

export function findStep(tree: Step[], id: string): Step | null {
  for (const s of tree) {
    if (s.id === id) return s
    const found = s.children && findStep(s.children, id)
    if (found) return found
  }
  return null
}

export function removeStep(tree: Step[], id: string): Step[] {
  return tree
    .filter((s) => s.id !== id)
    .map((s) => (s.children ? { ...s, children: removeStep(s.children, id) } : s))
}

export function insertStep(tree: Step[], parentId: string | null, index: number, step: Step): Step[] {
  if (parentId === null) {
    const copy = [...tree]
    copy.splice(index, 0, step)
    return copy
  }
  return tree.map((s) => {
    if (s.id === parentId) {
      const kids = [...(s.children ?? [])]
      kids.splice(index, 0, step)
      return { ...s, children: kids }
    }
    return s.children ? { ...s, children: insertStep(s.children, parentId, index, step) } : s
  })
}

/** Move an existing step. Returns the tree unchanged if the move is invalid. */
export function moveStep(tree: Step[], id: string, target: Location): Step[] {
  const step = findStep(tree, id)
  const from = findLocation(tree, id)
  if (!step || !from) return tree
  // Can't drop a block inside itself.
  if (target.parentId && (target.parentId === id || (step.children && findStep(step.children, target.parentId)))) return tree
  let index = target.index
  if (from.parentId === target.parentId && from.index < index) index -= 1
  return insertStep(removeStep(tree, id), target.parentId, index, step)
}

export function updateParam(tree: Step[], id: string, name: string, value: ParamValue): Step[] {
  return tree.map((s) => {
    if (s.id === id) return { ...s, params: { ...s.params, [name]: value } }
    return s.children ? { ...s, children: updateParam(s.children, id, name, value) } : s
  })
}

export function countSteps(tree: Step[]): number {
  return tree.reduce((n, s) => n + 1 + (s.children ? countSteps(s.children) : 0), 0)
}
