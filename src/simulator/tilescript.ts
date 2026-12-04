/*
 * Typed wrapper around Nicolas's TileScript engine (./nexttile/lang.ts).
 *
 * TileScript is what the hub actually runs: one command per line, like
 * `led 1 red` or `wait 1s`. Blocks and Python are both turned into TileScript,
 * which is then compiled and run by the same code as the control tile firmware.
 */
import LangModule from './nexttile/lang'

// The reference code is plain JavaScript; the types below describe it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Lang: any = LangModule

export type RGB = [number, number, number]

/** One LED action, e.g. SOLID red or BLINK blue every 500 ms. */
export type Act = { kind: number; r: number; g: number; b: number; rnd: boolean; ms: number; idx: number; count: number; pct: number }

export type Program = { lines: string[]; count: number }

export type CompileResult =
  | { ok: true; lines: string[]; srcMap: number[]; usesSensor: boolean; prog: Program }
  | { ok: false; line: number; err: string }

/** The state of one LED tile (its effect, colours, dim level...). */
export type LedState = { np: number; dim: number }

export type Runner = { state: number; touchIdx: number }

export const COLORS: Record<string, RGB> = Lang.COLORS
export const MAX_LINES: number = Lang.MAX_LINES
export const RunState: { IDLE: number; ARMED: number; RUN: number; TOUCH: number; DONE: number; SENSOR: number } = Lang.RS

/** Colours offered in the block editor, in palette order (same as the reference studio). */
export const COLOR_LIST = ['red', 'orange', 'yellow', 'gold', 'lime', 'green', 'teal', 'cyan', 'blue', 'purple', 'magenta', 'pink', 'white', 'warm', 'off']

/** Pixels on one LED tile. */
export const PIXELS_PER_TILE = 10

export const compileScript = (text: string): CompileResult => Lang.compileScript(text)
export const compileLed = (tokens: string[]): { ok: true; tgt: number; a: Act } | { ok: false; err: string } => Lang.compileLed(tokens)
export const compileSourceLine = (line: string): { out?: string[]; err?: string } => Lang.compileSourceLine(line)
export const tokenize = (s: string): string[] => Lang.tokenize(s)
export const parseMsTok = (s: string): number | null => Lang.parseMsTok(s)
export const ACT: Record<string, number> = Lang.A

/** "SOLID,255,0,0" (an @LED event from the hub) -> act */
export const parseCsvAct = (csv: string): Act | null => Lang.parseCsvAct(csv)

export const newRunner = (): Runner => Lang.newRunner()
export const runnerArm = (r: Runner, prog: Program, startAt: number, seed: number) => Lang.runnerArm(r, prog, startAt, seed)
/** Tell the runner the touch pad was tapped (`n` = which wait-touch it answers). */
export const runnerGo = (r: Runner, n: number, t: number) => Lang.runnerGo(r, n, t)

export type TickHandlers = {
  onLed: (tgt: number, act: Act, step: number, seed: number) => void
  onInstr?: (pc: number) => void
  onShow?: (pc: number) => void
  onSensor?: (tile: number, cmp: number, cm: number) => boolean
}
export const runnerTick = (r: Runner, now: number, h: TickHandlers) => Lang.runnerTick(r, now, h.onLed, h.onInstr, h.onShow, h.onSensor)

/** Same seed scheme as the reference studio, so `random` colours match. */
export const newLedState = (id: number, np = PIXELS_PER_TILE): LedState => Lang.newLedState(np, id * 2654435761)
export const ledReset = (s: LedState, now: number) => Lang.ledReset(s, now)
export const randomColor = (seed: number, tileId: number, step: number): RGB => Lang.randomColor(seed, tileId, step)

export function applyAct(s: LedState, act: Act, now: number, tileId: number, step = 0, seed = 0) {
  let a = act
  if (act.rnd) {
    const [r, g, b] = randomColor(seed, tileId, step)
    a = { ...act, r, g, b, rnd: false }
  }
  Lang.applyAct(s, a, now)
}

/** The colours of a tile's pixels right now, with its dim level applied. */
export function renderPixels(s: LedState, now: number): RGB[] {
  const frame: RGB[] = Lang.renderFrame(s, now)
  if (s.dim !== 100) {
    const k = s.dim / 100
    for (const p of frame) {
      p[0] = Math.round(p[0] * k)
      p[1] = Math.round(p[1] * k)
      p[2] = Math.round(p[2] * k)
    }
  }
  return frame
}

/** Tile numbers a compiled script talks to (0 = `all`). */
export function tilesUsed(lines: string[]): { ids: number[]; all: boolean } {
  const led = lines.filter((l) => l[0] === 'L').map((l) => parseInt(l.split(',')[1], 10))
  return { ids: [...new Set(led.filter((n) => n > 0))].sort((a, b) => a - b), all: led.includes(0) }
}
