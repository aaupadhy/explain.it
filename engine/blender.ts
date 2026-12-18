import { createCanvas, loadImage } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { meshInputs, meshAttributions } from './mesh-library.ts'
import { coupleWheels, toothOutline } from '../shared/gears.ts'
import { BlenderShot } from '../shared/blender.ts'
import { cardiacAtlas, catalog, credits } from '../shared/catalog.ts'
import { cached, dataRoot, digest, json, save } from './files.ts'
import { alpha, disk, fit, line, paragraph, type Point } from './paint.ts'
import { ffmpeg, probe } from './ffmpeg.ts'
import { importAsset, maxBytes } from './assets.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const script = join(root, 'engine', 'blender', 'render.py')
const python = () =>
  process.env.BLENDER_PYTHON
    ? resolve(process.env.BLENDER_PYTHON)
    : join(
        root,
        '.local',
        'blender',
        process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
      )
export const hasBlender = () => existsSync(python())
const profiles = {
  preview: { width: 800, fps: 24, samples: 5, engine: 'CYCLES' },
  draft: { width: 960, fps: 24, samples: 16, engine: 'BLENDER_EEVEE' },
  hd: { width: 1280, fps: 30, samples: 20, engine: 'BLENDER_EEVEE' },
  full: { width: 1920, fps: 30, samples: 14, engine: 'CYCLES' },
} as const
type Quality = keyof typeof profiles
type Progress = (done: number, total: number) => void
type Options = { signal?: AbortSignal; progress?: Progress; stillQuality?: Quality }
type ProjectedLabel = NonNullable<BlenderShot['labels']>[number] & {
  x3: number
  y3: number
  opacity: number
}
const backgrounds = {
  plasma: ['#691913', '#3b0c0d', '#16050a'],
  slate: ['#253848', '#15212f', '#070e19'],
  black: ['#19191c', '#101114', '#030407'],
  ivory: ['#fffdf5', '#efe8d9', '#d3c4ae'],
  forest: ['#234a43', '#10312e', '#061b1a'],
}
const frameKey = (i: number) => String(i).padStart(5, '0')

export async function composeFrame(folder: string, i: number, shot: BlenderShot, width: number) {
  const id = frameKey(i)
  const [img, labels] = await Promise.all([
    loadImage(join(folder, 'img-' + id + '.png')),
    json<ProjectedLabel[]>(join(folder, 'labels-' + id + '.json')),
  ])
  const canvas = createCanvas(width, (width * 9) / 16),
    c = canvas.getContext('2d')
  const light = shot.background === 'ivory'
  const colors = backgrounds[shot.background ?? 'slate']
  c.scale(width / 1600, width / 1600)
  const gradient = c.createRadialGradient(790, 378, 0, 783, 403, 822)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(0.57, colors[1])
  gradient.addColorStop(1, colors[2])
  c.fillStyle = gradient
  c.fillRect(0, 0, 1600, 900)
  c.drawImage(img, 0, 0, 1600, 900)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const item of labels) {
    const right = item.side === 'right'
    const ink = item.color ?? (light ? '#19293c' : '#fff8ec')
    const x = item.x3 * 1600,
      y = item.y3 * 900,
      base = item.y * 900
    // Keep the text in a fixed lane. Reflowing on a moving anchor makes a
    // callout jump between one and three lines as the camera moves.
    const block = fit(c, item.text, 390, Math.min(108, base - 35), 40, 'Sans', 500, 1.12)
    const edge = right ? 1520 : 80
    const elbow = right ? 1100 : 500
    const top = base - block.height - 15
    const inLane = right ? x > elbow : x < elbow
    if (inLane && y > top - 12 && y < base + 14 && item.opacity > 0.2)
      throw new Error('The anchor crosses the ' + item.text + ' label. Change its height or side.')
    const points: Point[] = [[x, y]]
    if (inLane && y < top) points.push([elbow, y])
    points.push([elbow, base], [edge, base])
    c.globalAlpha = item.opacity
    line(c, points, alpha(light ? '#fffcee' : '#06101b', 0.56), 5)
    line(c, points, alpha(ink, 0.83), 2.4)
    disk(c, [x, y], 10, ink, '#111c27cc', 3)
    paragraph(c, block, edge, base - 15 - block.height, ink, right ? 'right' : 'left')
    c.globalAlpha = 1
  }
  return canvas
}

