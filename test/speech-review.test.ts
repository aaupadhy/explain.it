import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Writer } from '../server/writer.ts'
import { inspectSpeech } from '../server/speech-review.ts'
import { verifyCorrections } from '../server/recut.ts'

const script = [
  { cue: 1, from: 0, voiceEnds: 3.5, say: 'I put eight coins in the first jar.' },
  { cue: 2, from: 5, voiceEnds: 9, say: 'Seven coins go in the second jar.' },
]
const heard = [
  { start: 0, end: 3.4, text: 'I put eighteen coins in the first jar.' },
  { start: 5, end: 9, text: 'Seven coins go in the second jar.' },
]
const mismatch = {
  cue: 1,
  script: 'eight coins',
  heard: 'eighteen coins',
  question: 'Was that eight or eighteen?',
  consequence: 'The amount might be incorrect.',
  instruction: 'Say the number separately.',
}
const review = (concerns: unknown[], observe?: (prompt: string) => void): Writer => ({
  model: { provider: 'compatible' },
  reviewer: { provider: 'claude', model: 'reader' },
  images: [Buffer.from('frame')],
  request: async (r) => {
    assert.equal(r.model.model, 'reader')
    assert.equal(r.images, undefined)
    observe?.(r.prompt)
    return JSON.stringify({ concerns })
  },
})
test('a sound concern quotes the timed recording independently of pictures and is linked to its cue', async () => {
  const results = await inspectSpeech(review([mismatch]), script, heard)
  assert.equal(results[0].source, 'speech')
  assert.equal(results[0].focus, 1)
  assert.ok(
    results[0].evidence.includes('eighteen coins') && results[0].evidence.includes('Listen to verify'),
  )
  const joined = await inspectSpeech(review([mismatch]), script, [
    { start: 0, end: 1, text: 'I put eighteen' },
    { start: 1, end: 3.4, text: 'coins in the first jar.' },
  ])
  assert.deepEqual(joined, results)
  let count = 0
  assert.deepEqual(
    await inspectSpeech(
      review([], () => count++),
      script,
      undefined,
    ),
    [],
  )
  assert.equal(count, 0)
  assert.deepEqual(await inspectSpeech(review([]), script, heard), [])
})
test('invented speech, misplaced quotes and unsupported silence cannot become a correction', async () => {
  for (const issue of [
    { ...mismatch, script: 'Eight marbles' },
    { ...mismatch, heard: 'nine' },
    { ...mismatch, script: 'first jar', heard: 'first jar' },
    { ...mismatch, heard: 'Seven coins' },
    { ...mismatch, heard: null },
  ])
    await assert.rejects(inspectSpeech(review([issue]), script, heard), /draft still needs attention/)
  const missing = await inspectSpeech(review([{ ...mismatch, heard: null }]), script, heard.slice(1))
  assert.match(missing[0].evidence, /No overlapping/)
  const context = {
    lines: script.map((s) => ({ ...s, editable: true })),
    findings: [{ ...missing[0], finding: 1 }],
  } as unknown as Parameters<typeof verifyCorrections>[0]
  const change = { finding: 1, action: 'picture' as const, reason: 'Draw eighteen coins.' }
  assert.throws(
    () =>
      verifyCorrections(context, { decisions: [change], changes: [{ cue: 1, show: 'More coins' }] }),
    /speech concern/,
  )
  assert.doesNotThrow(() =>
    verifyCorrections(context, { decisions: [{ ...change, action: 'retain' }], changes: [] }),
  )
  assert.doesNotThrow(() =>
    verifyCorrections(context, {
      decisions: [{ ...change, action: 'narration' }],
      changes: [{ cue: 1, show: 'Eight coins', say: 'The first jar holds eight.' }],
    }),
  )
})

test('a shared recognition segment cannot move a neighbour’s words to the wrong cue', async () => {
  const second = 'Eighteen coins go in the second jar.'
  const lines = [script[0], { ...script[1], say: second }]
  const merged = [{ start: 0, end: 9, text: script[0].say + ' ' + second }]
  const charge = { ...mismatch, heard: 'Eighteen coins' }
  await assert.rejects(inspectSpeech(review([charge]), lines, merged), /isolated|overlap|shared/)
  let decodes = 0
  await assert.rejects(
    inspectSpeech(review([charge]), lines, merged, async (cue) => {
      decodes++
      assert.equal(cue, 1)
      return script[0].say
    }),
    /shared recognition/,
  )
  assert.equal(decodes, 1, 'retries must not decode that cue again')
  const confused = [{ ...merged[0], text: heard[0].text + ' ' + second }]
  const anchored = await inspectSpeech(review([mismatch]), lines, confused, async () => heard[0].text)
  assert.equal(anchored[0].focus, 1)
  assert.match(anchored[0].evidence, /isolated cue/)
})
