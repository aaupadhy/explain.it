import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { recordingFor, type Beat, type Course, type Section, type Voice } from '../shared/schema.ts'
import { cached, dataRoot, digest, hasCode } from './files.ts'
import { ffmpeg, pcm, rate } from './ffmpeg.ts'
import { effectiveVoice, elevenPassage, type Speech } from './speech.ts'

export const audioKey = (say: string, voice: Voice) =>
  digest(
    voice.provider === 'elevenlabs' ? 'eleven-passage-1' : 'voice-1',
    say,
    JSON.stringify(effectiveVoice(voice)),
  )
export const voiceDir = (say: string, voice: Voice) => join(dataRoot(), 'speech', audioKey(say, voice))
export const hasSpeech = (text: string, voice: Voice) =>
  existsSync(join(voiceDir(text, voice), 'meta.json'))
const script = (s: Section) => s.beats.map((b) => b.say)
type Passage = { lines: string[]; previous?: string; next?: string }
type Words = NonNullable<Speech['words']>

// Group consecutive cache misses only. Restoring the same line reuses the
// recording even if its neighbours or illustration changed.
function pending(section: Section, voice: Voice, inherited?: ReadonlySet<Beat>) {
  const lines = script(section)
  const batches: Passage[] = []
  let current: Passage | undefined
  for (const [i, line] of lines.entries()) {
    if (inherited?.has(section.beats[i]) || recordingFor(section.beats[i]) || hasSpeech(line, voice)) {
      current = undefined
      continue
    }
    if (!current || current.lines.join('\n').length + 1 + line.length > 2100) {
      current = { lines: [], previous: lines[i - 1] }
      batches.push(current)
    }
    current.lines.push(line)
    current.next = lines[i + 1]
  }
  return batches
}
export function speechQuote(course: Course, inherited?: ReadonlySet<Beat>) {
  const { voice } = course
  const sections = course.lessons.flatMap((l) => l.sections)
  const joiner = voice.provider === 'elevenlabs' ? '\n' : ''
  const total = sections.reduce((n, s) => n + script(s).join(joiner).length, 0)
  const lines = sections.flatMap((s) => pending(s, voice, inherited))
  const missing = lines.reduce((n, b) => n + b.lines.join(joiner).length, 0)
  return {
    voice,
    recordedLines: sections.flatMap((s) => s.beats).filter(recordingFor).length,
    scriptCharacters: total,
    uncachedCharacters: missing,
    cloudCharacters: voice.provider === 'kokoro' ? 0 : missing,
    requestsAtMost:
      voice.provider === 'elevenlabs' ? lines.length : lines.reduce((n, b) => n + b.lines.length, 0),
  }
}

// Check at the point of the outbound call too. Files may have been removed
// between a quote, a Blender render and final synthesis.
export type SpeechAllowance = { remaining: number }
export function reserveSpeech(voice: Voice, text: string, budget?: SpeechAllowance) {
  if (voice.provider === 'kokoro') return
  if (!budget || !Number.isSafeInteger(budget.remaining) || text.length > budget.remaining)
    throw new Error('Narration would exceed the approved character limit. Check the quote again.')
  budget.remaining -= text.length
}

export function checkAudio(samples: Buffer) {
  if (samples.length < rate * 0.2 || samples.length % 2)
    throw new Error('The narrator returned empty or truncated audio.')
  let peak = 0
  for (let i = 0; i < samples.length; i += 2) peak = Math.max(peak, Math.abs(samples.readInt16LE(i)))
  if (peak < 80) throw new Error('Narration was silent. Check the voice or the cue text.')
}

