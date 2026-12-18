import { createHash } from 'node:crypto'
import { crc32 } from 'node:zlib'
import { createWriteStream } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { openPromise } from 'yauzl'
import { z } from 'zod'
import { probe } from '../engine/ffmpeg.ts'
import { movieRoot } from '../engine/render.ts'
import { cached, digest, json } from '../engine/files.ts'
import { checkCaptionEvidence, transcript } from '../engine/captions.ts'
import { Course } from '../shared/schema.ts'
import { cueLead, type Movie } from '../shared/contracts.ts'
import { seq } from './export.ts'
import { hydrate } from './portable.ts'
import { installArchive } from './library.ts'

const MiB = 1024 * 1024
export const archiveLimit = 2 * 1024 * MiB
const time = z.number().min(0).max(43200)
const word = z.strictObject({ text: z.string().max(360), start: time, end: time })
const cue = z.strictObject({
  section: z.string().max(48),
  beat: z.number().int().nonnegative(),
  start: time,
  spokenEnd: time,
  end: time,
  words: z.array(word).max(360).optional(),
})
const movie = z.strictObject({
  lesson: z.string().max(48),
  width: z.number().int().min(1).max(1920),
  height: z.number().int().min(1).max(1080),
  duration: time,
  fps: z.union([z.literal(24), z.literal(30)]),
  cues: z.array(cue).min(1).max(196),
})
const timeline = z.strictObject({ format: z.literal(1), lessons: z.array(movie).min(1).max(12) })

// Nothing from the standalone player is executed or served. Extract only
// known data filenames into a private directory, as new regular files.
function fileLimit(name: string) {
  if (name === 'course.json' || name === 'timeline.json') return 20 * MiB
  if (/^lesson-(0[1-9]|1[0-2])\.mp4$/.test(name)) return archiveLimit
  if (/^lesson-(0[1-9]|1[0-2])\.(jpg|vtt)$/.test(name)) return 4 * MiB
  if (/^assets\/[0-9a-f]{64}$/.test(name)) return 100 * MiB
  if (/^audio\/[0-9a-f]{64}\.pcm$/.test(name)) return 9 * MiB
  if (/^audio\/[0-9a-f]{64}\.json$/.test(name)) return 256000
  return 0
}
async function extract(input: Readable, dir: string, signal?: AbortSignal) {
  const path = join(dir, 'input.zip')
  const output = (file: string) => createWriteStream(file, { flags: 'wx', mode: 0o600 })
  let uploaded = 0
  await pipeline(
    input,
    async function* (source) {
      for await (const part of source) {
        if ((uploaded += part.length) > archiveLimit)
          throw new Error('Use an explain.it ZIP under 2 GiB.')
        yield part
      }
    },
    output(path),
    { signal },
  )
  const zip = await openPromise(path, {
    strictFileNames: true,
    validateEntrySizes: true,
    autoClose: false,
  })
  const hashes = new Map<string, string>()
  let total = 0
  try {
    if (zip.entryCount > 3600) throw new Error('Too many files in course ZIP.')
    for (const folder of ['audio', 'assets']) await mkdir(join(dir, folder))
    for await (const entry of zip.eachEntry()) {
      signal?.throwIfAborted()
      const name = entry.fileName,
        limit = fileLimit(name)
      if (!limit) continue
      if (
        entry.isEncrypted() ||
        hashes.has(name) ||
        entry.uncompressedSize > limit ||
        (total += entry.uncompressedSize) > archiveLimit
      )
        throw new Error('Unexpected or oversized course file.')
      const bytes = await zip.openReadStreamPromise(entry)
      const hash = createHash('sha256')
      let count = 0,
        crc = 0
      await pipeline(
        bytes,
        async function* (source) {
          for await (const part of source) {
            if ((count += part.length) > entry.uncompressedSize)
              throw new Error('Unexpected ZIP entry length.')
            hash.update(part)
            crc = crc32(part, crc)
            yield part
          }
        },
        output(join(dir, name)),
        { signal },
      )
      if (count !== entry.uncompressedSize || crc !== entry.crc32)
        throw new Error('A course file is damaged. Export the archive again.')
      hashes.set(name, hash.digest('hex'))
    }
  } finally {
    zip.close()
  }
  if (!hashes.has('course.json') || !hashes.has('timeline.json'))
    throw new Error(
      'Use an explain.it course ZIP with a timeline. For older exports, hydrate the unpacked folder and import course.json.',
    )
  return hashes
}
function checkTimeline(lesson: Course['lessons'][number], track: z.infer<typeof movie>) {
  let index = 0,
    end = 0
  const bad = () => new Error('The timeline does not match the lesson. Export a fresh copy.')
  if (lesson.id !== track.lesson) throw bad()
  for (const section of lesson.sections)
    for (const [i, beat] of section.beats.entries()) {
      const c = track.cues[index++]
      if (
        !c ||
        c.section !== section.id ||
        c.beat !== i ||
        Math.abs(c.start - end) > 0.0001 ||
        c.spokenEnd <= c.start + cueLead(i) ||
        c.spokenEnd > c.end + 0.0001
      )
        throw bad()
      if (
        c.words &&
        (c.words.map((w) => w.text).join(' ') !== beat.say.split(/\s+/u).join(' ') ||
          c.words.some(
            (w, n, all) =>
              w.start > w.end ||
              w.end > c.spokenEnd - c.start + 0.05 ||
              (n && w.start < all[n - 1].start),
          ))
      )
        throw bad()
      end = c.end
    }
  if (track.cues.length !== index || Math.abs(track.duration - end) > 0.0001) throw bad()
}

