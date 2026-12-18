import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { digest, json } from '../../engine/files.ts'
import { assetSource, importAsset } from '../../engine/assets.ts'
import { previewBlender, renderBlender } from '../../engine/blender.ts'
import { BlenderShot } from '../../shared/blender.ts'
import type { Beat, Course } from '../../shared/schema.ts'

export const sketch = process.argv.includes('--sketch')
const media = 'examples/media'
type Framing = { left?: number; top?: number; width?: number; stillAt?: number }

// Give a film its editable shot descriptions and its actual footage. A second
// build can reuse distributed footage, even on a machine without Blender.
export function plates(course: Course) {
  const rendered = new Map<string, string>()
  const key = (shot: BlenderShot, stillAt?: number) => JSON.stringify([shot, stillAt])
  for (const b of course.lessons.flatMap((l) => l.sections.flatMap((s) => s.beats))) {
    if (b.spatial?.state === 'baked' && b.visual.kind === 'motion' && b.visual.plate)
      rendered.set(key(b.spatial.shot, b.spatial.stillAt), b.visual.plate.asset)
  }
  async function footage(name: string, shot: BlenderShot, stillAt?: number) {
    const k = key(shot, stillAt)
    const issued = rendered.get(k)
    if (issued && existsSync(join(media, issued))) return issued
    const master = join('.local/showcase', name + (stillAt === undefined ? '.mp4' : '.jpg'))
    if (sketch && !existsSync(master)) return
    const asset = existsSync(master)
      ? await importAsset(await readFile(master))
      : stillAt === undefined
        ? await renderBlender(shot, 'hd')
        : await importAsset((await previewBlender(shot, [stillAt], { stillQuality: 'full' }))[0])
    if (!sketch) {
      const original = await readFile(await assetSource(asset.id))
      if (digest('media-1', original) !== asset.id) throw new Error('Invalid asset')
      await mkdir(media, { recursive: true })
      await writeFile(join(media, asset.id), original)
    }
    rendered.set(k, asset.id)
    return asset.id
  }
  return async (beat: Beat, name: string, why: string, framing: Framing = {}) => {
    if (beat.visual.kind !== 'motion') throw new Error('Expected an overlay program')
    const { stillAt, ...placement } = framing
    const shot = BlenderShot.parse(await json('examples/shots/' + name + '.json'))
    const asset = await footage(name, shot, stillAt)
    if (!asset) return
    beat.visual.plate = { asset, ...placement }
    beat.spatial = { shot, why, state: 'baked', overlay: true, stillAt }
  }
}
