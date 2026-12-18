import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { seed, readCourse, finishRevision, restore, quoteRevision } from '../server/library.ts'
import { recordScreening, lastScreening } from '../server/screening.ts'
import type { Screening } from '../shared/contracts.ts'

test('unchanged reviews survive edits and restoration of their own edition', async (t) => {
  const old = process.env.EXPLAIN_HOME
  const home = await mkdtemp(join(tmpdir(), 'review-history-'))
  process.env.EXPLAIN_HOME = home
  t.after(async () => {
    if (old === undefined) delete process.env.EXPLAIN_HOME
    else process.env.EXPLAIN_HOME = old
    await rm(home, { recursive: true, force: true })
  })
  await seed()
  const { id, active } = await readCourse('two-knobs')
  const lesson = active.course.lessons[0].id
  const review = {
    edition: active.id,
    lesson,
    movie: active.media[lesson].id,
    cuts: [{ question: 'Concern' }],
  } as Screening
  await recordScreening(active, review)
  const next = await finishRevision(
    { candidate: { ...active, id: randomUUID(), label: 'Edit' }, changed: [] },
    { id, base: active.id, label: 'Edit' },
  )
  assert.equal((await lastScreening(next.active, lesson))?.cuts.length, 1)
  assert.equal(next.suggestions, 1)
  assert.deepEqual(next.unreviewed, [])
  const modified = structuredClone(next.active)
  modified.id = randomUUID()
  modified.course.lessons[0].check.question += ' changed'
  const invalidated = await finishRevision(
    { candidate: modified, changed: [] },
    { id, base: next.active.id, label: 'Changed practice' },
  )
  assert.deepEqual(invalidated.unreviewed, [lesson])
  assert.equal(await lastScreening(invalidated.active, lesson), null)
  const restored = await restore(id, active.id, invalidated.active.id)
  assert.equal((await lastScreening(restored.active, lesson))?.cuts.length, 1)
})

test('a changed next objective invalidates the preceding review', async (t) => {
  const old = process.env.EXPLAIN_HOME
  const home = await mkdtemp(join(tmpdir(), 'review-next-'))
  process.env.EXPLAIN_HOME = home
  t.after(async () => {
    if (old === undefined) delete process.env.EXPLAIN_HOME
    else process.env.EXPLAIN_HOME = old
    await rm(home, { recursive: true, force: true })
  })
  await seed()
  const { id, active } = await readCourse('two-knobs')
  const first = active.course.lessons[0]
  const second = { ...structuredClone(first), id: 'next' }
  const initial = structuredClone(active)
  initial.id = randomUUID()
  initial.course.lessons = [first, second]
  initial.media.next = initial.media[first.id]
  const saved = await finishRevision(
    { candidate: initial, changed: [] },
    { id, base: active.id, label: 'Two lessons' },
  )
  await recordScreening(saved.active, {
    edition: saved.active.id,
    lesson: first.id,
    movie: saved.active.media[first.id].id,
    cuts: [],
  } as unknown as Screening)
  const edit = { id, base: saved.active.id, label: 'Test review quote' }
  const picture = structuredClone(saved.active.course)
  picture.lessons[0].sections[0].beats[0].hold = 7
  const visualQuote = await quoteRevision(picture, edit)
  assert.deepEqual(visualQuote.changed, [first.id])
  assert.deepEqual(
    visualQuote.reviewLessons,
    [first.id],
    'a different hold does not change prior speech',
  )
  const spoken = structuredClone(saved.active.course)
  spoken.lessons[0].sections[0].beats[0].say = 'The listener heard a new premise.'
  assert.deepEqual((await quoteRevision(spoken, edit)).reviewLessons, [first.id, second.id])
  const learner = structuredClone(saved.active.course)
  learner.brief.background = 'A different starting point'
  const learnerQuote = await quoteRevision(learner, edit)
  assert.deepEqual(learnerQuote.changed, [])
  assert.deepEqual(learnerQuote.reviewLessons, [first.id, second.id])
  const changed = structuredClone(saved.active)
  changed.id = randomUUID()
  changed.course.lessons[1].objective += ' changed'
  assert.deepEqual((await quoteRevision(changed.course, edit)).reviewLessons, [first.id, second.id])
  const next = await finishRevision(
    { candidate: changed, changed: [] },
    { id, base: saved.active.id, label: 'Next objective' },
  )
  assert.ok(next.unreviewed.includes(first.id))
  assert.equal(await lastScreening(next.active, first.id), null)
})
