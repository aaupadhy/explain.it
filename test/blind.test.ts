import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Brief } from '../shared/schema.ts'
import { blindReview } from '../server/blind.ts'
import type { Writer } from '../server/teacher.ts'

const brief = Brief.parse({
  topic: 'Secret topic',
  background: 'Counts objects',
  goal: 'Secret goal',
  notes: 'Secret plan',
})
const target = { title: 'Secret title', objective: 'Secret objective' }
const check = { question: 'Secret question', answer: 'Secret answer' }

test('cold student sees only prerequisites and transcript; judge can identify a gap', async () => {
  const calls: { prompt: string; system: string; model: unknown }[] = []
  const responses = [
    {
      about: 'Some numbers change',
      evidence: 'The words mention numbers',
      lost: 'Why they change',
      prediction: 'Another number stays fixed',
    },
    { issues: [{ cue: 1, problem: 'The cause is missing', needed: 'Explain the cause' }] },
  ]
  const writer: Writer = {
    model: { provider: 'compatible' },
    request: async (input) => {
      calls.push(input)
      return JSON.stringify(responses.shift())
    },
  }
  const result = await blindReview(writer, brief, target, ['Numbers change.'], check, {
    crux: 'Secret inference',
  })
  assert.equal(result.issues[0].cue, 1)
  for (const secret of [
    'Secret topic',
    'Secret goal',
    'Secret plan',
    'Secret title',
    'Secret objective',
    'Secret question',
    'Secret answer',
    'Secret inference',
  ])
    assert.ok(!calls[0].prompt.includes(secret))
  assert.ok(calls[1].prompt.includes('Secret inference'))
})

test('sound reconstruction produces no issues', async () => {
  const responses = [
    {
      about: 'Counting',
      evidence: 'The objects are counted',
      lost: 'Nowhere',
      prediction: 'One more object gives one more count',
    },
    { issues: [] },
  ]
  const writer: Writer = {
    model: { provider: 'compatible' },
    request: async () => JSON.stringify(responses.shift()),
  }
  assert.deepEqual((await blindReview(writer, brief, target, ['Count the objects.'], check)).issues, [])
})

import { stageScript } from '../server/spoken.ts'
import { Outline } from '../shared/schema.ts'

const lessonBrief = Brief.parse({ topic: 'Counting', minutes: 1 })
const syllabus = Outline.parse({
  title: 'Counting',
  summary: 'A lesson',
  thread: 'Count objects',
  lessons: [{ title: 'Count', objective: 'Count objects' }],
})
const room = { brief: lessonBrief, syllabus, lesson: 1, previous: null, readingTitles: [] }
const paragraphs = [
  'Imagine a row of objects on a table. We can count each one in turn and keep track of the running total as we go. Each object contributes exactly one to that total, so the order does not affect the result.',
  'If we add another object to the same row, it contributes one more. We can check this by counting the original row and then counting the new object. This gives us a way to predict the new total before counting everything again.',
  'Suppose there are three objects and we add one. The new total is four. If we remove that extra object, the total returns to three. The count describes how many objects are present, rather than their arrangement on the table.',
]
const take = {
  paragraphs,
  check: { question: 'What if we add one?', answer: 'The count increases by one.' },
}
const staged = {
  crux: 'Each object adds one',
  misconception: 'Order changes the count',
  evidence: 'Count each object',
  sections: [
    {
      title: 'Objects',
      beats: paragraphs.map((_, i) => ({ paragraph: i + 1, show: 'Show object ' + (i + 1) })),
    },
  ],
}
const rehearsal = {
  reconstruction: 'Each contributes one.',
  prediction: 'One more means one more.',
  changes: [],
}
const cold = {
  about: 'Objects',
  evidence: 'They are counted',
  lost: 'Why adding one changes the count',
  prediction: 'A new object increases the count',
}
const issue = {
  cue: 2,
  problem: 'The contribution is unclear',
  needed: 'Explain the extra object contributes one',
}
const revised = paragraphs[1].replace(
  'it contributes one more',
  'the extra object contributes one more count',
)
const correction = {
  reconstruction: 'Clarify the contribution',
  prediction: 'The count rises by one',
  changes: [
    {
      section: 1,
      first: 2,
      last: 2,
      gap: 'The contribution is unclear',
      replacement: [{ say: revised, show: 'Show the extra object contributing one' }],
    },
  ],
}
function provider(outputs: unknown[], calls: string[]): Writer {
  return {
    model: { provider: 'compatible' },
    request: async ({ prompt }) => {
      calls.push(prompt)
      const output = outputs.shift()
      if (!output) throw new Error('Unexpected provider call')
      return JSON.stringify(output)
    },
  }
}

