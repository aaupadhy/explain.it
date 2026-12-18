import { z } from 'zod'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { ffmpeg } from '../engine/ffmpeg.ts'
import { movieRoot } from '../engine/render.ts'
import type { Edition } from '../shared/contracts.ts'

const run = promisify(execFile)
const maxBytes = 8 * 1024 * 1024
const offset = z.number().min(0).max(7201000)
const transcript = z.object({
  transcription: z.array(
    z.object({
      offsets: z.object({ from: offset, to: offset }).refine(({ from, to }) => from <= to),
      text: z.string().max(10000),
    }),
  ),
})

/** Independently transcribe the delivered soundtrack, when a local model is configured. */
export async function audioEvidence(
  edition: Edition,
  lessonId: string,
  signal?: AbortSignal,
  cueNumber?: number,
): Promise<{ start: number; end: number; text: string }[] | undefined> {
  const model = process.env.EXPLAIN_WHISPER_MODEL
  if (!model) return undefined
  signal?.throwIfAborted()
  const movie = edition.media[lessonId]
  if (
    !edition.course.lessons.some((lesson) => lesson.id === lessonId) ||
    !movie ||
    !movie.id ||
    basename(movie.id) !== movie.id ||
    movie.id === '.' ||
    movie.id === '..'
  )
    throw new Error('Choose a rendered lesson.')
  if (!Number.isFinite(movie.duration) || movie.duration <= 0 || movie.duration > 7200)
    throw new Error('Audio evidence requires a lesson under two hours.')
  const cue = cueNumber === undefined ? undefined : movie.cues?.[cueNumber - 1]
  if (
    cueNumber !== undefined &&
    (!Number.isSafeInteger(cueNumber) ||
      !cue ||
      !Number.isFinite(cue.start) ||
      !Number.isFinite(cue.spokenEnd) ||
      cue.start < 0 ||
      cue.spokenEnd <= cue.start ||
      cue.spokenEnd > movie.duration + 0.001)
  )
    throw new Error('Choose a spoken cue in this movie.')
  const modelPath = resolve(model)
  try {
    if (!(await stat(modelPath)).isFile()) throw new Error('not a file')
  } catch {
    throw new Error('EXPLAIN_WHISPER_MODEL must point to a readable local model file.')
  }
  const dir = await mkdtemp(join(tmpdir(), 'explain-audio-'))
  try {
    const wav = join(dir, 'audio.wav')
    const output = join(dir, 'transcript')
    await ffmpeg(
      [
        '-i',
        join(movieRoot(movie.id), 'video.mp4'),
        '-map',
        '0:a:0',
        ...(cue ? ['-ss', String(cue.start)] : []),
        '-t',
        cue ? String(cue.spokenEnd - cue.start) : '7201',
        '-fs',
        '230432000',
        '-ar',
        '16000',
        '-ac',
        '1',
        '-c:a',
        'pcm_s16le',
        wav,
      ],
      signal,
    )
    if ((await stat(wav)).size >= 230432000) throw new Error('Lesson audio exceeds the two-hour limit.')
    try {
      await run('whisper-cli', ['-m', modelPath, '-l', 'auto', '-t', '4', '-oj', '-of', output, wav], {
        signal,
        maxBuffer: 1024 * 1024,
        env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, LANG: 'C' },
      })
    } catch (error) {
      signal?.throwIfAborted()
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        throw new Error('Install whisper-cli to use local audio evidence.')
      throw new Error('Local whisper-cli transcription failed. Check the model and audio track.', {
        cause: error,
      })
    }
    const jsonPath = output + '.json'
    if ((await stat(jsonPath)).size > maxBytes) throw new Error('Audio transcript exceeds 8 MB.')
    const parsed = transcript.safeParse(JSON.parse(await readFile(jsonPath, 'utf8')))
    if (!parsed.success) throw new Error('whisper-cli returned invalid transcript timestamps or text.')
    return parsed.data.transcription.map(({ offsets, text }) => ({
      start: (cue?.start ?? 0) + offsets.from / 1000,
      end: (cue?.start ?? 0) + offsets.to / 1000,
      text: text.trim(),
    }))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
