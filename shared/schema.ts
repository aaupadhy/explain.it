import { z } from 'zod'
import { Spatial } from './blender.ts'
import { MediaRoute } from './tools.ts'
import { catalog } from './catalog.ts'

const text = (max: number) => z.string().trim().min(1).max(max)
const bounded = z.number().min(-1e6).max(1e6)
const interval = z
  .tuple([bounded, bounded])
  .refine(([a, b]) => b - a >= 1e-6, 'Use an increasing interval')
const point = z.tuple([bounded, bounded])
const phase = z.number().min(0).max(1)
export const Color = z.enum(['ink', 'soft', 'mint', 'gold', 'coral', 'blue', 'violet'])
const title = text(76)
const code = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/)
const math = text(160).optional()

export const AssetId = z.string().regex(/^[0-9a-f]{64}$/)
export const VoiceSchema = z.strictObject({
  provider: z.enum(['kokoro', 'elevenlabs', 'openai', 'gemini']),
  id: z.string().regex(/^[a-zA-Z0-9_-]{2,90}$/),
  speed: z.number().min(0.7).max(1.2),
  model: text(120).optional(),
})
export const defaultVoice: Voice = { provider: 'kokoro', id: 'af_heart', speed: 1 }
export const Palette = z.enum(['midnight', 'chalk', 'paper'])
export const ModelSchema = z.strictObject({
  provider: z.enum(['codex', 'claude', 'openai', 'compatible', 'anthropic', 'gemini']),
  model: text(200).optional(),
  vision: z.boolean().optional(),
})
export const Brief = z.strictObject({
  topic: text(600),
  background: z.string().max(1500).default(''),
  goal: z.string().max(1500).default(''),
  preferences: z.string().max(1800).default(''),
  notes: z.string().max(24000).default(''),
  rigor: z.enum(['intuitive', 'balanced', 'technical']).default('balanced'),
  lessonCount: z.number().int().min(1).max(12).default(1),
  minutes: z.number().int().min(1).max(12).default(3),
})
export const Reference = z.strictObject({
  label: text(160),
  url: z
    .url({ protocol: /^https?$/ })
    .max(1000)
    .refine((s) => {
      try {
        const u = new URL(s)
        return !u.username && !u.password
      } catch {
        return false
      }
    }, 'Use a public link'),
})
export const OutlineItem = z.strictObject({ title, objective: text(360) })
const planDetail = z.string().trim().min(1).max(2000)
export const LessonDesign = OutlineItem.extend({
  question: planDetail,
  startingAssumption: planDetail,
  experiment: planDetail,
  inferenceSteps: z.array(planDetail).min(1).max(12),
  transfer: planDetail,
  technicalAssumptions: planDetail,
})
export const Teaching = z.strictObject({
  assumes: z.array(text(120)).max(8),
  introduces: z.array(text(120)).min(1).max(12),
  approach: text(600),
  destination: text(360),
})
export const Engine = z.enum(['auto', 'native', 'manim'])
const series = { title: text(96), summary: text(480), thread: text(900), teaching: Teaching.optional() }
export const Outline = z.strictObject({ ...series, lessons: z.array(OutlineItem).min(1).max(12) })

const xy = z.tuple([z.number().min(0).max(1000), z.number().min(0).max(560)])
const drawingBase = {
  size: z.number().min(1).max(240).optional(),
  color: Color.optional(),
  fill: phase.optional(),
  start: phase.optional(),
  end: phase.optional(),
  move: point.optional(),
  turn: z.strictObject({ pivot: xy, degrees: z.number().min(-720).max(720) }).optional(),
  still: z.boolean().optional(),
  hideAfter: z.boolean().optional(),
}
const part = z
  .discriminatedUnion('kind', [
    z.strictObject({ ...drawingBase, kind: z.enum(['dot', 'ring']), at: xy }),
    z.strictObject({ ...drawingBase, kind: z.enum(['box', 'arrow', 'line', 'oval']), at: xy, to: xy }),
    z.strictObject({
      ...drawingBase,
      kind: z.literal('label'),
      at: xy,
      text: text(72),
      size: z.number().min(18).max(96).optional(),
    }),
    z.strictObject({
      ...drawingBase,
      kind: z.enum(['path', 'polygon', 'tracer']),
      points: z.array(xy).min(2).max(90),
    }),
  ])
  .superRefine((p, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    if ((p.end ?? 1) <= (p.start ?? 0)) issue('end must be after start')
    const points = 'points' in p ? p.points : 'to' in p ? [p.at, p.to] : [p.at]
    if (p.kind === 'polygon' && points.length < 3) issue('A polygon needs at least three vertices')
    if (
      ('points' in p || 'to' in p) &&
      points.every((q) => q[0] === points[0][0] && q[1] === points[0][1])
    )
      issue('Use distinct vertices')
    if (p.kind === 'box' || p.kind === 'oval') {
      if (p.at[0] === p.to[0] || p.at[1] === p.to[1]) issue('The shape has zero area')
    }
    if (p.move && points.some((x) => !xy.safeParse([x[0] + p.move![0], x[1] + p.move![1]]).success))
      issue('Keep the final position inside 1000 × 560')
  })
