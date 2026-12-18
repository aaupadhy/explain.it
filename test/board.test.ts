import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Board, boardVisual } from '../server/board.ts'
import { animatedStage } from '../engine/motion.ts'

const board: Board = {
  headline: 'Compare the rows',
  indexed: true,
  rows: [
    { label: 'First', cells: ['1', '0', '1', '1', '0', '1', '0'], focus: [2, 4], color: 'mint' },
    { label: 'Second', cells: ['0', '1', '1', '0', '1', '0', '1'], focus: [1, 3], color: 'gold' },
    { label: 'Result', cells: ['1', '1', '0', '1', '1', '1', '1'], focus: [4], color: 'coral' },
  ],
}

test('board validates positions and compiles a readable animated visual', async () => {
  assert.equal(
    Board.safeParse({ ...board, rows: [{ label: '', cells: ['x'], focus: [2] }] }).success,
    false,
  )
  const visual = boardVisual(board, board)
  assert.equal(visual.kind, 'motion')
  if (visual.kind !== 'motion') return
  const stage = await animatedStage(
    { width: 1600, palette: 'midnight', seconds: 3, program: visual.program },
    visual.range,
  )
  for (const time of [0, 0.3, 1, 3]) {
    assert.deepEqual(stage.inspect(time), [])
    assert.ok(stage.labels(time).includes('First'))
  }
})

test('dense board stays within the frame', async () => {
  const dense: Board = {
    headline: 'A detailed comparison across twelve labeled positions today',
    note: 'Each row preserves the information needed to compare the selected values clearly.',
    indexed: true,
    rows: Array.from({ length: 4 }, (_, r) => ({
      label: `Comparison row number ${r + 1}`,
      cells: Array.from({ length: 12 }, (_, i) => `abcdefgh${String(i).padStart(2, '0')}`),
      focus: [2, 5, 8, 11],
    })),
  }
  const visual = boardVisual(dense)
  if (visual.kind !== 'motion') throw new Error('Expected motion')
  const stage = await animatedStage(
    { width: 1600, palette: 'midnight', seconds: 3, program: visual.program },
    visual.range,
  )
  for (const time of [0, 0.3, 1, 3]) assert.deepEqual(stage.inspect(time), [])
})
