import type { Visual } from '../shared/schema.ts'
import {
  type Point,
  type Colors,
  type Context,
  line,
  disk,
  marker,
  mix,
  smooth,
  alpha,
  arrow,
  label,
  clamp,
  tau,
  along,
  ease,
} from './paint.ts'

type Kind<K extends Visual['kind']> = Extract<Visual, { kind: K }>
const decimals = (n: number) => Number(n.toPrecision(4)).toString()
export function polynomial(coefficients: number[], x: number) {
  return coefficients.reduceRight((sum, a) => sum * x + a, 0)
}
export function derivative(coefficients: number[], x: number) {
  return polynomial(
    coefficients.slice(1).map((a, i) => a * (i + 1)),
    x,
  )
}
export function ticks([lo, hi]: Point) {
  const raw = (hi - lo) / 5
  const base = 10 ** Math.floor(Math.log10(raw))
  const unit = ([1, 2, 2.5, 5, 10].find((n) => n * base >= raw) ?? 10) * base
  const first = Math.ceil(lo / unit - 1e-10) * unit
  return Array.from({ length: Math.ceil((hi - first) / unit) + 1 }, (_, i) => first + i * unit)
    .filter((x) => x <= hi + unit * 1e-10)
    .map((n) => (Math.abs(n) < unit * 1e-8 ? 0 : n))
}
export function plot(
  c: Context,
  k: Colors,
  v: Kind<'plot'>,
  phase: number,
  enter: number,
  labelsOnly = false,
) {
  const x0 = 768,
    x1 = 1480,
    y0 = 198,
    y1 = 698
  const [min, max] = v.x,
    [floor, ceil] = v.y
  const X = (x: number) => mix(x0, x1, (x - min) / (max - min))
  const Y = (y: number) => mix(y1, y0, (y - floor) / (ceil - floor))
  const f = (x: number) => polynomial(v.coefficients, x)
  const pos = (x: number): Point => [X(x), Y(f(x))]
  const bottom = Y(Math.min(ceil, Math.max(floor, 0)))
  const left = X(Math.min(max, Math.max(min, 0)))
  const dim = alpha(k.soft, 0.15)
  for (const x of ticks(v.x)) {
    if (!labelsOnly)
      line(
        c,
        [
          [X(x), y0],
          [X(x), y1],
        ],
        dim,
        1.5,
      )
    label(c, decimals(x), X(x), y1 + 37, 23, k.soft, 'center', 'Mono')
  }
  for (const y of ticks(v.y)) {
    if (!labelsOnly)
      line(
        c,
        [
          [x0, Y(y)],
          [x1, Y(y)],
        ],
        dim,
        1.5,
      )
    label(c, decimals(y), x0 - 22, Y(y), 22, k.soft, 'right', 'Mono')
  }
  if (!labelsOnly) arrow(c, [x0, bottom], [x1 + 28, bottom], alpha(k.soft, 0.8), 2.3)
  if (!labelsOnly) arrow(c, [left, y1], [left, y0 - 30], alpha(k.soft, 0.8), 2.3)
  label(c, 'x', x1 + 50, bottom, 30, k.ink, 'center', 'Reader')
  label(c, 'f(x)', left, y0 - 58, 29, k.ink, 'center', 'Reader')
  if (v.steps) {
    const n = Math.min(
      v.steps.length - 1,
      Math.floor(clamp(phase / 0.84) * (v.steps.length - 1) + 0.35),
    )
    const x = v.steps[n]
    label(
      c,
      'k = ' + n + '      x = ' + decimals(x) + '      f(x) = ' + decimals(f(x)),
      1124,
      798,
      27,
      k.ink,
      'center',
      'Mono',
    )
  } else if (v.chord && v.cursor) {
    const [a, b] = v.chord
    const x = mix(...v.cursor, smooth((phase - 0.08) / 0.78))
    const t = (x - a) / (b - a),
      bound = mix(f(a), f(b), t)
    label(c, 't = ' + t.toFixed(2), 788, 799, 26, k.soft, 'left', 'Mono')
    label(c, 'curve  ' + decimals(f(x)), 1100, 799, 26, k.mint, 'center', 'Mono')
    label(c, 'chord  ' + decimals(bound), 1490, 799, 26, k.gold, 'right', 'Mono')
  }
  if (labelsOnly) return
  c.save()
  c.beginPath()
  c.rect(x0 - 6, y0 - 8, x1 - x0 + 12, y1 - y0 + 16)
  c.clip()
  if (v.shade) {
    const [a, b] = v.shade
    c.fillStyle = alpha(k.mint, 0.1)
    c.fillRect(X(a), y0, X(b) - X(a), y1 - y0)
    for (const x of [a, b])
      line(
        c,
        [
          [X(x), y0],
          [X(x), y1],
        ],
        alpha(k.mint, 0.7),
        2,
        [7, 7],
      )
  }
  const curve: Point[] = Array.from({ length: 321 }, (_, i) => pos(mix(min, max, i / 320)))
  const visible = curve.slice(0, Math.ceil(321 * enter))
  line(c, visible, alpha(k.mint, 0.09), 17)
  line(c, visible, k.mint, 5.5)
  const p = smooth((phase - 0.08) / 0.78)
  if (v.chord) {
    const [a, b] = v.chord
    line(c, [pos(a), along(pos(a), pos(b), ease(phase * 3 + 0.17))], k.gold, 4.5)
    for (const x of [a, b]) marker(c, pos(x), 10, k.gold, k.bg)
  }
  if (v.tangent) {
    const t = mix(...v.tangent, p)
    const slope = derivative(v.coefficients, t)
    const tangent = (x: number): Point => [X(x), Y(f(t) + slope * (x - t))]
    line(c, [tangent(min), tangent(max)], k.gold, 4)
    marker(c, pos(t), 11, k.gold, k.bg)
  }
  if (v.cursor) {
    const x = mix(...v.cursor, p)
    let target: Point = [X(x), bottom]
    if (v.chord) {
      const [a, b] = v.chord
      target = along(pos(a), pos(b), (x - a) / (b - a))
      marker(c, target, 9, k.gold, k.bg)
    }
    line(c, [pos(x), target], k.coral, 4, [7, 7])
    marker(c, pos(x), 11, k.coral, k.bg)
  }
  if (v.steps) {
    const path = v.steps
    const step = clamp(phase / 0.84) * (path.length - 1)
    for (let i = 0; i < path.length - 1 && i < step; i++) {
      const a = pos(path[i]),
        b = pos(path[i + 1])
      const portion = ease((step - i) * 1.6)
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 4) arrow(c, a, along(a, b, portion), k.gold, 3.3)
      marker(c, a, 7, k.gold, k.bg)
    }
    const index = Math.min(path.length - 1, Math.floor(step + 0.35))
    marker(c, pos(path[index]), 12, k.coral, k.bg)
  }
  c.restore()
}

