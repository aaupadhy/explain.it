import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { earlierSpeech } from './audience.ts'
import { mkdir, readdir, readFile, copyFile, open, unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import {
  type Card,
  type CourseView,
  type Edition,
  type Movie,
  type Question,
  type Screening,
  type HistoryItem,
} from '../shared/contracts.ts'
import { Course } from '../shared/schema.ts'
import { atomic, cached, dataRoot, hasCode, json, save } from '../engine/files.ts'
import { movieKey, movieRoot, renderCourse, type RenderOptions } from '../engine/render.ts'
import { speechQuote } from '../engine/passage.ts'
import { previousReadings, prepareReadings, retainReadings } from './readings.ts'
import type { Writer } from './teacher.ts'
import { lastScreening, recordScreening, screenLesson } from './screening.ts'
import { productionRun } from './checkpoints.ts'
import { bakeSpatial } from '../engine/bake.ts'
import { checkCaptionEvidence, transcript } from '../engine/captions.ts'

export class Conflict extends Error {}
export class Missing extends Error {}
const safe = (id: string) => {
  if (!/^[a-z0-9-]{1,64}$/.test(id)) throw new Missing('Invalid identifier.')
  return id
}
const root = () => join(dataRoot(), 'courses')
const book = (id: string) => join(root(), safe(id))
const entry = (id: string, rev: string) => join(book(id), 'editions', safe(rev) + '.json')
// Only an install writes this marker. Any edit, import or restore clears it.
type Index = { active: string; history: HistoryItem[]; sample?: true }
const index = (id: string) => json<Index>(join(book(id), 'index.json'))
export const edition = (id: string, rev: string) => json<Edition>(entry(id, rev))

export async function readCourse(id: string, rev?: string): Promise<CourseView> {
  try {
    const state = await index(id)
    if (rev && !state.history.some((h) => h.id === rev)) throw new Missing('Unknown edition.')
    return { id, active: await edition(id, rev ?? state.active), history: state.history }
  } catch (error) {
    if (hasCode(error, 'ENOENT')) throw new Missing('Course not found.')
    throw error
  }
}
export async function cards(): Promise<Card[]> {
  await mkdir(root(), { recursive: true, mode: 0o700 })
  const dirs = await readdir(root(), { withFileTypes: true })
  const rows: Card[] = []
  for (const d of dirs.filter((d) => d.isDirectory())) {
    try {
      const { id, active, history } = await readCourse(d.name)
      const { title, summary, lessons } = active.course
      rows.push({
        id,
        title,
        summary,
        updated: history[0].created,
        lessons: lessons.length,
        duration: Object.values(active.media).reduce((n, m) => n + m.duration, 0),
        poster: active.media[lessons[0].id].id,
      })
    } catch (e) {
      if (!(e instanceof Missing)) throw e
    }
  }
  return rows.sort((a, b) => b.updated.localeCompare(a.updated))
}

async function commit(
  id: string,
  label: string,
  course: Course,
  media: Record<string, Movie>,
  base?: string,
  editionId = randomUUID() as string,
  sample?: true,
) {
  await mkdir(book(id), { recursive: true, mode: 0o700 })
  const lock = join(book(id), '.publishing')
  const handle = await open(lock, 'wx', 0o600).catch((e) => {
    if (hasCode(e, 'EEXIST'))
      throw new Conflict('Another edit is publishing. Refresh before trying again.')
    throw e
  })
  try {
    let before: Index | undefined
    try {
      before = await index(id)
    } catch (e) {
      if (!hasCode(e, 'ENOENT')) throw e
    }
    if (before?.active !== base)
      throw new Conflict(
        'The course changed while you were editing. The current edition is safe. Refresh to reapply your changes.',
      )
    const version = { id: editionId, created: new Date().toISOString(), label }
    const active = { ...version, course, media }
    const history = [version, ...(before?.history ?? [])]
    await save(entry(id, version.id), active)
    await save(join(book(id), 'index.json'), { active: version.id, history, sample })
    return { id, active, history }
  } finally {
    await handle.close()
    await unlink(lock)
  }
}
export function installArchive(course: Course, media: Record<string, Movie>) {
  return commit(randomUUID(), 'Imported from ZIP', course, media)
}
type Edit = { id: string; base: string; label: string; force?: boolean }
async function original(edit?: Edit) {
  if (!edit) return
  const previous = (await readCourse(edit.id)).active
  if (previous.id !== edit.base)
    throw new Conflict('Newer edits are available. Reload before submitting.')
  return previous
}
function compare(course: Course, previous?: Edition, force?: boolean) {
  const keep: Record<string, Movie> = {}
  const changed = course.lessons.filter((l) => {
    if (!previous || force) return true
    const old = previous.course.lessons.find((o) => o.id === l.id)
    if (!old || movieKey(l, course, 'full') !== movieKey(old, previous.course, 'full')) return true
    keep[l.id] = previous.media[l.id]
    return false
  })
  const pending = { ...course, lessons: changed }
  return { keep, pending, readings: previousReadings(pending, previous) }
}
export async function quoteRevision(course: Course, edit?: Edit) {
  const previous = await original(edit)
  const { pending, readings } = compare(course, previous, edit?.force)
  const changed = pending.lessons.map((l) => l.id)
  const inherited = new Set(readings.map((r) => r.beat))
  return {
    ...speechQuote(pending, inherited),
    recoveredLines: readings.length,
    changed,
    reviewLessons: reviewTargets(course, previous, changed),
  }
}
export async function prepareRevision(course: Course, opt: RenderOptions, edit?: Edit) {
  const { keep, pending, readings } = compare(course, await original(edit), edit?.force)
  if (readings.length) opt.report?.('Reusing narration from the previous edit', 0, 1)
  const prepared = await prepareReadings(pending, readings, opt.signal)
  const rendered = await bakeSpatial(prepared, opt)
  const updated = await renderCourse(rendered, opt)
  opt.signal?.throwIfAborted()
  retainReadings(rendered, readings, updated)
  const lessons = course.lessons.map((l) => rendered.lessons.find((r) => r.id === l.id) ?? l)
  const candidate: Edition = {
    id: randomUUID(),
    created: new Date().toISOString(),
    label: edit?.label ?? 'Original',
    course: { ...course, lessons },
    media: { ...keep, ...updated },
  }
  for (const lesson of lessons) await verifyTranscript(lesson, candidate.media[lesson.id])
  return { candidate, changed: Object.keys(updated) }
}

export type PreparedRevision = Awaited<ReturnType<typeof prepareRevision>>

// The worker has access only to the speech key. Review runs in the parent,
// before the atomic edition switch. Failed or cancelled reviews leave the
// previous course active. A disapproved cut is labelled for targeted editing.
export async function finishRevision(
  { candidate, changed }: PreparedRevision,
  edit?: Edit,
  screen?: Writer,
) {
  let suggestions = 0
  const unreviewed: string[] = []
  const previous = await original(edit)
  const targets = reviewTargets(candidate.course, previous, changed)
  for (const lesson of candidate.course.lessons) {
    if (screen && targets.includes(lesson.id)) {
      const result = await productionRun(
        screen,
        { screen: candidate.media[lesson.id].id, learner: candidate.course.brief },
        (w) => screenLesson(candidate, lesson.id, w),
      )
      suggestions += result.cuts.length
    } else {
      const old = previous && (await reusableReview(previous, candidate, lesson.id))
      if (old) {
        await recordScreening(candidate, { ...old, edition: candidate.id })
        suggestions += old.cuts.length
      } else unreviewed.push(lesson.id)
    }
  }
  screen?.signal?.throwIfAborted()
  return { ...(await commitPrepared(candidate, suggestions, edit)), unreviewed }
}

// Use the same context for the quote and the actual review. Earlier lessons
// contribute spoken words. A purely visual edit there need not trigger calls
// for every subsequent movie in a long course.
function sameReviewContext(previous: Course, candidate: Course, index: number) {
  if (index < 0 || previous.lessons[index]?.id !== candidate.lessons[index]?.id) return false
  const context = (course: Course) => ({
    brief: course.brief,
    lesson: course.lessons[index],
    prior: earlierSpeech(course.lessons, index),
    nextObjective: course.lessons[index + 1]?.objective,
  })
  return isDeepStrictEqual(context(previous), context(candidate))
}
function reviewTargets(course: Course, previous: Edition | undefined, changed: string[]) {
  return course.lessons
    .filter(
      (lesson, index) =>
        !previous || changed.includes(lesson.id) || !sameReviewContext(previous.course, course, index),
    )
    .map((lesson) => lesson.id)
}

async function reusableReview(previous: Edition, candidate: Edition, id: string) {
  const index = candidate.course.lessons.findIndex((l) => l.id === id)
  if (
    !sameReviewContext(previous.course, candidate.course, index) ||
    !isDeepStrictEqual(previous.media[id], candidate.media[id])
  )
    return null
  const review = await lastScreening(previous, id)
  if (
    review?.edition !== previous.id ||
    review.lesson !== id ||
    review.movie !== previous.media[id]?.id
  )
    return null
  return review
}

// An unattended run reviews candidates before deciding which version to
// keep. Commit only after every delivered movie has a matching review.
export async function publishReviewed(candidate: Edition, reviews: Screening[]) {
  const ids = candidate.course.lessons.map((l) => l.id)
  if (
    reviews.length !== ids.length ||
    reviews.some(
      (review, i) =>
        review.lesson !== ids[i] ||
        review.edition !== candidate.id ||
        review.movie !== candidate.media[ids[i]]?.id,
    )
  )
    throw new Error('Review every delivered lesson in order before publishing.')
  for (const review of reviews) await recordScreening(candidate, review)
  return commitPrepared(
    candidate,
    reviews.reduce((total, r) => total + r.cuts.length, 0),
  )
}

async function commitPrepared(candidate: Edition, suggestions: number, edit?: Edit) {
  const view = await commit(
    edit?.id ?? randomUUID(),
    suggestions
      ? 'Needs review · ' +
          suggestions +
          (suggestions === 1 ? ' suggestion' : ' suggestions') +
          ' · ' +
          candidate.label
      : candidate.label,
    candidate.course,
    candidate.media,
    edit?.base,
    candidate.id,
  )
  return { ...view, suggestions }
}

export async function publish(course: Course, opt: RenderOptions, edit?: Edit, screen?: Writer) {
  const prepared = await prepareRevision(course, opt, edit)
  opt.signal?.throwIfAborted()
  return finishRevision(prepared, edit, screen)
}

async function verifyTranscript(lesson: Course['lessons'][number], movie: Movie) {
  const dir = movieRoot(movie.id)
  checkCaptionEvidence(lesson, movie, await readFile(join(dir, 'captions.vtt'), 'utf8'))
  const path = join(dir, 'transcript.md')
  const expected = transcript(lesson, movie.cues)
  const current = await readFile(path, 'utf8').catch((e) => {
    if (!hasCode(e, 'ENOENT')) throw e
  })
  if (current !== expected) await atomic(path, expected)
}

export async function restore(id: string, rev: string, base: string) {
  const prior = (await readCourse(id, rev)).active
  const restored: Edition = {
    ...prior,
    id: randomUUID(),
    label: 'Restored ' + prior.label.slice(0, 90),
  }
  for (const lesson of restored.course.lessons) {
    const review = await reusableReview(prior, restored, lesson.id)
    if (review) await recordScreening(restored, { ...review, edition: restored.id })
  }
  return commit(id, restored.label, restored.course, restored.media, base, restored.id)
}
export async function questions(id: string, at?: Edition) {
  const dir = join(book(id), 'questions')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const files = (await readdir(dir)).filter((n) => n.endsWith('.json'))
  const data = await Promise.all(files.map((f) => json<Question>(join(dir, f))))
  data.sort((a, b) => a.created.localeCompare(b.created))
  if (!at) return data
  // A timestamp survives edits to other lessons and restores of the same
  // movie. Keep subsequent questions out of historical views. Older files
  // do not have a movie key, so resolve their original edition once.
  const legacy = new Map<string, Promise<Edition>>()
  const result: Question[] = []
  for (const q of data) {
    if (q.edition === at.id) {
      result.push(q)
      continue
    }
    if (q.created > at.created) continue
    const visible = at.media[q.anchor.lesson]
    if (!visible) continue
    let movie = q.movie
    if (!movie) {
      let prior = legacy.get(q.edition)
      if (!prior) {
        prior = edition(id, q.edition)
        legacy.set(q.edition, prior)
      }
      movie = (await prior).media[q.anchor.lesson]?.id
    }
    if (movie === visible.id) result.push(q)
  }
  return result
}
export async function saveQuestion(id: string, question: Omit<Question, 'id' | 'created'>) {
  const next = { id: randomUUID(), created: new Date().toISOString(), ...question }
  await save(join(book(id), 'questions', next.id + '.json'), next)
  return next
}

const examples = fileURLToPath(new URL('../examples/', import.meta.url))
export const samplePath = join(examples, 'convex-optimization.json')
export const showcase = [
  {
    id: 'optimizer',
    source: join(examples, 'optimizer.json'),
    preview: join(examples, 'preview', 'optimizer'),
  },
  { id: 'convex-optimization', source: samplePath, preview: join(examples, 'preview') },
  {
    id: 'redwood',
    source: join(examples, 'redwood.json'),
    preview: join(examples, 'preview', 'redwood'),
  },
  {
    id: 'two-knobs',
    source: join(examples, 'levels', 'knobs.json'),
    preview: join(examples, 'preview', 'knobs'),
  },
  {
    id: 'two-metrics',
    source: join(examples, 'levels', 'metric.json'),
    preview: join(examples, 'preview', 'metric'),
  },
  { id: 'heart', source: join(examples, 'heart.json'), preview: join(examples, 'preview', 'heart') },
  { id: 'levers', source: join(examples, 'levers.json'), preview: join(examples, 'preview', 'levers') },
  { id: 'gears', source: join(examples, 'gears.json'), preview: join(examples, 'preview', 'gears') },
]
export async function seed(refresh = false) {
  for (const demo of [...showcase].reverse()) await install(demo, refresh)
}
async function install({ id, source, preview }: (typeof showcase)[number], refresh: boolean) {
  let previous: Edition | undefined
  try {
    const current = await index(id)
    previous = await edition(id, current.active)
    // Before the marker was added, only an untouched bundled example could
    // have a single original edition under a reserved showcase ID.
    const pristine =
      current.history.length === 1 &&
      previous.label === 'Original' &&
      Object.values(previous.media).every((movie) => 'sourceMovie' in movie)
    if (!refresh && !current.sample && !pristine) return
  } catch (e) {
    if (!hasCode(e, 'ENOENT')) throw e
  }
  const course = Course.parse(await json(source))
  const bundled = await json<Record<string, Movie>>(join(preview, 'index.json'))
  if (
    !refresh &&
    previous &&
    JSON.stringify(previous.course) === JSON.stringify(course) &&
    course.lessons.every(
      (l) =>
        previous.media[l.id]?.id === bundled[l.id]?.id ||
        previous.media[l.id]?.id === movieKey(l, course, 'full'),
    )
  )
    return
  const media: Record<string, Movie> = {}
  for (const l of course.lessons) {
    const full = movieKey(l, course, 'full')
    try {
      media[l.id] = await json<Movie>(join(movieRoot(full), 'meta.json'))
      continue
    } catch (e) {
      if (!hasCode(e, 'ENOENT')) throw e
    }
    const m = bundled[l.id]
    media[l.id] = await cached(movieRoot(m.id), async (dir) => {
      for (const [ext, key] of [
        ['mp4', 'video.mp4'],
        ['vtt', 'captions.vtt'],
        ['jpg', 'poster.jpg'],
      ]) {
        await copyFile(join(preview, l.id + '.' + ext), join(dir, key))
      }
      const text = transcript(l, m.cues)
      const f = await open(join(dir, 'transcript.md'), 'w')
      try {
        await f.writeFile(text)
      } finally {
        await f.close()
      }
      return m
    })
  }
  for (const lesson of course.lessons) await verifyTranscript(lesson, media[lesson.id])
  if (previous) {
    if (
      JSON.stringify(previous.course) === JSON.stringify(course) &&
      course.lessons.every((l) => previous.media[l.id]?.id === media[l.id].id)
    )
      return
    await commit(id, 'Updated example', course, media, previous.id, undefined, true)
  } else
    try {
      await commit(id, 'Original', course, media, undefined, undefined, true)
    } catch (e) {
      if (!(e instanceof Conflict)) throw e
      await index(id)
    }
}
export async function readText(file: string) {
  return await readFile(file, 'utf8')
}