// Character boundaries can be several milliseconds off. Prefer the
// lowest-energy 12 ms window in the pause, with a small midpoint prior.
function valley(samples: Buffer, left: number, right: number) {
  const center = Math.round(((left + right) * rate) / 2)
  const low = Math.max(160, Math.round(left * rate) - rate * 0.034, center - rate * 0.17)
  const high = Math.min(
    samples.length / 2 - 160,
    Math.round(right * rate) + rate * 0.034,
    center + rate * 0.17,
  )
  let best = Infinity,
    index = center
  for (let i = Math.ceil(low); i <= high; i += 24) {
    let energy = 0
    for (let j = i - 144; j < i + 144; j += 3) energy += samples.readInt16LE(2 * j) ** 2
    const score = energy / 96 + (((i - center) / rate) * 440) ** 2
    if (score < best) {
      best = score
      index = i
    }
  }
  return index
}
export function cutPassage(lines: string[], samples: Buffer, words?: Words) {
  checkAudio(samples)
  const expected = lines.map((line) => line.trim().split(/\s+/u))
  const missing =
    'Could not match speech timing to the script. Your recording has been saved locally. Check the timestamp data before retrying.'
  const flat = expected.flat()
  if (
    !words ||
    words.length !== flat.length ||
    words.some(
      (w, i) =>
        w.text !== flat[i] ||
        !Number.isFinite(w.start) ||
        !Number.isFinite(w.end) ||
        w.end < w.start ||
        w.start < 0 ||
        w.end > samples.length / 2 / rate + 0.2 ||
        (i > 0 && w.start < words[i - 1].start),
    )
  ) {
    if (lines.length === 1) return [{ samples, words: undefined }]
    throw new Error(missing)
  }
  let first = 0,
    start = 0
  return expected.map((line, i) => {
    const end = first + line.length
    const after = words[end]
    const last = words[end - 1]
    const to = after ? valley(samples, last.end, after.start) : samples.length / 2
    if (to <= start || to > samples.length / 2) throw new Error(missing)
    const part = Buffer.from(samples.subarray(start * 2, to * 2))
    checkAudio(part)
    // Short fades prevent a click at a new silence without changing timing.
    for (let j = 0; j < 72; j++) {
      for (const pos of [2 * j, part.length - 2 - 2 * j])
        part.writeInt16LE(Math.round((part.readInt16LE(pos) * j) / 72), pos)
    }
    const relative = (n: number) => Math.max(0, Math.min(n * rate, to) - start) / rate
    const slice = words
      .slice(first, end)
      .map((w) => ({ text: w.text, start: relative(w.start), end: relative(w.end) }))
    if ((i && slice[0].end <= 0) || (after && last.start * rate >= to)) throw new Error(missing)
    first = end
    start = to
    return { samples: part, words: slice }
  })
}

export async function recordPassages(
  section: Section,
  voice: Voice,
  signal?: AbortSignal,
  budget?: SpeechAllowance,
) {
  if (voice.provider !== 'elevenlabs') return
  const parent = join(dataRoot(), 'passages')
  for (const batch of pending(section, voice)) {
    if (batch.lines.every((line) => hasSpeech(line, voice))) continue
    signal?.throwIfAborted()
    const text = batch.lines.join('\n')
    const dir = join(parent, digest('continuous-1', text, JSON.stringify(voice)))
    // Hold a lock through writing the individual cues. A retry reuses paid
    // audio even if a decoder or alignment check failed the previous time.
    await mkdir(parent, { recursive: true, mode: 0o700 })
    const lock = dir + '.recording'
    try {
      await mkdir(lock)
    } catch (e) {
      if (hasCode(e, 'EEXIST'))
        throw new Error(
          'A narration take is locked to avoid duplicate charges. Check the active render before retrying.',
        )
      throw e
    }
    try {
      const meta = await cached(dir, async (tmp) => {
        reserveSpeech(voice, text, budget)
        const { audio, words } = await elevenPassage(text, voice, signal, batch)
        await writeFile(join(tmp, 'source.mp3'), audio, { mode: 0o600 })
        return { words }
      })
      const samples = await ffmpeg(
        ['-i', join(dir, 'source.mp3'), '-vn', '-af', 'highpass=f=55', ...pcm, 'pipe:1'],
        signal,
      )
      const takes = cutPassage(batch.lines, samples, meta.words)
      for (const [i, take] of takes.entries()) {
        await cached(voiceDir(batch.lines[i], voice), async (tmp) => {
          await writeFile(join(tmp, 'sound.pcm'), take.samples)
          return { samples: take.samples.length / 2, words: take.words }
        })
      }
    } finally {
      await rm(lock, { recursive: true, force: true })
    }
  }
}