const tween = z.tuple([phase, phase])
const common = { headline: text(62), note: text(115).optional(), motion: tween.optional() }
export const MotionScript = z.strictObject({
  source: text(32000),
  formulas: z
    .record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/), z.tuple([text(160), Color]))
    .refine((f) => Object.keys(f).length <= 36, 'Keep each scene to 36 formulas.')
    .default({}),
})
export type MotionScript = z.infer<typeof MotionScript>
export const Visual = z
  .discriminatedUnion('kind', [
    z.strictObject({
      ...common,
      kind: z.literal('motion'),
      range: point,
      program: MotionScript.optional(),
      plate: z
        .strictObject({
          asset: AssetId,
          left: z.number().min(-1600).max(1550).optional(),
          top: z.number().min(-900).max(860).optional(),
          width: z.number().min(80).max(3200).optional(),
        })
        .optional(),
    }),
    z.strictObject({
      ...common,
      kind: z.literal('surface'),
      stretch: z.number().min(0.25).max(4).optional(),
      angle: point.optional(),
      path: z.array(point).min(1).max(14).optional(),
      math,
    }),
    z.strictObject({
      ...common,
      kind: z.literal('plot'),
      engine: z.enum(['native', 'manim']).optional(),
      coefficients: z.array(bounded).min(1).max(7),
      x: interval,
      y: interval,
      chord: point.optional(),
      cursor: point.optional(),
      tangent: point.optional(),
      steps: z.array(bounded).min(1).max(16).optional(),
      shade: interval.optional(),
      math,
    }),
    z.strictObject({
      ...common,
      kind: z.literal('levelSet'),
      gradient: point,
      metric: z.tuple([z.number().min(0.1).max(25), z.number().min(0.1).max(25)]),
      from: z.tuple([z.number().min(0.1).max(25), z.number().min(0.1).max(25)]).optional(),
      math,
    }),
    z.strictObject({
      ...common,
      kind: z.literal('region'),
      engine: z.enum(['native', 'manim']).optional(),
      vertices: z.array(point).min(3).max(24),
      a: point,
      b: point,
      mix: z.tuple([phase, phase]).optional(),
      math,
    }),
    z.strictObject({
      ...common,
      kind: z.literal('equation'),
      lines: z.array(text(160)).min(1).max(4),
      focus: z.number().int().min(0).max(3).optional(),
    }),
    z.strictObject({
      ...common,
      kind: z.literal('flow'),
      items: z.array(text(40)).min(2).max(5),
      focus: z.number().int().min(0).max(4).optional(),
    }),
    z.strictObject({
      ...common,
      kind: z.literal('bars'),
      items: z
        .array(z.strictObject({ label: text(28), value: bounded, from: bounded.optional() }))
        .min(2)
        .max(6),
      unit: text(14).optional(),
    }),
    z.strictObject({
      ...common,
      kind: z.literal('drawing'),
      engine: z.enum(['native', 'manim']).optional(),
      parts: z.array(part).min(1).max(64),
      math,
    }),
    z.strictObject({
      ...common,
      kind: z.literal('model'),
      model: code,
      orbit: z.tuple([z.number().min(-360).max(360), z.number().min(-360).max(360)]),
      tilt: z.number().min(-90).max(90).optional(),
      focus: z.array(code).min(1).max(4).optional(),
      isolate: z.boolean().optional(),
      spread: tween.optional(),
      cut: tween.optional(),
      route: tween.optional(),
    }),
    z.strictObject({
      ...common,
      kind: z.literal('media'),
      asset: AssetId,
      clean: z.boolean().optional(),
      fit: z.enum(['contain', 'cover']).default('contain'),
      focus: tween.optional(),
      compositor: z.enum(['native', 'remotion']).optional(),
      playback: z.enum(['fit', 'loop']).optional(),
    }),
  ])
  .superRefine((v, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (v.motion && v.motion[0] >= v.motion[1]) issue('End the movement after it begins')
    if (v.kind === 'model') {
      const model = Object.hasOwn(catalog, v.model) && catalog[v.model]
      if (!model) issue('Choose a registered 3D model')
      else if (v.focus?.some((part) => !Object.hasOwn(model.parts, part)))
        issue('Choose named parts of ' + v.model + ' from ' + Object.keys(model.parts).join(', '))
      if (v.focus && new Set(v.focus).size !== v.focus.length) issue('Use each 3D part just once')
      if (v.isolate && !v.focus) issue('Select parts to isolate')
      if (v.route && ((v.focus?.length ?? 0) < 2 || v.route[1] <= v.route[0]))
        issue('A route needs at least two parts and increasing time fractions')
    }
    if (v.kind === 'surface' && v.path?.some((p) => Math.hypot(...p) > 1.000001))
      issue('Keep all the points inside the unit disk')
    if (v.kind === 'levelSet' && Math.hypot(...v.gradient) < 1e-6) issue('Use a nonzero gradient')
    if (v.kind === 'plot') {
      for (const n of [
        ...(v.chord ?? []),
        ...(v.cursor ?? []),
        ...(v.steps ?? []),
        ...(v.tangent ?? []),
      ]) {
        if (n < v.x[0] || n > v.x[1]) {
          issue('Keep marked values in the horizontal domain')
          break
        }
        const y = v.coefficients.reduceRight((sum, a) => sum * n + a, 0)
        if (y < v.y[0] - 1e-7 || y > v.y[1] + 1e-7) {
          issue('The point (' + n + ', ' + y + ') lies outside the vertical axis. Expand y.')
          break
        }
      }
      if (v.chord && v.chord[0] === v.chord[1]) issue('Use two different chord endpoints')
      if (v.shade && (v.shade[0] < v.x[0] || v.shade[1] > v.x[1]))
        issue('Keep the shaded interval in the plot')
    }
    if (v.kind === 'region' && [...v.vertices, v.a, v.b].some((p) => p.some((n) => n < 0 || n > 100)))
      issue('Region coordinates run from 0 to 100')
    if (v.kind === 'flow' && v.focus !== undefined && v.focus >= v.items.length)
      issue('Choose an existing flow item')
    if (v.kind === 'equation' && v.focus !== undefined && v.focus >= v.lines.length)
      issue('Choose an existing equation')
  })

