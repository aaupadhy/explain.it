import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import type { Lesson } from '../shared/schema.ts'
import { earlierSpeech } from '../server/audience.ts'

const lesson = (lines: string[]) => ({ sections: [{ beats: lines.map((say) => ({ say })) }] }) as Lesson

test('retains complete earlier lessons and excludes the current lesson', () => {
  assert.deepEqual(earlierSpeech([lesson(['definition', 'example']), lesson(['later'])], 1), [
    { lesson: 1, lines: ['definition', 'example'] },
  ])
  assert.equal(earlierSpeech([lesson(['later'])], 0), undefined)
})

test('bounds long histories while retaining whole numbered cues across lessons', () => {
  const scripts = Array.from({ length: 4 }, (_, i) =>
    Array.from({ length: 20 }, (_, j) => `${i}:${j}:` + 'x'.repeat(1000)),
  )
  const result = earlierSpeech(scripts.map(lesson), 4)!
  assert.equal(result.length, 4)
  assert.ok(result.flatMap((entry) => entry.lines).reduce((n, line) => n + line.length + 1, 0) <= 48000)
  for (const entry of result) {
    assert.equal(entry.cueNumbers?.[0], 1)
    assert.equal(entry.cueNumbers?.at(-1), 20)
    assert.equal(entry.omittedCues, 20 - entry.lines.length)
    assert.deepEqual(
      entry.lines,
      entry.cueNumbers!.map((n) => scripts[entry.lesson - 1][n - 1]),
    )
  }
})

test('skips oversized cues without losing subsequent whole cues', () => {
  assert.deepEqual(earlierSpeech([lesson(['x'.repeat(50000), 'end'])], 1), [
    { lesson: 1, lines: ['end'], cueNumbers: [2], omittedCues: 1 },
  ])
})
