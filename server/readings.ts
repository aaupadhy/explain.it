import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { recordingFor, type Beat, type Course } from '../shared/schema.ts'
import type { CueTime, Edition, Movie } from '../shared/contracts.ts'
import { audioKey, hasSpeech } from '../engine/passage.ts'
import { freezeRecording, recordingPath } from '../engine/recording.ts'
import { movieRoot } from '../engine/render.ts'

type Source = { movie: Movie; cue: CueTime }
type Reading = Source & { lesson: number; section: number; index: number; beat: Beat }

function key(section: string, beat: number) {
  return section + ':' + beat
}

// Only a prior edition of this course may supply a missing reading. In
// particular a movie imported from a ZIP is never a provider cache entry.
export function previousReadings(course: Course, prior?: Edition) {
  const matches: Reading[] = []
  if (!prior || audioKey('', course.voice) !== audioKey('', prior.course.voice)) return matches
  for (const [li, lesson] of course.lessons.entries()) {
    const old = prior.course.lessons.find((l) => l.id === lesson.id)
    const movie = prior.media[lesson.id]
    if (!old || !movie) continue
    const cues = new Map(movie.cues.map((cue) => [key(cue.section, cue.beat), cue]))
    for (const [si, section] of lesson.sections.entries()) {
      const before = old.sections.find((s) => s.id === section.id)
      if (!before) continue
      // Keep repeated lines in reading order. Never undo a deliberate
      // removal of an attached recording or override a newly supplied one.
      const byText = new Map<string, CueTime[]>()
      for (const [i, beat] of before.beats.entries()) {
        const cue = cues.get(key(before.id, i))
        if (!cue || recordingFor(beat)) continue
        const queue = byText.get(beat.say) ?? []
        queue.push(cue)
        byText.set(beat.say, queue)
      }
      for (const [index, beat] of section.beats.entries()) {
        if (recordingFor(beat)) continue
        const cue = byText.get(beat.say)?.shift()
        if (
          !cue ||
          (hasSpeech(beat.say, course.voice) && !movie.retained?.[key(cue.section, cue.beat)])
        )
          continue
        matches.push({ movie, cue, lesson: li, section: si, index, beat })
      }
    }
  }
  return matches
}

// Prefer the first recovered PCM to decoding another generation of AAC.
export async function recoverReading(
  beat: Beat,
  course: Course,
  { movie, cue }: Source,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted()
  if (recordingFor(beat)) return
  const take = movie.retained?.[key(cue.section, cue.beat)]
  if (
    take?.text === beat.say &&
    existsSync(join(recordingPath(take.id), 'sound.pcm')) &&
    existsSync(join(recordingPath(take.id), 'meta.json'))
  ) {
    beat.recording = take
    return
  }
  await freezeRecording(beat, course.voice, cue, join(movieRoot(movie.id), 'video.mp4'), signal)
}

// The render copy pins each take for timing and cache identity, including
// the Blender pass. The published source must still follow voice changes.
export async function prepareReadings(source: Course, readings: Reading[], signal?: AbortSignal) {
  if (!readings.length) return source
  const copy = structuredClone(source)
  for (const reading of readings) {
    const { lesson, section, index } = reading
    await recoverReading(copy.lessons[lesson].sections[section].beats[index], copy, reading, signal)
  }
  return copy
}

export function retainReadings(rendered: Course, readings: Reading[], media: Record<string, Movie>) {
  for (const { lesson, section, index, beat: original } of readings) {
    const l = rendered.lessons[lesson],
      s = l.sections[section],
      beat = s.beats[index]
    const recording = recordingFor(beat)
    if (!recording) throw new Error('Missing reading in the rendered lesson.')
    const retained = (media[l.id].retained ??= {})
    retained[key(s.id, index)] = recording
    if (original.recording) beat.recording = original.recording
    else delete beat.recording
  }
}
