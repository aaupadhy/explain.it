import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { captions, checkCaptionEvidence, transcript, vtt } from '../engine/captions.ts'
import type { Lesson } from '../shared/schema.ts'

const lesson = {
  title: 'A lesson',
  objective: 'Unspoken objective',
  sections: [
    {
      id: 'one',
      title: 'Navigation',
      beats: [{ say: 'Hello <world> & café.' }, { say: 'Next line.' }],
    },
  ],
  check: { question: 'Unspoken question', answer: 'Unspoken answer' },
} as unknown as Lesson
const track = {
  duration: 4,
  cues: [
    { section: 'one', beat: 0, start: 0, spokenEnd: 1.5, end: 2 },
    { section: 'one', beat: 1, start: 2, spokenEnd: 3.5, end: 4 },
  ],
}
const valid = vtt([
  ...captions(lesson.sections[0].beats[0].say, 0.18, 1.5),
  ...captions('Next line.', 2.08, 3.5),
])
test('transcript contains spoken lines and labelled navigation only', () => {
  const text = transcript(lesson, track.cues)
  assert.match(text, /Section: Navigation/)
  assert.match(text, /Hello <world> & café\./)
  assert.doesNotMatch(text, /Unspoken/)
})
test('caption evidence accepts old generated captions and rejects discrepancies', () => {
  assert.doesNotThrow(() => checkCaptionEvidence(lesson, track, valid))
  for (const changed of [
    valid.replace('00:00:01.500', '00:00:01.600'),
    valid.replace('café', 'tea'),
    valid.replace('Next line.', 'Next.'),
    valid.replace('Next line.', 'Next line. Extra'),
  ])
    assert.throws(() => checkCaptionEvidence(lesson, track, changed))
  assert.throws(() =>
    checkCaptionEvidence(lesson, { ...track, cues: [...track.cues].reverse() }, valid),
  )
})

test('first word may follow the cue lead, including with word timing', () => {
  const words = [
    { text: 'Hello', start: 0.1, end: 0.3 },
    { text: '<world>', start: 0.4, end: 0.6 },
    { text: '&', start: 0.7, end: 0.8 },
    { text: 'café.', start: 0.9, end: 1.1 },
  ]
  const delayed = vtt([
    ...captions(lesson.sections[0].beats[0].say, 0.18, 1.5, words),
    ...captions('Next line.', 2.08, 3.5),
  ])
  assert.doesNotThrow(() => checkCaptionEvidence(lesson, track, delayed))
  const timed = { ...track, cues: [{ ...track.cues[0], words }, track.cues[1]] }
  assert.doesNotThrow(() => checkCaptionEvidence(lesson, timed, delayed))
  assert.throws(() =>
    checkCaptionEvidence(lesson, timed, delayed.replace('00:00:00.280', '00:00:00.380')),
  )
})