export const Footage = z.strictObject({
  kind: z.enum(['image', 'video']),
  why: text(400),
  prompt: text(2500),
  route: MediaRoute.optional(),
  result: z
    .strictObject({
      asset: AssetId,
      model: text(180),
      applied: z.boolean(),
      original: Visual,
      review: text(700).optional(),
      focus: tween.optional(),
      compositor: z.enum(['native', 'remotion']).optional(),
    })
    .optional(),
})
export const Beat = z.strictObject({
  say: text(360),
  staging: text(400).optional(),
  productionNote: text(450).optional(),
  visual: Visual,
  spatial: Spatial.optional(),
  hold: z.number().min(0).max(15).optional(),
  footage: Footage.optional(),
})
export const SectionDraft = z.strictObject({
  title,
  program: MotionScript.optional(),
  beats: z.array(Beat).min(1).max(14),
})
const Audience = Brief.pick({ background: true, rigor: true })
export const Recording = z.strictObject({
  id: AssetId,
  text: text(360),
  label: text(120),
  gap: z.number().min(0).max(1).optional(),
  fromMovie: z.literal(true).optional(),
})
const Clip = Beat.extend({ learner: Audience.optional(), recording: Recording.optional() })
export function recordingFor(beat: z.infer<typeof Clip>) {
  return beat.recording?.text === beat.say ? beat.recording : undefined
}
export const Section = SectionDraft.extend({ id: code, beats: z.array(Clip).min(1).max(14) })
export const Check = z.strictObject({
  question: text(420),
  answer: text(1000),
  hint: text(320).optional(),
})
export const LessonDraft = OutlineItem.extend({
  sections: z.array(SectionDraft).min(1).max(14),
  check: Check,
})
export const CourseDraft = z.strictObject({ ...series, lessons: z.array(LessonDraft).min(1).max(12) })
export const Lesson = OutlineItem.extend({
  id: code,
  sections: z.array(Section).min(1).max(14),
  check: Check,
})
const uniqueIds = (values: { id: string }[]) => new Set(values.map((v) => v.id)).size === values.length
export const Course = z
  .strictObject({
    format: z.literal(1),
    ...series,
    brief: Brief,
    voice: VoiceSchema,
    palette: Palette,
    sources: z.array(Reference).max(20).default([]),
    lessons: z.array(Lesson).min(1).max(12),
  })
  .superRefine((c, ctx) => {
    if (!uniqueIds(c.lessons) || c.lessons.some((l) => !uniqueIds(l.sections)))
      ctx.addIssue({
        code: 'custom',
        message: 'Lesson and section IDs must be unique among their siblings',
      })
    if (c.brief.lessonCount !== c.lessons.length)
      ctx.addIssue({ code: 'custom', message: 'The course length must match the brief' })
    if (c.lessons.flatMap((l) => l.sections.flatMap((s) => s.beats)).length > 720)
      ctx.addIssue({ code: 'custom', message: 'Keep this volume to 720 cues or fewer' })
  })
