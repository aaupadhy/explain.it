import type { Context } from './paint.ts'
import type { Formula } from './math.ts'

export type Bounds = { label: string; left: number; top: number; width: number; height: number }
export function textBox(c: Context, value: string, x: number, y: number): Bounds {
  const m = c.measureText(value)
  return {
    label: value,
    left: x - m.actualBoundingBoxLeft,
    top: y - m.actualBoundingBoxAscent,
    width: m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
    height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
  }
}
export function formulaBox(key: string, eq: Formula, x: number, y: number, size: number): Bounds {
  const scale = Math.min(1500 / eq.w, 620 / eq.h, size)
  const width = scale * eq.w,
    height = scale * eq.h
  return { label: 'TeX ' + key, left: x - width / 2, top: y - height / 2, width, height }
}

const describe = (b: Bounds) =>
  JSON.stringify(b.label.slice(0, 54)) + ' at (' + Math.round(b.left) + ', ' + Math.round(b.top) + ')'
export type LayoutIssue = {
  kind: 'outside' | 'overlap' | 'small' | 'empty' | 'crossing'
  detail: string
}
export function inspectBoxes(boxes: Bounds[]): LayoutIssue[] {
  const issues: LayoutIssue[] = []
  const overlap = (a: number, w: number, b: number, v: number) =>
    Math.max(0, Math.min(a + w, b + v) - Math.max(a, b))
  for (const [i, a] of boxes.entries()) {
    if (a.width <= 0 || a.height <= 0) continue
    const visible = overlap(0, 1600, a.left, a.width) * overlap(0, 900, a.top, a.height)
    if (visible > 0 && visible / (a.width * a.height) < 0.96)
      issues.push({ kind: 'outside', detail: describe(a) + ' extends outside the picture' })
    if (a.height < 14 && a.width > 90)
      issues.push({
        kind: 'small',
        detail: describe(a) + ' is only ' + Math.round(a.height) + ' pixels tall',
      })
    for (const b of boxes.slice(0, i)) {
      const area = overlap(a.left, a.width, b.left, b.width) * overlap(a.top, a.height, b.top, b.height)
      const fraction = area / Math.min(a.width * a.height, b.width * b.height)
      if (fraction > 0.12)
        issues.push({
          kind: 'overlap',
          detail:
            describe(a) +
            ' covers ' +
            Math.round(fraction * 100) +
            '% of the smaller label when compared with ' +
            describe(b),
        })
    }
  }
  return issues
}

// Clip a segment to the interior of a label. Ignoring a narrow margin lets
// leaders end beside a symbol without reporting an occlusion.
type XY = [number, number]
export type Layer = { stroke: XY[]; color: string } | { cover: Bounds }
function overlapLength(a: XY, b: XY, box: Bounds) {
  const inset = Math.min(5, box.height * 0.16, box.width * 0.12)
  const left = box.left + inset,
    top = box.top + inset
  const right = box.left + box.width - inset,
    bottom = box.top + box.height - inset
  if (
    (a[0] < left && b[0] < left) ||
    (a[0] > right && b[0] > right) ||
    (a[1] < top && b[1] < top) ||
    (a[1] > bottom && b[1] > bottom)
  )
    return 0
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  let low = 0,
    high = 1
  function clip(origin: number, delta: number, lo: number, hi: number) {
    if (!delta) return
    const first = (lo - origin) / delta,
      last = (hi - origin) / delta
    low = Math.max(low, Math.min(first, last))
    high = Math.min(high, Math.max(first, last))
  }
  clip(a[0], dx, left, right)
  clip(a[1], dy, top, bottom)
  return Math.max(0, high - low) * Math.hypot(dx, dy)
}
export function inspectStrokes(boxes: Bounds[], layers: Layer[]): LayoutIssue[] {
  const issues: LayoutIssue[] = []
  for (const box of boxes) {
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i]
      if ('cover' in layer) {
        const b = layer.cover
        if (
          b.left <= box.left &&
          b.top <= box.top &&
          b.left + b.width >= box.left + box.width &&
          b.top + b.height >= box.top + box.height
        )
          break
        continue
      }
      let length = 0
      for (let j = 1; j < layer.stroke.length; j++)
        length += overlapLength(layer.stroke[j - 1], layer.stroke[j], box)
      if (length >= Math.max(10, Math.min(30, box.height * 0.65))) {
        issues.push({
          kind: 'crossing',
          detail:
            'A ' +
            layer.color +
            ' stroke crosses ' +
            describe(box) +
            '. Move the label or clear the line behind it.',
        })
        break
      }
    }
  }
  return issues
}
