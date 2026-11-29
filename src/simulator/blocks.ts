/*
 * Block definitions + program tree helpers.
 *
 * A program is a tree of Steps. Both the block editor and the Python editor
 * read/write this same structure, so switching languages is lossless.
 *
 * NOTE: these blocks are our best guess at the NextTile command set. When the
 * official simulator/hub code is available, reconcile names + params here.
 */

export type ParamType = 'color' | 'number' | 'text'

export type ParamDef = {
  name: string
  type: ParamType
  default: string | number
  min?: number
  max?: number
  step?: number
}

export type BlockVariant = 'lights' | 'effects' | 'control'

export type BlockDef = {
  kind: string
  /** Short name shown in the palette. */
  label: string
  /** Text shown on the block in the workspace. `{param}` marks where an input goes. */
  template: string
  variant: BlockVariant
  params: ParamDef[]
  /** Blocks like `repeat` hold other blocks inside them. */
  container?: boolean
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

export const GRID_SIZE = 8

const color = (def = '#5b5bf5'): ParamDef => ({ name: 'color', type: 'color', default: def })
const seconds = (def = 1): ParamDef => ({ name: 'seconds', type: 'number', default: def, min: 0, max: 60, step: 0.1 })
const times = (def = 3): ParamDef => ({ name: 'times', type: 'number', default: def, min: 1, max: 100, step: 1 })

export const BLOCKS: BlockDef[] = [
  // Lights
  { kind: 'set_color', label: 'set tile color', variant: 'lights', template: 'set tile color {color}', params: [color()], help: 'Fill the whole tile with one color.' },
  { kind: 'off', label: 'turn off', variant: 'lights', template: 'turn off', params: [], help: 'Turn every light off.' },
  { kind: 'fade_to', label: 'fade to a color', variant: 'lights', template: 'fade to {color} over {seconds} s', params: [color('#80e9c1'), seconds()], help: 'Slowly change the tile to a new color.' },
  {
    kind: 'set_pixel',
    label: 'set one pixel',
    variant: 'lights',
    template: 'set pixel col {column} row {row} {color}',
    params: [
      { name: 'column', type: 'number', default: 1, min: 1, max: GRID_SIZE, step: 1 },
      { name: 'row', type: 'number', default: 1, min: 1, max: GRID_SIZE, step: 1 },
      color('#ffffff'),
    ],
    help: `Light one pixel. Columns and rows go from 1 to ${GRID_SIZE}.`,
  },
  { kind: 'flash', label: 'flash', variant: 'lights', template: 'flash {color} {times} times', params: [color('#ffffff'), times()], help: 'Quickly flash a color, then go back.' },
  {
    kind: 'dim',
    label: 'dim a tile',
    variant: 'lights',
    template: 'set brightness to {percent} %',
    params: [{ name: 'percent', type: 'number', default: 50, min: 0, max: 100, step: 5 }],
    help: 'Make the whole tile brighter or dimmer.',
  },

  // Effects
  { kind: 'blink', label: 'blink', variant: 'effects', template: 'blink {color} {times} times', params: [color(), times()], help: 'Turn a color on and off.' },
  { kind: 'breathe', label: 'breathe', variant: 'effects', template: 'breathe {color} {times} times', params: [color('#e2c6f2'), times(2)], help: 'Glow softly in and out.' },
  { kind: 'wave', label: 'wave', variant: 'effects', template: 'wave {color} for {seconds} s', params: [color('#80e9c1'), seconds(2)], help: 'A wave of color moves across the tile.' },
  { kind: 'chase', label: 'chase', variant: 'effects', template: 'chase {color} {times} laps', params: [color('#f4c2c2'), times(2)], help: 'A light runs around the edge of the tile.' },

  // Control
  { kind: 'wait', label: 'wait', variant: 'control', template: 'wait {seconds} s', params: [seconds()], help: 'Pause before the next block.' },
  { kind: 'repeat', label: 'repeat', variant: 'control', template: 'repeat {times} times', params: [times()], container: true, help: 'Run the blocks inside a number of times.' },
  { kind: 'forever', label: 'repeat forever', variant: 'control', template: 'repeat forever', params: [], container: true, help: 'Run the blocks inside until you press Stop.' },
  { kind: 'print', label: 'print message', variant: 'control', template: 'print {message}', params: [{ name: 'message', type: 'text', default: 'hello!' }], help: 'Show a message in the hub console.' },
]

export const BLOCK_BY_KIND: Record<string, BlockDef> = Object.fromEntries(BLOCKS.map((b) => [b.kind, b]))

export const CATEGORIES: { name: string; variant: BlockVariant }[] = [
  { name: 'Lights', variant: 'lights' },
  { name: 'Effects', variant: 'effects' },
  { name: 'Control', variant: 'control' },
]

/* ---------- Creating steps ---------- */

let nextId = 0
export const newId = () => `s${Date.now().toString(36)}${(nextId++).toString(36)}`

export function createStep(kind: string, params?: Record<string, ParamValue>): Step {
  const def = BLOCK_BY_KIND[kind]
  if (!def) throw new Error(`Unknown block "${kind}"`)
  const defaults = Object.fromEntries(def.params.map((p) => [p.name, p.default]))
  return { id: newId(), kind, params: { ...defaults, ...params }, ...(def.container ? { children: [] } : {}) }
}

/** Deep copy with fresh ids (used for examples, copy-live, etc). */
export function cloneSteps(steps: Step[]): Step[] {
  return steps.map((s) => ({ ...s, id: newId(), params: { ...s.params }, children: s.children && cloneSteps(s.children) }))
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