export type Brief = z.infer<typeof Brief>
export type Outline = z.infer<typeof Outline>
export type Lesson = z.infer<typeof Lesson>
export type Section = z.infer<typeof Section>
export type Beat = z.infer<typeof Clip>
export type Visual = z.infer<typeof Visual>
export const visualAsset = (v: Visual) =>
  v.kind === 'media' ? v.asset : v.kind === 'motion' ? v.plate?.asset : undefined
export type Shape = z.infer<typeof part>
export type Voice = z.infer<typeof VoiceSchema>
export type Course = z.infer<typeof Course>
export type Palette = z.infer<typeof Palette>
export type Model = z.infer<typeof ModelSchema>
export type Reference = z.infer<typeof Reference>
export type DraftLesson = z.infer<typeof LessonDraft>
export type DraftSection = z.infer<typeof SectionDraft>

export function describeError(error: unknown) {
  if (error instanceof z.ZodError)
    return error.issues
      .slice(0, 8)
      .map((i) => [i.path.join('.'), i.message].filter(Boolean).join(' • '))
      .join('\n')
  return error instanceof Error ? error.message : 'Unexpected studio error'
}

export const Advice = z.strictObject({
  headline: text(96),
  explanation: text(1100),
  steps: z
    .array(z.strictObject({ title: text(98), detail: text(700), math: text(190).optional() }))
    .min(1)
    .max(5),
  takeaway: text(480),
  change: text(500),
  preference: text(220).optional(),
})
export const AnchorSchema = z.strictObject({
  lesson: code,
  section: code,
  seconds: z.number().nonnegative(),
  beat: z.number().int().nonnegative(),
})
export const Mode = z.enum(['beat', 'insert', 'section', 'lesson', 'remaining', 'course'])
export const Steering = z
  .strictObject({
    anchor: AnchorSchema,
    mode: Mode,
    instruction: text(2200),
    background: z.string().max(1500).optional(),
    rigor: Brief.shape.rigor.optional(),
    engine: Engine.optional(),
    through: z.number().int().min(0).max(13).optional(),
  })
  .refine(
    (e) => e.through === undefined || (e.mode === 'beat' && e.through >= e.anchor.beat),
    'Choose a valid range within this section',
  )
export type Advice = z.infer<typeof Advice>
export type Steering = z.infer<typeof Steering>
export type Engine = z.infer<typeof Engine>
export type Mode = z.infer<typeof Mode>
