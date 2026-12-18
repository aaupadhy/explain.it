import { test, before, after } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const oldHome = process.env.EXPLAIN_HOME
const temporaryHome = mkdtempSync(join(tmpdir(), 'calibration-'))
before(() => {
  process.env.EXPLAIN_HOME = temporaryHome
})
after(() => {
  if (oldHome === undefined) delete process.env.EXPLAIN_HOME
  else process.env.EXPLAIN_HOME = oldHome
  rmSync(temporaryHome, { recursive: true, force: true })
})
import assert from 'node:assert/strict'
import { calibrate, readCalibration } from '../server/calibration.ts'
import type { Writer } from '../server/teacher.ts'

const student = {
  about: 'Sharing',
  evidence: 'The apples are shared',
  lost: 'The reason',
  prediction: 'More apples means more per person',
}
const issue = { cue: 1, problem: 'The reason is missing', needed: 'Explain the equal groups' }
const novice = {
  cue: 1,
  problem: 'The learner has never learned division or the word quotient.',
  needed: 'Show the operation.',
}
const comparison = {
  cue: 1,
  problem: 'The example changes the number of children, not the number of apples.',
  needed: 'Keep the group fixed.',
}
const fault = {
  question: 'What does the dial read?',
  evidence: 'The dial shows seven but we hear four.',
  instruction: 'Change the dial to four.',
}
function fake(vision: boolean, incorrect = false, unrelated = false) {
  const calls: { images?: Buffer[]; prompt: string }[] = []
  const results = [
    student,
    { issues: [issue] },
    student,
    { issues: incorrect ? [issue] : [] },
    student,
    { issues: [] },
    student,
    { issues: [novice] },
    student,
    { issues: [comparison] },
    student,
    { issues: [] },
    student,
    { issues: [] },
    student,
    {
      issues: [
        {
          cue: 1,
          problem: 'Earlier the marker was 3 meters from Pine, but now it is 3 meters from Oak.',
          needed: 'Keep the origin Pine.',
        },
      ],
    },
    {
      observations: [
        { cue: 1, visible: 'Four', fault: null },
        { cue: 2, visible: 'Seven', fault },
      ],
    },
  ]
  const writer: Writer = {
    model: { provider: 'compatible', vision },
    request: async (input) => {
      calls.push(input)
      if (input.prompt.startsWith('Classify the specific problem')) {
        assert.equal(input.images, undefined)
        assert.ok(!input.prompt.includes('novice-prerequisite'))
        const labels = [
          'other',
          unrelated ? 'other' : 'unsupported-rule',
          'unknown-division',
          'changed-variable',
          'swapped-origin',
          'wrong-reading',
        ]
        const notes: { id: number; note: string }[] = JSON.parse(input.prompt.split('\n').at(-1)!)
        return JSON.stringify({
          items: notes.map(({ id, note }) => ({ id, defect: labels[id], evidence: note })),
        })
      }
      const next = results.shift()
      if (!next) throw new Error('Unexpected call')
      return JSON.stringify(next)
    },
  }
  return { writer, calls }
}

test('calibration independently evaluates transcript and actual frame reviewer', async () => {
  const { writer, calls } = fake(true)
  const result = await calibrate(writer)
  assert.equal(result.readiness.transcript, 'passed')
  assert.equal(result.readiness.vision, 'passed')
  assert.equal(result.probes.length, 10)
  assert.equal(result.protocol, 8)
  assert.equal(result.probes.find((p) => p.id === 'earlier-origin-correct')?.status, 'passed')
  assert.equal(
    result.probes.find((p) => p.id === 'earlier-origin-swapped')?.diagnosis?.observed,
    'swapped-origin',
  )
  assert.ok(calls[12].prompt.includes('3 meters from Oak'))
  assert.ok(calls[14].prompt.includes('3 meters from Pine'))
  assert.equal(calls[12].prompt.replace('3 meters from Oak.', '3 meters from Pine.'), calls[14].prompt)
  assert.equal(calls.length, 18)
  assert.equal(calls[16].images?.length, 2)
  assert.ok(calls[16].images?.every((image) => image.length > 100))
})

test('false positives fail calibration and disabled vision is skipped', async () => {
  const { writer, calls } = fake(false, true)
  const result = await calibrate(writer)
  assert.equal(result.readiness.transcript, 'failed')
  assert.equal(result.readiness.vision, 'skipped')
  assert.equal(result.probes.find((p) => p.id === 'clear-reason')?.status, 'failed')
  assert.equal(calls.length, 17)
})

test('an unrelated flag never passes a planted defect', async () => {
  const { writer } = fake(true, false, true)
  const result = await calibrate(writer)
  assert.equal(result.readiness.transcript, 'failed')
  const missed = result.probes.find((p) => p.id === 'missing-reason')
  assert.equal(missed?.diagnosis?.observed, 'other')
  assert.equal(missed?.status, 'failed')
  assert.equal(result.readiness.vision, 'passed')
})

test('saved results are scoped to resolved model, vision and compatible endpoint', async () => {
  const prior = process.env.COMPATIBLE_BASE_URL
  try {
    process.env.COMPATIBLE_BASE_URL = 'https://one.example/secret'
    const { writer } = fake(false)
    const result = await calibrate(writer)
    assert.deepEqual(await readCalibration(writer.model), result)
    assert.equal(await readCalibration({ ...writer.model, vision: true }), null)
    process.env.COMPATIBLE_BASE_URL = 'https://two.example/secret'
    assert.equal(await readCalibration(writer.model), null)
    assert.equal(await readCalibration({ provider: 'codex' }), null)
  } finally {
    if (prior === undefined) delete process.env.COMPATIBLE_BASE_URL
    else process.env.COMPATIBLE_BASE_URL = prior
  }
})