export function region(c: Context, k: Colors, v: Kind<'region'>, phase: number, labelsOnly = false) {
  const at = ([x, y]: Point): Point => [770 + x * 7.1, 710 - y * 5.4]
  const sides = v.vertices.map(at)
  if (!labelsOnly) {
    c.beginPath()
    c.moveTo(...sides[0])
    for (const side of sides.slice(1)) c.lineTo(...side)
    c.closePath()
    c.fillStyle = alpha(k.mint, 0.14)
    c.fill()
    c.strokeStyle = k.mint
    c.lineWidth = 4
    c.stroke()
    for (const pt of sides) disk(c, pt, 5, k.mint)
  }
  const a = at(v.a),
    b = at(v.b)
  const u = mix(...(v.mix ?? [0, 1]), smooth((phase - 0.12) / 0.76))
  if (!labelsOnly) line(c, [a, along(a, b, ease(phase * 3 + 0.08))], k.gold, 5)
  for (const [name, pt] of [
    ['A', a],
    ['B', b],
  ] as const) {
    if (!labelsOnly) marker(c, pt, 10, k.gold, k.bg)
    label(c, name, pt[0], pt[1] - 41, 32, k.gold, 'center', 'Reader', 600)
  }
  const m = along(a, b, u)
  if (!labelsOnly) marker(c, m, 13, k.coral, k.bg)
  line(
    c,
    [
      [910, 771],
      [1250, 771],
    ],
    alpha(k.soft, 0.38),
    3,
  )
  line(
    c,
    [
      [910, 771],
      [910 + 340 * u, 771],
    ],
    k.coral,
    4,
  )
  disk(c, [910 + 340 * u, 771], 8, k.coral)
  label(c, 't = ' + u.toFixed(2), 1290, 771, 25, k.ink, 'left', 'Mono')
}

