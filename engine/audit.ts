import type { Course, Palette, Section } from '../shared/schema.ts'
import { animatedStage } from './motion.ts'
import type { LayoutIssue } from './layout.ts'

export type Finding = LayoutIssue & { cue: number; progress: number }
export async function inspectMotion(
  section: Pick<Section, 'program' | 'beats'>,
  palette: Palette,
  signal?: AbortSignal,
  observe?: (cue: number, progress: number, labels: string[]) => void,
) {
  const out: Finding[] = []
  for (const [i, beat] of section.beats.entries()) {
    const visual = beat.visual
    if (visual.kind !== 'motion') continue
    const stage = await animatedStage(
      {
        palette,
        width: 640,
        plate: visual.plate,
        program: visual.program ?? section.program,
        say: beat.say,
        seconds: 10,
      },
      visual.range,
    )
    const seen = new Set<string>()
    for (let tick = 1; tick <= 12; tick++) {
      signal?.throwIfAborted()
      const progress = tick / 12
      if (observe && (tick === 1 || tick % 3 === 0))
        observe(i + 1, progress, stage.labels(progress * 10))
      if (seen.size >= 5) continue
      for (const issue of stage.inspect(progress * 10)) {
        if (seen.has(issue.detail)) continue
        seen.add(issue.detail)
        out.push({ ...issue, cue: i + 1, progress: Number(progress.toFixed(3)) })
        if (seen.size >= 5) break
      }
      if (seen.size >= 5 && !observe) break
    }
  }
  return out
}
export async function audit(course: Course, signal?: AbortSignal) {
  const findings = []
  let motionCues = 0
  for (const lesson of course.lessons)
    for (const section of lesson.sections) {
      motionCues += section.beats.filter((b) => b.visual.kind === 'motion').length
      const issues = await inspectMotion(section, course.palette, signal)
      if (issues.length) findings.push({ lesson: lesson.id, section: section.id, issues })
    }
  return { motionCues, samples: motionCues * 12, findings }
}
