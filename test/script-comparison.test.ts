import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Brief } from '../shared/schema.ts'
import { recordScript } from '../server/spoken.ts'
import type { Writer } from '../server/writer.ts'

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