test('review repairs the cited speech and direction and cold checks the result', async () => {
  const calls: string[] = []
  const outputs = [staged, rehearsal, cold, { issues: [issue] }, correction, cold, { issues: [] }]
  const hearings: unknown[] = []
  const writer = provider(outputs, calls)
  writer.onHearing = async (lesson, reading, verdict) => {
    hearings.push({ lesson, reading, ...verdict })
  }
  const result = await stageScript(writer, room, take, true)
  assert.deepEqual(hearings, [
    { lesson: 1, reading: 1, transcript: paragraphs, learner: cold, issues: [issue] },
    {
      lesson: 1,
      reading: 2,
      transcript: [paragraphs[0], revised, paragraphs[2]],
      learner: cold,
      issues: [],
    },
  ])
  assert.equal(outputs.length, 0)
  assert.equal(result.sections[0].beats[0].say, paragraphs[0])
  assert.equal(result.sections[0].beats[1].say, revised)
  assert.equal(result.sections[0].beats[1].show, 'Show the extra object contributing one')
  assert.ok(calls[5].includes(revised))
  assert.ok(!calls[5].includes('Count objects'))
})

test('review blocks when a cold recheck still finds an essential gap', async () => {
  const retry = {
    ...correction,
    changes: [
      {
        ...correction.changes[0],
        replacement: [
          { say: revised + ' Let us count the objects one at a time.', show: 'Count one by one.' },
        ],
      },
    ],
  }
  const outputs = [
    staged,
    rehearsal,
    cold,
    { issues: [issue] },
    correction,
    cold,
    { issues: [issue] },
    retry,
    cold,
    { issues: [issue] },
  ]
  await assert.rejects(
    stageScript(provider(outputs, []), room, take, true),
    /Cold listener review found an essential gap/,
  )
  assert.equal(outputs.length, 0)
})

test('without review staging makes no review or repair calls', async () => {
  const calls: string[] = []
  const outputs = [staged]
  await stageScript(provider(outputs, calls), room, take, false)
  assert.equal(calls.length, 1)
  assert.equal(outputs.length, 0)
})
test('a global listener cue is translated to the right section and carries only the previously taught speech', async () => {
  const multi = {
    ...staged,
    sections: [
      { title: 'Start', beats: staged.sections[0].beats.slice(0, 1) },
      { title: 'Combine', beats: staged.sections[0].beats.slice(1) },
    ],
  }
  const earlier = [{ lesson: 1, lines: ['Before this, we learned to count from left to right.'] }]
  const prior = { earlier, check: { answer: 'This is a private solution.' } }
  const scoped = {
    ...correction,
    changes: correction.changes.map((c) => ({ ...c, section: 2, first: 1, last: 1 })),
  }
  const calls: string[] = []
  const outputs = [multi, rehearsal, cold, { issues: [issue] }, scoped, cold, { issues: [] }]
  const result = await stageScript(provider(outputs, calls), { ...room, previous: prior }, take, true)
  const sent = JSON.parse(calls[4].split('\n').at(-1)!)
  assert.deepEqual(sent.issues[0], { ...issue, cue: 1, section: 2, say: paragraphs[1] })
  assert.ok(calls[2].includes('count from left to right'))
  assert.ok(!calls[2].includes('This is a private solution.'))
  assert.equal(result.sections[0].beats[0].say, paragraphs[0])
  assert.equal(result.sections[1].beats[0].say, revised)
})

test('repair retries rather than cutting an unrelated condition to save time', async () => {
  const conditional = paragraphs[0] + ' This only works when every object is counted exactly once.'
  const conditionalTake = { ...take, paragraphs: [conditional, ...paragraphs.slice(1)] }
  const cut = {
    ...correction,
    changes: [
      {
        section: 1,
        first: 1,
        last: 1,
        gap: 'Save time',
        replacement: [{ say: paragraphs[0], show: 'Show object 1' }],
      },
      ...correction.changes,
    ],
  }
  const calls: string[] = []
  const outputs = [staged, rehearsal, cold, { issues: [issue] }, cut, correction, cold, { issues: [] }]
  const result = await stageScript(provider(outputs, calls), room, conditionalTake, true)
  assert.equal(outputs.length, 0)
  assert.deepEqual(result.sections[0].beats[0], { say: conditional, show: 'Show object 1' })
  assert.equal(result.sections[0].beats[1].say, revised)
  assert.ok(calls[5].includes('cue') || calls[5].includes('passage'))
  assert.ok(calls[6].includes(conditional))
  assert.ok(calls[6].includes(revised))
})

