/*
 * Example programs (Library menu) and saving files in the browser.
 * Examples are written in Python so they're easy to edit by hand.
 */
import type { Step } from './blocks'
import { parsePython } from './python'

export const EXAMPLES: { name: string; description: string; source: string }[] = [
  {
    name: 'Hello Tile',
    description: 'Your first program: change colors.',
    source: `tile.set_color("blue")
wait(1)
tile.fade_to("green", 1)
wait(1)
tile.off()`,
  },
  {
    // Matches the "Light Up a Color Pattern" lesson plan on the Education page.
    name: 'Light Up a Color Pattern',
    description: 'Lesson plan: a red-and-blue blink pattern.',
    source: `tile.set_color("blue")
wait(1)
for i in range(5):
    tile.blink("red", 1)
    tile.blink("blue", 1)
tile.off()`,
  },
  {
    name: 'Traffic Light',
    description: 'Red, yellow, green, on repeat.',
    source: `for i in range(3):
    tile.set_color("red")
    wait(2)
    tile.set_color("green")
    wait(2)
    tile.set_color("yellow")
    wait(1)
tile.off()`,
  },
  {
    name: 'Heartbeat',
    description: 'A pink glow that never stops.',
    source: `print("ba-dum!")
while True:
    tile.breathe("pink", 1)
    tile.flash("red", 2)`,
  },
  {
    name: 'Smiley',
    description: 'Draw a picture one pixel at a time.',
    source: `tile.set_color("yellow")
tile.set_pixel(3, 3, "black")
tile.set_pixel(6, 3, "black")
tile.set_pixel(2, 6, "black")
tile.set_pixel(3, 7, "black")
tile.set_pixel(4, 7, "black")
tile.set_pixel(5, 7, "black")
tile.set_pixel(6, 7, "black")
tile.set_pixel(7, 6, "black")`,
  },
  {
    name: 'Light Show',
    description: 'Waves, chases and blinks.',
    source: `tile.wave("lavender", 2)
tile.chase("green", 2)
tile.dim(40)
tile.blink("blue", 3)
tile.dim(100)
tile.wave("pink", 2)`,
  },
]

export const loadExample = (name: string): Step[] => parsePython(EXAMPLES.find((e) => e.name === name)?.source ?? '')

/* ---------- Saved files (browser storage) ---------- */

export type SavedFile = {
  name: string
  live: Step[]
  sandbox: Step[]
  savedAt: number
  /** Editor the file was last saved from (shown as "Written In" in the Library). */
  language?: 'blocks' | 'python'
}

const KEY = 'nexttile.simulator.files'

export function listFiles(): SavedFile[] {
  try {
    const files = JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedFile[]
    return files.sort((a, b) => b.savedAt - a.savedAt)
  } catch {
    return []
  }
}

export function saveFile(file: SavedFile): boolean {
  try {
    const others = listFiles().filter((f) => f.name !== file.name)
    localStorage.setItem(KEY, JSON.stringify([file, ...others]))
    return true
  } catch {
    return false
  }
}

export function deleteFile(name: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(listFiles().filter((f) => f.name !== name)))
  } catch {
    /* storage unavailable */
  }
}
