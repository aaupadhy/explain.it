import { execFile } from 'node:child_process'
import { access, writeFile } from 'node:fs/promises'
import { constants, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import type { Palette, Visual } from '../shared/schema.ts'
import { dataRoot, digest, cached, save } from './files.ts'
import { drawingFrame } from './framing.ts'
import { ticks } from './graphs.ts'
import { palettes } from './paint.ts'
import { probe } from './ffmpeg.ts'
import { videoFrames } from './assets.ts'

const run = promisify(execFile)
const script = fileURLToPath(new URL('./manim/scene.py', import.meta.url))
export const manimVersion = digest(
  'manim-3',
  readFileSync(script),
  readFileSync(new URL('./manim/requirements.txt', import.meta.url)),
)
const binary = () =>
  process.env.MANIMGL_BIN
    ? resolve(process.env.MANIMGL_BIN)
    : fileURLToPath(new URL('../.local/manim/bin/manimgl', import.meta.url))
export const manimConfigured = () => existsSync(binary())
export async function hasManim() {
  try {
    await access(binary(), constants.X_OK)
    return true
  } catch {
    return false
  }
}
export const wantsManim = (v: Visual) => 'engine' in v && v.engine === 'manim'

export async function* manimFrames(
  visual: Visual,
  palette: Palette,
  width: number,
  fps: number,
  count: number,
  active: number,
  signal?: AbortSignal,
) {
  if (!(await hasManim()))
    throw new Error('ManimGL is missing. Run npm run setup:manim or choose the built-in renderer.')
  const colors = palettes[palette]
  const doc = {
    visual,
    colors,
    view: visual.kind === 'drawing' ? drawingFrame(visual) : undefined,
    seconds: count / fps,
    active,
    xTicks: visual.kind === 'plot' ? ticks(visual.x) : [],
    yTicks: visual.kind === 'plot' ? ticks(visual.y) : [],
  }
  const height = (width * 9) / 16
  const root = join(
    dataRoot(),
    'manim',
    digest(manimVersion, String(width), String(fps), JSON.stringify(doc)),
  )
  await cached(root, async (dir) => {
    await save(join(dir, 'cue.json'), doc)
    await writeFile(join(dir, 'custom_config.yml'), 'camera:\n  fps: ' + fps + '\n')
    try {
      const { PATH, HOME, SystemRoot, TMPDIR, DISPLAY, XAUTHORITY } = process.env
      await run(
        binary(),
        [
          script,
          'Storyboard',
          '-w',
          '-q',
          '-r',
          width + 'x' + height,
          '--video_dir',
          dir,
          '--file_name',
          'output',
          '-c',
          colors.bg,
        ],
        {
          cwd: dir,
          signal,
          timeout: 300000,
          maxBuffer: 1024 * 1024,
          env: { PATH, HOME, SystemRoot, TMPDIR, DISPLAY, XAUTHORITY, PYTHONDONTWRITEBYTECODE: '1' },
        },
      )
    } catch (error) {
      signal?.throwIfAborted()
      const msg = String((error as { stderr?: string }).stderr ?? '')
        .trim()
        .split('\n')
        .at(-1)
      throw new Error('ManimGL could not draw this scene. Check the local OpenGL setup. ' + (msg ?? ''))
    }
    const { streams } = await probe(join(dir, 'output.mp4'), signal)
    if (Math.abs(Number(streams[0]?.nb_frames) - count) > 1)
      throw new Error('ManimGL returned the wrong number of frames')
    return { width, height, count }
  })
  yield* videoFrames(join(root, 'output.mp4'), width, height, fps, count, signal)
}
