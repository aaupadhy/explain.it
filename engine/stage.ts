import { animatedStage } from './motion.ts'
import type { MotionScript } from '../shared/schema.ts'
import type { Speech } from './speech.ts'
import { createCanvas, type Canvas, type Image } from '@napi-rs/canvas'
import type { Palette, Shape, Visual } from '../shared/schema.ts'
import {
  type Colors,
  type Context,
  type Point,
  alpha,
  tau,
  ease,
  smooth,
  clamp,
  mix,
  line,
  disk,
  arrow,
  label,
  paragraph,
  fit,
  formula,
  palettes,
} from './paint.ts'
import { type Formula, typeset } from './math.ts'
import { drawingFrame, labelBlock } from './framing.ts'
import { illustration } from './models/view.ts'
import { plot, region, surface, levelSet } from './graphs.ts'

export const equationOpacity = (index: number, count: number, phase: number) =>
  index === 0 ? 1 : ease((phase - (0.57 * index) / count) * 6 + 0.03)
function back(c: Context, k: Colors) {
  const bg = c.createRadialGradient(1110, 410, 0, 1110, 410, 910)
  bg.addColorStop(0, k.haze)
  bg.addColorStop(1, k.bg)
  c.fillStyle = bg
  c.fillRect(0, 0, 1600, 900)
  c.fillStyle = alpha(k.soft, 0.13)
  for (let y = 18; y < 900; y += 36) {
    for (let x = 18; x < 1600; x += 36) c.fillRect(x, y, 1.6, 1.6)
  }
}

function heading(c: Context, k: Colors, v: Visual, math: Formula | undefined, wide: boolean) {
  if (wide) {
    const h = fit(c, v.headline, 1380, 104, 57, 'Reader', 500, 1.05)
    paragraph(c, h, 800, 146 - h.height / 2, k.ink, 'center')
    if (v.note) {
      const note = fit(c, v.note, 1370, 84, 33, 'Sans')
      paragraph(c, note, 800, 797 - note.height / 2, k.soft, 'center')
    }
    return
  }
  const headline = fit(c, v.headline, 554, 305, v.kind === 'surface' ? 95 : 77, 'Reader', 500, 1.04)
  const note = v.note ? fit(c, v.note, 532, 166, 33, 'Sans', 400, 1.28) : undefined
  const h = headline.height + (note ? note.height + 25 : 0) + (math ? 142 : 0)
  const start = 446 - h / 2
  paragraph(c, headline, 89, start, k.ink)
  if (note) paragraph(c, note, 90, start + headline.height + 25, k.soft)
  if (math) formula(c, math, 90, start + h - 51, 548, 110, 51, 'left')
}

function track(points: Point[], fraction: number): Point {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]))
  let remaining = fraction * lengths.reduce((a, b) => a + b, 0)
  for (const [i, length] of lengths.entries()) {
    if (length > 0 && remaining <= length) {
      const p = remaining / length
      return [mix(points[i][0], points[i + 1][0], p), mix(points[i][1], points[i + 1][1], p)]
    }
    remaining -= length
  }
  return points.at(-1)!
}

function shape(c: Context, p: Shape, k: Colors, phase: number) {
  const begin = p.start ?? 0,
    finish = p.end ?? 1
  if (phase < begin || (p.hideAfter && phase >= finish)) return
  const progress = clamp((phase - begin) / (finish - begin))
  const draw = p.still ? 1 : ease(progress * 4.5)
  const motion = smooth(progress)
  c.save()
  c.globalAlpha = draw
  if (p.move) c.translate(p.move[0] * motion, p.move[1] * motion)
  if (p.turn) {
    const [x, y] = p.turn.pivot
    c.translate(x, y)
    c.rotate((p.turn.degrees * motion * Math.PI) / 180)
    c.translate(-x, -y)
  }
  const origin = 'at' in p ? p.at : p.points[0]
  const [x, y] = origin
  const col = k[p.color ?? 'mint']
  const w = p.size ?? 5
  const target = 'to' in p ? p.to : origin
  const [dx, dy] = [target[0] - x, target[1] - y]
  const edge: Point = [x + dx * draw, y + dy * draw]
  if (p.kind === 'label') {
    const t = labelBlock(c, p)
    paragraph(c, t, x, y - t.height / 2, col, 'center')
  } else if (p.kind === 'line') line(c, [origin, edge], col, w)
  else if (p.kind === 'arrow') arrow(c, origin, edge, col, w)
  else if (p.kind === 'tracer') {
    const pos = track(p.points, progress)
    disk(c, pos, (p.size ?? 12) * 2.2, alpha(col, 0.2))
    disk(c, pos, p.size ?? 12, col, k.bg, 2)
  } else if (p.kind === 'dot' || p.kind === 'ring') {
    disk(
      c,
      origin,
      (p.size ?? 20) * draw,
      alpha(col, p.fill ?? (p.kind === 'dot' ? 1 : 0.07)),
      col,
      3.5,
    )
  } else {
    c.beginPath()
    if (p.kind === 'box')
      c.roundRect(Math.min(x, x + dx), Math.min(y, y + dy), Math.abs(dx), Math.abs(dy), 12)
    if (p.kind === 'oval')
      c.ellipse(x + dx / 2, y + dy / 2, Math.abs(dx) / 2, Math.abs(dy) / 2, 0, 0, tau)
    if ('points' in p) {
      c.moveTo(x, y)
      for (const [px, py] of p.points.slice(1)) c.lineTo(px, py)
      if (p.kind === 'polygon') c.closePath()
    }
    c.fillStyle = alpha(col, p.fill ?? (p.kind === 'path' ? 0 : 0.12))
    c.fill()
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke()
  }
  c.restore()
}