export async function importCourse(input: Readable, signal?: AbortSignal) {
  const dir = await mkdtemp(join(tmpdir(), 'explain-import-'))
  try {
    const hashes = await extract(input, dir, signal)
    const course = Course.parse(await json(join(dir, 'course.json')))
    const tracks = timeline.parse(await json(join(dir, 'timeline.json'))).lessons
    if (tracks.length !== course.lessons.length)
      throw new Error('A lesson is missing from the timeline.')
    const media: Record<string, Movie> = {}
    for (const [i, lesson] of course.lessons.entries()) {
      signal?.throwIfAborted()
      const track = tracks[i]
      checkTimeline(lesson, track)
      const prefix = seq(i)
      const file = (ext: string) => join(dir, prefix + '.' + ext)
      const { width, height, duration, fps, cues } = track
      const video = await probe(file('mp4'), signal, true)
      const v = video.streams.find((s) => s.codec_type === 'video'),
        a = video.streams.find((s) => s.codec_type === 'audio')
      if (
        !v ||
        v.codec_name !== 'h264' ||
        a?.codec_name !== 'aac' ||
        v.width !== width ||
        v.height !== height ||
        Number(v.nb_frames) !== Math.round(duration * fps) ||
        !(
          Math.abs(Number(v.duration) - duration) < 0.1 && Math.abs(Number(a.duration) - duration) < 0.2
        )
      )
        throw new Error('The packaged movie does not match its timeline.')
      const cover = await readFile(file('jpg')),
        captions = await readFile(file('vtt'), 'utf8')
      checkCaptionEvidence(lesson, track, captions)
      if (!cover.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) || !captions.startsWith('WEBVTT'))
        throw new Error('Invalid poster or captions.')
      const id = digest(
        'imported-1',
        JSON.stringify(lesson),
        JSON.stringify(track),
        hashes.get(prefix + '.mp4')!,
        cover,
        captions,
      )
      media[lesson.id] = await cached(movieRoot(id), async (folder) => {
        await copyFile(file('mp4'), join(folder, 'video.mp4'))
        await writeFile(join(folder, 'poster.jpg'), cover)
        await writeFile(join(folder, 'captions.vtt'), captions)
        await writeFile(join(folder, 'transcript.md'), transcript(lesson, cues))
        return { id, width, height, duration, fps, cues }
      })
    }
    await hydrate(dir, signal)
    signal?.throwIfAborted()
    return (await installArchive(course, media)).id
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
