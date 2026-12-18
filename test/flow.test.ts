import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prepare } from '../engine/stage.ts'
import type { Visual } from '../shared/schema.ts'

test('a flow without timing never guesses which rule is being spoken', async () => {
  const visual = {
    kind: 'flow',
    headline: 'Check the result',
    items: ['Measure', 'Compare', 'Decide'],
  } as const
  const shots = async (cue: Visual) => {
    const stage = await prepare({
      visual: cue,
      width: 640,
      seconds: 12,
      index: 0,
      count: 1,
      title: 'Test',
      palette: 'midnight',
      say: 'First compare the two results.',
    })
    return [2, 7, 10].map((time) => stage.frame(time).toBuffer('image/png'))
  }
  const plain = await shots({ ...visual, items: [...visual.items] })
  assert.ok(plain.every((frame) => frame.equals(plain[0])))
  const focused = await shots({ ...visual, items: [...visual.items], focus: 1 })
  assert.ok(focused.every((frame) => frame.equals(focused[0])))
  assert.ok(!plain[0].equals(focused[0]))
  const animated = await shots({ ...visual, items: [...visual.items], motion: [0, 1] })
  assert.ok(!animated[0].equals(animated[2]))
})
