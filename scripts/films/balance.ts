import { BlenderShot, type Element3D } from '../../shared/blender.ts'
import { save } from '../../engine/files.ts'

type XYZ = [number, number, number]
type Track = NonNullable<Element3D['keys']>
type Action = 'approach' | 'release' | 'measure' | 'equilibrium' | 'extend' | 'lift'
const degrees = 180 / Math.PI
const limit = 15
const pitch = 0.365
const rail = 0.14
const pin = 0.1
const stop = 4.26
const stopZ = -(stop * Math.tan(limit / degrees) + (pin + rail) / Math.cos(limit / degrees))
const steel = '#a4b5bc',
  brass = '#db9c46',
  dark = '#284051',
  wood = '#b5773f'

// A level beam, released from rest. The bare beam is symmetric. Three
// identical collars have combined center -1. The fourth is at +arm.
// Scale time so that the viewer can see the turn. A padded stop catches
// the beam at 15 degrees. Do not continue the trajectory through the table.
export function releaseKeys(arm: number, release: number, catchAt: number): Track {
  const x = [-1 - pitch, -1, -1 + pitch, arm]
  const moment = x.reduce((a, b) => a + b, 0)
  if (Math.abs(moment) < 1e-8) return [{ at: 0, rotation: [0, 0, 0] }]
  const inertia = x.reduce((a, b) => a + b * b, 0) + (0.18 * 9.1 ** 2) / 12
  const gain = (9.81 * moment) / inertia
  const trajectory = [0]
  const dt = 0.001
  let speed = 0
  let angle = 0
  while (Math.abs(angle) < limit / degrees) {
    // Velocity Verlet for I θ'' = g Σ mᵢxᵢ cos θ, until first contact.
    speed += (gain * Math.cos(angle) * dt) / 2
    angle += speed * dt
    speed += (gain * Math.cos(angle) * dt) / 2
    trajectory.push(angle * degrees)
  }
  return Array.from({ length: 18 }, (_, i) => {
    const t = i / 17
    const value =
      i === 17 ? Math.sign(moment) * limit : trajectory[Math.round(t * (trajectory.length - 1))]
    return { at: release + (catchAt - release) * t, rotation: [0, value, 0], ease: 'linear' }
  })
}
export function balance(action: Action) {
  const parts: Element3D[] = []
  const add = (o: Element3D) => parts.push(o)
  const block = (id: string, position: XYZ, size: XYZ, color: string, extra: Partial<Element3D> = {}) =>
    add({ id, position, size, color, kind: 'box', finish: 'steel', bevel: 0.018, ...extra })
  const pinAt = (
    id: string,
    position: XYZ,
    r: number,
    length: number,
    color: string,
    extra: Partial<Element3D> = {},
  ) =>
    block(id, position, [2 * r, 2 * r, length], color, {
      kind: 'cylinder',
      rotation: [90, 0, 0],
      bevel: 0.012,
      ...extra,
    })
  const group = (id: string, keys?: Track) => add({ id, kind: 'group', keys })
  const foot = -2.04
  // Low enamel base with non-slip feet and a bearing on each cheek.
  block('sole', [0, 0, foot + 0.058], [9.48, 1.12, 0.116], dark, { bevel: 0.05 })
  block('base', [0, 0, foot + 0.184], [9.36, 1.08, 0.16], wood, { finish: 'wood', bevel: 0.047 })
  block('inlay', [0, -0.543, foot + 0.167], [9.24, 0.012, 0.029], brass, {
    finish: 'brass',
    bevel: 0.004,
  })
  block('plinth', [0, 0, foot + 0.315], [1.72, 1.02, 0.112], dark, { bevel: 0.044 })
  for (const side of [-1, 1]) {
    const id = side === -1 ? 'l' : 'r'
    const x = side * stop
    block('saddle-' + id, [x, 0, (foot + 0.26 + stopZ) / 2], [0.32, 0.62, stopZ - foot - 0.26], dark, {
      bevel: 0.039,
    })
    pinAt('stop-' + id, [x, 0, stopZ], pin, 0.72, '#586b76', { finish: 'matte' })
    pinAt('cap-' + id, [x, -0.372, stopZ], 0.046, 0.02, brass, { finish: 'brass' })
    for (const face of [-1, 1]) {
      const y = face * 0.36
      const span = 1.73
      const dx = 0.56
      block(
        'brace-' + id + (face < 0 ? '-near' : '-far'),
        [(side * dx) / 2, y, -span / 2],
        [0.167, 0.12, Math.hypot(dx, span)],
        dark,
        { rotation: [0, -side * Math.atan(dx / span) * degrees, 0], bevel: 0.031 },
      )
    }
  }
  pinAt('bearing', [0, 0, 0], 0.252, 0.89, dark)
  pinAt('rim', [0, -0.46, 0], 0.195, 0.065, brass, { finish: 'brass' })
  pinAt('axle', [0, -0.5, 0], 0.119, 0.065, steel)
  pinAt('hub', [0, -0.535, 0], 0.075, 0.014, dark)
  block('slot', [0, -0.548, 0], [0.095, 0.015, 0.021], brass, { finish: 'brass', bevel: 0.003 })
  const tilt: Track | undefined =
    action === 'release'
      ? releaseKeys(1, 0.3, 0.75)
      : action === 'lift'
        ? releaseKeys(4, 0.24, 0.68)
        : action === 'measure'
          ? [
              { at: 0, rotation: [0, 0, 0] },
              { at: 0.22, rotation: [0, 0, 0] },
              { at: 0.77, rotation: [0, 15, 0] },
            ]
          : undefined
  group('pivot', tilt)
  const parent = 'pivot'
  block('beam', [0, 0, 0], [9.1, 0.41, 2 * rail], wood, { finish: 'wood', parent, bevel: 0.027 })
  block('keyway', [0, -0.208, 0], [8.94, 0.016, 0.052], dark, { parent, bevel: 0.005 })
  block('guide', [0, -0.217, 0.004], [8.93, 0.006, 0.012], steel, { parent, bevel: 0.003 })
  for (const side of [-1, 1]) {
    const name = side === -1 ? 'blue' : 'amber'
    for (let i = 1; i <= 17; i++) {
      const full = i % 4 === 0
      block(
        'mark-' + name + '-' + i,
        [(side * i) / 4, -0.211, 0.09],
        [full ? 0.041 : 0.017, 0.015, full ? 0.093 : 0.048],
        full ? '#fff4c8' : dark,
        { parent, finish: full ? 'ceramic' : 'matte', bevel: 0.003 },
      )
    }
    block('end-' + name, [side * 4.486, 0, 0], [0.13, 0.432, 0.305], brass, {
      finish: 'brass',
      parent,
      bevel: 0.019,
    })
  }
  function weight(id: string, x: number, color: string, keys?: Track) {
    const mount = id + '-mount'
    add({ id: mount, parent, kind: 'group', position: [x, 0, 0], keys })
    block(id, [0, 0, 0], [0.331, 0.592, 0.7], color, { parent: mount, finish: 'ceramic', bevel: 0.047 })
    pinAt(id + '-rim', [0, -0.3, 0], 0.11, 0.041, brass, { parent: mount, finish: 'brass' })
    pinAt(id + '-screw', [0, -0.329, 0], 0.066, 0.032, dark, { parent: mount, bevel: 0.007 })
    block(id + '-slot', [0, -0.348, 0], [0.089, 0.012, 0.022], steel, {
      parent: mount,
      bevel: 0.003,
      rotation: [0, -35, 0],
    })
  }
  for (let i = -1; i <= 1; i++) weight('load' + (i + 1), -1 + pitch * i, '#409fd4')
  const arm =
    action === 'approach' || action === 'release' || action === 'equilibrium'
      ? 1
      : action === 'lift'
        ? 4
        : 3
  const to = action === 'equilibrium' ? 3 : action === 'extend' ? 4 : arm
  weight(
    'slider',
    arm,
    '#ee7726',
    to === arm
      ? undefined
      : [
          { at: 0.1, position: [arm, 0, 0] },
          { at: 0.68, position: [to, 0, 0] },
        ],
  )
  const front = { at: 0, target: [0, 0, -0.18] as XYZ, yaw: 0, pitch: 0, width: 11.5 }
  return BlenderShot.parse({
    scene: 'objects',
    lighting: 'studio',
    lens: 110,
    floor: foot,
    duration: action === 'approach' ? 7 : action === 'measure' ? 8 : 6,
    camera:
      action === 'approach'
        ? [
            { ...front, yaw: -32, pitch: 18, width: 12.25 },
            { ...front, at: 0.95 },
          ]
        : [front],
    objects: parts,
  })
}
for (const action of ['approach', 'release', 'measure', 'equilibrium', 'extend', 'lift'] as const) {
  await save('examples/shots/balance-' + action + '.json', balance(action))
}
