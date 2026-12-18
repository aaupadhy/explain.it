import { BlenderShot, type Element3D } from '../../shared/blender.ts'
import { save } from '../../engine/files.ts'

type Vector = [number, number, number]
type Motion = NonNullable<Element3D['keys']>
const metal = '#b0bac9',
  gold = '#f3b854',
  shell = '#d4dfdd',
  edge = '#254155'
const turn = (frames: [number, number][]): Motion =>
  frames.map(([at, tilt]) => ({ at, rotation: [0, tilt, 0] }))
const raise = (frames: [number, number][]): Motion =>
  frames.map(([at, z]) => ({ at, position: [0, 0, z] }))

export function pump(action: 'look' | 'fill' | 'seal' | 'empty') {
  const parts: Element3D[] = []
  const build = (o: Element3D) => parts.push(o)
  const solid = (
    id: string,
    position: Vector,
    size: Vector,
    color: string,
    extra: Partial<Element3D> = {},
  ) => build({ id, kind: 'box', position, size, color, bevel: 0.04, ...extra })
  const pin = (
    id: string,
    position: Vector,
    diameter: number,
    length: number,
    color: string,
    extra: Partial<Element3D> = {},
  ) =>
    solid(id, position, [diameter, diameter, length], color, {
      kind: 'cylinder',
      rotation: [90, 0, 0],
      finish: 'steel',
      bevel: 0.012,
      ...extra,
    })
  solid('back', [0, 0.47, -0.37], [8.56, 0.17, 1.46], edge)
  solid('back-chamber', [0, 0.47, 0.87], [2.65, 0.17, 1.02], edge)
  solid('sole', [0, 0, -0.99], [8.58, 1.1, 0.29], shell)
  solid('trim', [0, -0.57, -0.975], [8.35, 0.047, 0.073], gold, { finish: 'brass', bevel: 0.015 })
  for (const side of [-1, 1]) {
    const suffix = side < 0 ? 'left' : 'right'
    solid('roof-' + suffix, [2.825 * side, 0, 0.265], [2.92, 1.1, 0.29], shell)
    solid('clamp-' + suffix, [4.08 * side, 0, 0.265], [0.23, 1.17, 0.4], metal, { finish: 'steel' })
    solid('foot-' + suffix, [4.08 * side, 0, -0.99], [0.23, 1.17, 0.4], metal, { finish: 'steel' })
    solid('rail-' + suffix, [1.455 * side, 0, 0.865], [0.2, 1.1, 1.1], metal, { finish: 'steel' })
    solid('cap-' + suffix, [1.455 * side, 0, 1.427], [0.28, 1.17, 0.088], edge, { bevel: 0.02 })
    for (const i of [0, 1, 2]) {
      for (const j of [-1, 1]) {
        const key = suffix + '-' + i + '-' + (j < 0 ? 'a' : 'b')
        pin(
          'screw-' + key,
          [side * (1.79 + i * 0.97), -0.562, j === -1 ? -0.97 : 0.27],
          0.096,
          0.045,
          edge,
        )
      }
    }
  }
  const high = 1.22,
    low = 0.37
  const lift =
    action === 'fill'
      ? raise([
          [0, low],
          [0.24, low],
          [0.86, high],
        ])
      : action === 'empty'
        ? raise([
            [0, high],
            [0.42, high],
            [0.88, low],
          ])
        : undefined
  build({ kind: 'group', id: 'piston', position: [0, 0, action === 'look' ? low : high], keys: lift })
  solid('plunger', [0, 0, 0], [2.66, 1.025, 0.21], metal, { finish: 'steel', parent: 'piston' })
  solid('seal', [0, 0, -0.14], [2.68, 1.045, 0.1], gold, {
    finish: 'brass',
    bevel: 0.02,
    parent: 'piston',
  })
  solid('socket', [0, 0, 0.17], [0.72, 0.72, 0.18], metal, { finish: 'steel', parent: 'piston' })
  solid('stem', [0, 0, 0.67], [0.31, 0.31, 1.03], metal, {
    kind: 'cylinder',
    finish: 'steel',
    parent: 'piston',
  })
  solid('knob', [0, 0, 1.17], [1.15, 0.72, 0.18], '#de6a38', { parent: 'piston', bevel: 0.073 })
  function gate(id: string, x: number, keys: Motion) {
    build({ kind: 'group', id, position: [x, 0, 0.116], keys })
    // An inlet and outlet with identical stops. At rest the bottom seal
    // meets the sill. Rotation about -Y moves the lower edge to the right.
    solid(id + '-leaf', [0, 0, -0.463], [0.105, 0.89, 0.915], gold, {
      finish: 'brass',
      bevel: 0.025,
      parent: id,
    })
    solid(id + '-tip', [0, 0, -0.915], [0.135, 0.925, 0.08], edge, { bevel: 0.018, parent: id })
    solid(id + '-bar', [0, -0.485, -0.455], [0.084, 0.054, 0.895], '#ffbe50', {
      finish: 'light',
      bevel: 0.02,
      parent: id,
    })
    pin(id + '-axle', [x, 0, 0.116], 0.207, 1.21, metal)
    pin(id + '-hub', [x, -0.626, 0.116], 0.121, 0.057, gold, { finish: 'brass' })
    solid(id + '-stop', [x - 0.148, 0, -0.748], [0.153, 0.89, 0.188], metal, {
      finish: 'steel',
      bevel: 0.025,
    })
  }
  const open = -69
  gate(
    'inlet',
    -1.34,
    action === 'fill'
      ? turn([
          [0, 0],
          [0.18, 0],
          [0.32, open],
        ])
      : action === 'seal'
        ? turn([
            [0, open],
            [0.32, open],
            [0.45, 0],
          ])
        : turn([[0, 0]]),
  )
  gate(
    'outlet',
    1.34,
    action === 'empty'
      ? turn([
          [0, 0],
          [0.26, 0],
          [0.4, open],
          [0.84, open],
          [0.96, 0],
        ])
      : turn([[0, 0]]),
  )
  const bead = (id: string, positions: [number, number, number][]) =>
    build({
      id,
      kind: 'sphere',
      size: [0.18, 0.18, 0.18],
      finish: 'ceramic',
      color: '#60def9',
      keys: positions.map(([at, x, z]) => ({ at, position: [x, -0.11, z] })),
    })
  if (action === 'fill' || action === 'empty') {
    const filling = action === 'fill'
    for (let i = 0; i < 4; i++) {
      const left = -2.22 - i * 0.53
      const center = 0.93 - i * 0.35
      const right = 3.84 - i * 0.5
      const lift = -0.29 + i * 0.185
      if (filling)
        bead('drop-' + i, [
          [0, left, -0.47],
          [0.28, left, -0.47],
          [0.718, center, -0.47],
          [0.88, center, lift],
        ])
      else
        bead('drop-' + i, [
          [0, center, lift],
          [0.28, center, lift],
          [0.42, center, -0.47],
          [0.85, right, -0.47],
        ])
    }
  } else {
    for (let i = 0; i < 4; i++)
      bead('drop-' + i, [
        [
          0,
          action === 'seal' ? 0.93 - i * 0.35 : -2.22 - i * 0.53,
          action === 'seal' ? -0.29 + i * 0.185 : -0.47,
        ],
      ])
  }
  const camera = { at: 0, yaw: 0, pitch: 5, target: [0, 0.05, 0.39] as Vector, width: 10.2 }
  return BlenderShot.parse({
    scene: 'objects',
    duration: action === 'look' ? 5 : 8,
    lighting: 'studio',
    lens: 95,
    camera:
      action === 'look'
        ? [
            { ...camera, yaw: -21, pitch: 16, width: 11.2 },
            { ...camera, at: 1 },
          ]
        : [camera],
    objects: parts,
  })
}

for (const stage of ['look', 'fill', 'seal', 'empty'] as const)
  await save('examples/shots/pump-' + stage + '.json', pump(stage))
