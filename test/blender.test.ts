import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { BlenderShot } from '../shared/blender.ts'
import { coupleWheels, toothOutline } from '../shared/gears.ts'
import { inspectMesh, meshInputs, registerMesh, registeredMeshes } from '../engine/mesh-library.ts'
import { previewBlender, blenderProject } from '../engine/blender.ts'
import { Document, NodeIO } from '@gltf-transform/core'

const shot = BlenderShot.parse(
  JSON.parse(await readFile(new URL('../examples/shots/transmission.json', import.meta.url), 'utf8')),
)
test('reject duplicate nodes, bad references, dynamic geometry imports, bad parents, cuts and impossible meshing', () => {
  for (const extra of [
    { file: '/etc/passwd' },
    { script: 'bad' },
    { camera: [...shot.camera, ...shot.camera] },
    { objects: [{ kind: 'model', id: 'm', mesh: '../test.glb' }] },
    {
      objects: [
        { kind: 'group', id: 'rig', parent: 'x' },
        { kind: 'box', id: 'x' },
      ],
    },
    {
      objects: [
        { kind: 'box', id: 'x' },
        { kind: 'sphere', id: 'x' },
      ],
    },
    { cut: { axis: 'x', from: 1, to: 2, keep: 'above', parts: ['invisible'] } },
    { labels: [{ text: 'label', part: 'other', y: 0.3, side: 'right' }] },
    { objects: [{ kind: 'gear', id: 'x', teeth: 24, meshWith: 'missing' }] },
    {
      objects: [
        { kind: 'gear', id: 'x' },
        { kind: 'gear', id: 'y', meshWith: 'x', rotation: [0, 0, 45] },
      ],
    },
  ]) {
    assert.equal(BlenderShot.safeParse({ ...shot, ...extra }).success, false, JSON.stringify(extra))
  }
})
test('constrained gear centers, phase and rotations stay coupled across a reversal', () => {
  const [a, b] = coupleWheels([
    {
      kind: 'gear',
      id: 'first',
      module: 0.1,
      teeth: 12,
      keys: [
        { at: 0.5, rotation: [0, 0, -360] },
        { at: 1, rotation: [0, 0, 180] },
      ],
    },
    { kind: 'gear', id: 'second', meshWith: 'first', teeth: 24 },
  ])
  assert.equal(a.size?.[0].toFixed(1), '1.4')
  assert.equal(b.position?.[0].toFixed(1), '1.8')
  assert.deepEqual(
    b.keys?.map((k) => k.rotation?.[2]),
    [187.5, -82.5],
  )
  assert.equal(b.rotation?.[2], 7.5)
})
type P = [number, number]
function rotated(n: number, angle: number, offset: number) {
  const c = Math.cos(angle) * (n + 2),
    s = Math.sin(angle) * (n + 2)
  const points = toothOutline(n).map(([x, y]): P => [offset + c * x - s * y, s * x + c * y])
  return points
    .map((p, i) => [p, points[(i + 1) % points.length]])
    .filter(([a, b]) => Math.min(Math.abs(a[0]), Math.abs(b[0])) < 1.1)
}
function cross(a: P, b: P, c: P) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
function distance(a: P, b: P, c: P) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const t = Math.min(1, Math.max(0, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(c[0] - a[0] - t * dx, c[1] - a[1] - t * dy)
}
test('involute flanks approach within 0.003 modules without crossing over a complete tooth pitch', () => {
  for (const [m, n] of [
    [12, 24],
    [12, 12],
    [17, 63],
    [24, 25],
  ])
    for (let frame = 0; frame <= 24; frame++) {
      const angle = (frame * 2 * Math.PI) / (24 * m)
      const left = rotated(m, angle, -m / 2),
        right = rotated(n, Math.PI - (Math.PI + m * angle) / n, n / 2)
      let closest = Infinity
      for (const [a, b] of left)
        for (const [c, d] of right) {
          if (Math.abs(a[1] - c[1]) > 1.1) continue
          if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0)
            assert.fail('Teeth intersect')
          closest = Math.min(
            closest,
            distance(a, b, c),
            distance(c, d, a),
            distance(a, b, d),
            distance(c, d, b),
          )
        }
      assert.ok(closest < 0.003)
    }
})
async function triangle() {
  const doc = new Document()
  const pos = doc
    .createAccessor()
    .setType('VEC3')
    .setBuffer(doc.createBuffer())
    .setArray(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]))
  const mesh = doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION', pos))
  doc.createScene().addChild(doc.createNode().setMesh(mesh))
  return new NodeIO().writeBinary(doc)
}
test('register a self-contained GLB, load by digest, detect tampering and missing sources', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'explain-mesh-'))
  process.env.EXPLAIN_HOME = home
  t.after(async () => {
    delete process.env.EXPLAIN_HOME
    await rm(home, { recursive: true, force: true })
  })
  const path = join(home, 'triangle.glb')
  const bytes = await triangle()
  await writeFile(path, bytes)
  const m = await registerMesh(path, 'Triangle', 'Original test geometry')
  assert.deepEqual(await registeredMeshes(), [m])
  assert.equal(m.triangles, 1)
  assert.deepEqual(m.dimensions, [2, 0, 2])
  const use = BlenderShot.parse({ ...shot, objects: [{ id: 'local', kind: 'model', mesh: m.id }] })
  assert.equal((await meshInputs(use))[0].item.id, m.id)
  const target = join(home, 'models', m.id + '.glb')
  await writeFile(target, 'oops')
  await assert.rejects(meshInputs(use), /changed/)
  await rm(target)
  await assert.rejects(meshInputs(use), /Register/)
  await assert.rejects(inspectMesh(Buffer.from('not a model')))
})
test(
  'optional Blender integration emits real frames and an editable project',
  { skip: process.env.TEST_BLENDER !== '1' },
  async (t) => {
    const home = await mkdtemp(join(tmpdir(), 'explain-blender-'))
    process.env.EXPLAIN_HOME = home
    t.after(async () => {
      delete process.env.EXPLAIN_HOME
      await rm(home, { recursive: true, force: true })
    })
    const frames = await previewBlender(shot, [0, 1])
    assert.equal(frames.length, 2)
    assert.ok(frames[0].length > 1000)
    assert.notDeepEqual(frames[0], frames[1])
    const file = await blenderProject(shot, 'draft')
    assert.ok((await readFile(file)).length > 64000)
  },
)
