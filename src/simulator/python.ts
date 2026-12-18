/*
 * Python mode. The tiles don't run Python: like MakeCode, the editor turns a
 * Python subset (`led(1, "red")`, `wait(1)`, loops, functions, f-strings...)
 * into TileScript first. The converter is Nicolas's (./nexttile/py.ts), so
 * Python here behaves exactly like it does in the reference studio.
 */
import PyModule from './nexttile/py'
import { Step, generateTileScript, parseTileScript } from './blocks'

// The reference code is plain JavaScript; the types below describe it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Py: any = PyModule

export const PYTHON_HEADER = 'from nexttile import *\n\n'

export type PythonResult =
  | { ok: true; ts: string; /** TileScript line (0-based) -> Python line (1-based) */ map: number[] }
  | { ok: false; line: number; err: string }

/** Python -> TileScript. */
export const compilePython = (src: string): PythonResult => Py.compile(src)

/** TileScript -> Python, using the reference API names. */
export const tileScriptToPython = (ts: string): string => Py.fromTileScript(ts).py

export const stepsToPython = (steps: Step[]): string => tileScriptToPython(generateTileScript(steps))

/**
 * Python -> blocks. Loops whose passes all do the same thing stay loops;
 * loops that use a changing value are written out step by step.
 */
export function pythonToSteps(src: string): { ok: true; steps: Step[] } | { ok: false; line: number; err: string } {
  const r = compilePython(src)
  if (!r.ok) return r
  return { ok: true, steps: parseTileScript(r.ts).steps }
}

/**
 * The hub only understands TileScript, so a Python script is stored on it as
 * the compiled TileScript followed by its source in `#py|` comment lines.
 */
export const packPython = (ts: string, py: string): string => Py.pack(ts, py)
export const unpackPython = (text: string): string | null => Py.unpack(text)

/** Python API reference: [call, what it does, example]. */
export const PYTHON_HELP: [string, string, string][] = Py.HELP.filter((h: string[]) => !h[0].startsWith('wait_until'))