test('judge-authorized related global cues can be repaired across sections', async () => {
  const multi = {
    ...staged,
    sections: [
      { title: 'Start', beats: staged.sections[0].beats.slice(0, 1) },
      { title: 'Combine', beats: staged.sections[0].beats.slice(1) },
    ],
  }
  const linked = paragraphs[0] + ' Count each object once.'
  const plan = {
    ...correction,
    changes: [
      {
        section: 1,
        first: 1,
        last: 1,
        gap: 'Establish the rule',
        replacement: [{ say: linked, show: 'Count each object once' }],
      },
      { ...correction.changes[0], section: 2, first: 1, last: 1 },
    ],
  }
  const calls: string[] = []
  const outputs = [
    multi,
    rehearsal,
    cold,
    { issues: [{ ...issue, related: [1] }] },
    plan,
    cold,
    { issues: [] },
  ]
  const result = await stageScript(provider(outputs, calls), room, take, true)
  assert.equal(outputs.length, 0)
  assert.equal(result.sections[0].beats[0].say, linked)
  assert.equal(result.sections[1].beats[0].say, revised)
  assert.deepEqual(result.sections[1].beats[1], { say: paragraphs[2], show: 'Show object 3' })
  assert.ok(calls[5].includes(linked) && calls[5].includes(revised))
})

test('a new untouched cue can receive a third repair after two different corrections', async () => {
  const third = paragraphs[2] + ' Removing one reverses the addition.'
  const second = paragraphs[0] + ' Count each object once.'
  const plan = (cue: number, say: string) => ({
    ...correction,
    changes: [
      {
        section: 1,
        first: cue,
        last: cue,
        gap: 'Clarify reasoning',
        replacement: [{ say, show: 'Show the reasoning' }],
      },
    ],
  })
  const calls: string[] = []
  const outputs = [
    staged,
    rehearsal,
    cold,
    { issues: [issue] },
    correction,
    cold,
    { issues: [{ ...issue, cue: 1 }] },
    plan(1, second),
    cold,
    { issues: [{ ...issue, cue: 3 }] },
    plan(3, third),
    cold,
    { issues: [] },
  ]
  const result = await stageScript(provider(outputs, calls), room, take, true)
  assert.equal(outputs.length, 0)
  assert.deepEqual(
    result.sections[0].beats.map((b) => b.say),
    [second, revised, third],
  )
  assert.ok(calls.at(-2)!.includes(third))
})

test('judge must cite existing one-based related cues', async () => {
  const calls: string[] = []
  const outputs = [
    cold,
    { issues: [{ ...issue, related: [0] }] },
    { issues: [{ ...issue, related: [4] }] },
    { issues: [{ ...issue, related: [1] }] },
  ]
  const result = await blindReview(provider(outputs, calls), brief, target, paragraphs, check)
  assert.deepEqual(result.issues[0].related, [1])
  assert.equal(outputs.length, 0)
})

test('a repair cannot change an exercise the judge did not flag', async () => {
  const newCheck = { question: 'What if one leaves?', answer: 'The count falls by one.' }
  const calls: string[] = []
  const outputs = [
    staged,
    rehearsal,
    cold,
    { issues: [issue] },
    { ...correction, newCheck },
    correction,
    cold,
    { issues: [] },
  ]
  const result = await stageScript(provider(outputs, calls), room, take, true)
  assert.deepEqual(result.check, take.check)
  assert.ok(calls[5].includes('exercise'))
  assert.equal(outputs.length, 0)
})

test('a judge-flagged exercise may be corrected', async () => {
  const newCheck = { question: 'What if one leaves?', answer: 'The count falls by one.' }
  const outputs = [
    staged,
    rehearsal,
    cold,
    { issues: [{ ...issue, exercise: true }] },
    { ...correction, changes: [], newCheck },
    cold,
    { issues: [] },
  ]
  const result = await stageScript(provider(outputs, []), room, take, true)
  assert.deepEqual(result.check, newCheck)
  assert.equal(outputs.length, 0)
})

test('a split passage inherits the original passage repair limit', async () => {
  const split = {
    ...correction,
    changes: [
      {
        ...correction.changes[0],
        replacement: [
          { say: revised, show: 'Show the extra object' },
          { say: 'Counting it once adds exactly one to the total.', show: 'Add one' },
        ],
      },
    ],
  }
  const retry = {
    ...correction,
    changes: [
      {
        ...correction.changes[0],
        first: 3,
        last: 3,
        replacement: [
          { say: 'Counting that object once adds one to the total.', show: 'Add one count' },
        ],
      },
    ],
  }
  const outputs = [
    staged,
    rehearsal,
    cold,
    { issues: [issue] },
    split,
    cold,
    { issues: [{ ...issue, cue: 3 }] },
    retry,
    cold,
    { issues: [{ ...issue, cue: 3 }] },
  ]
  await assert.rejects(
    stageScript(provider(outputs, []), room, take, true),
    /Cold listener review found an essential gap/,
  )
  assert.equal(outputs.length, 0)
})
