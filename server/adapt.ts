import { type Steering } from '../shared/schema.ts'
import { type Edition, type Question } from '../shared/contracts.ts'
import { pausedFrame } from '../engine/contact.ts'
import { visionEnabled } from './models.ts'
import { productionRun } from './checkpoints.ts'
import { storyboardLesson } from './narrative.ts'
import { moment, revise, type Writer } from './teacher.ts'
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

export async function adapt(
  edition: Edition,
  edit: Steering,
  history: Question[],
  w: Writer,
  manual?: string,
  direction?: DirectionSettings,
) {
  if (manual) return revise(edition, edit, history, w, manual)
  return productionRun(w, { edition: edition.id, edit, direction }, async (writer) => {
    const images = visionEnabled(writer.model)
      ? await cutReferences(edition, edit, writer.signal)
      : undefined
    const artist = { ...writer, images }
    const draft = await revise(
      edition,
      edit,
      history,
      artist,
      undefined,
      direction?.review
        ? async (prod, outline, i, author, context) =>
            (await storyboardLesson(prod, outline, i, author, context, true)).lesson
        : undefined,
    )
    if (!direction) return draft
    writer.report?.('Matching the replacement to the movie', 0, 1)
    const settings = {
      ...direction,
      instruction: [edit.instruction, direction.instruction].filter(Boolean).join('\n').slice(0, 1800),
    }
    return directCourse(draft, artist, settings, editedCues(edition.course, draft, edit))
  })
}
