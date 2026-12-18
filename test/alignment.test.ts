import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { alignTranscript } from '../engine/alignment.ts'

test('long recording does not force words through a clipped corridor', () => {
  const frames = 30000
  const vocabulary = ['<pad>', '|', 'A', 'B']
  const data = new Float32Array(frames * vocabulary.length).fill(-10)
  const script = 'AB'.repeat(4500)
  for (let f = 0; f < frames; f++) {
    const token = f < 2000 ? 0 : 2 + (Math.min(8999, Math.floor(((f - 2000) * 9000) / 28000)) % 2)
    data[f * vocabulary.length + token] = 10
  }
  const words = alignTranscript(script, { data, frames, vocabulary, duration: 600 })
  assert.ok(!words || words[0].start >= 39.9)
})

test('long recording within the corridor aligns', () => {
  const frames = 30000
  const vocabulary = ['<pad>', '|', 'A', 'B']
  const data = new Float32Array(frames * vocabulary.length).fill(-10)
  const script = 'AB'.repeat(4500)
  for (let f = 0; f < frames; f++) {
    const token = 2 + (Math.min(8999, Math.floor((f * 9000) / frames)) % 2)
    data[f * vocabulary.length + token] = 10
  }
  const words = alignTranscript(script, { data, frames, vocabulary, duration: 600 })
  assert.ok(words)
  assert.ok(words[0].start < 0.1)
})
