import { z } from 'zod'
import { type Course, MotionScript, Visual, Section, Lesson } from '../shared/schema.ts'
import { blenderGuide, Spatial } from '../shared/blender.ts'
import { checkSection } from '../engine/preflight.ts'
import { inspectMotion } from '../engine/audit.ts'
import { motionGuide } from './choreography.ts'

// Let an external agent perform the same directing pass as the internal writer.
// It can replace pictures, never narration, voice, publication target or budget.
export class StoryboardError extends Error {}
export const Department = z.enum(['motion', 'blender', 'media'])
export const Staging = z.strictObject({
  lesson: Lesson.shape.id,
  section: Section.shape.id,
  first: z.number().int().min(1).max(14),
  program: MotionScript.optional(),
  cues: z
    .array(
      z.strictObject({
        visual: Visual,
        spatial: Spatial.omit({ modelCredits: true, state: true }).optional(),
      }),
    )
    .min(1)
    .max(14),
})
export function productionGuide(topic: z.infer<typeof Department>) {
  const overview = [
    'Choose a contiguous run of cues in one section. Inspect the surrounding frames first. The patch has lesson and section IDs, one-based first, and cues containing visual plus optional spatial. Replace pictures only. The original draft remains available.',
    'For math, default to a minimal dark blackboard unless requested otherwise. Make the proof visible through a continuous construction with stable object identity, axes, scale, color and topology across synchronized cues; show the assumptions, derivation and a discriminating edge case.',
    'Keep one stable object across a reasoning sequence. Demonstrate the hard step. Give the learner enough information to make a prediction and wait before revealing it. Track cause and effect with geometry. Use commissioned media for things that need real detail. Verify claims against sources and watch the result.',
    'Use read_storyboard (CLI storyboard) to select a section, then stage_visuals (CLI stage). A draft can be staged several times before rendering. Never paste keys, external URLs, base64, file paths or executable commands into a draft.',
  ].join('\n')
  if (topic === 'motion')
    return {
      overview,
      guide: motionGuide,
      example: {
        lesson: 'l1',
        section: 's1',
        first: 1,
        program: {
          source: 'const x=240+560*t; line(240,450,1360,450,"soft"); dot(x,450,22,"mint");',
          formulas: {},
        },
        cues: [
          { visual: { kind: 'motion', headline: 'One step', range: [0, 1] } },
          { visual: { kind: 'motion', headline: 'Another step', range: [1, 2] } },
        ],
      },
      note: 'For stage_visuals put the program at the top level and supply one motion visual with a range for each cue. validate_visual and preview_visual accept a single visual, optional program and say. A motion visual may have plate:{asset} for a still or film behind the drawing.',
    }
  if (topic === 'blender')
    return {
      overview,
      guide: blenderGuide,
      note: 'Use capabilities and preview_blender first. Add spatial:{shot,why} beside an ordinary fallback visual in a cue. Omit duration to follow the voice. For annotation, use a motion visual with spatial.overlay=true. The final render produces the plate without a paid call. A rendered asset from render_blender can also be used as media.',
    }
  return {
    overview,
    guide: [
      'Check capabilities. When a generator is approved, commission exactly the needed subject. Avoid generated labels and arithmetic. Use existing asset IDs returned by generate_image, generate_video, animate_manim, compose_remotion or render_blender.',
      'Preview the actual image or multiple points in a video with preview_visual. Verify anatomy, counting, motion and labels. A plausible image alone cannot establish a claim. Add precise geometry on top with motion and a plate.',
      'Use fit:contain for diagrams. Use fit:cover only after checking the edges. Use playback:fit to fit a clip into one line. clean:true removes automatic titles. A still can use compositor:remotion when the plugin is available.',
    ].join('\n'),
    example: {
      lesson: 'l1',
      section: 's1',
      first: 1,
      cues: [
        {
          visual: {
            kind: 'media',
            headline: 'Inspect the detail',
            asset: '<asset ID>',
            fit: 'contain',
            clean: true,
            playback: 'fit',
          },
        },
      ],
    },
  }
}

function findSection(course: Course, lesson: string, section: string) {
  const result = course.lessons.find((l) => l.id === lesson)?.sections.find((s) => s.id === section)
  if (!result)
    throw new StoryboardError(
      'Use read_storyboard without a selection to discover the lesson and section IDs.',
    )
  return result
}

export function storyboard(course: Course, lesson?: string, section?: string) {
  if (section && !lesson) throw new StoryboardError('Select a lesson as well as the section.')
  const { palette, title, thread } = course
  if (lesson && section) {
    const selected = findSection(course, lesson, section)
    return {
      title,
      thread,
      palette,
      lesson,
      section,
      program: selected.program,
      cues: selected.beats.map(({ say, visual, hold, staging, spatial }, i) => ({
        cue: i + 1,
        say,
        visual,
        hold,
        staging,
        spatial,
      })),
    }
  }
  const lessons = course.lessons.filter((l) => !lesson || l.id === lesson)
  if (!lessons.length)
    throw new StoryboardError('Unknown lesson. Read the complete storyboard index first.')
  return {
    title,
    thread,
    palette,
    lessons: lessons.map((l) => ({
      id: l.id,
      title: l.title,
      objective: l.objective,
      sections: l.sections.map((s) => ({ id: s.id, title: s.title, count: s.beats.length })),
    })),
  }
}

export async function stageVisuals(source: Course, input: unknown, signal?: AbortSignal) {
  const { lesson, section, first, program, cues } = Staging.parse(input)
  const course = structuredClone(source)
  const scene = findSection(course, lesson, section)
  const start = first - 1,
    end = start + cues.length
  if (end > scene.beats.length)
    throw new StoryboardError('Keep the selected cues inside one section. first starts at 1.')
  if (program && !cues.some((c) => c.visual.kind === 'motion' && !c.visual.program))
    throw new StoryboardError('Supply a motion cue for this shared program.')
  const shared = scene.beats.some(
    ({ visual }, i) => (i < start || i >= end) && visual.kind === 'motion' && !visual.program,
  )
  if (!shared && program) scene.program = program
  for (const [index, item] of cues.entries()) {
    const beat = scene.beats[start + index]
    const { visual, spatial } = item
    if (spatial?.overlay && visual.kind !== 'motion')
      throw new StoryboardError('An overlay needs a motion visual.')
    if (spatial && !spatial.overlay && visual.kind === 'media')
      throw new StoryboardError('Choose a rendered asset or a new Blender shot for this cue.')
    if (visual.kind === 'motion' && !visual.program) {
      if (!program && !scene.program)
        throw new StoryboardError(
          'Add a program for the motion visual. See production_guide for motion.',
        )
      if (shared && program) visual.program = program
    }
    delete beat.footage
    delete beat.productionNote
    delete beat.spatial
    beat.visual = visual
    if (spatial) beat.spatial = { ...spatial, state: 'planned' }
  }
  if (!scene.beats.some((b) => b.visual.kind === 'motion' && !b.visual.program)) delete scene.program
  await checkSection(scene, course.palette, signal)
  const findings = (await inspectMotion(scene, course.palette, signal)).filter(
    (f) => f.cue >= first && f.cue <= end,
  )
  return { course, findings }
}
