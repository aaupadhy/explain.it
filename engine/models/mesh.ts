import { readFile } from 'node:fs/promises'
import { NodeIO, Primitive } from '@gltf-transform/core'
import { catalog } from '../../shared/catalog.ts'

type Triple = [number, number, number]
export interface Mesh {
  part: string
  positions: Float32Array
  normals: Float32Array
  indices: Uint32Array
  center: Triple
}
class Bounds {
  min = [Infinity, Infinity, Infinity]
  max = [-Infinity, -Infinity, -Infinity]
  add(x: number, y: number, z: number) {
    for (const [j, v] of [x, y, z].entries()) {
      this.min[j] = Math.min(this.min[j], v)
      this.max[j] = Math.max(this.max[j], v)
    }
  }
  midpoint(): Triple {
    return this.min.map((n, i) => (n + this.max[i]) / 2) as Triple
  }
}
function normals(p: Float32Array, indices: Uint32Array) {
  const out = new Float32Array(p.length)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    const bx = p[b] - p[a],
      by = p[b + 1] - p[a + 1],
      bz = p[b + 2] - p[a + 2]
    const cx = p[c] - p[a],
      cy = p[c + 1] - p[a + 1],
      cz = p[c + 2] - p[a + 2]
    for (const j of [a, b, c]) {
      out[j] += by * cz - bz * cy
      out[j + 1] += bz * cx - bx * cz
      out[j + 2] += bx * cy - by * cx
    }
  }
  for (let i = 0; i < p.length; i += 3) {
    const len = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1
    out[i] /= len
    out[i + 1] /= len
    out[i + 2] /= len
  }
  return out
}
async function load(id: string): Promise<Mesh[]> {
  if (!Object.hasOwn(catalog, id)) throw new Error('Unknown 3D model')
  const spec = catalog[id]
  const parts = new Map(
    Object.entries(spec.parts).flatMap(([key, p]) => p.meshes.map((name) => [name, key] as const)),
  )
  const glb = await readFile(new URL(spec.file, import.meta.url))
  const doc = await new NodeIO().readBinary(glb)
  const bounds = new Bounds()
  const result: Mesh[] = []
  const found = new Set<string>()
  let total = 0
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
  scene.traverse((node) => {
    const source = node.getMesh()
    const part = parts.get(node.getName())
    if (!part || !source) return
    const m = node.getWorldMatrix()
    for (const primitive of source.listPrimitives()) {
      const attribute = primitive.getAttribute('POSITION')
      if (!attribute || primitive.getMode() !== Primitive.Mode.TRIANGLES)
        throw new Error('Use triangle meshes with position data.')
      const count = attribute.getCount()
      const raw = primitive.getIndices()
      total += raw?.getCount() ?? count
      if (total > 1800000 || count > 600000) throw new Error('Simplify the 3D model before rendering.')
      const indices = Uint32Array.from({ length: raw?.getCount() ?? count }, (_, i) =>
        raw ? raw.getScalar(i) : i,
      )
      const positions = new Float32Array(count * 3)
      const local = new Bounds()
      const v: Triple = [0, 0, 0]
      for (let i = 0; i < count; i++) {
        const [x, y, z] = attribute.getElement(i, v)
        const a = x * m[0] + y * m[4] + z * m[8] + m[12]
        const b = x * m[1] + y * m[5] + z * m[9] + m[13]
        const c = x * m[2] + y * m[6] + z * m[10] + m[14]
        positions.set([a, b, c], i * 3)
        bounds.add(a, b, c)
        local.add(a, b, c)
      }
      found.add(node.getName())
      result.push({
        part,
        indices,
        positions,
        center: local.midpoint(),
        normals: normals(positions, indices),
      })
    }
  })
  if (!result.length || found.size !== parts.size)
    throw new Error('The model and named parts do not match.')
  const origin = bounds.midpoint()
  let radius = 0
  for (const { positions: p } of result) {
    for (let i = 0; i < p.length; i += 3) {
      radius = Math.max(
        radius,
        Math.hypot(p[i] - origin[0], p[i + 1] - origin[1], p[i + 2] - origin[2]),
      )
    }
  }
  if (!Number.isFinite(radius) || radius <= 0) throw new Error('Empty mesh')
  for (const { positions: p, center } of result) {
    for (let i = 0; i < p.length; i++) p[i] = (p[i] - origin[i % 3]) / radius
    for (let i = 0; i < 3; i++) center[i] = (center[i] - origin[i]) / radius
  }
  return result
}
const cache = new Map<string, Promise<Mesh[]>>()
export function meshes(id: string) {
  if (!cache.has(id)) cache.set(id, load(id))
  return cache.get(id)!
}
