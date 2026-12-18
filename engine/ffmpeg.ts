import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export const rate = 24000
export const pcm = ['-f', 's16le', '-ac', '1', '-ar', String(rate)]
type Input = Uint8Array | AsyncIterable<Uint8Array>
export async function processMedia(
  program: 'ffmpeg' | 'ffprobe',
  args: string[],
  signal?: AbortSignal,
  input?: Input,
) {
  signal?.throwIfAborted()
  const child = spawn(program, ['-hide_banner', '-loglevel', 'error', ...args], {
    signal,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, LANG: 'C' },
  })
  const output: Buffer[] = []
  let size = 0,
    err = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (part) => {
    err = (err + part).slice(-1700)
  })
  child.stdout.on('data', (part: Buffer) => {
    size += part.length
    if (size > 16 * 1024 * 1024) child.kill()
    else output.push(part)
  })
  const closed = once(child, 'close')
  let inputError: unknown
  try {
    const source = input instanceof Uint8Array ? [input] : (input ?? [])
    const write = pipeline(Readable.from(source), child.stdin).catch((error) => {
      inputError = error
      child.kill()
    })
    const [[code]] = await Promise.all([closed, write])
    signal?.throwIfAborted()
    if (size > 16 * 1024 * 1024) throw new Error('Media output exceeded 16 MB')
    if (inputError && (inputError as NodeJS.ErrnoException).code !== 'EPIPE') throw inputError
    if (code !== 0 || inputError)
      throw new Error(program + ' failed. ' + (err.trim() || 'The encoder stopped unexpectedly.'))
    return Buffer.concat(output)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new Error('Install FFmpeg with ffprobe and libx264, then restart the studio.')
    throw error
  } finally {
    if (child.exitCode === null && !child.killed) child.kill()
  }
}
export const ffmpeg = (args: string[], signal?: AbortSignal, input?: Input) =>
  processMedia('ffmpeg', ['-nostdin', '-y', ...args], signal, input)
export async function probe(file: string, signal?: AbortSignal, mp4Only = false) {
  const input = mp4Only
    ? ['-protocol_whitelist', 'file', '-f', 'mov', '-enable_drefs', '0', '-use_absolute_path', '0']
    : []
  const raw = await processMedia(
    'ffprobe',
    [
      '-v',
      'error',
      ...input,
      '-show_entries',
      'format=duration:stream=index,codec_type,width,height,duration,nb_frames,codec_name',
      '-of',
      'json',
      file,
    ],
    signal,
  )
  return JSON.parse(raw.toString()) as {
    format: { duration: string }
    streams: {
      codec_type: string
      codec_name: string
      width?: number
      height?: number
      duration?: string
      nb_frames?: string
    }[]
  }
}
export async function ready() {
  try {
    const [encoders] = await Promise.all([ffmpeg(['-encoders']), processMedia('ffprobe', ['-version'])])
    return encoders.includes('libx264') && encoders.includes(' aac ')
  } catch {
    return false
  }
}