function flow(c: Context, k: Colors, v: Extract<Visual, { kind: 'flow' }>, phase: number) {
  const spacing = 1380 / v.items.length
  // Without explicit staging, elapsed time says nothing about which step
  // the narrator is explaining. Present the whole reference at equal weight.
  const cur =
    v.focus ?? (v.motion ? Math.min(v.items.length - 1, Math.floor(phase * v.items.length)) : undefined)
  const colors = [k.mint, k.blue, k.gold, k.coral, k.violet]
  v.items.forEach((item, i) => {
    const x = 110 + (i + 0.5) * spacing
    const active = cur === undefined || i === cur
    const accent = colors[i]
    if (i) {
      arrow(c, [x - spacing + 55, 382], [x - 56, 382], alpha(k.soft, 0.55), 3)
      const t = smooth((phase * v.items.length - i + 0.7) * 1.7)
      if (v.motion && t > 0 && t < 1) disk(c, [mix(x - spacing + 55, x - 56, t), 382], 7, k.gold)
    }
    disk(c, [x, 382], active ? 55 : 42, alpha(accent, active ? 0.22 : 0.05), accent, active ? 4 : 2)
    label(c, String(i + 1).padStart(2, '0'), x, 382, active ? 34 : 28, accent, 'center', 'Mono')
    const block = fit(c, item, spacing - 32, 180, 39, 'Sans', 500)
    paragraph(c, block, x, 478, active ? k.ink : k.soft, 'center')
  })
}

function bars(c: Context, k: Colors, v: Extract<Visual, { kind: 'bars' }>, phase: number) {
  const values = v.items.flatMap((b) => [b.from ?? 0, b.value])
  const hi = Math.max(0, ...values),
    lo = Math.min(0, ...values)
  const X = (n: number) => 970 + (410 * (n - lo)) / (hi - lo || 1)
  const h = Math.min(115, 535 / v.items.length)
  const y = 440 - (h * v.items.length) / 2
  line(
    c,
    [
      [X(0), y - 10],
      [X(0), y + h * v.items.length + 10],
    ],
    alpha(k.soft, 0.4),
    2,
  )
  v.items.forEach((item, i) => {
    const at = y + h * (i + 0.5)
    const block = fit(c, item.label, 217, h - 10, 28, 'Sans', 500)
    paragraph(c, block, 719, at - block.height / 2, k.ink)
    const n = mix(item.from ?? 0, item.value, smooth(phase * 1.45 - 0.035 * i))
    const value =
      Number((item.from === undefined ? item.value : n).toFixed(2)).toLocaleString('en-US') +
      (v.unit ? ' ' + v.unit : '')
    c.fillStyle = n < 0 ? k.coral : [k.mint, k.blue, k.gold, k.violet][i % 4]
    c.fillRect(X(0), at - h * 0.185, X(n) - X(0), h * 0.37)
    const valueBlock = fit(c, value, 146, 62, 25, 'Mono')
    paragraph(c, valueBlock, 1535, at - valueBlock.height / 2, k.ink, 'right')
  })
}

export interface Stage {
  canvas: Canvas
  frame: (seconds: number, still?: Image | Canvas) => Canvas
}
export interface Design {
  width: number
  palette: Palette
  title: string
  index: number
  count: number
  seconds: number
  visual: Visual
  continuation?: boolean
  program?: MotionScript
  say?: string
  words?: Speech['words']
}

