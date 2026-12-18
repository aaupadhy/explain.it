import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Brief } from '../shared/schema.ts'
import { recordScript } from '../server/spoken.ts'
import { DraftValidationError, type Writer } from '../server/writer.ts'

const paragraph = Array(30).fill('pear').join(' ')
const first = {
  paragraphs: [paragraph, paragraph, paragraph],
  check: { question: 'First question?', answer: 'SECRET FIRST' },
}
const second = {
  paragraphs: [paragraph.replace('pear', 'apple'), paragraph, paragraph],
  check: { question: 'Second question?', answer: 'SECRET SECOND' },
}
const vote = (choice: 'A' | 'B', repairs: unknown[] = []) => ({
  choice,
  listener: 'I understand.',
  repairs,
})

test('order disagreement retains baseline and applies only its feedback without leaking solutions', async () => {
  const calls: { system: string; prompt: string }[] = []
  const reports: string[] = []
  const repair = { passage: 'pear', problem: 'unclear', needed: 'explain' }
  const outputs = [first, second, vote('B'), vote('B', [repair]), first]
  const writer: Writer = {
    model: { provider: 'compatible', vision: true },
    report: (message) => {
      reports.push(message)
    },
    request: async (r) => {
      calls.push(r)
      return JSON.stringify(outputs.shift())
    },
  }
  const context = {
    brief: Brief.parse({ topic: 'Pears', lessonCount: 1, minutes: 1 }),
    syllabus: {
      title: 'Sharing',
      summary: 'Share pears',
      thread: 'Giving',
      lessons: [{ title: 'Pears', objective: 'Share fairly' }],
    },
    lesson: 1,
    previous: { earlier: [{ lesson: 1, lines: ['Earlier speech'] }], secret: 'AUTHOR SOLUTION' },
    readingTitles: [],
  } satisfies Parameters<typeof recordScript>[1]
  await recordScript(writer, context, {}, true)
  assert.equal(outputs.length, 0)
  for (const call of calls.slice(2, 4)) {
    assert.ok(call.prompt.includes('Earlier speech'))
    assert.ok(call.prompt.includes('First question?') && call.prompt.includes('Second question?'))
    assert.ok(!call.prompt.includes('SECRET') && !call.prompt.includes('AUTHOR SOLUTION'))
  }
  assert.ok(reports.some((r) => r.includes('disagreed')))
  assert.ok(calls[4].prompt.includes('unclear'))
  assert.ok(calls[4].prompt.includes('SECRET FIRST'))
})

test('identical answers need one decision even when the reader votes for the second', async () => {
  const outputs = [first, first, vote('B')]
  const writer: Writer = {
    model: { provider: 'compatible' },
    request: async () => JSON.stringify(outputs.shift()),
  }
  const context = {
    brief: Brief.parse({ topic: 'Sharing', lessonCount: 1, minutes: 1 }),
    syllabus: {
      title: 'Sharing',
      summary: 'Share pears',
      thread: 'Giving',
      lessons: [{ title: 'Pears', objective: 'Share fairly' }],
    },
    lesson: 1,
    previous: null,
    readingTitles: [],
  }
  const result = await recordScript(writer, context, {}, true)
  assert.deepEqual(result, first)
  assert.equal(outputs.length, 0)
})

const context = {
  brief: Brief.parse({ topic: 'Sharing', lessonCount: 1, minutes: 1 }),
  syllabus: {
    title: 'Sharing',
    summary: 'Share pears',
    thread: 'Giving',
    lessons: [{ title: 'Pears', objective: 'Share fairly' }],
  },
  lesson: 1,
  previous: null,
  readingTitles: [],
} satisfies Parameters<typeof recordScript>[1]
const tooLong = { ...first, paragraphs: Array(5).fill(Array(35).fill('pear').join(' ')) }

function fake(outputs: unknown[]) {
  const calls: { system: string; prompt: string }[] = []
  const reports: string[] = []
  const writer: Writer = {
    model: { provider: 'compatible' },
    report: (message) => {
      reports.push(message)
    },
    request: async (request) => {
      calls.push(request)
      const output = outputs.shift()
      if (output instanceof Error) throw output
      assert.notEqual(output, undefined, 'unexpected provider request')
      return JSON.stringify(output)
    },
  }
  return { writer, calls, reports }
}

