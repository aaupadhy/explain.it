import { createCanvas } from '@napi-rs/canvas'
import { catalog } from '../../shared/catalog.ts'
import type { Visual } from '../../shared/schema.ts'
import { clamp, mix, smooth, type Point } from '../paint.ts'
import { type Mesh, meshes } from './mesh.ts'

type Model = Extract<Visual, { kind: 'model' }>
type RGB = [number, number, number]
type ImageMesh = Mesh & { screen: Float32Array; color: RGB; index: number }
function color(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
function rotate(
  mesh: ImageMesh,
  yaw: number,
  pitch: number,
  spread: number,
  size: number,
  zoom: number,
) {
  const { positions: p, normals: n, center: m, screen } = mesh
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch)
  const half = size / 2
  for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
    const x = p[i] + m[0] * spread,
      y = p[i + 1] + m[1] * spread,
      z = p[i + 2] + m[2] * spread
    const back = z * cy - x * sy
    screen[j] = half + (x * cy + z * sy) * zoom
    screen[j + 1] = half - (y * cp - back * sp) * zoom
    screen[j + 2] = y * sp + back * cp
    const side = n[i] * cy + n[i + 2] * sy
    const other = n[i + 2] * cy - n[i] * sy
    const up = n[i + 1] * cp - other * sp
    const front = n[i + 1] * sp + other * cp
    const diffuse = Math.max(0, -side * 0.52 + up * 0.55 + front * 0.65)
    const gloss = Math.max(0, -side * 0.28 + up * 0.34 + front * 0.89)
    screen[j + 3] =
      0.45 + 0.12 * up + 0.53 * diffuse + 0.15 * (1 - Math.abs(front)) ** 3 + 0.18 * gloss ** 16
  }
}

class Frame {
  z: Float32Array
  visible: Uint8Array
  buffer: Uint8ClampedArray
  constructor(readonly size: number) {
    this.z = new Float32Array(size * size)
    this.visible = new Uint8Array(size * size)
    this.buffer = new Uint8ClampedArray(size * size * 4)
  }
  clear() {
    this.z.fill(-Infinity)
    this.buffer.fill(0)
    this.visible.fill(0)
  }
  draw(mesh: ImageMesh, cut: number, ghost: boolean) {
    const { screen: v, indices, color, index } = mesh
    const { size, z, buffer, visible } = this
    const [r, g, b] = ghost ? [136, 154, 180] : color
    for (let i = 0; i < indices.length; i += 3) {
      const a = 4 * indices[i],
        h = 4 * indices[i + 1],
        k = 4 * indices[i + 2]
      const x0 = v[a],
        y0 = v[a + 1],
        z0 = v[a + 2],
        s0 = v[a + 3]
      const x1 = v[h],
        y1 = v[h + 1],
        x2 = v[k],
        y2 = v[k + 1]
      const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2)))
      const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2)))
      const right = Math.min(size - 1, Math.floor(Math.max(x0, x1, x2)))
      const bottom = Math.min(size - 1, Math.floor(Math.max(y0, y1, y2)))
      if (left > right || top > bottom) continue
      const ex = x1 - x0,
        ey = y1 - y0,
        fx = x2 - x0,
        fy = y2 - y0
      const area = ex * fy - fx * ey
      if (Math.abs(area) < 1e-7) continue
      const dx = fy / area,
        dy = -fx / area,
        wx = -ey / area,
        wy = ex / area
      const z1 = v[h + 2] - z0,
        z2 = v[k + 2] - z0,
        s1 = v[h + 3] - s0,
        s2 = v[k + 3] - s0
      for (let y = top; y <= bottom; y++) {
        let t = (left - x0) * dx + (y - y0) * dy
        let u = (left - x0) * wx + (y - y0) * wy
        for (let x = left, p = y * size + x; x <= right; x++, p++, t += dx, u += wx) {
          if (t < 0 || u < 0 || t + u > 1) continue
          const depth = z0 + t * z1 + u * z2
          if (depth <= z[p] || depth > cut) continue
          z[p] = depth
          const light = s0 + s1 * t + s2 * u
          const highlight = Math.max(0, light - 1) * 123
          const j = p * 4
          buffer[j] = r * light + highlight
          buffer[j + 1] = g * light + highlight
          buffer[j + 2] = b * light + highlight
          buffer[j + 3] = ghost ? 77 : 255
          visible[p] = index
        }
      }
    }
  }
  shadeAndLocate(count: number) {
    const { visible, z, buffer: out, size } = this
    const radius = Math.max(2, Math.round(size * 0.009))
    const estimates = Array.from({ length: count }, () => ({
      x: 0,
      y: 0,
      n: 0,
      dist: Infinity,
      pos: null as Point | null,
    }))
    for (let p = 0; p < visible.length; p++) {
      if (!visible[p]) continue
      const item = estimates[visible[p] - 1]
      item.x += p % size
      item.y += Math.floor(p / size)
      item.n++
      const slope =
        Math.max(z[p - radius], z[p + radius], z[p - size * radius], z[p + size * radius]) - z[p]
      if (slope > 0.055 && slope < 0.43) {
        const q = 1 - 0.26 * clamp((slope - 0.055) * 14)
        out[p * 4] *= q
        out[p * 4 + 1] *= q
        out[p * 4 + 2] *= q
      }
    }
    for (let p = 0; p < visible.length; p += 3) {
      if (!visible[p]) continue
      const item = estimates[visible[p] - 1]
      const x = p % size,
        y = Math.floor(p / size)
      const dist = (item.x / item.n - x) ** 2 + (item.y / item.n - y) ** 2
      if (dist < item.dist) {
        item.dist = dist
        item.pos = [x / size, y / size]
      }
    }
    return estimates.map((e) => e.pos)
  }
}

