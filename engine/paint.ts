import { GlobalFonts, type SKRSContext2D as Context } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'
import type { Formula } from './math.ts'
import type { Palette } from '../shared/schema.ts'
export type { Context }
export type Point = [number, number]

const fonts = {
  Greek: '@fontsource-variable/noto-sans/files/noto-sans-greek-wght-normal.woff2',
  Extended: '@fontsource-variable/noto-sans/files/noto-sans-latin-ext-wght-normal.woff2',
  Cyrillic: '@fontsource-variable/noto-sans/files/noto-sans-cyrillic-wght-normal.woff2',
  Devanagari: '@fontsource-variable/noto-sans/files/noto-sans-devanagari-wght-normal.woff2',
  MathSymbols: '@fontsource/noto-sans-math/files/noto-sans-math-latin-400-normal.woff2',
  // Numeric superscripts and subscripts are outside the bundled Noto subsets.
  Fallback: 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf',
  Reader: '@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2',
  Sans: '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
  Mono: '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
}
for (const [name, path] of Object.entries(fonts)) {
  const file = fileURLToPath(new URL('../node_modules/' + path, import.meta.url))
  if (!GlobalFonts.registerFromPath(file, name)) throw new Error('Could not load ' + name)
}

export const palettes = {
  midnight: {
    bg: '#0a1322',
    haze: '#142c40',
    ink: '#faf7eb',
    soft: '#a6b7cd',
    mint: '#60e5c9',
    gold: '#ffce75',
    coral: '#ff855e',
    blue: '#82b7ff',
    violet: '#b7a2ff',
  },
  chalk: {
    bg: '#092720',
    haze: '#173d32',
    ink: '#fff7e4',
    soft: '#a1c7b0',
    mint: '#8fe4b0',
    gold: '#ffda72',
    coral: '#ff9778',
    blue: '#82d7fc',
    violet: '#d5bcff',
  },
  paper: {
    bg: '#fffbf1',
    haze: '#f0eadc',
    ink: '#1c2830',
    soft: '#566573',
    mint: '#007d70',
    gold: '#995d0a',
    coral: '#c3381a',
    blue: '#285baf',
    violet: '#6641a6',
  },
}
export type Colors = (typeof palettes)[Palette]
export const clamp = (x: number) => Math.max(0, Math.min(1, x))
export const mix = (a: number, b: number, p: number) => a + (b - a) * p
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const ease = (x: number) => 1 - (1 - clamp(x)) ** 3
export const along = (a: Point, b: Point, p: number): Point => [mix(a[0], b[0], p), mix(a[1], b[1], p)]
export const alpha = (color: string, a: number) =>
  color +
  Math.round(255 * clamp(a))
    .toString(16)
    .padStart(2, '0')
export const tau = Math.PI * 2

export function line(c: Context, points: Point[], color: string, width = 3, dash: number[] = []) {
  if (points.length < 2) return
  c.beginPath()
  c.moveTo(...points[0])
  for (const p of points.slice(1)) c.lineTo(...p)
  c.lineWidth = width
  c.strokeStyle = color
  c.setLineDash(dash)
  c.stroke()
  if (dash.length) c.setLineDash([])
}
export function disk(c: Context, [x, y]: Point, r: number, color: string, stroke?: string, width = 2) {
  c.beginPath()
  c.arc(x, y, Math.max(0, r), 0, tau)
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
export function marker(c: Context, p: Point, r: number, color: string, bg: string) {
  disk(c, p, r * 2, alpha(color, 0.14))
  disk(c, p, r, color, bg, 3)
}
export function arrow(c: Context, a: Point, b: Point, color: string, width = 3) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
  const tip = (d: number): Point => [
    b[0] - width * 4 * Math.cos(angle + d),
    b[1] - width * 4 * Math.sin(angle + d),
  ]
  line(c, [a, b], color, width)
  line(c, [tip(0.52), b, tip(-0.52)], color, width)
}
export const fontSpec = (font: string, size: number, weight: number) =>
  Math.round(weight / 100) * 100 +
  ' ' +
  size +
  'px ' +
  font +
  ',Extended,Greek,Cyrillic,Devanagari,MathSymbols,Fallback'
export function label(
  c: Context,
  words: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: 'left' | 'right' | 'center' = 'left',
  font = 'Sans',
  weight = 400,
) {
  c.font = fontSpec(font, size, weight)
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(words, x, y)
}
function wrap(c: Context, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const part of text.trim().split(/\s+/u)) {
    if (line && c.measureText(line + ' ' + part).width > width) {
      lines.push(line)
      line = ''
    }
    line += (line ? ' ' : '') + part
  }
  if (line) lines.push(line)
  return lines
}
export function fit(
  c: Context,
  text: string,
  width: number,
  height: number,
  preferred: number,
  font = 'Sans',
  weight = 400,
  lead = 1.16,
) {
  for (let size = preferred; size >= 16; size -= 1) {
    c.font = fontSpec(font, size, weight)
    const lines = wrap(c, text, width)
    if (lines.length * size * lead <= height && lines.every((l) => c.measureText(l).width <= width))
      return { size, lines, lead: size * lead, height: lines.length * size * lead, font, weight }
  }
  throw new Error('Shorten this on-screen text to make it legible. ' + text.slice(0, 60))
}
export function paragraph(
  c: Context,
  block: ReturnType<typeof fit>,
  x: number,
  y: number,
  color: string,
  align: 'left' | 'center' | 'right' = 'left',
) {
  block.lines.forEach((s, i) =>
    label(c, s, x, y + (i + 0.5) * block.lead, block.size, color, align, block.font, block.weight),
  )
}
export function formula(
  c: Context,
  eq: Formula,
  cx: number,
  cy: number,
  maxWidth: number,
  maxHeight: number,
  size: number,
  align: 'left' | 'center' = 'center',
) {
  const em = Math.min(maxWidth / eq.w, maxHeight / eq.h, size)
  if (em < 19)
    throw new Error(
      'Formula needs ' +
        Math.ceil(eq.w * 26) +
        ' × ' +
        Math.ceil(eq.h * 26) +
        ' at a readable size, but the space is ' +
        Math.round(maxWidth) +
        ' × ' +
        Math.round(maxHeight) +
        '. Use much shorter notation. For a side label remove the optional math field or use a separate equation visual with short lines. Avoid nested fractions and arrays.',
    )
  c.drawImage(
    eq.image,
    cx - (align === 'center' ? (eq.w * em) / 2 : 0),
    cy - (eq.h * em) / 2,
    eq.w * em,
    eq.h * em,
  )
}
