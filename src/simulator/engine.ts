/*
 * Runs a program against a virtual GRID_SIZE x GRID_SIZE LED tile.
 * The engine owns the pixel buffer and calls `onFrame` whenever it changes.
 */
import { GRID_SIZE, Step } from './blocks'
import { BLACK, RGB, hexToRgb, mix, scale } from './color'

export type TileFrame = { pixels: RGB[]; brightness: number }

export type RunOptions = {
  onFrame: (frame: TileFrame) => void
  log: (message: string) => void
  signal: AbortSignal
  /** Start from the tile's current look instead of a blank tile. */
  initial?: TileFrame
}

export class StoppedError extends Error {}

const PIXELS = GRID_SIZE * GRID_SIZE
const idx = (col: number, row: number) => row * GRID_SIZE + col

/** Pixels around the edge, clockwise from top-left — used by `chase`. */
const BORDER: number[] = (() => {
  const last = GRID_SIZE - 1
  const path: number[] = []
  for (let c = 0; c < last; c++) path.push(idx(c, 0))
  for (let r = 0; r < last; r++) path.push(idx(last, r))
  for (let c = last; c > 0; c--) path.push(idx(c, last))
  for (let r = last; r > 0; r--) path.push(idx(0, r))
  return path
})()

export const blankFrame = (): TileFrame => ({ pixels: Array.from({ length: PIXELS }, () => BLACK), brightness: 1 })

export async function runProgram(steps: Step[], { onFrame, log, signal, initial }: RunOptions) {
  let pixels: RGB[] = initial ? [...initial.pixels] : blankFrame().pixels
  let brightness = initial?.brightness ?? 1

  const show = () => onFrame({ pixels: [...pixels], brightness })
  const fill = (c: RGB) => (pixels = pixels.map(() => c))

  const check = () => {
    if (signal.aborted) throw new StoppedError()
  }

  const sleep = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      check()
      const timer = setTimeout(resolve, ms)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new StoppedError())
      }, { once: true })
    })

  /** Calls `draw(t)` every animation frame with t going 0 → 1 over `ms`. */
  const animate = (ms: number, draw: (t: number) => void) =>
    new Promise<void>((resolve, reject) => {
      check()
      const start = performance.now()
      let raf = 0
      const onAbort = () => {
        cancelAnimationFrame(raf)
        reject(new StoppedError())
      }
      const tick = (now: number) => {
        const t = ms <= 0 ? 1 : Math.min(1, (now - start) / ms)
        draw(t)
        show()
        if (t >= 1) {
          signal.removeEventListener('abort', onAbort)
          resolve()
        } else raf = requestAnimationFrame(tick)
      }
      signal.addEventListener('abort', onAbort, { once: true })
      raf = requestAnimationFrame(tick)
    })

  const num = (step: Step, name: string) => Number(step.params[name])
  const col = (step: Step) => hexToRgb(String(step.params.color))

  async function exec(list: Step[]) {
    for (const step of list) {
      check()
      switch (step.kind) {
        case 'set_color':
          fill(col(step))
          show()
          break
        case 'off':
          fill(BLACK)
          show()
          break
        case 'fade_to': {
          const from = [...pixels]
          const to = col(step)
          await animate(num(step, 'seconds') * 1000, (t) => (pixels = from.map((p) => mix(p, to, t))))
          break
        }
        case 'set_pixel': {
          const c = Math.round(num(step, 'column')) - 1
          const r = Math.round(num(step, 'row')) - 1
          if (c < 0 || r < 0 || c >= GRID_SIZE || r >= GRID_SIZE) {
            log(`⚠ pixel (${c + 1}, ${r + 1}) is off the tile — columns and rows go from 1 to ${GRID_SIZE}`)
            break
          }
          pixels[idx(c, r)] = col(step)
          show()
          break
        }
        case 'flash': {
          const saved = [...pixels]
          for (let i = 0; i < num(step, 'times'); i++) {
            fill(col(step)); show(); await sleep(150)
            pixels = [...saved]; show(); await sleep(150)
          }
          break
        }
        case 'dim':
          brightness = Math.max(0, Math.min(100, num(step, 'percent'))) / 100
          show()
          break
        case 'blink':
          for (let i = 0; i < num(step, 'times'); i++) {
            fill(col(step)); show(); await sleep(400)
            fill(BLACK); show(); await sleep(400)
          }
          break
        case 'breathe': {
          const c = col(step)
          await animate(num(step, 'times') * 2000, (t) => {
            const level = (1 - Math.cos(t * num(step, 'times') * Math.PI * 2)) / 2
            fill(scale(c, level))
          })
          break
        }
        case 'wave': {
          const c = col(step)
          const base = [...pixels]
          await animate(num(step, 'seconds') * 1000, (t) => {
            const front = t * (GRID_SIZE + 3) - 1.5
            pixels = base.map((p, i) => {
              const x = i % GRID_SIZE
              const strength = Math.max(0, 1 - Math.abs(x - front) / 1.5)
              return x < front ? c : mix(p, c, strength)
            })
          })
          fill(c)
          show()
          break
        }
        case 'chase': {
          const c = col(step)
          const base = [...pixels]
          const steps = BORDER.length * num(step, 'times')
          await animate(steps * 45, (t) => {
            const head = Math.floor(t * steps)
            pixels = [...base]
            for (let tail = 0; tail < 4; tail++) {
              const at = BORDER[(head - tail + BORDER.length * 4) % BORDER.length]
              pixels[at] = mix(base[at], c, 1 - tail / 4)
            }
          })
          pixels = base
          show()
          break
        }
        case 'wait':
          await sleep(num(step, 'seconds') * 1000)
          break
        case 'print':
          log(String(step.params.message))
          break
        case 'repeat':
          for (let i = 0; i < num(step, 'times'); i++) {
            await exec(step.children ?? [])
            await sleep(0) // keep the page responsive
          }
          break
        case 'forever':
          for (;;) {
            await exec(step.children ?? [])
            // Wait a frame so a loop with no waits can't freeze the browser.
            await sleep(16)
          }
        default:
          log(`⚠ unknown block "${step.kind}" skipped`)
      }
    }
  }

  show()
  await exec(steps)
}
