import { type Course, type Beat } from '../shared/schema.ts'
import { type RenderOptions, takeFor, qualities } from './render.ts'
import { importAsset } from './assets.ts'
import { renderBlender, hasBlender, previewBlender } from './blender.ts'
import { rate } from './ffmpeg.ts'
import { meshAttributions, meshInputs } from './mesh-library.ts'
import { preflight } from './preflight.ts'
import { recordPassages } from './passage.ts'

export const hasPlan = (b: Beat) => b.spatial?.state === 'planned'

// Turn expensive 3D work into ordinary content-addressed footage before
// calculating movie keys. Keep the shot editable alongside the finished film.
export async function bakeSpatial(source: Course, opt: RenderOptions) {
  const planned = source.lessons.flatMap((l) => l.sections.flatMap((s) => s.beats)).filter(hasPlan)
  if (!planned.length) return source
  if (!hasBlender())
    throw new Error('Run npm run setup:blender or remove the pending Blender shot before rendering.')
  await preflight(source, opt.signal)
  const course = structuredClone(source)
  let done = 0
  for (const l of course.lessons)
    for (const s of l.sections)
      for (const b of s.beats) {
        if (!b.spatial || b.spatial.state !== 'planned') continue
        if (b.footage)
          throw new Error('Choose either generated media or a 3D shot for ' + b.visual.headline)
        opt.signal?.throwIfAborted()
        const shot = b.spatial.shot
        const models = await meshInputs(shot)
        if (models.length) b.spatial.modelCredits = meshAttributions(models.map((m) => m.item))
        if (shot.duration === undefined && b.spatial.stillAt === undefined) {
          opt.report?.('Timing the camera to ' + b.visual.headline, done, planned.length)
          await recordPassages(s, course.voice, opt.signal, opt.speech)
          const { meta } = await takeFor(b, course.voice, opt.signal, opt.speech)
          const seconds = meta.samples / rate
          const fps = qualities[opt.quality].fps
          shot.duration = Math.max(1, Math.min(18, Math.ceil(seconds * fps) / fps))
        }
        const asset =
          b.spatial.stillAt !== undefined
            ? await importAsset(
                (
                  await previewBlender(shot, [b.spatial.stillAt], {
                    stillQuality: opt.quality,
                    signal: opt.signal,
                  })
                )[0],
                opt.signal,
              )
            : await renderBlender(shot, opt.quality, {
                signal: opt.signal,
                progress: (frame, total) => {
                  if (frame === 1 || frame === total || frame % 10 === 0)
                    opt.report?.(
                      'Blender · ' + b.visual.headline + ' · ' + frame + ' / ' + total,
                      done + frame / total,
                      planned.length,
                    )
                },
              })
        if (b.spatial.overlay && b.visual.kind === 'motion') {
          b.visual.plate = { ...b.visual.plate, asset: asset.id }
        } else
          b.visual = {
            kind: 'media',
            asset: asset.id,
            headline: b.visual.headline,
            fit: 'contain',
            clean: true,
            playback: 'fit',
          }
        b.spatial.state = 'baked'
        done++
      }
  return course
}
