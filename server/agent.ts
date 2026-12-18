import { readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { z } from 'zod'
import { locate, type Anchor, type Edition } from '../shared/contracts.ts'
import { Advice, ModelSchema, Steering, type Engine } from '../shared/schema.ts'
import { pausedFrame } from '../engine/contact.ts'
import { readCourse, questions, saveQuestion, Missing } from './library.ts'
import { adapt } from './adapt.ts'
import type { DirectionSettings } from './director.ts'
import { ask, pausedContext, parseResponse, questionPrompt, revisionPrompt } from './teacher.ts'

export const agentOptions = {
  provider: { type: 'string' },
  model: { type: 'string' },
  'no-images': { type: 'boolean' },
  'review-provider': { type: 'string' },
  'review-model': { type: 'string' },
  'review-text-only': { type: 'boolean' },
  review: { type: 'boolean' },
  lesson: { type: 'string' },
  at: { type: 'string' },
  frame: { type: 'string' },
  through: { type: 'string' },
  screening: { type: 'string' },
  pick: { type: 'string' },
  scope: { type: 'string' },
  change: { type: 'string' },
  background: { type: 'string' },
  rigor: { type: 'string' },
  reply: { type: 'string' },
  base: { type: 'string' },
  label: { type: 'string' },
  update: { type: 'string' },
  manim: { type: 'boolean' },
  native: { type: 'boolean' },
} as const
type Options = {
  [K in keyof typeof agentOptions]?: (typeof agentOptions)[K]['type'] extends 'string'
    ? string
    : boolean
}

export const chosenModel = (values: Options) =>
  ModelSchema.parse({
    provider: values.provider,
    model: values.model,
    vision: values['no-images'] ? false : undefined,
  })
export function chosenReviewer(values: Options) {
  if (!values['review-provider'] && !values['review-model'] && !values['review-text-only']) return
  const same = !values['review-provider'] || values['review-provider'] === values.provider
  return ModelSchema.parse({
    provider: values['review-provider'] ?? values.provider,
    model: values['review-model'] ?? (same ? values.model : undefined),
    vision: values['review-text-only'] || (same && values['no-images']) ? false : undefined,
  })
}
export function renderer(values: Options): Engine {
  if (values.manim && values.native) throw new Error('Choose a single geometry renderer.')
  return values.manim ? 'manim' : values.native ? 'native' : 'auto'
}
function at(edition: Edition, id?: string, time?: string): Anchor {
  const lesson = edition.course.lessons.find((item) => item.id === id)
  if (!lesson)
    throw new Error('Choose --lesson from ' + edition.course.lessons.map((l) => l.id).join(', '))
  const movie = edition.media[lesson.id]
  const seconds = z.coerce.number().min(0).max(movie.duration).parse(time)
  const { cue } = locate(lesson, movie, seconds)
  return { lesson: lesson.id, seconds, section: cue.section, beat: cue.beat }
}

// Return just the chapter index until a caller chooses a lesson. This keeps a
// whole course of narration, word alignments and visuals out of the context window.
export async function readTimeline(course: string, lesson?: string) {
  const { active } = await readCourse(course)
  const selected = active.course.lessons.filter((l) => !lesson || l.id === lesson)
  if (!selected.length) throw new Missing('Choose a lesson from the course timeline.')
  return {
    course,
    edition: active.id,
    title: active.course.title,
    lessons: selected.map((l) => {
      const movie = active.media[l.id]
      const sections = l.sections.map((s) => {
        const cues = movie.cues.filter((c) => c.section === s.id)
        return {
          id: s.id,
          title: s.title,
          start: cues[0].start,
          end: cues.at(-1)!.end,
          ...(lesson
            ? {
                cues: cues.map(({ start, end, beat }) => ({
                  start,
                  end,
                  beat,
                  say: s.beats[beat].say,
                })),
              }
            : {}),
        }
      })
      return { id: l.id, title: l.title, duration: movie.duration, sections }
    }),
  }
}

export async function workAt(
  command: 'inspect' | 'ask' | 'revise',
  id: string,
  arg: string | undefined,
  values: Options,
  direction?: DirectionSettings,
) {
  const { active } = await readCourse(id)
  if (values.base && values.base !== active.id)
    throw new Error('That edition changed. Inspect the current edition again.')
  if (command === 'revise' && values.screening) {
    const suggestion = z
      .object({
        edition: z.string(),
        movie: z.string(),
        lesson: z.string(),
        cuts: z.array(
          z.object({
            anchor: z.object({
              seconds: z.number().min(0),
              section: z.string(),
              beat: z.number().int().nonnegative(),
            }),
            through: z.number().int().nonnegative(),
            question: z.string().max(380),
            instruction: z.string().max(1070),
          }),
        ),
      })
      .parse(JSON.parse(await readFile(values.screening, 'utf8')))
    if (suggestion.edition !== active.id || active.media[suggestion.lesson]?.id !== suggestion.movie)
      throw new Error('Review the current movie before applying a suggestion.')
    const index =
      z.coerce
        .number()
        .int()
        .min(1)
        .max(suggestion.cuts.length)
        .parse(values.pick ?? 1) - 1
    const cut = suggestion.cuts[index]
    const end = active.media[suggestion.lesson].cues.find(
      (c) => c.section === cut.anchor.section && c.beat === cut.through,
    )
    if (!end) throw new Error('Unknown end of the selected cut.')
    values = {
      ...values,
      scope: 'beat',
      lesson: suggestion.lesson,
      at: String(cut.anchor.seconds),
      through: String(end.spokenEnd),
      change: [cut.instruction, cut.question, values.change].filter(Boolean).join('\n'),
    }
  }
  const anchor = at(active, values.lesson, values.at)
  const history = await questions(id, active)
  if (command === 'inspect') {
    const context = await pausedContext(active, anchor)
    if (values.frame) await writeFile(values.frame, await pausedFrame(active, anchor), { flag: 'wx' })
    return {
      id,
      base: active.id,
      anchor,
      context,
      sources: active.course.sources,
      questions: history.filter((q) => q.anchor.lesson === anchor.lesson),
    }
  }
  const manual = values.reply ? await readFile(values.reply, 'utf8') : undefined
  if (manual !== undefined && values.provider)
    throw new Error('Use either a manual reply or a provider.')
  if (manual !== undefined && !manual.trim()) throw new Error('The reply file is empty.')
  if (command === 'ask') {
    const question = z.string().trim().min(1).max(2000).parse(arg)
    if (!manual && !values.provider)
      return questionPrompt(active, anchor, question, history, await pausedContext(active, anchor))
    const answer = manual
      ? Advice.parse(parseResponse(manual))
      : await ask(active, anchor, question, history, { model: chosenModel(values) })
    return saveQuestion(id, {
      edition: active.id,
      movie: active.media[anchor.lesson].id,
      anchor,
      question,
      answer,
    })
  }
  const end = values.through !== undefined ? at(active, values.lesson, values.through) : undefined
  if (end && (end.section !== anchor.section || end.seconds < anchor.seconds))
    throw new Error('Choose an end time in the same section, after the start time.')
  const edit = Steering.parse({
    mode: values.scope ?? 'beat',
    anchor,
    instruction: values.change,
    through: end?.beat,
    engine: renderer(values),
    rigor: values.rigor,
    background: values.background,
  })
  if (!manual && !values.provider) {
    if (edit.mode === 'course' || edit.mode === 'remaining')
      throw new Error('Multi-lesson changes require --provider for the planning and writing passes.')
    return revisionPrompt(active, edit, history, await pausedContext(active, anchor))
  }
  if (!arg || existsSync(arg))
    throw new Error('Supply a new destination JSON file for the proposed revision.')
  const model = manual ? { provider: 'compatible' as const } : chosenModel(values)
  const draft = await adapt(
    active,
    edit,
    history,
    { model, reviewer: chosenReviewer(values), report: (stage) => console.error(stage) },
    manual,
    direction,
    values.review,
  )
  await writeFile(arg, JSON.stringify(draft, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  return { draft: arg, update: id, base: active.id, anchor, scope: edit.mode }
}
