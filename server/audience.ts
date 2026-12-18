import type { Beat, Brief, Lesson } from '../shared/schema.ts'

// A selected rewrite may have a different audience from the surrounding
// course. In a mixed sequence, keep the baseline and pass each cue's override.
export function audienceFor(brief: Brief, beats: Beat[]): Brief {
  const profile = beats[0]?.learner
  if (
    !profile ||
    beats.some(
      ({ learner }) => learner?.background !== profile.background || learner.rigor !== profile.rigor,
    )
  )
    return brief
  return { ...brief, ...profile }
}

// Use only words already heard. Syllabus headings, worked solutions and the
// author's intended takeaway would leak the answer into a cold reading.
// Keep whole cues and bound the size for long courses.
type EarlierLines = { lesson: number; lines: string[]; cueNumbers?: number[]; omittedCues?: number }

export function earlierSpeech(lessons: Lesson[], before: number): EarlierLines[] | undefined {
  const scripts = lessons
    .slice(0, Math.max(0, before))
    .map((lesson) => lesson.sections.flatMap((section) => section.beats.map((beat) => beat.say)))
  const selected = scripts.map(() => new Set<number>())
  // Spread the budget across lessons and their openings, endings, and interiors.
  // Never fabricate a summary or cut a cue in half.
  let space = 48000
  const order = scripts.map((script) => {
    const indices: number[] = []
    let left = 0
    let right = script.length - 1
    while (left <= right) {
      indices.push(left++)
      if (left <= right) indices.push(right--)
    }
    return indices
  })
  const maxCues = Math.max(0, ...scripts.map((script) => script.length))
  for (let round = 0; round < maxCues; round++) {
    for (let i = 0; i < scripts.length; i++) {
      const cue = order[i][round]
      if (cue === undefined) continue
      const cost = scripts[i][cue].length + 1
      if (cost <= space) {
        selected[i].add(cue)
        space -= cost
      }
    }
  }
  const history = scripts.flatMap((script, i) => {
    const indices = [...selected[i]].sort((a, b) => a - b)
    if (!indices.length) return []
    const entry = { lesson: i + 1, lines: indices.map((index) => script[index]) }
    return indices.length === script.length
      ? [entry]
      : [
          {
            ...entry,
            cueNumbers: indices.map((index) => index + 1),
            omittedCues: script.length - indices.length,
          },
        ]
  })
  return history.length ? history : undefined
}
export type LessonContext =
  (Record<string, unknown> & { earlier?: ReturnType<typeof earlierSpeech> }) | null | undefined