export async function prepare(d: Design): Promise<Stage> {
  const v = d.visual,
    k = palettes[d.palette]
  if (v.kind === 'motion')
    return animatedStage({ ...d, plate: v.plate, program: v.program ?? d.program }, v.range)
  const canvas = createCanvas(d.width, (d.width * 9) / 16)
  const c = canvas.getContext('2d')
  const bg = createCanvas(canvas.width, canvas.height)
  const b = bg.getContext('2d')
  b.scale(d.width / 1600, d.width / 1600)
  const external = 'engine' in v && v.engine === 'manim'
  if (!external) back(b, k)
  b.lineJoin = 'round'
  b.lineCap = 'round'
  const wide = v.kind === 'flow' || v.kind === 'equation' || (v.kind === 'drawing' && !v.math)
  const math = 'math' in v && v.math ? await typeset(v.math, k.gold) : undefined
  const view = v.kind === 'drawing' ? drawingFrame(v) : null
  const model = v.kind === 'model' ? await illustration(v, d.width, k) : undefined
  const eqs: Formula[] = []
  if (v.kind === 'equation') {
    for (const [i, line] of v.lines.entries())
      eqs.push(await typeset(line, i === (v.focus ?? v.lines.length - 1) ? k.gold : k.ink))
  }
  if (v.kind !== 'media') {
    disk(b, [96, 66], 6, k.coral)
    const section = fit(b, d.title.toLocaleUpperCase('en-US'), 1110, 40, 21, 'Mono')
    paragraph(b, section, 120, 66 - section.height / 2, k.soft)
    if (!model) heading(b, k, v, math, wide)
    for (let i = 0; i < d.count; i++) {
      const x = 1510 - (d.count - 1 - i) * 23
      disk(b, [x, 65], i === d.index ? 5.8 : 3.4, i === d.index ? k.coral : alpha(k.soft, 0.55))
    }
  }
  const frame = (seconds: number, image?: Image | Canvas) => {
    const raw = clamp(seconds / d.seconds)
    const phase = v.motion ? clamp((raw - v.motion[0]) / (v.motion[1] - v.motion[0])) : raw
    c.save()
    if (external && image) c.drawImage(image, 0, 0, canvas.width, canvas.height)
    c.drawImage(bg, 0, 0)
    c.scale(d.width / 1600, d.width / 1600)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const enter = d.continuation ? 1 : ease(0.12 + seconds / 1.8)
    switch (v.kind) {
      case 'plot':
        plot(c, k, v, phase, enter, external && !!image)
        break
      case 'levelSet':
        levelSet(c, k, v, phase)
        break
      case 'region':
        region(c, k, v, phase, external && !!image)
        break
      case 'model':
        model!(c, phase, raw)
        break
      case 'surface':
        surface(c, k, v, phase)
        break
      case 'flow':
        flow(c, k, v, phase)
        break
      case 'bars':
        bars(c, k, v, phase)
        break
      case 'equation': {
        const step = Math.min(164, 460 / eqs.length)
        eqs.forEach((eq, i) => {
          const u = equationOpacity(i, eqs.length, phase)
          if (u <= 0) return
          c.globalAlpha = u
          const center = 466 + (i - (eqs.length - 1) * 0.5) * step
          formula(c, eq, 800, center + 12 * (1 - u), 1320, step * 0.82, 68)
        })
        break
      }
      case 'drawing': {
        const { x, y, scale } = view!
        c.translate(x, y)
        c.scale(scale, scale)
        for (const p of v.parts)
          if (!external || !image || p.kind === 'label' || p.kind === 'tracer' || p.hideAfter)
            shape(c, p, k, phase)
        break
      }
      case 'media': {
        if (!image) throw new Error('A media cue needs an image or video frame')
        const scale = (v.fit === 'cover' ? Math.max : Math.min)(1600 / image.width, 900 / image.height)
        const w = image.width * scale,
          h = image.height * scale
        c.drawImage(image, (1600 - w) / 2, (900 - h) / 2, w, h)
        if (v.focus) {
          const x = (1600 - w) / 2 + v.focus[0] * w,
            y = (900 - h) / 2 + v.focus[1] * h
          const p = smooth((phase - 0.08) / 0.25)
          c.globalAlpha = p
          disk(c, [x, y], 56 + 37 * (1 - p), '#00000000', '#050d1c99', 9)
          disk(c, [x, y], 56 + 37 * (1 - p), '#00000000', '#fff1a3', 4)
          c.globalAlpha = 1
        }
        if (v.clean) break
        const fade = c.createLinearGradient(0, 560, 0, 900)
        fade.addColorStop(0, '#07101d00')
        fade.addColorStop(1, '#07101def')
        c.fillStyle = fade
        c.fillRect(0, 560, 1600, 340)
        const h1 = fit(c, v.headline, 1420, 110, 60, 'Reader', 500)
        paragraph(c, h1, 85, 746 - h1.height, '#fffaf0')
        if (v.note) paragraph(c, fit(c, v.note, 1420, 84, 31), 86, 758, '#fffaf0')
        break
      }
    }
    c.restore()
    return canvas
  }
  return { canvas, frame }
}
