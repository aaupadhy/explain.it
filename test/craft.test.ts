import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCanvas } from '@napi-rs/canvas'
import { fontSpec } from '../engine/paint.ts'
import { applyCalls, DirectionSettings } from '../server/director.ts'
import { stageVisuals, productionGuide } from '../server/storyboard.ts'
import { Course, type Section } from '../shared/schema.ts'
import { repairCourse, reviewUnits } from '../server/choreography.ts'
import { spliceRehearsal } from '../server/spoken.ts'
import { alignTranscript } from '../engine/alignment.ts'
import { animatedStage } from '../engine/motion.ts'
import { inspectStrokes, type Layer } from '../engine/layout.ts'
import { audit } from '../engine/audit.ts'

function example() {
  return Course.parse(
    JSON.parse(readFileSync(new URL('../examples/convex-optimization.json', import.meta.url), 'utf8')),
  )
}
test('a long commission reaches the animator intact without relaxing stored asset constraints', () => {
  const lesson = example().lessons[0]
  const tools = {
    voices: [],
    routes: [
      {
        kind: 'image' as const,
        id: 'openai-image' as const,
        label: 'Example',
        available: true,
        model: 'example',
      },
    ],
    tregCli: false,
    manim: false,
    remotion: false,
  }
  const why =
    'Keep the bright part of the Moon aligned with the incident rays and the dark edge aligned with the marked boundary. '
      .repeat(8)
      .trim()
  const direct = (name: string, detail: object) =>
    applyCalls(
      lesson,
      [{ name, arguments: { targets: ['1.1'], why, ...detail } }],
      { model: { provider: 'openai' } },
      DirectionSettings.parse({}),
      tools,
      { images: 1, videos: 0 },
      new Set(['1.1']),
    )
  assert.equal(direct('animate_sequence', {}).animation.get(0)?.why, why)
  assert.throws(() => direct('generate_image', { prompt: 'A tilted orbit.' }), /400/)
})

test('restaging a sequence leaves adjacent cues and shared programs intact', async () => {
  const original = example()
  const saved = structuredClone(original)
  const sample = productionGuide('motion').example!
  const patch = { ...sample, lesson: 'convexity', section: 'valley', first: 2 }
  const { course, findings } = await stageVisuals(original, patch)
  assert.deepEqual(original, saved)
  assert.deepEqual(findings, [])
  const [l] = course.lessons,
    [s] = l.sections
  const before = original.lessons[0].sections[0]
  assert.deepEqual(s.program, before.program)
  assert.deepEqual(s.beats.slice(3), before.beats.slice(3))
  assert.deepEqual(s.beats[0], before.beats[0])
  const motion = s.beats[1].visual
  assert.ok(motion.kind === 'motion' && motion.program?.source.includes('560*t'))
  assert.deepEqual(
    s.beats.map((b) => b.say),
    before.beats.map((b) => b.say),
  )
  await assert.rejects(stageVisuals(original, { ...patch, voice: 'other' }), /voice/)
  await assert.rejects(stageVisuals(original, { ...patch, first: 8 }), /one section/)
})

