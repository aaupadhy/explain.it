import { earlierSpeech } from './audience.ts'
import { blindReview } from './blind.ts'
import { type Course, type Steering } from '../shared/schema.ts'
import { type Edition, type Question } from '../shared/contracts.ts'
import { pausedFrame } from '../engine/contact.ts'
import { visionEnabled } from './models.ts'
import { productionRun } from './checkpoints.ts'
import { storyboardLesson } from './narrative.ts'
import { DraftValidationError, moment, revise, writeLesson, type Writer } from './teacher.ts'
import { directCourse, editedCues, type DirectionSettings } from './director.ts'

// An edit should fit back into the actual movie. Use frames either side
// of the cut and the learner's exact pause to keep the visual reference.
export async function cutReferences(edition: Edition, edit: Steering, signal?: AbortSignal) {
  const { anchor, mode } = edit
  if (mode !== 'insert' && mode !== 'beat' && mode !== 'section') return []
  const movie = edition.media[anchor.lesson]
  const { cue } = moment(edition, anchor)
  const start = movie.cues.indexOf(cue)
  const next =
    mode === 'section'
      ? movie.cues.findIndex((c, i) => i > start && c.section !== anchor.section)
      : start + 1 + (mode === 'beat' ? (edit.through ?? anchor.beat) - anchor.beat : 0)
  const first = mode === 'section' ? movie.cues.find((c) => c.section === anchor.section)! : cue
  const before = mode === 'insert' ? cue.end : first.start
  const after = movie.cues[next]?.start ?? movie.duration
  const times = [
    ...(before > 0 ? [Math.max(0, before - 0.12)] : []),
    anchor.seconds,
    ...(after < movie.duration ? [Math.min(movie.duration, after + 0.38)] : []),
  ]
  const panels = []
  for (const seconds of times) panels.push(await pausedFrame(edition, { ...anchor, seconds }, signal))
  return panels
}

async function checkReplacement(before: Edition, course: Course, edit: Steering, writer: Writer) {
  const { lesson, section, beat } = edit.anchor
  const l = course.lessons.find((l) => l.id === lesson)!
  const s = l.sections.findIndex((entry) => entry.id === section)
  const original = before.course.lessons.find((item) => item.id === lesson)!.sections[s]
  const offset = l.sections.slice(0, s).reduce((n, section) => n + section.beats.length, 0)
  const index = edit.mode === 'section' ? 0 : beat + Number(edit.mode === 'insert')
  const removed =
    edit.mode === 'section'
      ? original.beats.length
      : edit.mode === 'insert'
        ? 0
        : (edit.through ?? beat) - beat + 1
  const count = l.sections[s].beats.length - original.beats.length + removed
  const first = offset + index + 1
  const profile = l.sections[s].beats[index].learner
  return blindReview(
    writer,
    { ...course.brief, ...profile },
    { title: l.title, objective: l.objective },
    l.sections.flatMap((s) => s.beats.map((b) => b.say)),
    l.check,
    { request: edit.instruction, change: edit.mode },
    { first, last: first + count - 1 },
    earlierSpeech(course.lessons, course.lessons.indexOf(l)),
  )
}

export async function adapt(
  edition: Edition,
  edit: Steering,
  history: Question[],
  w: Writer,
  manual?: string,
  direction?: DirectionSettings,
  review = direction?.review ?? false,
) {
  if (manual) return revise(edition, edit, history, w, manual)
  return productionRun(w, { edition: edition.id, edit, direction, review }, async (writer) => {
    const images = visionEnabled(writer.model)
      ? await cutReferences(edition, edit, writer.signal)
      : undefined
    const artist = { ...writer, images }
    const write = (request: Steering) =>
      revise(
        edition,
        request,
        history,
        artist,
        undefined,
        direction?.review
          ? async (prod, outline, i, author, context) =>
              (await storyboardLesson(prod, outline, i, author, context, true)).lesson
          : review
            ? (prod, outline, i, author, context) =>
                writeLesson(prod, outline, i, author, context, true)
            : undefined,
      )
    let draft = await write(edit)
    if (review && (edit.mode === 'insert' || edit.mode === 'beat' || edit.mode === 'section')) {
      writer.report?.('Checking the new explanation in context', 0, 1)
      const result = await checkReplacement(edition, draft, edit, writer)
      if (result.issues.length) {
        const instruction =
          edit.instruction +
          '\nA new learner got lost. Fix the explanation and its picture together.\n' +
          JSON.stringify(result.issues)
        draft = await write({ ...edit, instruction })
        const remaining = await checkReplacement(edition, draft, edit, writer)
        if (remaining.issues.length)
          throw new DraftValidationError(
            'The replacement still needs a clearer explanation. ' +
              remaining.issues.map((i) => i.problem + ' ' + i.needed).join(' '),
          )
      }
    }
    if (!direction) return draft
    writer.report?.('Matching the replacement to the movie', 0, 1)
    const settings = {
      ...direction,
      instruction: [edit.instruction, direction.instruction].filter(Boolean).join('\n').slice(0, 1800),
    }
    return directCourse(draft, artist, settings, editedCues(edition.course, draft, edit))
  })
}
