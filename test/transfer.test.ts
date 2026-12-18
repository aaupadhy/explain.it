import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Brief, Course, defaultVoice } from '../shared/schema.ts'
import { fingerprint } from '../server/lesson-plan.ts'
import { testTransfer } from '../server/transfer.ts'
import type { Writer } from '../server/writer.ts'

const lines = [
  'Mark the place where both hands start.',
  'The little hand moves halfway to the next number.',
  'The large hand makes a full turn each hour.',
]
const course = Course.parse({
  format: 1,
  title: 'Time',
  summary: 'Reading time',
  thread: 'Clocks',
  voice: defaultVoice,
  palette: 'midnight',
  brief: Brief.parse({ topic: 'Reading a clock', lessonCount: 1, minutes: 1 }),
  sources: [],
  lessons: [
    {
      id: 'l',
      title: 'Hours',
      objective: 'Tell time',
      check: { question: 'When is lunch?', answer: 'Private solution.' },
      sections: [
        {
          id: 's',
          title: 'Hands',
          beats: lines.map((say) => ({
            say,
            visual: { kind: 'equation', headline: 'Hands', lines: ['2+2'] },
          })),
        },
      ],
    },
  ],
})
const bank = {
  fingerprint: fingerprint(course),
  lessons: [
    {
      items: [1, 2].map((id) => ({
        id,
        stem: 'New case ' + id,
        options: [1, 2, 3, 4].map((o) => ({ id: o, text: 'option ' + o })),
        correct: id,
        reason: 'Private reasoning.',
        cumulative: false,
      })),
    },
  ],
}
type Judgement = {
  novelty: 'new-case' | 'already-worked' | 'unclear'
  solve: number | null
  citation: 'sufficient' | 'insufficient'
}
function reader(adjust: Partial<Judgement> = {}, badQuote = false) {
  const masks: number[][] = []
  let repairs = 0
  const w: Writer = {
    model: { provider: 'compatible' },
    request: async (r) => {
      assert.ok(!r.prompt.includes('Private solution.') && !r.prompt.includes('Private reasoning.'))
      const payload = JSON.parse(r.prompt.split('\n').find((l) => l.startsWith('{"learner":'))!)
      if (payload.citations) {
        assert.deepEqual(payload.practiceQuestions, ['When is lunch?'])
        return JSON.stringify({
          verdicts: [1, 2].map((item) => ({
            item,
            solve: item,
            citation: 'sufficient',
            method: 'Use a full turn.',
            novelty: 'new-case',
            ...adjust,
          })),
        })
      }
      const cueIds = payload.speech[0]?.cues.map((c: { cue: number }) => c.cue) ?? []
      masks.push(cueIds)
      if (r.prompt.includes('Validation found:')) repairs++
      return JSON.stringify({
        answers: [1, 2].map((item) => {
          const cue = item + 1
          return cueIds.includes(cue)
            ? {
                item,
                choice: item,
                quotes: [{ lesson: 1, cue, quote: badQuote ? 'hand' : lines[cue - 1] }],
                missing: '',
              }
            : { item, choice: null, quotes: [], missing: 'I need to know how the hand moves.' }
        }),
      })
    },
  }
  return { masks, w, repairs: () => repairs }
}

test('each unseen application loses only its own cited lines, with no keys shown', async () => {
  const { w, masks } = reader()
  const out = await testTransfer(course, bank, w)
  assert.deepEqual(masks, [[], [1, 2, 3], [1, 3], [1, 2]])
  assert.deepEqual(
    out.map((i) => i.status),
    ['evidence', 'evidence'],
  )
  assert.deepEqual(
    out.map((i) => i.withheld?.choice),
    [null, null],
  )
})
test('an already worked problem, an ambiguous test, weak citations and disputed key cannot count as learning', async () => {
  for (const [adjust, want] of [
    [{ novelty: 'already-worked' }, 'already-worked'],
    [{ novelty: 'unclear' }, 'inconclusive'],
    [{ citation: 'insufficient' }, 'inconclusive'],
    [{ solve: 4 }, 'miskey-dispute'],
  ] as const) {
    const { w } = reader(adjust)
    assert.deepEqual(
      (await testTransfer(course, bank, w)).map((i) => i.status),
      [want, want],
    )
  }
  const bad = reader({}, true)
  await assert.rejects(testTransfer(course, bank, bad.w), /12 characters/)
  assert.equal(bad.repairs(), 2)
})
test('the assessment rejects duplicate stems and a bank from another learner before reading', async () => {
  const { w, masks } = reader()
  const changed = structuredClone(bank)
  changed.lessons[0].items[1].stem = ' NEW  CASE 1 '
  await assert.rejects(testTransfer(course, changed, w), /two different cases/)
  await assert.rejects(testTransfer(course, { ...bank, fingerprint: 'another' }, w), /different brief/)
  assert.deepEqual(masks, [])
})
