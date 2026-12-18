import { z } from 'zod'
import { Brief } from './schema.ts'

// Keep absence distinct from an explicit blank, the default level or the
// default length. Zod defaults would erase that distinction before the merge.
export const BriefInput = z.strictObject({
  topic: Brief.shape.topic,
  background: Brief.shape.background.unwrap().optional(),
  preferences: Brief.shape.preferences.unwrap().optional(),
  goal: Brief.shape.goal.unwrap().optional(),
  notes: Brief.shape.notes.unwrap().optional(),
  rigor: Brief.shape.rigor.unwrap().optional(),
  lessonCount: Brief.shape.lessonCount.unwrap().optional(),
  minutes: Brief.shape.minutes.unwrap().optional(),
})

export const LearnerDefaults = BriefInput.pick({
  background: true,
  preferences: true,
  rigor: true,
  lessonCount: true,
  minutes: true,
})
export type LearnerDefaults = z.infer<typeof LearnerDefaults>

export const LearnerMemory = z.strictObject({
  version: z.uuid().nullable(),
  defaults: LearnerDefaults,
})
export type LearnerMemory = z.infer<typeof LearnerMemory>