async function launch(folder: string, count: number, quality: Quality, options: Options) {
  if (!hasBlender())
    throw new Error(
      'Blender is optional. Run npm run setup:blender in explain.it or remove this 3D shot.',
    )
  const { signal, progress } = options
  const { PATH, HOME, USERPROFILE, LANG, TMPDIR, SystemRoot, DISPLAY, XAUTHORITY } = process.env
  const deadline = AbortSignal.timeout(quality === 'preview' ? 180000 : Math.max(600000, count * 32000))
  const guard = signal ? AbortSignal.any([signal, deadline]) : deadline
  guard.throwIfAborted()
  const child = spawn(python(), ['-I', script], {
    cwd: folder,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      PATH,
      HOME,
      USERPROFILE,
      LANG,
      TMPDIR,
      SystemRoot,
      DISPLAY,
      XAUTHORITY,
      BLENDER_USER_CONFIG: join(folder, 'config'),
      BLENDER_USER_SCRIPTS: join(folder, 'scripts'),
      PYTHONNOUSERSITE: '1',
    },
  })
  const closed = once(child, 'close')
  let diagnostic = '',
    pending = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (s) => {
    diagnostic = (diagnostic + s).slice(-1600)
  })
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (s) => {
    const records = (pending + s).split('\n')
    pending = records.pop()!.slice(-800)
    for (const record of records) {
      const fields = record.split(' ')
      if (fields[0] === 'Frame') progress?.(Number(fields[1]) + 1, count)
    }
  })
  let hardStop: NodeJS.Timeout | undefined
  const abort = () => {
    child.kill('SIGTERM')
    hardStop = setTimeout(() => child.kill('SIGKILL'), 3000)
    hardStop.unref()
  }
  guard.addEventListener('abort', abort, { once: true })
  try {
    const [code] = await closed
    signal?.throwIfAborted()
    if (deadline.aborted)
      throw new Error('Blender took too long. Try a shorter shot or set BLENDER_DEVICE=cpu.')
    if (code !== 0)
      throw new Error(
        'Blender failed. ' +
          (diagnostic.trim().split('\n').slice(-3).join(' ') ||
            'Check the Python environment and graphics driver.'),
      )
  } finally {
    clearTimeout(hardStop)
    guard.removeEventListener('abort', abort)
  }
}

async function geometryHash(scene: BlenderShot['scene']) {
  const paths = [script, join(root, 'engine/blender/solids.py'), fileURLToPath(import.meta.url)]
  if (scene === 'thorax')
    paths.push(join(root, 'engine/models/lungs.glb'), join(root, 'scripts/atlas/lungs.json'))
  if (scene === 'cardiac' || scene === 'thorax')
    paths.push(join(root, 'engine/models/cardiac.glb'), join(root, 'scripts/atlas/parts.json'))
  if (scene === 'chambers') paths.push(join(root, 'engine/models/human-heart.glb'))
  return digest(
    ...(await Promise.all(paths.map((p) => readFile(p)))),
    JSON.stringify(catalog['human-heart'].parts),
  )
}

