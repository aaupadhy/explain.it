import { BlenderShot, type Element3D } from '../../shared/blender.ts'
import { save } from '../../engine/files.ts'

// An illustrative biconcave disc. The surface is a continuous surface of
// revolution, fully 3D. Its dimensions and movement are not a simulation.
const profile: [number, number][] = []
for (let i = 0; i <= 36; i++) {
  const theta = (Math.PI * i) / 36,
    r = Math.max(0.003, Math.sin(theta))
  profile.push([r, -Math.cos(theta) * (0.084 + 0.853 * r * r - 0.437 * r ** 4)])
}
const parts: Element3D[] = []
function cell(
  id: string,
  x: number,
  y: number,
  z: number,
  travel: number,
  tilt: number,
  turn: number,
  roll: number,
) {
  const focus = id === 'traveler'
  const cell: Element3D = {
    id,
    kind: 'lathe',
    profile,
    finish: 'tissue',
    color: focus ? '#b61528' : '#780d19',
    position: [x, y, z],
    rotation: [tilt, turn, roll],
    keys: [
      {
        at: 1,
        position: [x + travel, y, z + (focus ? 0.03 : -0.22)],
        rotation: [tilt + (focus ? -54 : 23), turn + 17, roll + (focus ? -26 : 18)],
        ease: focus ? 'smooth' : 'linear',
      },
    ],
  }
  parts.push(cell)
}
cell('traveler', -0.35, 0, -0.04, 0.61, 51, -15, 16)
cell('near-left', -3.55, -1.8, 0.7, 1.48, 26, 44, 19)
cell('near-right', 1.98, -1.72, -1.25, 1.9, 44, -33, -36)
cell('next', -3.28, 0.85, 0.13, 1.08, 74, 32, 6)
cell('last', 2.16, 0.97, 0.9, 1.22, 26, 45, -34)
cell('bottom', -1.42, 1.82, -1.6, 1.42, 81, -9, -27)
cell('above', -0.8, 2.52, 1.92, 1.3, 29, 37, 53)
cell('far-edge', -2.5, 3.42, 1.6, 1.32, 59, 20, 24)
cell('center', 0.2, 4.14, 0.15, 1.33, 34, 66, -38)
cell('far', -1.95, 4.0, -0.52, 1.63, 46, 49, 52)
cell('corner', 2.36, 3.2, -0.86, 1.63, 61, 13, 66)
cell('near-top', 1.4, -1.75, 1.77, 1.13, 27, 19, 23)
const shot = BlenderShot.parse({
  scene: 'objects',
  duration: 8,
  objects: parts,
  lighting: 'micro',
  background: 'plasma',
  lens: 90,
  aperture: 0.22,
  camera: [
    { at: 0, yaw: -4, pitch: 10, width: 5.25, target: [-0.26, 0, 0] },
    { at: 1, yaw: 7, pitch: -2, width: 4.74, target: [0.22, 0, 0] },
  ],
})
await save('examples/shots/cell.json', shot)
