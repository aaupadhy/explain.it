import { createCanvas } from '@napi-rs/canvas'
import { fit, type Context, type Point } from './paint.ts'
import type { Shape, Visual } from '../shared/schema.ts'

type Drawing = Extract<Visual, { kind: 'drawing' }>
export function labelBlock(c: Context, p: Extract<Shape, { kind: 'label' }>) {
  const x = p.at[0]
  return fit(c, p.text, Math.max(66, 2 * Math.min(x, 1000 - x)), 142, p.size ?? 40, 'Sans', 500)
}
function bounds(c: Context, p: Shape) {
  let points = 'points' in p ? p.points : 'to' in p ? [p.at, p.to] : [p.at]
  const padding =
    p.kind === 'arrow'
      ? 3 * (p.size ?? 5)
      : p.kind === 'dot' || p.kind === 'ring'
        ? (p.size ?? 20)
        : p.kind === 'tracer'
          ? (p.size ?? 12)
          : (p.size ?? 5) / 2
  let dx = padding,
    dy = padding
  if (p.kind === 'label') {
    const block = labelBlock(c, p)
    dx = Math.max(...block.lines.map((l) => c.measureText(l).width)) / 2
    dy = block.height / 2
  }
  if (p.kind === 'box' || p.kind === 'oval')
    points = [...points, [p.at[0], p.to[1]], [p.to[0], p.at[1]]]
  const vertices: Point[] = []
  for (const [x, y] of points) {
    for (const i of [-1, 1]) for (const j of [-1, 1]) vertices.push([x + dx * i, y + dy * j])
  }
  return vertices
}
function position(p: Shape, [x, y]: Point, t: number): Point {
  const [a, b] = p.turn?.pivot ?? [0, 0]
  const angle = (t * (p.turn?.degrees ?? 0) * Math.PI) / 180
  const co = Math.cos(angle),
    si = Math.sin(angle)
  return [
    a + (x - a) * co - (y - b) * si + t * (p.move?.[0] ?? 0),
    b + (x - a) * si + (y - b) * co + t * (p.move?.[1] ?? 0),
  ]
}
export function drawingFrame(v: Drawing) {
  const c = createCanvas(8, 8).getContext('2d')
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity
  for (const p of v.parts) {
    const corners = bounds(c, p)
    const intervals = p.turn ? Math.ceil(Math.abs(p.turn.degrees) / 7) + 1 : 1
    for (let i = 0; i <= intervals; i++)
      for (const point of corners) {
        const [x, y] = position(p, point, i / intervals)
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
  }
  const maxWidth = v.math ? 808 : 1370
  const maxHeight = v.math ? 650 : v.note ? 530 : 610
  const scale = Math.min(maxWidth / (x1 - x0), maxHeight / (y1 - y0), v.math ? 1.18 : 1.48)
  if (scale < 0.62)
    throw new Error(
      'The moving parts spread too far to read. Shorten their paths or reduce the rotation.',
    )
  return {
    scale,
    x: (v.math ? 1115 : 800) - ((x0 + x1) * scale) / 2,
    y: (v.math ? 458 : v.note ? 471 : 510) - ((y0 + y1) * scale) / 2,
  }
}