// One Blender session at a time in this process. Completed assets are immutable.
// Concurrent previews can reuse a cache entry without owning another GPU process.
let queue = Promise.resolve()
function schedule<T>(run: () => Promise<T>) {
  const job = queue.then(run)
  queue = job.then(
    () => {},
    () => {},
  )
  return job
}
async function build(
  input: BlenderShot,
  quality: Quality,
  options: Options,
  positions?: number[],
  project = false,
) {
  const shot = BlenderShot.parse(input)
  const profile = profiles[quality]
  const { width, fps } = profile
  const n = Math.round((shot.duration ?? 5) * fps)
  const times = positions ?? Array.from({ length: n }, (_, i) => i / (n - 1))
  const count = times.length
  if (!count || (positions && (count > 6 || times.some((t) => !Number.isFinite(t) || t < 0 || t > 1))))
    throw new Error('Preview one to six frames at fractions from zero to one.')
  const cpu = quality === 'preview' || process.env.BLENDER_DEVICE === 'cpu'
  // Path-traced sections avoid the grain and false translucent edges of
  // screen-space shadows across many overlapping organic surfaces.
  const organic =
    quality === 'hd' &&
    (shot.scene !== 'objects' || shot.lighting === 'micro' || shot.aperture !== undefined)
  const objects = coupleWheels(shot.objects ?? []).map((o) =>
    o.kind === 'gear' ? { ...o, outline: toothOutline(o.teeth!) } : o,
  )
  const reference =
    shot.scene === 'cardiac' || shot.scene === 'thorax'
      ? cardiacAtlas
      : shot.scene === 'chambers'
        ? catalog['human-heart']
        : undefined
  const models = await meshInputs(shot)
  const attribution = [
    ...(reference ? [credits(reference)] : []),
    ...meshAttributions(models.map((m) => m.item)),
  ].join('\n')
  const settings = {
    ...profile,
    engine: cpu || organic ? 'CYCLES' : profile.engine,
    samples: organic ? 9 : profile.samples,
    cpu,
    shot: { ...shot, objects },
    attribution,
    project: project ? { source: shot, credits: attribution } : undefined,
    times,
    chambers: catalog['human-heart'].parts,
  }
  const folder = join(
    dataRoot(),
    'blender',
    digest(await geometryHash(shot.scene), JSON.stringify(settings)),
  )
  const result = await schedule(async () => {
    options.signal?.throwIfAborted()
    return cached(folder, async (output) => {
      const working = join(output, 'frames')
      await mkdir(working, { mode: 0o700 })
      for (const model of models)
        await writeFile(join(working, model.item.id + '.glb'), model.data, { mode: 0o600 })
      await save(join(working, 'shot.json'), settings)
      await launch(working, count, quality, options)
      if (project) {
        await copyFile(join(working, 'shot.blend'), join(output, 'shot.blend'))
      } else if (positions) {
        for (let i = 0; i < count; i++) {
          const canvas = await composeFrame(working, i, shot, width)
          await writeFile(join(output, i + '.jpg'), await canvas.encode('jpeg', 94))
        }
      } else {
        async function* pixels() {
          for (let i = 0; i < count; i++) {
            options.signal?.throwIfAborted()
            const canvas = await composeFrame(working, i, shot, width)
            yield Buffer.from(canvas.data())
          }
        }
        const dest = join(output, 'clip.mp4')
        await ffmpeg(
          [
            '-f',
            'rawvideo',
            '-pix_fmt',
            'rgba',
            '-s:v',
            width + 'x' + (width * 9) / 16,
            '-r',
            String(fps),
            '-i',
            'pipe:0',
            '-an',
            '-c:v',
            'libx264',
            '-threads',
            '4',
            '-crf',
            '15',
            '-preset',
            'fast',
            '-pix_fmt',
            'yuv420p',
            '-vf',
            'scale=out_color_matrix=bt709',
            '-colorspace',
            'bt709',
            '-color_primaries',
            'bt709',
            '-color_trc',
            'bt709',
            ...(attribution ? ['-metadata', 'comment=' + attribution] : []),
            '-movflags',
            '+faststart',
            dest,
          ],
          options.signal,
          pixels(),
        )
        const media = await probe(dest, options.signal)
        if (Number(media.streams[0]?.nb_frames) !== count)
          throw new Error('Blender returned an incomplete clip.')
      }
      await rm(working, { recursive: true, force: true })
      return { width, count }
    })
  })
  return { folder, ...result }
}

export async function blenderProject(
  shot: BlenderShot,
  quality: Exclude<Quality, 'preview'>,
  options: Options = {},
) {
  const { folder } = await build(shot, quality, options, undefined, true)
  return join(folder, 'shot.blend')
}
export async function previewBlender(shot: BlenderShot, times = [0, 0.5, 1], options: Options = {}) {
  const { folder } = await build(shot, options.stillQuality ?? 'preview', options, times)
  return Promise.all(times.map((_, i) => readFile(join(folder, i + '.jpg'))))
}
export async function renderBlender(
  shot: BlenderShot,
  quality: Exclude<Quality, 'preview'>,
  options: Options = {},
) {
  const { folder } = await build(shot, quality, options)
  const bytes = await readFile(join(folder, 'clip.mp4'))
  if (bytes.length > maxBytes)
    throw new Error(
      'Use a shorter or lower resolution Blender shot. The output is larger than 100 MiB.',
    )
  return importAsset(bytes, options.signal)
}
