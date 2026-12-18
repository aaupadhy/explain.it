import type { Element3D } from './blender.ts'

type Vector = [number, number, number]
export type EngagedWheel = Element3D & {
  teeth: number
  size: Vector
  position: Vector
  rotation: Vector
}

// Resolve a gear train once. The two tooth phases at each contact must sum
// to half a period. Since each driven key uses the same interpolation as
// its driver, the relation also holds between frames and during reversals.
export function coupleWheels(objects: readonly Element3D[]): Element3D[] {
  const wheels = new Map<string, EngagedWheel>()
  const involved = new Set(objects.flatMap((o) => (o.meshWith ? [o.id, o.meshWith] : [])))
  return objects.map((o) => {
    if (o.kind !== 'gear') {
      if (
        o.meshWith ||
        o.meshAngle !== undefined ||
        o.mark ||
        o.module !== undefined ||
        o.thickness !== undefined ||
        o.teeth !== undefined
      )
        throw new Error('Use tooth and engagement settings on a gear.')
      return o
    }
    const n = o.teeth ?? 20
    if (o.mark && o.mark.tooth >= n)
      throw new Error('Choose a zero-based mark on ' + o.id + ' below ' + n + '.')
    if (o.meshAngle !== undefined && !o.meshWith) throw new Error('Use meshAngle on a driven gear.')
    if (o.size && (o.module !== undefined || o.thickness !== undefined || o.size[0] !== o.size[1]))
      throw new Error('Use a circular outer size or module and thickness for ' + o.id + '.')
    if (involved.has(o.id)) {
      if (
        o.scale ||
        o.rotation?.[0] ||
        o.rotation?.[1] ||
        o.keys?.some((k) => k.scale || k.position || k.rotation?.[0] || k.rotation?.[1])
      )
        throw new Error('Use only local Z rotation on linked gears. Orient or move the common parent.')
    }
    const driver = o.meshWith ? wheels.get(o.meshWith) : undefined
    if (o.meshWith && !driver)
      throw new Error('List the driving gear ' + o.meshWith + ' before ' + o.id + '.')
    const pitch = driver
      ? driver.size[0] / (driver.teeth + 2)
      : (o.module ?? (o.size ? o.size[0] / (n + 2) : 0.12))
    const outer = pitch * (n + 2)
    if (outer > 32 || outer < 0.003) throw new Error('Gear diameter must fit in the local stage.')
    const wheel: EngagedWheel = {
      ...o,
      teeth: n,
      size: [outer, outer, o.thickness ?? o.size?.[2] ?? driver?.size[2] ?? 0.25],
      rotation: o.rotation ?? [0, 0, 0],
      position: o.position ?? [0, 0, 0],
    }
    if (driver) {
      if (
        (o.parent && o.parent !== driver.parent) ||
        o.position ||
        o.rotation ||
        o.size ||
        o.keys ||
        o.module !== undefined
      )
        throw new Error(
          'Set just teeth, meshWith, optional meshAngle, thickness and appearance on ' +
            o.id +
            '. The connected axle position, orientation and motion are computed.',
        )
      const angle = o.meshAngle ?? 0
      const distance = ((driver.teeth + n) * pitch) / 2
      const dx = Math.cos((angle * Math.PI) / 180) * distance,
        dy = Math.sin((angle * Math.PI) / 180) * distance
      wheel.parent = driver.parent
      wheel.position = [driver.position[0] + dx, driver.position[1] + dy, driver.position[2]]
      const ratio = driver.teeth / n
      const phase = angle + 180 + ratio * (angle - driver.rotation[2]) - 180 / n
      const start = phase - (Math.floor((phase * n) / 360) * 360) / n
      wheel.rotation = [0, 0, start]
      wheel.keys = driver.keys
        ?.filter((k) => k.rotation)
        .map((k) => ({
          at: k.at,
          ease: k.ease,
          rotation: [0, 0, start - ratio * (k.rotation![2] - driver.rotation[2])],
        }))
    }
    wheels.set(o.id, wheel)
    return wheel
  })
}

// Standard external spur pair with a 25 degree pressure angle, full-depth
// addendum, 0.25 module clearance and a radial root relief. This is an
// educational profile, not a cutter specification. Normalize OD to one.
export function toothOutline(n: number): [number, number][] {
  const pressure = (25 * Math.PI) / 180,
    r = n / 2,
    base = r * Math.cos(pressure)
  const root = r - 1.25,
    tip = r + 1,
    lo = Math.max(base, root)
  const involute = (a: number) => Math.tan(a) - a
  const half = (rho: number) => Math.PI / (2 * n) + involute(pressure) - involute(Math.acos(base / rho))
  const flank = Array.from({ length: 11 }, (_, i) => {
    const radius = lo + ((tip - lo) * i) / 10
    return { radius, angle: half(radius) }
  })
  const shape: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const origin = (i * 2 * Math.PI) / n
    const add = (rho: number, theta: number) =>
      shape.push([
        (0.5 * rho * Math.cos(origin + theta)) / tip,
        (0.5 * rho * Math.sin(origin + theta)) / tip,
      ])
    const foot = half(lo)
    add(root, -Math.PI / n)
    if (root < lo) add(root, -foot - 0.01 / n)
    for (const p of flank) add(p.radius, -p.angle)
    add(tip, 0)
    for (const p of flank.slice().reverse()) add(p.radius, p.angle)
    if (root < lo) add(root, foot + 0.01 / n)
  }
  return shape
}
