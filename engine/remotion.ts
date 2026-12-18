import { execFile } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { assetFile, getAsset, videoFrames } from './assets.ts'
import { probe } from './ffmpeg.ts'
import { cached, digest, dataRoot, save } from './files.ts'
import type { Visual, Palette } from '../shared/schema.ts'
const run = promisify(execFile)
const script = fileURLToPath(new URL('../plugins/remotion/render.mjs', import.meta.url))
const folder = dirname(script)
export const hasRemotion = () =>
  existsSync(join(folder, 'node_modules/@remotion/renderer/package.json'))
export const remotionVersion = digest(
  ...['render.mjs', 'scene.tsx', 'package-lock.json'].map((file) => readFileSync(join(folder, file))),
)
export type Still = Extract<Visual, { kind: 'media' }>
export async function composeStills(
  slides: Still[],
  palette: Palette,
  width: number,
  fps: number,
  frames: number,
  signal?: AbortSignal,
) {
  if (!hasRemotion())
    throw new Error(
      'Run npm run setup:remotion after checking its license, or choose built-in composition.',
    )
  if (!slides.length || slides.length > 4) throw new Error('Use one to four stills.')
  const sources = await Promise.all(
    slides.map(async (v) => {
      const asset = await getAsset(v.asset)
      if (asset.kind !== 'image') throw new Error('The Remotion composition requires still images.')
      return {
        file: assetFile(asset),
        focus: v.focus,
        label: slides.length > 1 ? v.headline : undefined,
      }
    }),
  )
  const { headline, note } = slides[0]
  const doc = { width, height: (width * 9) / 16, fps, frames, headline, note, palette, slides: sources }
  const root = join(dataRoot(), 'compositions', digest(remotionVersion, JSON.stringify(doc)))
  const out = 'scene.mp4'
  await cached(root, async (dir) => {
    const input = join(dir, 'input.json'),
      path = join(dir, out)
    await save(input, doc)
    const { PATH, HOME, SystemRoot, TMPDIR, LANG, DISPLAY, USERPROFILE } = process.env
    try {
      await run(process.execPath, [script, input, path], {
        env: { PATH, HOME, SystemRoot, TMPDIR, LANG, DISPLAY, USERPROFILE },
        cwd: folder,
        timeout: 600000,
        signal,
        maxBuffer: 2048000,
      })
    } catch {
      signal?.throwIfAborted()
      throw new Error(
        'Remotion composition failed. Verify the plugin and headless browser, or switch to the built-in compositor.',
      )
    }
    const video = (await probe(path, signal)).streams.find((s) => s.codec_type === 'video')
    if (video?.width !== width || Number(video.nb_frames) !== frames)
      throw new Error('Unexpected Remotion video dimensions or timing.')
    return { width, frames, fps }
  })
  return join(root, out)
}
export async function* remotionFrames(
  v: Still,
  palette: Palette,
  width: number,
  fps: number,
  frames: number,
  signal?: AbortSignal,
) {
  const path = await composeStills([v], palette, width, fps, frames, signal)
  yield* videoFrames(path, width, (width * 9) / 16, fps, frames, signal)
}
