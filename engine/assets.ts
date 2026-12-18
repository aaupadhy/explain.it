import { createCanvas, ImageData, loadImage, type Canvas, type Image } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { access, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { AssetId } from '../shared/schema.ts'
import { cached, dataRoot, digest, json, hasCode } from './files.ts'
import { ffmpeg, probe } from './ffmpeg.ts'

export interface Asset {
  id: string
  kind: 'image' | 'video'
  width: number
  height: number
  duration: number
}
export const assetRoot = (id: string) => join(dataRoot(), 'assets', AssetId.parse(id))
export const assetFile = (a: Asset) =>
  join(assetRoot(a.id), a.kind === 'video' ? 'clip.mp4' : 'still.png')
const exampleMedia = fileURLToPath(new URL('../examples/media/', import.meta.url))
export async function assetSource(id: string) {
  const file = join(assetRoot(id), 'source')
  try {
    await access(file)
    return file
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error
  }
  const bundled = join(exampleMedia, AssetId.parse(id))
  if (digest('media-1', await readFile(bundled)) !== id)
    throw new Error('The bundled media no longer matches its content ID.')
  return bundled
}
// Watching or exporting the sample library shouldn't require an encoder. Decode
// bundled sources only if an editor, agent or render first needs their pixels.
export async function getAsset(id: string): Promise<Asset> {
  try {
    return await json<Asset>(join(assetRoot(id), 'meta.json'))
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error
  }
  return importAsset(await readFile(await assetSource(id)))
}
export const maxBytes = 100 * 1024 * 1024

export async function importAsset(bytes: Buffer, signal?: AbortSignal): Promise<Asset> {
  if (!bytes.length || bytes.length > maxBytes) throw new Error('Use a file under 100 MiB.')
  const image =
    bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
    bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
  const movie = bytes.toString('ascii', 4, 8) === 'ftyp'
  const webm = bytes.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'))
  if (!image && !movie && !webm) throw new Error('Choose a PNG, JPEG, MP4 or WebM file.')
  const id = digest('media-1', bytes)
  return cached(assetRoot(id), async (dir) => {
    const source = join(dir, 'source')
    await writeFile(source, bytes)
    const limits = [
      '-protocol_whitelist',
      'file,pipe',
      '-threads',
      '2',
      '-max_pixels',
      '24000000',
      '-f',
      image ? 'image2pipe' : movie ? 'mov' : 'matroska',
      '-i',
      source,
      '-map',
      '0:v:0',
      '-an',
      '-sn',
      '-dn',
    ]
    const resize = [
      '-vf',
      'scale=w=min(1920\\,iw):h=min(1080\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1',
    ]
    const target = join(dir, image ? 'still.png' : 'clip.mp4')
    await ffmpeg(
      [
        ...limits,
        ...resize,
        ...(image
          ? ['-frames:v', '1', '-update', '1']
          : [
              '-t',
              '90',
              '-r',
              '30',
              '-pix_fmt',
              'yuv420p',
              '-c:v',
              'libx264',
              '-crf',
              '16',
              '-preset',
              'veryfast',
              '-movflags',
              '+faststart',
            ]),
        target,
      ],
      signal,
    )
    const { format, streams } = await probe(target, signal)
    const { width, height } = streams[0] ?? {}
    if (!width || !height || (!image && !(Number(format.duration) > 0)))
      throw new Error('No usable frames found.')
    return {
      id,
      kind: image ? 'image' : 'video',
      width,
      height,
      duration: image ? 0 : Number(format.duration),
    }
  })
}

export async function* mediaFrames(
  id: string,
  width: number,
  fps: number,
  count: number,
  signal?: AbortSignal,
  fit = false,
): AsyncGenerator<Image | Canvas> {
  const asset = await getAsset(id)
  if (asset.kind === 'image') {
    const image = await loadImage(assetFile(asset))
    for (let i = 0; i < count; i++) yield image
    return
  }
  const w = Math.min(width, asset.width),
    h = Math.round((w * asset.height) / asset.width)
  yield* videoFrames(assetFile(asset), w, h, fps, count, signal, fit ? asset.duration : undefined)
}
// A question hold must freeze both the drawing and the footage it labels.
// Stretch only across speech, using the same time base as the motion program.
export async function* timedFootage(
  id: string,
  width: number,
  fps: number,
  count: number,
  lead: number,
  seconds: number,
  signal?: AbortSignal,
) {
  const first = Math.min(count - 1, Math.round(fps * lead))
  const active = Math.max(1, Math.min(count - first, Math.round(seconds * fps)))
  let i = 0
  for await (const frame of mediaFrames(id, width, fps, active, signal, true)) {
    if (!i) for (let n = 0; n < first; n++) yield frame
    yield frame
    if (++i === active) for (let n = first + active; n < count; n++) yield frame
  }
}

export async function* videoFrames(
  path: string,
  w: number,
  h: number,
  fps: number,
  count: number,
  signal?: AbortSignal,
  duration?: number,
): AsyncGenerator<Canvas> {
  const timing = duration
    ? 'setpts=(PTS-STARTPTS)*' + count / (duration * fps) + ',tpad=stop_mode=clone:stop_duration=2,'
    : ''
  const child = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-nostdin',
      ...(duration ? [] : ['-stream_loop', '-1']),
      '-i',
      path,
      '-vf',
      timing + 'fps=' + fps + ',scale=' + w + ':' + h,
      '-frames:v',
      String(count),
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      'pipe:1',
    ],
    { signal, stdio: ['ignore', 'pipe', 'ignore'] },
  )
  const closed = once(child, 'close').catch(() => [-1])
  const canvas = createCanvas(w, h),
    ctx = canvas.getContext('2d')
  const data = new Uint8ClampedArray(w * h * 4)
  let offset = 0,
    frames = 0
  try {
    for await (const bytes of child.stdout) {
      let read = 0
      while (read < bytes.length) {
        const n = Math.min(data.length - offset, bytes.length - read)
        data.set(bytes.subarray(read, read + n), offset)
        offset += n
        read += n
        if (offset === data.length) {
          ctx.putImageData(new ImageData(data, w, h), 0, 0)
          offset = 0
          frames++
          yield canvas
        }
      }
    }
    const [status] = await closed
    if (status !== 0 || frames !== count) throw new Error('The clip could not be decoded.')
  } finally {
    if (child.exitCode === null) child.kill()
  }
}

export async function mediaStill(id: string, width: number, progress: number, signal?: AbortSignal) {
  const asset = await getAsset(id)
  const path = assetFile(asset)
  if (asset.kind === 'image') return loadImage(path)
  const time = Math.max(0, Math.min(progress * asset.duration, asset.duration - 1 / 30))
  const frame = await ffmpeg(
    [
      '-ss',
      time.toFixed(6),
      '-i',
      path,
      '-frames:v',
      '1',
      '-vf',
      'scale=' + width + ':-2',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-q:v',
      '2',
      'pipe:1',
    ],
    signal,
  )
  if (!frame.length) throw new Error('This clip has no frame at the requested time.')
  return loadImage(frame)
}
