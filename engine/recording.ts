import { join } from 'node:path'
import { lstat, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { z } from 'zod'
import {
  AssetId,
  Recording,
  recordingFor,
  type Course,
  type Beat,
  type Voice,
} from '../shared/schema.ts'
import { cueLead, type CueTime } from '../shared/contracts.ts'
import { cached, dataRoot, digest, json, hasCode } from './files.ts'
import { recordingWords, alignmentVersion } from './alignment.ts'
import { ffmpeg, pcm, rate } from './ffmpeg.ts'
import { checkAudio, cutPassage, voiceDir } from './passage.ts'

const Timing = z.strictObject({
  text: z.string().max(360),
  start: z.number().min(0),
  end: z.number().min(0),
})
const Info = z.strictObject({
  text: z.string().min(1).max(360),
  samples: z
    .number()
    .int()
    .positive()
    .max(rate * 180),
  words: z.array(Timing).max(360).optional(),
})
type Info = z.infer<typeof Info>
type Recording = z.infer<typeof Recording>
export const recordingPath = (id: string) => join(dataRoot(), 'recordings', AssetId.parse(id))
export async function readRecording(recording: Recording) {
  const dir = recordingPath(recording.id)
  const meta = Info.parse(await json(join(dir, 'meta.json')))
  if (meta.text !== recording.text)
    throw new Error('The supplied audio was recorded for a different line.')
  return { dir, meta }
}

async function storeRecording(samples: Buffer, info: Info, expected?: string) {
  const meta = Info.parse(info)
  if (samples.length !== meta.samples * 2)
    throw new Error(
      'Expected ' + meta.samples + ' samples in the recording, got ' + samples.length / 2 + '.',
    )
  if (
    meta.words &&
    (meta.words.map((w) => w.text).join(' ') !== meta.text.trim().split(/\s+/u).join(' ') ||
      meta.words.some(
        (w, i, words) =>
          w.start > w.end || w.end > meta.samples / rate + 0.001 || (i && w.start < words[i - 1].start),
      ))
  )
    throw new Error('Check the recording transcript, duration and word timings.')
  checkAudio(samples)
  const id = digest('recording-1', JSON.stringify(meta), samples)
  if (expected && expected !== id) throw new Error('An exported recording has changed since export.')
  await cached(recordingPath(id), async (dir) => {
    await writeFile(join(dir, 'sound.pcm'), samples)
    return meta
  })
  return id
}
export async function restoreRecordings(course: Course, dir: string) {
  const ids = recordingIds(course)
  if (!ids.size) return 0
  const folder = join(dir, 'audio')
  if (!(await lstat(folder)).isDirectory())
    throw new Error('Expected the audio folder from the exported course.')
  for (const id of ids) {
    const base = join(folder, AssetId.parse(id))
    for (const [ext, max] of [
      ['.pcm', rate * 180 * 2],
      ['.json', 256000],
    ] as const) {
      const s = await lstat(base + ext)
      if (!s.isFile() || s.size > max) throw new Error('Invalid recorded line.')
    }
    await storeRecording(await readFile(base + '.pcm'), await json<Info>(base + '.json'), id)
  }
  return ids.size
}
export function recordingIds(course: Course) {
  const ids = new Set<string>()
  for (const lesson of course.lessons)
    for (const section of lesson.sections)
      for (const beat of section.beats) {
        const take = recordingFor(beat)
        if (take) ids.add(take.id)
      }
  return ids
}

export function spokenLines(course: Course, lesson?: string, section?: string, range?: string[]) {
  const l = lesson
    ? course.lessons.find((a) => a.id === lesson)
    : course.lessons.length === 1
      ? course.lessons[0]
      : undefined
  if (!l)
    throw new Error('Choose a --lesson id from ' + course.lessons.map((item) => item.id).join(', '))
  let beats = l.sections.flatMap((s) => (!section || s.id === section ? s.beats : []))
  if (!beats.length) throw new Error('Select a section from ' + l.sections.map((s) => s.id).join(', '))
  if (range?.length) {
    const indices = range.map((n) => z.coerce.number().int().min(1).max(beats.length).parse(n))
    if (indices.some((n, i) => n !== indices[0] + i))
      throw new Error('Select consecutive one-based cues in playback order.')
    beats = indices.map((n) => beats[n - 1])
  }
  return beats
}
export async function useRecording(beats: Beat[], file: string, label: string, signal?: AbortSignal) {
  const item = await lstat(file)
  if (!item.isFile() || item.size > 100 * 1024 * 1024)
    throw new Error('Select a regular audio file up to 100 MiB.')
  const lines = beats.map((b) => b.say)
  const text = lines.join('\n')
  const raw = await readFile(file)
  const key = digest('read-1', alignmentVersion, text, raw)
  const take = await cached(join(dataRoot(), 'recording-index', key), async () => {
    const work = await mkdtemp(join(tmpdir(), 'explain-voice-'))
    try {
      const path = join(work, 'sound.pcm')
      await ffmpeg(
        [
          '-protocol_whitelist',
          'pipe',
          '-i',
          'pipe:0',
          '-map',
          '0:a:0',
          '-vn',
          '-sn',
          '-dn',
          '-t',
          '781',
          '-af',
          'highpass=f=55',
          ...pcm,
          path,
        ],
        signal,
        raw,
      )
      const samples = await readFile(path)
      checkAudio(samples)
      const duration = samples.length / 2 / rate
      const words = await recordingWords(path, duration, text, signal)
      if (!words)
        throw new Error(
          'The recording did not match the English script. Check the selected lines and spell out numbers and symbols.',
        )
      const pieces = cutPassage(lines, samples, words)
      const ids = []
      for (const [i, part] of pieces.entries()) {
        if (!part.words) throw new Error('No word timing available for this recording.')
        ids.push(
          await storeRecording(part.samples, {
            text: lines[i],
            words: part.words,
            samples: part.samples.length / 2,
          }),
        )
      }
      return { ids, duration }
    } finally {
      await rm(work, { force: true, recursive: true })
    }
  })
  for (const [i, beat] of beats.entries())
    beat.recording = Recording.parse({ id: take.ids[i], text: beat.say, label })
  return { lines: beats.length, duration: take.duration }
}

// Freeze the actual take into a portable recording. This path is read-only
// with respect to the speech providers. A bundled movie may have no speech
// cache at all, so extract just its audible cue at the render sample rate.
export async function freezeRecording(
  beat: Beat,
  voice: Voice,
  cue: CueTime,
  movie: string,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted()
  if (recordingFor(beat)) return
  const start = cue.start + cueLead(cue.beat)
  const samples = Math.round((cue.spokenEnd - start) * rate)
  if (samples < 1 || samples > rate * 180)
    throw new Error('Invalid narration span in the exported movie.')
  const dir = voiceDir(beat.say, voice)
  let sound: Buffer | undefined
  let words = cue.words
  try {
    const saved = await json<Pick<Info, 'samples' | 'words'>>(join(dir, 'meta.json'))
    if (saved.samples === samples) {
      sound = await readFile(join(dir, 'sound.pcm'))
      words ??= saved.words
    }
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error
  }
  const fromMovie = !sound
  // Trim by decoded sample count. A time-based output limit can end a
  // fraction of an AAC frame early after a non-keyframe seek.
  sound ??= await ffmpeg(
    [
      '-ss',
      String(start),
      '-protocol_whitelist',
      'file',
      '-f',
      'mov',
      '-enable_drefs',
      '0',
      '-use_absolute_path',
      '0',
      '-i',
      movie,
      '-map',
      '0:a:0',
      '-af',
      'aresample=' + rate + ',apad=whole_len=' + samples + ',atrim=end_sample=' + samples,
      ...pcm,
      'pipe:1',
    ],
    signal,
  )
  const id = await storeRecording(sound, { samples, text: beat.say, words })
  beat.recording = Recording.parse({
    id,
    text: beat.say,
    label: voice.provider + ' · ' + voice.id,
    ...(fromMovie ? { fromMovie: true } : {}),
    gap: voice.provider === 'elevenlabs' ? 0 : 0.23,
  })
}
