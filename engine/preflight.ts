import type { Course, Lesson, Palette, Section } from '../shared/schema.ts'
import { prepare } from './stage.ts'
import { getAsset } from './assets.ts'
import { hasManim, wantsManim } from './manim.ts'
import { hasRemotion } from './remotion.ts'
import { describeError, recordingFor } from '../shared/schema.ts'
import { readRecording } from './recording.ts'

export async function checkSection(
  section: Pick<Section, 'title' | 'beats' | 'program'>,
  palette: Palette,
  signal?: AbortSignal,
) {
  for (const [index, { visual }] of section.beats.entries()) {
    signal?.throwIfAborted()
    try {
      const recorded = recordingFor(section.beats[index])
      if (recorded) await readRecording(recorded)
      if (wantsManim(visual) && !(await hasManim()))
        throw new Error('Run npm run setup:manim or choose the built-in renderer.')
      if (visual.kind === 'motion' && visual.plate) await getAsset(visual.plate.asset)
      if (visual.kind === 'media') {
        const asset = await getAsset(visual.asset)
        if (visual.compositor === 'remotion' && (!hasRemotion() || asset.kind !== 'image'))
          throw new Error(
            'The Remotion compositor needs an image and npm run setup:remotion. You can also switch to built-in composition.',
          )
      }
      const stage = await prepare({
        visual,
        palette,
        program: section.program,
        say: section.beats[index].say,
        width: 640,
        title: section.title,
        index,
        count: section.beats.length,
        seconds: 8,
      })
      if (visual.kind !== 'media') {
        const samples = visual.kind === 'motion' ? 12 : 2
        for (let i = 0; i <= samples; i++) stage.frame((8 * i) / samples)
      }
    } catch (error) {
      throw new Error(section.title + ' · cue ' + (index + 1) + ' · ' + describeError(error))
    }
  }
}
export async function checkLesson(
  lesson: Pick<Lesson, 'sections'>,
  palette: Palette,
  signal?: AbortSignal,
) {
  for (const section of lesson.sections) await checkSection(section, palette, signal)
}
export async function preflight(course: Course, signal?: AbortSignal) {
  for (const lesson of course.lessons) await checkLesson(lesson, course.palette, signal)
}
