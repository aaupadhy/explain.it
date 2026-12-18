import { catalog } from '../../shared/catalog.ts'
import type { Visual } from '../../shared/schema.ts'
import {
  alpha,
  along,
  clamp,
  disk,
  fit,
  label,
  line,
  paragraph,
  type Colors,
  type Context,
  type Point,
} from '../paint.ts'
import { modelView } from './raster.ts'

export async function illustration(v: Extract<Visual, { kind: 'model' }>, width: number, k: Colors) {
  const render = await modelView(v, width)
  const info = catalog[v.model]
  return (c: Context, t: number, progress: number) => {
    const { canvas, anchors } = render(t)
    const side = 808,
      left = 34,
      top = 44
    c.imageSmoothingEnabled = true
    c.imageSmoothingQuality = 'high'
    c.drawImage(canvas, left, top, side, side)
    const title = fit(c, v.headline, 610, 264, 70, 'Reader', 500, 1.08)
    const note = v.note ? fit(c, v.note, 600, 180, 34, 'Sans', 400, 1.25) : null
    const total =
      title.height + (note ? note.height + 26 : 0) + (anchors.length ? anchors.length * 58 + 49 : 0)
    const x = 900
    let y = 442 - total / 2
    paragraph(c, title, x, y, k.ink)
    y += title.height + 26
    if (note) {
      paragraph(c, note, x, y, k.soft)
      y += note.height + 26
    }
    if (anchors.length) {
      line(
        c,
        [
          [x, y],
          [1490, y],
        ],
        alpha(k.soft, 0.42),
        2,
      )
      y += 47
    }
    const drawn: Point[] = []
    const positions = anchors.map((p): Point | null =>
      p ? [left + p[0] * side, top + p[1] * side] : null,
    )
    const link = v.route
    const cursor = link
      ? clamp((progress - link[0]) / (link[1] - link[0])) * (positions.length - 1)
      : -1
    if (link && progress >= link[0]) {
      for (let i = 0; i < positions.length - 1; i++) {
        const a = positions[i],
          b = positions[i + 1]
        if (!a || !b) continue
        line(c, [a, b], alpha(k.bg, 0.72), 9)
        line(c, [a, b], k.ink, 3.5, [7, 7])
        if (cursor >= i && cursor <= i + 1) {
          const at = along(a, b, cursor - i)
          disk(c, at, 18, alpha(k.gold, 0.4))
          disk(c, at, 11, k.gold, k.bg, 3.5)
        }
      }
    }
    for (const [i, position] of anchors.entries()) {
      const part = info.parts[v.focus![i]]
      const badge = (p: Point) => {
        if (cursor >= 0 && i === Math.round(cursor)) disk(c, p, 29, alpha(k.gold, 0.89))
        disk(c, p, 22, part.color, k.bg, 4)
        label(c, String(i + 1), p[0], p[1] + 1, 24, '#081626', 'center', 'Mono', 500)
      }
      let visible = false
      if (position) {
        const p: Point = [left + position[0] * side, top + position[1] * side]
        if (drawn.every((d) => Math.hypot(d[0] - p[0], d[1] - p[1]) > 47)) {
          badge(p)
          drawn.push(p)
          visible = true
        }
      }
      if (visible) badge([x + 21, y])
      else disk(c, [x + 21, y], 10, part.color)
      label(
        c,
        part.label + (visible ? '' : ' · obscured'),
        x + 62,
        y,
        visible ? 32 : 28,
        visible ? k.ink : k.soft,
      )
      y += 58
    }
    label(c, info.credit, 81, 853, 19, k.soft, 'left', 'Sans')
    label(
      c,
      link
        ? 'SCHEMATIC ROUTE'
        : v.cut
          ? 'SECTION VIEW'
          : v.spread
            ? 'EXPLODED VIEW'
            : v.isolate
              ? 'ISOLATED PARTS'
              : '3D REFERENCE',
      1508,
      853,
      19,
      k.soft,
      'right',
      'Mono',
    )
  }
}