export function surface(c: Context, k: Colors, v: Kind<'surface'>, phase: number) {
  const theta = mix(...(v.angle ?? [-0.65, 0.25]), phase)
  const stretch = v.stretch ?? 1
  const sx = Math.min(1, 1 / Math.sqrt(stretch))
  const sy = Math.min(1, Math.sqrt(stretch))
  const ca = Math.cos(theta),
    sa = Math.sin(theta)
  const project = (x: number, y: number, z: number): Point => [
    1110 + (x * ca - y * sa) * 384,
    627 + (x * sa + y * ca) * 157 - z * 338,
  ]
  const pos = ([x, y]: Point, z = x * x + y * y): Point => project(x * sx, y * sy, z)
  const loop = (r: number, z: number, n = 80): Point[] =>
    Array.from({ length: n + 1 }, (_, i) =>
      pos([r * Math.cos((i * tau) / n), r * Math.sin((i * tau) / n)], z),
    )
  for (let i = -5; i <= 5; i++) {
    const h = i / 5
    const d = Math.sqrt(1 - h * h)
    line(c, [project(h, -d, 0), project(h, d, 0)], alpha(k.soft, 0.12), 1.5)
    line(c, [project(-d, h, 0), project(d, h, 0)], alpha(k.soft, 0.12), 1.5)
  }
  line(c, loop(1, 0), alpha(k.soft, 0.24), 2, [6, 10])
  for (const a of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const q: Point = [Math.cos(a), Math.sin(a)]
    line(c, [pos(q, 0), pos(q, 1)], alpha(k.soft, 0.35), 1.6, [4, 8])
  }
  const outer = loop(1, 1)
  const gradient = c.createLinearGradient(0, 165, 0, 663)
  gradient.addColorStop(0, alpha(k.mint, 0.12))
  gradient.addColorStop(1, alpha(k.blue, 0.035))
  c.beginPath()
  c.moveTo(...outer[0])
  for (const pt of outer.slice(1)) c.lineTo(...pt)
  c.fillStyle = gradient
  c.fill()
  const grid = c.createLinearGradient(0, 120, 0, 670)
  grid.addColorStop(0, k.mint)
  grid.addColorStop(0.48, k.blue)
  grid.addColorStop(1, k.violet)
  c.strokeStyle = grid
  for (let j = 1; j <= 24; j++) {
    const r = j / 24
    c.globalAlpha = j === 24 ? 0.98 : 0.31 + 0.44 * r
    c.lineWidth = j === 24 ? 3.8 : j % 4 === 0 ? 2 : 1.2
    c.beginPath()
    const ring = loop(r, r * r)
    c.moveTo(...ring[0])
    for (const pt of ring.slice(1)) c.lineTo(...pt)
    c.stroke()
  }
  c.lineWidth = 1.6
  for (let j = 0; j < 48; j++) {
    const a = (tau * j) / 48
    c.globalAlpha = 0.39 + 0.22 * Math.sin(a + theta)
    c.beginPath()
    c.moveTo(...pos([0, 0]))
    for (let i = 1; i <= 36; i++) {
      const r = i / 36
      c.lineTo(...pos([r * Math.cos(a), r * Math.sin(a)]))
    }
    c.stroke()
  }
  c.globalAlpha = 1
  const path = v.path ?? [
    [0.73, -0.56],
    [0.5, -0.39],
    [0.26, -0.21],
    [0.09, -0.07],
    [0, 0],
  ]
  const step = smooth((phase - 0.04) / 0.89) * (path.length - 1)
  const route: Point[] = []
  for (let j = 0; j < path.length - 1; j++) {
    for (let i = 0; i < 15; i++) route.push(pos(along(path[j], path[j + 1], i / 15)))
  }
  route.push(pos(path.at(-1)!))
  line(c, route, alpha(k.gold, 0.78), 3.4, [6, 8])
  line(c, route.slice(0, Math.round(step * 15) + 1), k.gold, 5)
  const i = Math.floor(step)
  const current = along(path[i], path[Math.min(i + 1, path.length - 1)], step - i)
  const pt = pos(current)
  const base = pos(current, 0)
  line(c, [pt, base], alpha(k.coral, 0.54), 2, [6, 7])
  disk(c, base, 5, k.coral)
  disk(c, pos([0, 0]), 8, k.gold)
  disk(c, pt, 31, alpha(k.coral, 0.19))
  disk(c, pt, 20, k.coral, k.bg, 3)
  disk(c, [pt[0] - 5, pt[1] - 6], 6, k.gold)
}

