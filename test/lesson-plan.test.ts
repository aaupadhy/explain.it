import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Brief, defaultVoice } from '../shared/schema.ts'
import { prepareLessonPlan, plannedPrompt, coldReadPrompt } from '../server/lesson-plan.ts'
import type { Production } from '../server/teacher.ts'

const prod: Production = {
  brief: Brief.parse({ topic: 'Gravity', lessonCount: 1 }),
  sources: [],
  palette: 'midnight',
  voice: defaultVoice,
  engine: 'auto',
}
const design = {
  title: 'Fall',
  objective: 'Predict a fall',
  question: 'What falls?',
  startingAssumption: 'Heavy falls faster',
  experiment: 'Drop two objects',
  inferenceSteps: ['Compare times'],
  transfer: 'Predict another drop',
  technicalAssumptions: 'Ignore air resistance',
}
test('plan validates designs, count, and binding', () => {
  const plan = prepareLessonPlan(prod, JSON.stringify({ lessons: [design] }))
  assert.match(plannedPrompt(prod, plan), /Predict a fall/)
  assert.throws(() => prepareLessonPlan(prod, JSON.stringify({ lessons: [{ title: 'Fall' }] })))
  assert.throws(() => prepareLessonPlan(prod, JSON.stringify({ lessons: [] })))
  assert.throws(() => plannedPrompt({ ...prod, brief: { ...prod.brief, topic: 'Heat' } }, plan))
})
test('cold read includes only learner context and spoken lines', () => {
  const course = {
    brief: prod.brief,
    lessons: [
      {
        id: 'l1',
        objective: 'secret objective',
        sections: [{ beats: [{ say: 'Hello', staging: 'secret staging' }] }],
        check: { answer: 'secret answer' },
      },
    ],
  } as unknown as Parameters<typeof coldReadPrompt>[0]
  const prompt = coldReadPrompt(course, 'l1')
  assert.match(prompt, /Hello/)
  assert.doesNotMatch(prompt, /secret/)
})
test('a later listener can use earlier speech without seeing plans, solutions or the future', () => {
  const course = {
    brief: prod.brief,
    lessons: ['Previously established', 'Today we compare', 'Secret future'].map((say, i) => ({
      id: 'l' + (i + 1),
      objective: 'Secret objective',
      title: 'Secret title',
      check: { answer: 'Secret solution' },
      sections: [{ beats: [{ say, staging: 'Secret direction' }] }],
    })),
  } as unknown as Parameters<typeof coldReadPrompt>[0]
  const prompt = coldReadPrompt(course, 'l2')
  assert.match(prompt, /Previously established/)
  assert.match(prompt, /Today we compare/)
  assert.doesNotMatch(prompt, /Secret/)
  const key = (p: string) => JSON.parse(p.split('\n').at(-2)!).reading
  course.lessons[0].sections[0].beats[0].say = 'A changed prerequisite'
  assert.notEqual(key(prompt), key(coldReadPrompt(course, 'l2')))
})