test('align a doubled consonant, retain punctuation and reject mismatched or unsupported words', () => {
  const vocabulary = ['<pad>', '|', 'A', 'L', 'B']
  const frames = 11
  const tokens = [0, 2, 3, 0, 3, 1, 4, 2, 3, 0, 3]
  const data = tokens.flatMap((id) => vocabulary.map((_, i) => (i === id ? 9 : -9)))
  const sample = { vocabulary, frames, data, duration: 11 }
  assert.deepEqual(alignTranscript('All, ball!', sample), [
    { text: 'All,', start: 1, end: 5 },
    { text: 'ball!', start: 6, end: 11 },
  ])
  assert.equal(alignTranscript('All, ball!', { ...sample, data: data.map(() => 0) }), undefined)
  assert.equal(alignTranscript('All 42', sample), undefined)
  assert.equal(alignTranscript('LLLLLLLLLL', sample), undefined)
})
test('the visual clock follows spoken words and host capabilities stay out of the animation VM', async () => {
  const say = 'Listen for this'
  const options = {
    width: 480,
    palette: 'midnight' as const,
    seconds: 10,
    say,
    words: [
      { text: 'Listen', start: 0.3, end: 1 },
      { text: 'for', start: 5, end: 5.3 },
      { text: 'this', start: 7, end: 7.5 },
    ],
  }
  const scene = async (source: string) =>
    animatedStage({ ...options, program: { source, formulas: {} } }, [0, 1])
  const stage = await scene(
    'text(p<at("this")?"before":"after",500,300,44);text(typeof process+" "+typeof fetch,500,565,40)',
  )
  assert.deepEqual(stage.labels(6.9), ['before', 'undefined undefined'])
  assert.deepEqual(stage.labels(7.3), ['after', 'undefined undefined'])
  const program = {
    source: 'text(String(Math.floor(t)),500,300,44);text(p===1?"held":"moving",500,565,40)',
    formulas: {},
  }
  const beforeReveal = await animatedStage({ ...options, program }, [4, 5])
  const answer = await animatedStage({ ...options, program }, [5, 6])
  assert.deepEqual(beforeReveal.labels(options.seconds), ['4', 'held'])
  assert.deepEqual(beforeReveal.labels(options.seconds + 3), ['4', 'held'])
  assert.deepEqual(answer.labels(0), ['5', 'moving'])
  const reverse = await animatedStage(
    { ...options, program: { ...program, source: 'text(t>0?"still here":"past",500,300,44)' } },
    [1, 0],
  )
  assert.deepEqual(reverse.labels(options.seconds + 1), ['still here'])
  assert.throws((await scene('while(true){}')).frame.bind(null, 0), /Animation/)
  assert.throws((await scene('for(let i=0;i<800;i++)dot(30,30)')).frame.bind(null, 0), /complex/)
})
test('a stroke behind opaque backing differs from a stroke through text', () => {
  const b = { label: 'Height', left: 100, top: 100, width: 150, height: 55 }
  const stroke: Layer = {
    stroke: [
      [0, 128],
      [400, 128],
    ],
    color: 'mint',
  }
  assert.equal(inspectStrokes([b], [stroke])[0].kind, 'crossing')
  assert.deepEqual(inspectStrokes([b], [stroke, { cover: b }]), [])
  assert.equal(inspectStrokes([b], [{ cover: b }, stroke]).length, 1)
  assert.deepEqual(
    inspectStrokes(
      [b],
      [
        {
          stroke: [
            [0, 0],
            [98, 123],
          ],
          color: 'blue',
        },
      ],
    ),
    [],
  )
})
test('paired narration and scenes can be repaired without rewriting unrelated passages', () => {
  const c = example()
  // The exercise uses three long sections of the sample, at its recorded pace.
  c.brief.minutes = 5
  const passages = c.lessons[0].sections.slice(0, 3).map((s) => ({
    title: s.title,
    beats: s.beats.map((b) => ({ say: b.say, show: b.visual.headline, hold: b.hold })),
  }))
  const film = {
    crux: 'Why average?',
    misconception: 'They cost the same.',
    evidence: 'A price pair',
    check: c.lessons[0].check,
    sections: passages,
  }
  const edits = [1, 3].map((i) => ({
    section: 1,
    first: i,
    last: i,
    gap: 'Use a numerical prediction',
    replacement: [{ say: 'What would the same amount cost tonight?', show: 'Hold the price', hold: 2 }],
  }))
  const plan = {
    reconstruction: 'A different cost',
    prediction: 'Tomorrow',
    changes: edits.slice().reverse(),
  }
  const output = spliceRehearsal(film, plan, c.brief)
  assert.equal(output.sections[0].beats[2].hold, 2)
  assert.deepEqual(output.sections[0].beats[1], passages[0].beats[1])
  assert.deepEqual(output.sections.slice(1), passages.slice(1))
  assert.throws(
    () => spliceRehearsal(film, { ...plan, changes: [edits[0], edits[0]] }, c.brief),
    /disjoint/,
  )
})
test('repair treats one continuous program across two chapters as one cut', async () => {
  const course = example()
  const program = { source: 'line(0,400,1600,400,"gold");text("Marker",800,400,50)', formulas: {} }
  const section = (n: number): Section => ({
    id: 'part-' + n,
    title: 'A test',
    program,
    beats: [
      {
        say: 'Watch it cross.',
        hold: 2,
        visual: { headline: 'Crossing', kind: 'motion', range: [n, n + 1] },
      },
    ],
  })
  course.lessons[0].sections = [section(5), section(6)]
  const before = structuredClone(course)
  assert.equal(reviewUnits(course.lessons[0].sections).length, 1)
  let attempts = 0
  const fixed = await repairCourse(course, {
    model: { provider: 'compatible' },
    request: async () => {
      attempts++
      return JSON.stringify(
        attempts === 1
          ? program
          : { ...program, source: 'line(0,400,1600,400,"gold");text("Marker",800,250,50)' },
      )
    },
  })
  assert.equal(attempts, 2)
  assert.deepEqual(course, before)
  assert.deepEqual(fixed.lessons.slice(1), course.lessons.slice(1))
  const [a, b] = fixed.lessons[0].sections
  assert.deepEqual(a.program, b.program)
  assert.deepEqual(b.beats, course.lessons[0].sections[1].beats)
  assert.deepEqual((await audit({ ...fixed, lessons: [fixed.lessons[0]] })).findings, [])
})

test('the movie renderer distinguishes every subscript and superscript digit from a missing glyph', () => {
  const glyph = (s: string) => {
    const canvas = createCanvas(100, 100)
    const c = canvas.getContext('2d')
    c.font = fontSpec('Sans', 65, 400)
    c.fillText(s, 12, 69)
    return canvas.toBuffer('image/png').toString('base64')
  }
  const digits = [...'₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹', '\u0378', ' ']
  assert.equal(new Set(digits.map(glyph)).size, digits.length)
})