export async function modelView(v: Model, width: number) {
  const parts = catalog[v.model].parts
  const selected = v.focus ?? []
  const shapes: ImageMesh[] = (await meshes(v.model))
    .filter((p) => !v.isolate || selected.includes(p.part))
    .map((p) => ({
      ...p,
      screen: new Float32Array((p.positions.length * 4) / 3),
      color: color(parts[p.part].color),
      index: selected.indexOf(p.part) + 1,
    }))
  const size = Math.round(width * 0.63)
  const canvas = createCanvas(size, size)
  const c = canvas.getContext('2d')
  const image = c.createImageData(size, size)
  const frame = new Frame(size)
  const pitch = ((v.tilt ?? 0) * Math.PI) / 180
  const zoom = (size * 0.49) / (1 + Math.max(...(v.spread ?? [0])) * 0.57)
  const still = v.orbit[0] === v.orbit[1] && !v.spread && !v.cut
  let previous = -1,
    anchors: (Point | null)[] = []
  return (progress: number) => {
    const t = still ? 0 : smooth(progress)
    if (t !== previous) {
      frame.clear()
      const yaw = (mix(v.orbit[0], v.orbit[1], t) * Math.PI) / 180
      const spread = v.spread ? mix(v.spread[0], v.spread[1], t) : 0
      const cut = v.cut ? 1 - 2 * mix(v.cut[0], v.cut[1], t) : Infinity
      for (const shape of shapes) {
        rotate(shape, yaw, pitch, spread, size, zoom)
        if (!shape.index) frame.draw(shape, cut, !!selected.length)
      }
      if (selected.length) {
        frame.z.fill(-Infinity)
        for (const shape of shapes) if (shape.index) frame.draw(shape, cut, false)
      }
      anchors = frame.shadeAndLocate(selected.length)
      image.data.set(frame.buffer)
      c.putImageData(image, 0, 0)
      previous = t
    }
    return { canvas, anchors }
  }
}
