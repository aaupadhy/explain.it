import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  Course,
  Steering,
  type DraftLesson,
  type Brief,
  type DraftSection,
  type Lesson,
} from '../shared/schema.ts'
import type { Anchor, Edition, Movie } from '../shared/contracts.ts'
import {
  moment,
  pausedContext,
  outlineFor,
  portableDraft,
  questionPrompt,
  revise,
  writeCourse,
  type Writer,
} from '../server/teacher.ts'
import { movieKey } from '../engine/render.ts'
import { adapt } from '../server/adapt.ts'
import { DirectionSettings } from '../server/director.ts'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

function read(file: string) {
  return JSON.parse(readFileSync(new URL('../examples/' + file, import.meta.url), 'utf8'))
}
const source = Course.parse(read('convex-optimization.json'))
const original: Edition = {
  id: 'test-edition',
  label: 'Original',
  created: '',
  course: source,
  media: read('preview/index.json'),
}
const proofTime = (beat: number) =>
  original.media.proof.cues.find((c) => c.section === 'proof-step' && c.beat === beat)!.start + 0.1
const at: Anchor = { lesson: 'proof', section: 'proof-step', beat: 1, seconds: proofTime(1) }
const student = {
  background: 'I count in halves and tenths. I have never done algebra.',
  rigor: 'intuitive' as const,
}
const instruction = 'Use two prices I could pay at a shop.'
const replacement = {
  say: 'Mix one tenth of the lower price with nine tenths of the first.',
  visual: {
    kind: 'bars' as const,
    headline: 'Mixing prices',
    items: [
      { label: 'Today', value: 10 },
      { label: 'Discount', value: 6 },
    ],
  },
}
const basic = Steering.parse({ mode: 'beat', anchor: at, instruction, ...student })
const model = { provider: 'compatible' as const }
const answer = { beats: [replacement] }
function writer(outputs: unknown[], calls: string[] = []): Writer {
  return {
    model,
    request: async (input) => {
      calls.push(input.prompt)
      const next = outputs.shift()
      if (!next) throw new Error('Unexpected request')
      return typeof next === 'string' ? next : JSON.stringify(next)
    },
  }
}
function rawLesson(l: Lesson): DraftLesson {
  return {
    title: l.title,
    objective: l.objective,
    sections: l.sections.map(({ title, beats, program }) => ({
      title,
      ...(program ? { program } : {}),
      beats: structuredClone(beats),
    })),
    check: l.check,
  }
}
test('a targeted rewrite carries its background into subsequent questions only inside the affected clips', async () => {
  const logs: string[] = []
  const updated = await revise(original, basic, [], writer([answer], logs))
  assert.ok(logs[0].includes(student.background))
  const edition = { ...original, course: updated }
  const proof = updated.lessons[1]
  assert.equal(proof.sections[1].beats[1].say, replacement.say)
  assert.deepEqual(moment(edition, at).current.learner, student)
  assert.ok(questionPrompt(edition, at, 'What just happened?', []).includes(student.background))
  assert.equal(
    moment(edition, { ...at, seconds: proofTime(0), beat: 0 }).context.learner.background,
    source.brief.background,
  )
  assert.deepEqual(source.lessons[0], updated.lessons[0])
  assert.deepEqual(source.lessons.slice(2), updated.lessons.slice(2))
  assert.equal(source.lessons[1].sections[1].beats[1].learner, undefined)
  assert.deepEqual(source.brief, updated.brief)
  const originalHash = movieKey(proof, updated, 'hd')
  delete proof.sections[1].beats[1].learner
  assert.equal(originalHash, movieKey(proof, updated, 'hd'))
})
test('rewrite a selected range without moving or duplicating either neighbor', async () => {
  const s = source.lessons[1].sections[1],
    requests: string[] = []
  const updated = await revise(original, { ...basic, through: 2 }, [], writer([answer], requests))
  const next = updated.lessons[1].sections[1]
  assert.equal(next.id, s.id)
  assert.equal(next.beats.length, s.beats.length - 1)
  assert.deepEqual(next.beats.slice(2), s.beats.slice(3))
  assert.deepEqual(next.beats[0], s.beats[0])
  assert.equal(next.beats[1].say, replacement.say)
  assert.deepEqual(updated.lessons[1].sections[2], source.lessons[1].sections[2])
  assert.ok(requests[0].includes(s.beats[2].say))
  assert.ok(requests[0].includes(s.beats[3].say))
  assert.ok(!Steering.safeParse({ ...basic, through: 0 }).success)
  await assert.rejects(revise(original, { ...basic, through: 13 }, [], writer([])), /outside/)
})
test('a second reviewer challenges only the changed lines, retries once and blocks a repeat miss', async (t) => {
  const old = process.env.EXPLAIN_HOME
  const home = await mkdtemp(join(tmpdir(), 'explain-blind-edit-'))
  process.env.EXPLAIN_HOME = home
  t.after(async () => {
    if (old === undefined) delete process.env.EXPLAIN_HOME
    else process.env.EXPLAIN_HOME = old
    await rm(home, { recursive: true, force: true })
  })
  const offsets = original.media.proof.cues
  const cue = offsets.findIndex((c) => c.section === at.section && c.beat === at.beat) + 1
  const revised = {
    ...replacement,
    say: 'Nine portions cost a dollar each. One costs sixty cents. Altogether you spend nine dollars and sixty cents.',
  }
  const heard = {
    about: 'A cheaper mixture.',
    evidence: 'Two posted prices.',
    lost: 'How much do I actually pay?',
    prediction: 'My bill falls.',
  }
  const gap = { issues: [{ cue, problem: 'No amount paid.', needed: 'Show what each portion costs.' }] }
  const fixed = { beats: [revised] }
  const reviewer = { provider: 'compatible' as const, model: 'a-different-model' }
  async function run(accept: boolean) {
    const seq = [
      answer,
      heard,
      gap,
      fixed,
      { ...heard, lost: 'I follow the calculation.' },
      accept ? { issues: [] } : gap,
    ]
    const requests: string[] = []
    const models: string[] = []
    const source = writer(seq, requests)
    const w: Writer = {
      ...source,
      reviewer,
      request: async (req) => {
        models.push(req.model.model ?? 'author')
        return source.request!(req)
      },
    }
    const result = await adapt(original, basic, [], w, undefined, undefined, true)
    assert.deepEqual(models, [
      'author',
      reviewer.model,
      reviewer.model,
      'author',
      reviewer.model,
      reviewer.model,
    ])
    assert.ok(requests[1].includes(replacement.say))
    assert.ok(!requests[1].includes(original.course.lessons[1].objective))
    assert.ok(requests[2].includes('cues ' + cue + ' through ' + cue))
    assert.ok(requests[3].includes('Show what each portion costs.'))
    assert.ok(requests[4].includes(revised.say))
    return result
  }
  const corrected = await run(true)
  assert.equal(corrected.lessons[1].sections[1].beats[1].say, revised.say)
  assert.deepEqual(corrected.lessons[1].sections[0], original.course.lessons[1].sections[0])
  await assert.rejects(run(false), /replacement still needs/)
})
test('invalid storyboard triggers bounded repair before updating a section', async () => {
  const calls: string[] = []
  const good: DraftSection = { title: 'New section', beats: [replacement] }
  const result = await revise(
    original,
    { ...basic, mode: 'section' },
    [],
    writer(['invalid', { title: 'Bad', beats: [] }, good], calls),
  )
  assert.equal(calls.length, 3)
  assert.ok(calls[1].includes('Validation found'))
  assert.ok(calls[2].includes('beats'))
  assert.equal(result.lessons[1].sections[1].beats.length, 1)
  assert.equal(result.lessons[1].sections[1].id, at.section)
  assert.deepEqual(result.lessons[1].sections[0], source.lessons[1].sections[0])
  await assert.rejects(revise(original, basic, [], writer(['bad', 'bad', 'bad'])), /two repairs/)
})
test('model output cannot smuggle media or executable code into a scene', async () => {
  const media = {
    ...replacement,
    visual: { kind: 'media', headline: 'Missing', asset: 'a'.repeat(64), fit: 'contain' },
  }
  await assert.rejects(
    revise(original, basic, [], writer([]), JSON.stringify({ beats: [media] })),
    /asset/,
  )
  await assert.rejects(
    revise(
      original,
      basic,
      [],
      writer([]),
      JSON.stringify({ beats: [{ ...replacement, script: 'bad' }] }),
    ),
    /script/,
  )
  await assert.rejects(
    revise(
      original,
      basic,
      [],
      writer([]),
      JSON.stringify({ beats: [{ ...replacement, learner: student }] }),
    ),
    /learner/,
  )
})
test('one-lesson and remaining-course requests preserve the earlier playlist', async () => {
  const updatedLesson = { ...rawLesson(source.lessons[1]), title: 'A price test' }
  const one = await revise(original, { ...basic, mode: 'lesson' }, [], writer([updatedLesson]))
  assert.equal(one.lessons[1].id, at.lesson)
  assert.equal(one.lessons[1].title, updatedLesson.title)
  assert.deepEqual(one.lessons.slice(2), source.lessons.slice(2))
  const plan = outlineFor(source)
  // A four-minute rewrite fits the opening and worked example. Some reference
  // cuts run past five minutes and would correctly trigger a pacing repair.
  const lessonReplies = source.lessons.map((lesson) =>
    rawLesson({ ...lesson, sections: lesson.sections.slice(0, 2) }),
  )
  plan.lessons[1].title = 'A new path'
  const rest = await revise(
    original,
    { ...basic, mode: 'remaining' },
    [],
    writer([plan, ...structuredClone(lessonReplies.slice(1))]),
  )
  assert.deepEqual(rest.lessons[0], source.lessons[0])
  assert.equal(rest.lessons[1].title, plan.lessons[1].title)
  assert.deepEqual(rest.lessons[2].sections[0].beats[0].learner, student)
  assert.deepEqual(rest.brief, source.brief)
  const recut = await revise(
    original,
    { ...basic, mode: 'course' },
    [],
    writer([plan, ...structuredClone(lessonReplies)]),
  )
  assert.equal(recut.brief.rigor, student.rigor)
  assert.equal(recut.brief.background, student.background)
  assert.ok(recut.brief.preferences.includes(instruction))
  assert.deepEqual(
    recut.lessons.map((l) => l.id),
    source.lessons.map((l) => l.id),
  )
})
test('a reviewed lesson rewrite auditions two takes and directs only the new audience', async (t) => {
  const home = process.env.EXPLAIN_HOME
  const root = await mkdtemp(join(tmpdir(), 'explain-rewrite-'))
  process.env.EXPLAIN_HOME = root
  t.after(async () => {
    if (home === undefined) delete process.env.EXPLAIN_HOME
    else process.env.EXPLAIN_HOME = home
    await rm(root, { recursive: true, force: true })
  })
  const edition = structuredClone(original)
  edition.course.lessons = edition.course.lessons.slice(0, 2)
  edition.course.brief.lessonCount = 2
  edition.course.brief.minutes = 1
  const excerpt = Course.parse(read('levels/knobs.json')).lessons[0]
  const { title, beats } = excerpt.sections[0]
  const take = { paragraphs: beats.map((b) => b.say), check: excerpt.check }
  const question = 'Do the two moves cancel?'
  const winning = 'Blue counts twice.'
  const treatment = {
    candidates: [1, 2, 3].map((i) => ({
      question,
      experiment: 'Move ' + i,
      insight: winning,
      weakness: 'The direction needs a sign.',
    })),
    pick: 1,
    opening: question,
    hinge: winning,
    objection: 'Both move by one.',
    payoff: 'The score changes.',
  }
  for (const mode of ['lesson', 'remaining'] as const) {
    const calls: string[] = []
    const parts = beats.map((b, i) => ({ paragraph: i + 1, show: b.visual.headline }))
    const responses = [
      ...(mode === 'remaining' ? [outlineFor(edition.course)] : []),
      treatment,
      { ...take, paragraphs: ['Can you predict the result?', ...take.paragraphs.slice(1)] },
      take,
      { choice: 'B', listener: 'The knobs are weighted.', repairs: [] },
      { choice: 'A', listener: 'The weights explain the difference.', repairs: [] },
      {
        crux: winning,
        misconception: 'The moves cancel.',
        evidence: 'Count the dots.',
        sections: [{ title, beats: parts }],
      },
      { reconstruction: winning, prediction: 'The score rises.', changes: [] },
      {
        about: 'Weighted knobs',
        evidence: 'Blue counts twice.',
        lost: 'Nowhere',
        prediction: 'One more object gives one more count',
      },
      { issues: [] },
      { shots: beats.map((b) => b.visual) },
      {
        calls: [
          {
            name: 'keep_diagram',
            arguments: { targets: beats.map((_, i) => '1.' + (i + 1)), why: 'Count the dots.' },
          },
        ],
      },
    ]
    const result = await adapt(
      edition,
      { ...basic, mode, engine: 'native' },
      [],
      writer(responses, calls),
      undefined,
      DirectionSettings.parse({
        review: true,
        engine: 'native',
        choices: { image: 'off', video: 'off' },
      }),
    )
    assert.equal(responses.length, 0)
    assert.deepEqual(result.lessons[0], edition.course.lessons[0])
    const rewritten = result.lessons[1]
    assert.equal(rewritten.id, at.lesson)
    assert.deepEqual(
      rewritten.sections[0].beats.map((b) => b.say),
      take.paragraphs,
    )
    assert.deepEqual(rewritten.sections[0].beats[0].learner, student)
    assert.ok(calls.at(-1)!.includes(student.background))
    assert.ok(
      !calls.at(-1)!.includes(edition.course.brief.background),
      'director received the old background',
    )
  }
})

