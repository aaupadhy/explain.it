// Models are registered explicitly by the local operator. Neither a shared
// course nor an agent can add files or direct Blender to an arbitrary path.
import { Logger, NodeIO, getBounds } from '@gltf-transform/core'
import { mkdir, readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { type BlenderShot, MeshId, type RegisteredMesh } from '../shared/blender.ts'
import { atomic, dataRoot, digest, hasCode, json, save } from './files.ts'

const library = () => join(dataRoot(), 'models')
const manifest = z.strictObject({
  id: MeshId,
  title: z.string().trim().min(1).max(90),
  credit: z.string().trim().min(1).max(700),
  dimensions: z.tuple([z.number(), z.number(), z.number()]),
  triangles: z.number().int().positive(),
})
const materials = new Set([
  'KHR_materials_clearcoat',
  'KHR_materials_emissive_strength',
  'KHR_materials_ior',
  'KHR_materials_sheen',
  'KHR_materials_specular',
  'KHR_materials_transmission',
  'KHR_materials_unlit',
  'KHR_materials_volume',
  'KHR_texture_transform',
])
const maxBytes = 64 * 1024 * 1024
const hash = (bytes: Uint8Array) => digest('local-glb-v1', bytes)
const label = (id: string) => join(library(), MeshId.parse(id) + '.json')

export async function inspectMesh(bytes: Uint8Array) {
  if (bytes.length > maxBytes) throw new Error('Use a GLB up to 64 MiB.')
  const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.SILENT))
  const { json: info } = await io.binaryToJSON(bytes)
  const buffers = info.buffers ?? []
  if (
    info.asset.version !== '2.0' ||
    buffers.length !== 1 ||
    buffers[0].uri !== undefined ||
    buffers[0].byteLength > bytes.length ||
    info.images?.some(
      (i) =>
        i.uri !== undefined ||
        i.bufferView === undefined ||
        !['image/png', 'image/jpeg'].includes(i.mimeType ?? ''),
    )
  ) {
    throw new Error('Use a self-contained GLB 2.0 with embedded PNG or JPEG textures.')
  }
  if (
    info.skins?.length ||
    info.animations?.length ||
    info.cameras?.length ||
    info.extensionsUsed?.some((x) => !materials.has(x)) ||
    info.meshes?.some((m) => m.primitives.some((p) => p.targets?.length || (p.mode ?? 4) !== 4))
  ) {
    throw new Error(
      'Export static triangle meshes with standard materials. Remove skinning, animation, cameras, unsupported extensions and geometry compression.',
    )
  }
  if (
    info.scenes?.length !== 1 ||
    !info.meshes?.length ||
    !info.nodes?.length ||
    info.nodes.length > 1500 ||
    (info.images?.length ?? 0) > 40 ||
    info.accessors?.some((a) => a.sparse || a.count > 4500000)
  ) {
    throw new Error('Use one scene with up to 1,500 nodes, 40 textures, and ordinary dense accessors.')
  }
  // Protect both traversal and native import from cycles and exponential instancing.
  const seen = new Set<number>()
  let triangles = 0
  function visit(id: number, depth: number) {
    const node = info.nodes?.[id]
    if (!node || seen.has(id) || depth > 64) throw new Error('Invalid model hierarchy.')
    seen.add(id)
    if (node.mesh !== undefined) {
      const mesh = info.meshes?.[node.mesh]
      if (!mesh) throw new Error('Missing model geometry.')
      for (const p of mesh.primitives) {
        const count = info.accessors?.[p.indices ?? p.attributes.POSITION]?.count
        if (!count || count % 3) throw new Error('Invalid triangle count.')
        triangles += count / 3
      }
    }
    for (const child of node.children ?? []) visit(child, depth + 1)
  }
  for (const node of info.scenes[0].nodes ?? []) visit(node, 0)
  if (!triangles || triangles > 1500000 || seen.size !== info.nodes.length)
    throw new Error('Include only nodes in the scene and at most 1.5 million triangles.')
  const root = (await io.readBinary(bytes)).getRoot()
  const { min, max } = getBounds(root.listScenes()[0])
  const span = max.map((n, i) => n - min[i])
  if (!span.every((x) => x >= 0 && Number.isFinite(x)) || Math.max(...span) < 1e-9)
    throw new Error('Model is empty or has invalid coordinates.')
  // glTF is Y-up. Blender uses Z-up. One object at scale 1 has max span 2.
  const [x, y, z] = span.map((s) => Math.round((s * 20000) / Math.max(...span)) / 10000)
  return { id: hash(bytes), dimensions: [x, z, y] as [number, number, number], triangles }
}
export async function registerMesh(file: string, title: string, credit: string) {
  const item = await stat(file)
  if (!item.isFile() || item.size > maxBytes) throw new Error('Choose a local GLB file up to 64 MiB.')
  const bytes = await readFile(file)
  const entry = manifest.parse({ ...(await inspectMesh(bytes)), title, credit })
  await mkdir(library(), { recursive: true, mode: 0o700 })
  await atomic(join(library(), entry.id + '.glb'), bytes)
  await save(label(entry.id), entry)
  return entry
}
export async function registeredMeshes(): Promise<RegisteredMesh[]> {
  const files = await readdir(library()).catch((e) => {
    if (hasCode(e, 'ENOENT')) return []
    throw e
  })
  return Promise.all(
    files
      .filter((f) => f.endsWith('.json') && MeshId.safeParse(f.slice(0, -5)).success)
      .sort()
      .map(async (file) => manifest.parse(await json(join(library(), file)))),
  )
}
export async function meshInputs(shot: BlenderShot) {
  const ids = Array.from(new Set(shot.objects?.flatMap((o) => (o.mesh ? [o.mesh] : [])) ?? []))
  const items = await Promise.all(
    ids.map(async (id) => {
      try {
        const item = manifest.parse(await json(label(id)))
        const data = await readFile(join(library(), MeshId.parse(id) + '.glb'))
        if (item.id !== id || hash(data) !== id)
          throw new Error('Registered model changed on disk. Register it again.')
        return { item, data }
      } catch (e) {
        if (hasCode(e, 'ENOENT'))
          throw new Error(
            'This shot uses local model ' +
              id +
              '. Register the original GLB on this machine to edit its geometry. Existing footage remains playable.',
          )
        throw e
      }
    }),
  )
  let total = 0
  for (const o of shot.objects ?? [])
    if (o.mesh) total += items.find((m) => m.item.id === o.mesh)!.item.triangles
  if (total > 2400000) throw new Error('This shot exceeds 2.4 million imported triangles.')
  return items
}
export function meshAttributions(models: RegisteredMesh[]) {
  return models.map((m) => m.title + ' · ' + m.credit)
}
