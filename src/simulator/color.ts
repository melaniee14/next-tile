export type RGB = [number, number, number]

export const NAMED_COLORS: Record<string, string> = {
  red: '#ff3b3b',
  orange: '#ff9a3b',
  yellow: '#ffe14d',
  green: '#80e9c1',
  blue: '#5b5bf5',
  purple: '#7b3fd1',
  pink: '#f4c2c2',
  lavender: '#e2c6f2',
  white: '#ffffff',
  black: '#000000',
}

const NAME_BY_HEX = Object.fromEntries(Object.entries(NAMED_COLORS).map(([k, v]) => [v, k]))

/** Accepts "red", "#f00" or "#ff0000". Returns a lowercase 6-digit hex, or null. */
export function normalizeColor(input: string): string | null {
  const value = input.trim().toLowerCase()
  if (NAMED_COLORS[value]) return NAMED_COLORS[value]
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  return /^#[0-9a-f]{6}$/.test(value) ? value : null
}

/** Friendly name for Python output when the hex matches one. */
export const colorName = (hex: string) => NAME_BY_HEX[hex.toLowerCase()] ?? hex.toLowerCase()

export function hexToRgb(hex: string): RGB {
  const n = parseInt((normalizeColor(hex) ?? '#000000').slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export const BLACK: RGB = [0, 0, 0]

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

export const scale = (c: RGB, t: number): RGB => [c[0] * t, c[1] * t, c[2] * t]
