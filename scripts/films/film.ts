import { readFile } from 'node:fs/promises'
import { type Section, type MotionScript, Course } from '../../shared/schema.ts'
import { json, save } from '../../engine/files.ts'

export type Cue = [say: string, headline: string, hold?: number]
export async function scene(
  id: string,
  title: string,
  source: string,
  formulas: MotionScript['formulas'],
  start: number,
  cues: Cue[],
): Promise<Section> {
  const body = await readFile(new URL('./' + source + '.js', import.meta.url), 'utf8')
  return {
    id,
    title,
    program: { source: body, formulas },
    beats: cues.map(([say, headline, hold], i) => ({
      say,
      hold,
      visual: { kind: 'motion', headline, range: [start + i, start + i + 1] },
    })),
  }
}
export async function replaceLesson(id: string, edits: Partial<Course['lessons'][number]>) {
  const path = 'examples/convex-optimization.json'
  const course = Course.parse(await json(path))
  const lesson = course.lessons.find((l) => l.id === id)
  if (!lesson) throw new Error('Unknown lesson')
  Object.assign(lesson, edits)
  await save(path, Course.parse(course))
}
