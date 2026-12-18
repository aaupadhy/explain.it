import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, copyFile, open, unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import {
  type Card,
  type CourseView,
  type Edition,
  type Movie,
  type Question,
  type HistoryItem,
} from '../shared/contracts.ts'
import { Course } from '../shared/schema.ts'
import { cached, dataRoot, hasCode, json, save } from '../engine/files.ts'
import { movieKey, movieRoot, renderCourse, type RenderOptions } from '../engine/render.ts'
import { speechQuote } from '../engine/passage.ts'
import { previousReadings, prepareReadings, retainReadings } from './readings.ts'
import { bakeSpatial } from '../engine/bake.ts'
import { transcript } from '../engine/captions.ts'

export class Conflict extends Error {}
export class Missing extends Error {}
const safe = (id: string) => {
  if (!/^[a-z0-9-]{1,64}$/.test(id)) throw new Missing('Invalid identifier.')
  return id
}
const root = () => join(dataRoot(), 'courses')
const book = (id: string) => join(root(), safe(id))
const entry = (id: string, rev: string) => join(book(id), 'editions', safe(rev) + '.json')
type Index = { active: string; history: HistoryItem[] }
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
    const version = { id: randomUUID(), created: new Date().toISOString(), label }
    const active = { ...version, course, media }
    const history = [version, ...(before?.history ?? [])]
    await save(entry(id, version.id), active)
    await save(join(book(id), 'index.json'), { active: version.id, history })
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
  const { pending, readings } = compare(course, await original(edit), edit?.force)
  const inherited = new Set(readings.map((r) => r.beat))
  return {
    ...speechQuote(pending, inherited),
    recoveredLines: readings.length,
    changed: pending.lessons.map((l) => l.id),
  }
}
export async function publish(course: Course, opt: RenderOptions, edit?: Edit) {
  const { keep, pending, readings } = compare(course, await original(edit), edit?.force)
  if (readings.length) opt.report?.('Reusing narration from the previous edit', 0, 1)
  const prepared = await prepareReadings(pending, readings, opt.signal)
  const rendered = await bakeSpatial(prepared, opt)
  const updated = await renderCourse(rendered, opt)
  opt.signal?.throwIfAborted()
  retainReadings(rendered, readings, updated)
  const lessons = course.lessons.map((l) => rendered.lessons.find((r) => r.id === l.id) ?? l)
  return commit(
    edit?.id ?? randomUUID(),
    edit?.label ?? 'Original',
    { ...course, lessons },
    { ...keep, ...updated },
    edit?.base,
  )
}
export async function restore(id: string, rev: string, base: string) {
  const prior = (await readCourse(id, rev)).active
  return commit(id, 'Restored ' + prior.label.slice(0, 90), prior.course, prior.media, base)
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
    if (!refresh) return
    previous = await edition(id, current.active)
  } catch (e) {
    if (!hasCode(e, 'ENOENT')) throw e
  }
  const course = Course.parse(await json(source))
  const bundled = await json<Record<string, Movie>>(join(preview, 'index.json'))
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
  if (previous) {
    if (
      JSON.stringify(previous.course) === JSON.stringify(course) &&
      course.lessons.every((l) => previous.media[l.id]?.id === media[l.id].id)
    )
      return
    await commit(id, 'Updated example', course, media, previous.id)
  } else
    try {
      await commit(id, 'Original', course, media)
    } catch (e) {
      if (!(e instanceof Conflict)) throw e
      await index(id)
    }
}
export async function readText(file: string) {
  return await readFile(file, 'utf8')
}
