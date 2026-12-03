/*
 * Example programs (Library) and saving files in the browser.
 *
 * The examples come from Nicolas's reference studio (nexttile_studio.html,
 * LIBRARY), minus the distance-sensor ones, plus the Education page lesson.
 */
import type { Step } from './blocks'
import { parseTileScript } from './blocks'

export type Language = 'blocks' | 'python'

export type Example = { category: string; name: string; description: string; tiles: string; language: Language; code: string }

export const EXAMPLES: Example[] = [
  {
    category: "Getting started",
    name: "Hello, light",
    description: "Turn a tile on, change its colour, turn it off.",
    tiles: "1 tile",
    language: "blocks",
    code: "# Your first script\nled 1 blue\nwait 1s\nled 1 green\nwait 1s\nled 1 off"
  },
  {
    category: "Getting started",
    name: "Light Up a Color Pattern",
    description: "Lesson plan: a red-and-blue blink pattern.",
    tiles: "1 tile",
    language: "blocks",
    code: "# Matches the Light Up a Color Pattern lesson on the Education page\nled 1 blue\nwait 1s\nrepeat 5\n  led 1 red\n  wait 500\n  led 1 blue\n  wait 500\nend\nled 1 off"
  },
  {
    category: "Getting started",
    name: "Traffic light",
    description: "Green, yellow, red, again and again.",
    tiles: "1 tile",
    language: "blocks",
    code: "# A traffic light on tile 1\nforever\n  led 1 green\n  wait 3s\n  led 1 yellow\n  wait 1s\n  led 1 red\n  wait 3s\nend"
  },
  {
    category: "Getting started",
    name: "Countdown",
    description: "Counts down on the screen, then lights everything green.",
    tiles: "any",
    language: "blocks",
    code: "show 3\nled all flash red 1\nwait 1s\nshow 2\nled all flash orange 1\nwait 1s\nshow 1\nled all flash yellow 1\nwait 1s\nshow Go!\nled all green\nwait 2s\nled all off"
  },
  {
    category: "Getting started",
    name: "Which tile is which?",
    description: "Flashes each tile in turn and shows its number.",
    tiles: "3 tiles",
    language: "blocks",
    code: "show Tile 1\nled 1 identify\nwait 1500\nshow Tile 2\nled 2 identify\nwait 1500\nshow Tile 3\nled 3 identify\nwait 1500\nshow Done!"
  },
  {
    category: "Light effects",
    name: "Rainbow party",
    description: "Rainbow, then sunset, then sparkles.",
    tiles: "any",
    language: "blocks",
    code: "led all rainbow 2s\nwait 6s\nled all sunset 4s\nwait 8s\nled all sparkle white 120\nwait 5s\nled all fade off 2s"
  },
  {
    category: "Light effects",
    name: "Calm breathing",
    description: "A slow glow to breathe along with.",
    tiles: "any",
    language: "blocks",
    code: "show Breathe with the light\nled all breathe teal 4s\nwait 40s\nshow Well done\nled all fade off 3s"
  },
  {
    category: "Light effects",
    name: "Ocean waves",
    description: "Waves of blue and teal roll around each tile.",
    tiles: "any",
    language: "blocks",
    code: "repeat 3\n  led all wave blue 2s\n  wait 6s\n  led all wave teal 1200\n  wait 6s\nend\nled all fade off 2s"
  },
  {
    category: "Light effects",
    name: "Heartbeat",
    description: "A double red flash, like a heartbeat.",
    tiles: "any",
    language: "blocks",
    code: "forever\n  led all flash red 2\n  wait 1200\nend"
  },
  {
    category: "Light effects",
    name: "Sunset story",
    description: "Fades from orange to purple, then says good night.",
    tiles: "any",
    language: "blocks",
    code: "show Evening falls\nled all fade orange 3s\nwait 3s\nled all fade red 3s\nwait 3s\nled all fade purple 3s\nwait 3s\nled all sunset 6s\nwait 12s\nshow Good night\nled all fade off 4s"
  },
  {
    category: "Light effects",
    name: "Starry night",
    description: "Soft sparkles at lower brightness.",
    tiles: "any",
    language: "blocks",
    code: "brightness 50\nled all sparkle cyan 200\nwait 20s\nled all off\nbrightness 100"
  },
  {
    category: "Using more tiles",
    name: "Light runner",
    description: "A light jumps from tile 1 to tile 4 and back to the start.",
    tiles: "4 tiles",
    language: "blocks",
    code: "# A light runs across tiles 1 to 4\nforever\n  led 1 white\n  wait 150\n  led 1 off\n  led 2 white\n  wait 150\n  led 2 off\n  led 3 white\n  wait 150\n  led 3 off\n  led 4 white\n  wait 150\n  led 4 off\nend"
  },
  {
    category: "Using more tiles",
    name: "Pixel painter",
    description: "Paints tile 1 one pixel at a time.",
    tiles: "1 tile",
    language: "blocks",
    code: "led 1 off\nled 1 pixel 0 red\nwait 150\nled 1 pixel 1 orange\nwait 150\nled 1 pixel 2 yellow\nwait 150\nled 1 pixel 3 lime\nwait 150\nled 1 pixel 4 green\nwait 150\nled 1 pixel 5 teal\nwait 150\nled 1 pixel 6 cyan\nwait 150\nled 1 pixel 7 blue\nwait 150\nled 1 pixel 8 purple\nwait 150\nled 1 pixel 9 pink\nwait 1s\nled 1 flash white 2"
  },
  {
    category: "Using more tiles",
    name: "Disco",
    description: "Every tile picks its own random colour, 20 times.",
    tiles: "any",
    language: "blocks",
    code: "repeat 20\n  led all random\n  wait 250\nend\nled all off"
  },
  {
    category: "Using more tiles",
    name: "Team colours",
    description: "Two tiles swap colours back and forth.",
    tiles: "2 tiles",
    language: "blocks",
    code: "repeat 6\n  led 1 blue\n  led 2 orange\n  wait 500\n  led 1 orange\n  led 2 blue\n  wait 500\nend\nled all off"
  },
  {
    category: "Python",
    name: "Countdown with a loop",
    description: "A for loop counts down; an f-string puts the number on the screen.",
    tiles: "any",
    language: "python",
    code: "from nexttile import *\n\nfor n in range(5, 0, -1):\n    show(f\"{n}...\")\n    flash(ALL, \"orange\", 1)\n    wait(1)\n\nshow(\"Go!\")\nled(ALL, \"green\")"
  },
  {
    category: "Python",
    name: "Colour cycle",
    description: "A list of colours, played forever.",
    tiles: "any",
    language: "python",
    code: "from nexttile import *\n\ncolours = [\"red\", \"orange\", \"yellow\", \"green\", \"blue\", \"purple\"]\n\nwhile True:\n    for c in colours:\n        led(ALL, c)\n        wait(0.4)"
  },
  {
    category: "Python",
    name: "Make your own function",
    description: "def visit() lights one tile; the loop sends a light up and back.",
    tiles: "4 tiles",
    language: "python",
    code: "from nexttile import *\n\ndef visit(tile, colour=\"white\"):\n    led(tile, colour)\n    wait(0.15)\n    off(tile)\n\nwhile True:\n    for t in range(1, 5):\n        visit(t)\n    for t in range(3, 1, -1):\n        visit(t, \"cyan\")"
  },
  {
    category: "Python",
    name: "Maths on the screen",
    description: "Variables, maths and text, worked out before the script runs.",
    tiles: "any",
    language: "python",
    code: "from nexttile import *\n\nsides = 4\ntiles_in_cube = sides * sides * 6\nshow(f\"A cube needs {tiles_in_cube} tiles\")\nwait(3)\nfor size in [2, 3, 4]:\n    show(f\"{size} x {size} wall = {size * size}\")\n    wait(2)"
  },
  {
    category: "Touch and games",
    name: "Tap to change",
    description: "Every tap of the touch pad picks new colours.",
    tiles: "any",
    language: "blocks",
    code: "# Tap the pad on the control tile\nshow Tap me!\nforever\n  led all random\n  wait touch\nend"
  },
  {
    category: "Touch and games",
    name: "Reaction game",
    description: "Wait for green, then tap as fast as you can.",
    tiles: "any",
    language: "blocks",
    code: "# Wait for green, then tap!\nshow Get ready...\nled all red\nwait 2s\nled all yellow\nwait 1500\nled all green\nshow Tap now!\nwait touch\nled all flash white 3\nshow Nice!\nwait 1s\nled all off"
  },
  {
    category: "Touch and games",
    name: "Light tag",
    description: "Each tap passes the light to the next tile.",
    tiles: "3 tiles",
    language: "blocks",
    code: "forever\n  led 1 blue\n  wait touch\n  led 1 off\n  led 2 blue\n  wait touch\n  led 2 off\n  led 3 blue\n  wait touch\n  led 3 off\nend"
  }
]

/** Blocks examples are TileScript; Python ones are Python source. */
export const exampleSteps = (ex: Example): Step[] => parseTileScript(ex.code).steps

/* ---------- Saved files (browser storage) ---------- */

export type SavedFile = {
  name: string
  language: Language
  /** TileScript for blocks files, Python source for Python files. */
  code: string
  savedAt: number
}

// New key: files saved before the switch to the real tile commands used a
// different format (8x8 grid commands) and can't be opened any more.
const KEY = 'nexttile.studio.files'

export function listFiles(): SavedFile[] {
  try {
    const files = JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedFile[]
    return files.filter((f) => f && typeof f.code === 'string').sort((a, b) => b.savedAt - a.savedAt)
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