export function steepest([a, b]: Point, [u, v]: Point) {
  const decrease = Math.sqrt((a * a) / u + (b * b) / v)
  const direction: Point = [-a / u / decrease, -b / v / decrease]
  return { decrease, direction }
}
export function levelSet(c: Context, k: Colors, v: Kind<'levelSet'>, phase: number) {
  const start = v.from ?? v.metric
  const p = smooth((phase - 0.07) / 0.74)
  const u = mix(start[0], v.metric[0], p),
    w = mix(start[1], v.metric[1], p)
  const [a, b] = v.gradient
  const { decrease, direction } = steepest(v.gradient, [u, w])
  const scale = 258 * Math.sqrt(Math.min(...start, ...v.metric))
  const center: Point = [1114, 432]
  const at = ([x, y]: Point): Point => [center[0] + x * scale, center[1] - y * scale]
  const oval = (d: Point, color: string, dash: number[] = []) => {
    c.beginPath()
    c.ellipse(...center, scale / Math.sqrt(d[0]), scale / Math.sqrt(d[1]), 0, 0, tau)
    if (!dash.length) {
      c.fillStyle = alpha(color, 0.07)
      c.fill()
    }
    c.strokeStyle = color
    c.lineWidth = 4.5
    c.setLineDash(dash)
    c.stroke()
    c.setLineDash([])
  }
  c.save()
  c.beginPath()
  c.rect(782, 125, 664, 614)
  c.clip()
  const length = Math.hypot(a, b)
  const contour = (cost: number, col: string, thickness: number) => {
    const offset = cost / length ** 2
    const span = 550 / (scale * length)
    line(
      c,
      [
        at([a * offset - b * span, b * offset + a * span]),
        at([a * offset + b * span, b * offset - a * span]),
      ],
      col,
      thickness,
    )
  }
  for (let i = -8; i <= 8; i++) contour((64 * length * i) / scale, alpha(k.blue, 0.35), 2.2)
  if (v.from && (v.from[0] !== v.metric[0] || v.from[1] !== v.metric[1]))
    oval(v.from, alpha(k.soft, 0.64), [9, 10])
  line(
    c,
    [
      [782, 432],
      [1446, 432],
    ],
    alpha(k.soft, 0.6),
    2,
  )
  line(
    c,
    [
      [1114, 125],
      [1114, 739],
    ],
    alpha(k.soft, 0.6),
    2,
  )
  oval([u, w], k.mint)
  const reveal = v.from ? 1 : smooth((phase - 0.09) / 0.59)
  contour(-decrease * reveal, k.gold, 4)
  const point = at(direction)
  const q = v.from ? 1 : smooth((phase - 0.49) / 0.22)
  if (q > 0) {
    arrow(c, center, along(center, point, q), k.coral, 5.5)
    marker(c, along(center, point, q), 10, k.coral, k.bg)
  }
  marker(c, center, 6, k.ink, k.bg)
  c.restore()
  label(c, 'v₁', 1470, 432, 28, k.soft, 'center', 'Sans')
  label(c, 'v₂', 1114, 99, 28, k.soft, 'center', 'Sans')
  label(
    c,
    'B = diag(' + decimals(u) + ', ' + decimals(w) + ')',
    1114,
    777,
    28,
    k.mint,
    'center',
    'Mono',
  )
  if (q > 0.99) label(c, 'min = ' + decimals(-decrease), 1114, 818, 27, k.gold, 'center', 'Mono')
}