for (const validFirst of [true, false]) {
  test(`reviews the surviving ${validFirst ? 'first' : 'second'} take independently`, async () => {
    const outputs = validFirst
      ? [first, tooLong, tooLong, tooLong, vote('A')]
      : [tooLong, tooLong, tooLong, second, vote('A')]
    const { writer, calls, reports } = fake(outputs)
    const result = await recordScript(writer, context, {}, true)
    assert.deepEqual(result, validFirst ? first : second)
    assert.equal(outputs.length, 0)
    assert.equal(calls.length, 5)
    const review = calls[4].prompt
    assert.ok(review.includes(validFirst ? 'First question?' : 'Second question?'))
    assert.ok(!review.includes('SECRET'))
    assert.ok(!review.includes(validFirst ? 'Second question?' : 'First question?'))
    const payload = JSON.parse(review)
    assert.ok(payload.A)
    assert.equal(payload.B, undefined)
    assert.ok(reports.some((message) => message.includes('one valid script')))
    const retry = calls[validFirst ? 2 : 1].prompt
    for (const count of ['87', '172', '175']) assert.ok(retry.includes(count), retry)
  })
}

test('when neither take has a valid exercise no repair can invent a winner', async () => {
  const { writer, calls } = fake(Array(6).fill({ paragraphs: first.paragraphs }))
  await assert.rejects(recordScript(writer, context, {}, true), DraftValidationError)
  assert.equal(calls.length, 6)
})

test('a near miss on both readings can be edited locally, then judged without the solution', async () => {
  const draft = { ...first, paragraphs: Array(12).fill(Array(29).fill('pears').join(' ')) }
  const target = { ...context, brief: { ...context.brief, minutes: 2 } }
  const shorter = Array(18).fill('pears').join(' ')
  const { writer, calls } = fake([
    ...Array(6).fill(draft),
    { edits: [{ paragraph: 7, replacement: [shorter] }] },
    vote('A'),
  ])
  const result = await recordScript(writer, target, {}, true)
  const expected = [...draft.paragraphs]
  expected[6] = shorter
  assert.deepEqual(result, { ...draft, paragraphs: expected })
  assert.ok(calls[6].prompt.includes('"current":348'))
  assert.ok(calls[6].prompt.includes('"max":344'))
  assert.ok(!calls[6].prompt.includes('SECRET'))
  const judged = JSON.parse(calls[7].prompt)
  assert.deepEqual(judged.A.paragraphs, expected)
  assert.equal(judged.B, undefined)
  assert.equal(calls.length, 8)
})

test('invalid or still overlong local edits cannot bypass pacing', async () => {
  const unchanged = { paragraph: 1, replacement: [tooLong.paragraphs[0]] }
  const { writer, calls } = fake([
    ...Array(6).fill(tooLong),
    { edits: [{ ...unchanged, paragraph: 33 }] },
    { edits: [unchanged, unchanged] },
    { edits: [unchanged] },
  ])
  await assert.rejects(recordScript(writer, context, {}, true), /175 spoken words/)
  assert.equal(calls.length, 9)
})

test('propagates provider errors instead of treating them as an invalid take', async () => {
  const failure = new Error('provider unavailable')
  const { writer } = fake([first, failure])
  await assert.rejects(recordScript(writer, context, {}, true), (error) => error === failure)
})

test('propagates an abort during the alternate request', async () => {
  const abort = new DOMException('cancelled', 'AbortError')
  const { writer } = fake([first, abort])
  await assert.rejects(recordScript(writer, context, {}, true), (error) => error === abort)
})

test('skips the alternative when second read is disabled', async () => {
  const { writer, calls } = fake([first])
  assert.deepEqual(await recordScript(writer, context, {}, false), first)
  assert.equal(calls.length, 1)
})

test('fails if a requested revision exhausts validation', async () => {
  const repair = { passage: 'pear', problem: 'unclear', needed: 'explain' }
  const { writer, calls } = fake([first, first, vote('A', [repair]), tooLong, tooLong, tooLong])
  await assert.rejects(recordScript(writer, context, {}, true), DraftValidationError)
  assert.equal(calls.length, 6)
  assert.ok(calls[3].prompt.includes('unclear'))
})
