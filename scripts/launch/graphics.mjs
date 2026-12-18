// The launch cut works in a 1920 × 1080 coordinate system. Every element
// can be evaluated at an arbitrary beat without simulating previous frames.
import { GlobalFonts, createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const base = '.local/launch'
export const W = 1920,
  H = 1080,
  X = W / 2,
  Y = H / 2
export const ink = '#0b090e',
  clear = '#f9f7ed',
  acid = '#daff2a',
  red = '#ff3921',
  lilac = '#cbb5fc',
  blue = '#9ba9ff',
  warm = '#fed776'
// Use the same font files on every machine, including fallback-free mono counters.
for (const [alias, name] of [
  ['Display', 'archivo'],
  ['Grotesk', 'geist'],
  ['Wide', 'unbounded'],
  ['Mono', 'geist-mono'],
]) {
  const path = join(
    'scripts/launch/node_modules/@fontsource-variable',
    name,
    'files',
    name + '-latin-wght-normal.woff2',
  )
  if (!GlobalFonts.registerFromPath(path, alias))
    throw Error('Install film fonts with npm ci --prefix scripts/launch')
}

export const clamp = (t) => Math.max(0, Math.min(1, t))
export const mix = (a, b, t) => a + (b - a) * t
export const lin = (b, l, h) => clamp((b - l) / (h - l))
export const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const win = (b, l, h) => smooth(lin(b, l, h))
export const out = (t) => 1 - (1 - clamp(t)) ** 4
export const exp = (b, l, h) => out(lin(b, l, h))
export const tau = Math.PI * 2
export const mod = (v, k) => ((v % k) + k) % k
export const rand = (i) => mod(Math.sin(465.154 + i * 28.1962) * 97347.231, 1)
export const pulse = (b) => Math.exp(-12 * mod(b, 1))
export const pad = (n) => String(n).padStart(4, '0')
export const fade = (color, alpha) =>
  color +
  Math.round(255 * clamp(alpha))
    .toString(16)
    .padStart(2, '0')
const cache = new Map()
const clips = new Map()
async function image(path) {
  let img = cache.get(path)
  if (!img) {
    img = await loadImage(path)
    if (cache.size >= 28) cache.delete(cache.keys().next().value)
  } else cache.delete(path)
  cache.set(path, img)
  return img
}
export const screenshot = (name) => image(join(base, name + '.png'))
export const shell = (f) =>
  image(join(base, 'shell', pad(Math.min(144, Math.max(0, Math.round(f)))) + '.png'))
export function stock(id, u) {
  const dir = join(base, 'stock', id)
  if (!clips.has(id)) clips.set(id, JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')))
  const { frames } = clips.get(id)
  return image(join(dir, pad(Math.round(clamp(u) * (frames - 1))) + '.jpg'))
}

export function graphics(width) {
  const scale = width / W
  const canvas = createCanvas(width, H * scale)
  const c = canvas.getContext('2d')
  const screen = createCanvas(width, H * scale)
  const sc = screen.getContext('2d')
  const letterpress = createCanvas(W, H)
  const l = letterpress.getContext('2d')
  c.scale(scale, scale)
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  c.lineJoin = 'round'
  const wrap = (fn) => {
    c.save()
    try {
      return fn()
    } finally {
      c.restore()
    }
  }
  const transform = (x, y, a, s, fn) =>
    wrap(() => {
      c.translate(x, y)
      c.rotate(a)
      c.scale(s, s)
      fn()
    })
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const bg = (color) => rect(0, 0, W, H, color)
  const line = (x, y, r, b, color, w = 2) => {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(r, b)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  const circle = (x, y, r, color, stroke = 0) => {
    if (r <= 0) return
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    if (stroke) {
      c.lineWidth = stroke
      c.strokeStyle = color
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  const cross = (x, y, r, color = clear, w = 2) => {
    line(x - r, y, x + r, y, color, w)
    line(x, y - r, x, y + r, color, w)
  }
  const crop = (x, y, w, h, fn) =>
    wrap(() => {
      c.beginPath()
      c.rect(x, y, w, h)
      c.clip()
      fn()
    })
  const aperture = (x, y, r, fn) =>
    wrap(() => {
      c.beginPath()
      c.arc(x, y, r, 0, tau)
      c.clip()
      fn()
    })
  const fill = (img, x = X, y = Y, w = W, h = (w * img.height) / img.width) =>
    c.drawImage(img, x - w / 2, y - h / 2, w, h)
  // A lens into the source, centered on normalized coordinates.
  const view = (img, x = 0.5, y = 0.5, z = 1, dx = X, dy = Y) => {
    const w = W * z,
      h = (w * img.height) / img.width
    c.drawImage(img, dx - x * w, dy - y * h, w, h)
  }
  const print = (context, s, x, y, w, h, color = clear, font = 'Display', opts = {}) => {
    context.save()
    const weight = opts.weight ?? (font === 'Display' ? 900 : font === 'Wide' ? 800 : 700)
    context.font = 100 * Math.round(weight / 100) + ' 260px ' + font
    context.textAlign = 'left'
    context.textBaseline = 'alphabetic'
    if (opts.tracking) context.letterSpacing = opts.tracking + 'px'
    const m = context.measureText(s)
    const sx = w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft)
    const sy = h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)
    context.translate(x, y)
    if (opts.angle) context.rotate(opts.angle)
    if (opts.skew) context.transform(1, 0, opts.skew, 1, 0, 0)
    context.scale(sx, sy)
    const a = -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
    const b = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    if (opts.stroke) {
      context.strokeStyle = color
      context.lineWidth = opts.stroke / sx
      context.strokeText(s, a, b)
    } else {
      context.fillStyle = color
      context.fillText(s, a, b)
    }
    context.restore()
  }
  const type = (...args) => print(c, ...args)
  const mono = (s, x, y, size, color = clear, align = 'left', font = 'Mono', weight = 400) =>
    wrap(() => {
      c.font = 100 * Math.round(weight / 100) + ' ' + size + 'px ' + font
      c.textAlign = align
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(s, x, y)
    })
  const grain = createCanvas(448, 448)
  const gr = grain.getContext('2d'),
    g = gr.createImageData(448, 448)
  for (let i = 0; i < 448 * 448; i++) {
    const q = rand(i + 83)
    const v = q > 0.5 ? 255 : 0
    g.data.set([v, v, v, Math.floor(8 + Math.abs(q - 0.5) * 40)], i * 4)
  }
  gr.putImageData(g, 0, 0)
  const texture = (f, strength = 0.58) =>
    wrap(() => {
      c.globalAlpha = strength
      const px = -Math.round(rand(f + 54) * 448),
        py = -Math.round(rand(f + 4) * 448)
      for (let x = px; x < W; x += 448) for (let y = py; y < H; y += 448) c.drawImage(grain, x, y)
    })
  // Print-shop marks plus a radial calibration scale. The ruler is tied to
  // the beat so its divisions stay stationary through the rapid camera cuts.
  const tick = (x, y, r, color, angle = 0, steps = 120, sweep = 1, scale = 1) => {
    for (let i = 0; i < steps * sweep; i++) {
      const a = (i / steps) * tau + angle
      const dx = Math.cos(a),
        dy = Math.sin(a),
        l = (i % 10 === 0 ? 42 : i % 5 === 0 ? 19 : 7) * scale
      line(x + r * dx, y + r * dy, x + (r + l) * dx, y + (r + l) * dy, color, i % 10 === 0 ? 2.8 : 1.55)
    }
  }
  const barcode = (x, y, w, h, color, seed = 2221) => {
    let i = 0
    while (i < w) {
      const a = 1 + Math.floor(rand(i + seed) * 6)
      rect(x + i, y, Math.min(w - i, a), h, color)
      i += a + 2 + Math.floor(rand(i + seed + 10) * 6)
    }
  }
  const guides = (b, a, z, color = clear) => {
    for (const x of [55, 1865]) for (const y of [52, 1028]) cross(x, y, 11, color, 2.2)
    mono(a, 92, 53, 23, color)
    mono(z, 1828, 53, 23, color, 'right')
    barcode(93, 1016, 182, 24, color)
    mono('E / IT    ' + String(Math.floor(b * 12)).padStart(4, '0'), 1828, 1029, 22, color, 'right')
  }
  const flare = (x, y, length, color, angle = 0, ratio = 0.32) =>
    transform(x, y, angle, 1, () => {
      const halo = c.createRadialGradient(0, 0, 0, 0, 0, length * 0.36)
      halo.addColorStop(0, fade(color, 0.52))
      halo.addColorStop(1, fade(color, 0))
      c.fillStyle = halo
      c.fillRect(-length / 2, -length / 2, length, length)
      c.beginPath()
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? length * 0.039 : i % 4 ? length * ratio : length * 0.58
        c.lineTo(Math.cos((tau * i) / 8) * r, Math.sin((tau * i) / 8) * r)
      }
      c.closePath()
      c.fillStyle = color
      c.fill()
    })
  // Each slit samples an earlier position along the edge of the plate.
  // This works on type or the entire composite and never alters a lecture.
  const lenses = (b, amount, vertical = true, step = 18) => {
    if (Math.abs(amount) < 0.5) return
    sc.drawImage(canvas, 0, 0)
    const n = vertical ? W : H
    wrap(() => {
      c.beginPath()
      c.rect(0, 0, W, H)
      c.clip()
      for (let i = 0; i < n; i += step) {
        const v =
          Math.sin(i / 114 + b * 3.76) + 0.47 * Math.cos(i / 40 - b * 4.31) + 0.28 * Math.sin(i * 1.82)
        if (vertical) {
          const ys = 1 + 0.0025 * amount * Math.cos(i / 190 + b * 1.1)
          c.drawImage(
            screen,
            i * scale,
            0,
            (step + 0.35) * scale,
            screen.height,
            i,
            (1 - ys) * Y + v * amount,
            step + 0.45,
            H * ys,
          )
        } else {
          c.drawImage(
            screen,
            0,
            i * scale,
            screen.width,
            (step + 0.35) * scale,
            v * amount,
            i,
            W,
            step + 0.45,
          )
        }
      }
    })
  }
  const ripple = (s, x, y, w, h, color, font, b, amount, opts = {}) => {
    l.clearRect(0, 0, W, H)
    print(l, s, x, y, w, h, color, font, opts)
    if (amount < 1) {
      c.drawImage(letterpress, 0, 0)
      return
    }
    for (let i = 0; i < W; i += 5) {
      const q = i / W
      const d =
        amount *
        (0.69 * Math.sin(4.7 * tau * q - 3 * b) +
          0.2 * Math.cos(2.4 * b + q * tau * 11.14) +
          0.09 * Math.sin(q * tau * 27))
      c.drawImage(letterpress, i, 0, 5, H, i, d, 5.2, H)
    }
  }
  const cursor = (x, y, size = 1, pressed = 0) =>
    wrap(() => {
      c.translate(x, y)
      c.scale(size * (1 - 0.15 * pressed), size * (1 - 0.15 * pressed))
      c.beginPath()
      for (const v of [
        [0, 0],
        [3, 62],
        [18, 46],
        [31, 73],
        [45, 66],
        [32, 41],
        [54, 40],
      ])
        c.lineTo(...v)
      c.closePath()
      c.lineWidth = 7
      c.strokeStyle = '#fffffa'
      c.stroke()
      c.fillStyle = '#100f11'
      c.fill()
      if (pressed) circle(0, 0, 84 * pressed, fade(red, 1 - pressed), 6)
    })
  return {
    canvas,
    c,
    wrap,
    transform,
    rect,
    bg,
    line,
    circle,
    cross,
    crop,
    aperture,
    fill,
    view,
    type,
    mono,
    texture,
    tick,
    barcode,
    guides,
    flare,
    lenses,
    ripple,
    cursor,
  }
}