test('manual and model generation share the source format and the optional critic can request repairs', async () => {
  const brief: Brief = { ...source.brief, lessonCount: 1, minutes: 6 }
  const settings = {
    brief,
    engine: 'native' as const,
    voice: source.voice,
    palette: source.palette,
    sources: source.sources,
  }
  const plan = outlineFor(source)
  plan.lessons = plan.lessons.slice(0, 1)
  const raw = rawLesson(source.lessons[0])
  const handoff = await portableDraft(settings, JSON.stringify({ ...plan, lessons: [raw] }))
  const calls: string[] = []
  const design = {
    ...plan.lessons[0],
    question: 'Which bill is lower?',
    startingAssumption: 'Only average volume matters',
    experiment: 'Compare the bills',
    inferenceSteps: ['Compare the chord to the curve'],
    transfer: 'Pick two new settings',
    technicalAssumptions: 'Algebra',
  }
  const reviewed = await writeCourse(
    settings,
    plan,
    writer(
      [
        design,
        raw,
        { issues: ['Check the minimum.'] },
        raw,
        { issues: [] },
        {
          about: 'Costs',
          evidence: 'A chord',
          lost: 'None',
          prediction: 'A constant setting can save money',
        },
        { issues: [] },
      ],
      calls,
    ),
    true,
  )
  assert.deepEqual(handoff, reviewed)
  assert.ok(calls[3].includes('Check the minimum.'))
  assert.ok(calls[4].includes(plan.lessons[0].objective))
  assert.ok(!calls[5].includes(plan.lessons[0].objective))
  const gap = { issues: ['The label says four, but the spoken example says five.'] }
  await assert.rejects(
    writeCourse(settings, plan, writer([design, raw, gap, raw, gap, raw, gap], []), true),
    /Unresolved teaching problems.*spoken example says five/,
  )
  assert.equal(reviewed.lessons[0].sections[0].id, 's1')
  const editedMovie: Movie = original.media.convexity
  assert.ok(editedMovie.duration > 60)
})

test('the tutor sees the price under the cursor, never every formula in the scene', async () => {
  const at = { lesson: 'proof', seconds: 153.25, beat: 6, section: 'proof-step' }
  const ctx = await pausedContext(original, at)
  assert.ok('frameLabels' in ctx)
  assert.ok(ctx.frameLabels.includes('at most $9.96'))
  assert.ok(ctx.frameLabels.includes('4¢'))
  assert.ok(!JSON.stringify(ctx).includes('$9.60'))
  const earlier = original.media.proof.cues.find((c) => c.start <= 130 && c.end >= 130)!
  const prev = await pausedContext(original, {
    ...at,
    seconds: 130,
    beat: earlier.beat,
    section: earlier.section,
  })
  assert.ok('frameLabels' in prev && prev.frameLabels.includes('at most $9.60'))
  assert.ok(!('program' in ctx.current.visual))
})
