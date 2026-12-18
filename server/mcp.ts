import { BriefInput, LearnerMemory } from '../shared/memory.ts'
import { readMemory, writeMemory, personalBrief } from './memory.ts'
import { existsSync } from 'node:fs'
import { onboarding } from './setup.ts'
import { providers } from '../shared/connections.ts'
import { loadCredentials, refreshCredentials } from './credentials.ts'
import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { parseArgs } from 'node:util'
import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import {
  Course,
  Visual,
  MotionScript,
  Palette,
  AssetId,
  defaultVoice,
  Steering,
  Engine,
  VoiceSchema,
  Advice,
} from '../shared/schema.ts'
import { readTimeline } from './agent.ts'
import { Department, productionGuide, stageVisuals, storyboard, StoryboardError } from './storyboard.ts'
import { AllowanceError, ImageRoute, VideoRoute, Limits } from '../shared/tools.ts'
import { catalogSummary } from '../shared/catalog.ts'
import { locate } from '../shared/contracts.ts'
import { pausedFrame } from '../engine/contact.ts'
import { checkSection, preflight } from '../engine/preflight.ts'
import { inspectMotion } from '../engine/audit.ts'
import { prepare } from '../engine/stage.ts'
import { manimFrames } from '../engine/manim.ts'
import { BlenderShot, blenderGuide } from '../shared/blender.ts'
import { previewBlender, renderBlender } from '../engine/blender.ts'
import { composeStills } from '../engine/remotion.ts'
import { ffmpeg } from '../engine/ffmpeg.ts'
import { importAsset } from '../engine/assets.ts'
import { speak } from '../engine/speech.ts'
import { inventory, runMedia, authorizeVoice } from './tools.ts'
import {
  Missing,
  Conflict,
  cards,
  readCourse,
  publish,
  questions,
  saveQuestion,
  quoteRevision,
} from './library.ts'
import { pausedContext, portablePrompt, portableDraft, revisionPrompt, revise } from './teacher.ts'
import { preview } from './preview.ts'
import { cuePanel } from './screening-evidence.ts'
import {
  lessonPlanPrompt,
  prepareLessonPlan,
  plannedPrompt,
  plannedDraft,
  coldReadPrompt,
  portableReview,
  requirePlanReviews,
  lessonPlan,
} from './lesson-plan.ts'
import { keepDraft, readDraft } from './drafts.ts'

if (existsSync('.env')) process.loadEnvFile('.env')
await loadCredentials()
const { values } = parseArgs({
  options: {
    voice: { type: 'string', default: 'kokoro' },
    'max-characters': { type: 'string', default: '0' },
    'max-images': { type: 'string', default: '0' },
    'max-videos': { type: 'string', default: '0' },
    'treg-budget': { type: 'string', default: '0' },
  },
  strict: true,
})
const numeric = (value: string) => {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) throw new Error('Invalid budget')
  return n
}
const limits = Limits.parse({
  images: numeric(values['max-images']),
  videos: numeric(values['max-videos']),
  tregMicro: Math.floor(numeric(values['treg-budget']) * 1_000_000),
})
const speechProvider = VoiceSchema.shape.provider.parse(values.voice)
let allowance = z.coerce.number().int().min(0).max(1000000).parse(values['max-characters'])
const server = new McpServer({ name: 'explain-it', version: '0.1.0' })
const result = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
})
const image = (data: string) => ({ type: 'image' as const, data, mimeType: 'image/jpeg' })
// Never forward arbitrary exception messages. Some contain local paths,
// API response bodies, or model-generated content.
class Hint extends Error {}
function explainFailure(error: unknown) {
  if (error instanceof Hint || error instanceof StoryboardError) return error.message
  if (error instanceof AllowanceError)
    return error.message + ' Use capabilities to check remaining allowances or use local graphics.'
  if (error instanceof Missing)
    return 'Course or lesson unavailable. Use list_courses, then read_timeline to find the current IDs.'
  if (error instanceof Conflict)
    return 'Edition changed or busy. Run inspect_course again before editing.'
  if (error instanceof z.ZodError) {
    const fields = error.issues.slice(0, 5).map((i) => i.path.join('.') + ' (' + i.code + ')')
    return 'Correct the draft fields and try again. ' + fields.join(', ')
  }
  return 'The operation failed. Check setup_status, validate the draft, and inspect the local studio for details.'
}
const safe = async <T>(fn: () => Promise<T>) => {
  try {
    return await fn()
  } catch (error) {
    return { content: [{ type: 'text' as const, text: explainFailure(error) }], isError: true as const }
  }
}
const id = z.string().regex(/^[a-z0-9-]{1,64}$/)
const inputVisual = {
  visual: Visual,
  program: MotionScript.optional(),
  say: z.string().max(360).optional(),
  palette: Palette.default('midnight'),
}
server.registerTool(
  'setup_status',
  {
    description:
      'Check setup without generation. Return private local connection links for the user and credential presence only. Never request secrets in chat.',
    inputSchema: z.strictObject({ provider: z.enum(providers).optional() }),
  },
  async (a) => safe(async () => result(await onboarding(a.provider))),
)
server.registerTool(
  'capabilities',
  {
    description: 'List local tools, media routes, prices when known, and remaining process budget.',
    inputSchema: z.strictObject({}),
  },
  async () =>
    safe(async () => {
      await refreshCredentials()
      return result({
        ...(await inventory()),
        models: catalogSummary(),
        remaining: { ...limits, voice: speechProvider, characters: allowance },
        pricing:
          'Treg prices are in microdollars per request; other provider charges depend on the provider and account.',
      })
    }),
)
server.registerTool(
  'read_learner_memory',
  {
    description:
      'Read the local preferences the learner approved. Only inspect them when needed for the learner’s request.',
    inputSchema: z.strictObject({}),
  },
  async () => safe(async () => result(await readMemory())),
)
server.registerTool(
  'update_learner_memory',
  {
    description:
      'Replace local learner defaults using the current version. Only save details the learner approved for future prompts, provider requests and course exports. Send empty defaults to forget them.',
    inputSchema: LearnerMemory,
  },
  async (a) => safe(async () => result(await writeMemory(a))),
)
const learner = {
  brief: BriefInput,
  useMemory: z
    .boolean()
    .optional()
    .describe(
      'By default, saved learner preferences fill omitted fields in prompts and course exports. Set false to skip them for this course.',
    ),
  sources: Course.shape.sources,
  palette: Palette.default('midnight'),
  engine: Engine.default('auto'),
}
server.registerTool(
  'lesson_plan',
  {
    description:
      'Get planning instructions, then supply your JSON reply to validate the plan. Saved preferences fill omitted fields unless useMemory is false. No model calls.',
    inputSchema: z.strictObject({ ...learner, reply: z.string().min(1).max(1000000).optional() }),
  },
  async ({ reply, ...a }) =>
    safe(async () => {
      const { useMemory, brief, ...rest } = a
      const prod = { ...rest, brief: await personalBrief(brief, useMemory), voice: defaultVoice }
      return result(reply ? prepareLessonPlan(prod, reply) : { instructions: lessonPlanPrompt(prod) })
    }),
)
server.registerTool(
  'cold_read',
  {
    description:
      'First, get a transcript-only listener prompt. Then pass plan and the student reply to get a critic prompt. Submit both again with verdict to record the result for this exact lesson.',
    inputSchema: z.strictObject({
      draft: AssetId,
      lesson: id,
      plan: z.union([lessonPlan, z.string().max(1000000)]).optional(),
      reply: z.string().max(20000).optional(),
      verdict: z.string().max(100000).optional(),
    }),
  },
  async (a) =>
    safe(async () => {
      const { course } = await readDraft(a.draft)
      if (a.reply === undefined && a.verdict === undefined)
        return result({ instructions: coldReadPrompt(course, a.lesson) })
      if (!a.plan || !a.reply) throw new Hint('Include the original plan and the fresh listener reply.')
      return result(await portableReview(course, a.lesson, a.plan, a.reply, a.verdict))
    }),
)
server.registerTool(
  'course_prompt',
  {
    description:
      'Get the course authoring contract. Saved preferences fill omitted fields unless useMemory is false. No model calls.',
    inputSchema: z.strictObject({
      ...learner,
      plan: z.union([lessonPlan, z.string().max(1000000)]).optional(),
    }),
  },
  async ({ plan, ...a }) =>
    safe(async () => {
      const { useMemory, brief, ...rest } = a
      const prod = { ...rest, brief: await personalBrief(brief, useMemory), voice: defaultVoice }
      return result({ instructions: plan ? plannedPrompt(prod, plan) : portablePrompt(prod) })
    }),
)
server.registerTool(
  'assemble_course',
  {
    description:
      'Validate a script from course_prompt, assign lesson IDs and save a renderable local draft. Saved preferences enter the brief and exports unless overridden or useMemory is false.',
    inputSchema: z.strictObject({
      ...learner,
      plan: z.union([lessonPlan, z.string().max(1000000)]).optional(),
      reply: z.string().min(1).max(1000000),
    }),
  },
  async ({ reply, plan, ...a }) =>
    safe(async () => {
      const { useMemory, brief, ...rest } = a
      const prod = { ...rest, brief: await personalBrief(brief, useMemory), voice: defaultVoice }
      const course = plan ? await plannedDraft(prod, plan, reply) : await portableDraft(prod, reply)
      return result(await keepDraft({ course }))
    }),
)
server.registerTool(
  'list_courses',
  { description: 'List locally saved courses.', inputSchema: z.strictObject({}) },
  async () => safe(async () => result(await cards())),
)
server.registerTool(
  'read_timeline',
  {
    description:
      'Discover lesson IDs, titles and chapter times for one course. Pass a lesson ID to get its timed transcript. Then inspect_course at the relevant second.',
    inputSchema: z.strictObject({ course: id, lesson: id.optional() }),
  },
  async (a) => safe(async () => result(await readTimeline(a.course, a.lesson))),
)
server.registerTool(
  'cue_panel',
  {
    description:
      'Read six finished movie stills and timing evidence for one cue in the current edition. No generation.',
    inputSchema: z.strictObject({
      course: id,
      edition: z.string().uuid(),
      lesson: id,
      cue: z.number().int().min(1),
    }),
  },
  async (a, extra) =>
    safe(async () => {
      const { active } = await readCourse(a.course)
      if (active.id !== a.edition) throw new Hint('Edition changed. Inspect the current course first.')
      const panel = await cuePanel(active, a.lesson, a.cue, extra.mcpReq.signal)
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({ edition: active.id, exposures: panel.exposures }),
          },
          image(panel.image.toString('base64')),
        ],
      }
    }),
)
server.registerTool(
  'inspect_course',
  {
    description: 'Inspect a course at a lesson timestamp and return the paused JPEG.',
    inputSchema: z.strictObject({ course: id, lesson: id, seconds: z.number().min(0) }),
  },
  async (a, extra) =>
    safe(async () => {
      const { active } = await readCourse(a.course)
      const lesson = active.course.lessons.find((l) => l.id === a.lesson)
      const movie = active.media[a.lesson]
      if (!lesson || !movie || a.seconds > movie.duration)
        throw new Hint('Use read_timeline to find the lesson ID and a time within its duration.')
      const { cue } = locate(lesson, movie, a.seconds)
      const anchor = { lesson: a.lesson, seconds: a.seconds, section: cue.section, beat: cue.beat }
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify({
              edition: active.id,
              anchor,
              sources: active.course.sources,
              context: await pausedContext(active, anchor),
            }),
          },
          image((await pausedFrame(active, anchor, extra.mcpReq.signal)).toString('base64')),
        ],
      }
    }),
)
const original = { course: id, edition: z.string().uuid() }
server.registerTool(
  'save_answer',
  {
    description:
      'Save the answer you gave the learner with the exact edition and moment returned by inspect_course.',
    inputSchema: z.strictObject({
      ...original,
      anchor: Steering.shape.anchor,
      question: z.string().min(1).max(2000),
      answer: Advice,
    }),
  },
  async (a) =>
    safe(async () => {
      const { active } = await readCourse(a.course)
      if (active.id !== a.edition)
        throw new Hint('Run inspect_course on the current edition before saving an answer.')
      await pausedContext(active, a.anchor)
      return result(
        await saveQuestion(a.course, {
          edition: a.edition,
          movie: active.media[a.anchor.lesson].id,
          anchor: a.anchor,
          question: a.question,
          answer: a.answer,
        }),
      )
    }),
)
server.registerTool(
  'revise_lesson',
  {
    description:
      'Use the exact anchor from inspect_course. For beat, insert, section or lesson edits, omit reply first to get the instructions. Then supply your replacement as a JSON string to save a new draft. No remote call or publish.',
    inputSchema: z.strictObject({
      ...original,
      edit: Steering,
      reply: z.string().trim().min(1).max(1000000).optional(),
    }),
  },
  async (a, extra) =>
    safe(async () => {
      const { active } = await readCourse(a.course)
      if (active.id !== a.edition || a.edit.mode === 'course' || a.edit.mode === 'remaining')
        throw new Hint('Use inspect_course on the current edition and edit one lesson at a time.')
      const prior = await questions(a.course, active)
      if (!a.reply)
        return result({
          instructions: revisionPrompt(
            active,
            a.edit,
            prior,
            await pausedContext(active, a.edit.anchor),
          ),
        })
      const course = await revise(
        active,
        a.edit,
        prior,
        { model: { provider: 'compatible' }, signal: extra.mcpReq.signal },
        a.reply,
      )
      const target = {
        id: a.course,
        base: active.id,
        label: a.edit.instruction.slice(0, 160),
        anchor: a.edit.anchor,
        mode: a.edit.mode,
      }
      return result({ ...(await keepDraft({ target, course })), base: target.base })
    }),
)
server.registerTool(
  'production_guide',
  {
    description:
      'Get the drawing API, Blender shot guide, or asset workflow for directing your own lessons. No model calls.',
    inputSchema: z.strictObject({ topic: Department }),
  },
  async (a) => result(productionGuide(a.topic)),
)
server.registerTool(
  'read_storyboard',
  {
    description:
      'List draft lesson and section IDs. Select both IDs to return cue numbers, spoken lines and exact visuals in that section.',
    inputSchema: z.strictObject({ draft: AssetId, lesson: id.optional(), section: id.optional() }),
  },
  async (a) =>
    safe(async () => {
      const { course } = await readDraft(a.draft)
      return result(storyboard(course, a.lesson, a.section))
    }),
)
server.registerTool(
  'stage_visuals',
  {
    description:
      'Apply a JSON patch from production_guide to consecutive cues. Save a separate draft, preserving the voice, spoken words and edit target. Review findings before publishing. No model or media calls.',
    inputSchema: z.strictObject({ draft: AssetId, patch: z.string().min(2).max(1000000) }),
  },
  async (a, extra) =>
    safe(async () => {
      const draft = await readDraft(a.draft)
      let patch: unknown
      try {
        patch = JSON.parse(a.patch)
      } catch {
        throw new Hint('Supply patch as one JSON object encoded as a string. See production_guide.')
      }
      const { course, findings } = await stageVisuals(draft.course, patch, extra.mcpReq.signal)
      return result({
        ...(await keepDraft({ course, target: draft.target })),
        base: draft.target?.base,
        findings,
      })
    }),
)
server.registerTool(
  'validate_visual',
  {
    description: 'Validate a structured visual and its local rendering.',
    inputSchema: z.strictObject(inputVisual),
  },
  async (a, extra) =>
    safe(async () => {
      const section = {
        title: 'Visual',
        program: a.program,
        beats: [{ say: a.say ?? 'Preview', visual: a.visual }],
      }
      try {
        await checkSection(section, a.palette, extra.mcpReq.signal)
        return result({
          valid: true,
          layout: await inspectMotion(section, a.palette, extra.mcpReq.signal),
        })
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith('Visual · cue 1 · ') &&
          !error.message.includes('/')
        )
          return { ...result({ valid: false, error: error.message }), isError: true }
        throw error
      }
    }),
)
server.registerTool(
  'preview_visual',
  {
    description: 'Render a structured visual as a JPEG, including registered 3D models.',
    inputSchema: z.strictObject({ ...inputVisual, progress: z.number().min(0).max(1).default(0.84) }),
  },
  async (a, extra) =>
    safe(async () => {
      const out = await preview({ title: 'Visual', index: 0, count: 1, ...a }, extra.mcpReq.signal)
      return { content: [image(out.image.split(',')[1])] }
    }),
)
server.registerTool(
  'preview_blender',
  {
    description: 'Render a sequence of Blender stills locally. ' + blenderGuide,
    inputSchema: z.strictObject({
      shot: BlenderShot,
      times: z.array(z.number().min(0).max(1)).min(1).max(6).default([0, 0.5, 1]),
    }),
  },
  async (a, extra) =>
    safe(async () => {
      const frames = await previewBlender(a.shot, a.times, { signal: extra.mcpReq.signal })
      return { content: frames.map((frame) => image(frame.toString('base64'))) }
    }),
)
server.registerTool(
  'render_blender',
  {
    description:
      'Render a Blender camera move or a mechanism as a reusable, local video asset. For use in a draft you may instead set beat.spatial to {state:"planned",why,shot}. Check preview_blender before committing to the full render.',
    inputSchema: z.strictObject({
      shot: BlenderShot,
      quality: z.enum(['draft', 'hd', 'full']).default('draft'),
    }),
  },
  async (a, extra) =>
    safe(async () => {
      const asset = await renderBlender(a.shot, a.quality, { signal: extra.mcpReq.signal })
      return result({
        asset,
        visual: {
          kind: 'media',
          headline: '3D view',
          asset: asset.id,
          fit: 'contain',
          clean: true,
          playback: 'fit',
        },
        spatial: { state: 'baked', why: 'Local Blender render', shot: a.shot },
      })
    }),
)
server.registerTool(
  'render_3d',
  {
    description: 'Preview a registered 3D model visual. Use capabilities to list models and parts.',
    inputSchema: z.strictObject({ ...inputVisual, progress: z.number().min(0).max(1).default(0.84) }),
  },
  async (a, extra) =>
    safe(async () => {
      if (a.visual.kind !== 'model')
        throw new Hint('Choose a model visual from the catalog in capabilities.')
      const out = await preview({ title: '3D model', index: 0, count: 1, ...a }, extra.mcpReq.signal)
      return { content: [image(out.image.split(',')[1])] }
    }),
)
server.registerTool(
  'animate_manim',
  {
    description: 'Render a plot, region or drawing with local ManimGL into a reusable video asset.',
    inputSchema: z.strictObject({ ...inputVisual, seconds: z.number().min(1).max(10).default(4) }),
  },
  async (a, extra) =>
    safe(async () => {
      if (a.visual.kind !== 'plot' && a.visual.kind !== 'region' && a.visual.kind !== 'drawing')
        throw new Hint('animate_manim requires a plot, region or drawing.')
      const visual = { ...a.visual, engine: 'manim' as const }
      const scene = await prepare({
        visual,
        palette: a.palette,
        width: 960,
        title: 'ManimGL',
        index: 0,
        count: 1,
        seconds: a.seconds,
      })
      const fps = 24,
        count = Math.round(a.seconds * fps)
      async function* frames() {
        let index = 0
        for await (const frame of manimFrames(
          visual,
          a.palette,
          960,
          fps,
          count,
          a.seconds,
          extra.mcpReq.signal,
        ))
          yield Buffer.from(scene.frame(index++ / fps, frame).data())
      }
      const bytes = await ffmpeg(
        [
          '-f',
          'rawvideo',
          '-pix_fmt',
          'rgba',
          '-s:v',
          '960x540',
          '-r',
          String(fps),
          '-i',
          'pipe:0',
          '-an',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          'frag_keyframe+empty_moov',
          '-f',
          'mp4',
          'pipe:1',
        ],
        extra.mcpReq.signal,
        frames(),
      )
      return result(await importAsset(bytes, extra.mcpReq.signal))
    }),
)
server.registerTool(
  'compose_remotion',
  {
    description: 'Compose one to four existing image assets into a local video.',
    inputSchema: z.strictObject({
      slides: z.array(Visual).min(1).max(4),
      palette: Palette.default('midnight'),
      seconds: z.number().min(1).max(10).default(4),
    }),
  },
  async (a, extra) =>
    safe(async () => {
      if (a.slides.some((v) => v.kind !== 'media'))
        throw new Hint('Use media visuals with existing image IDs for slides.')
      const slides = a.slides as Extract<z.infer<typeof Visual>, { kind: 'media' }>[]
      const file = await composeStills(
        slides,
        a.palette,
        960,
        24,
        Math.round(a.seconds * 24),
        extra.mcpReq.signal,
      )
      return result(await importAsset(await readFile(file), extra.mcpReq.signal))
    }),
)
for (const kind of ['image', 'video'] as const) {
  server.registerTool(
    'generate_' + kind,
    {
      description: `Generate a ${kind} using the operator's process budget. Existing cached results may be reused.`,
      inputSchema: z.strictObject({
        route: kind === 'image' ? ImageRoute : VideoRoute,
        prompt: z.string().trim().min(3).max(2500),
      }),
    },
    async (a, extra) =>
      safe(async () => result(await runMedia(a, await inventory(), limits, extra.mcpReq.signal))),
  )
}
server.registerTool(
  'preview_speech',
  {
    description: 'Preview local Kokoro narration; may download its local model on first use.',
    inputSchema: z.strictObject({ text: z.string().trim().min(1).max(360) }),
  },
  async (a, extra) =>
    safe(async () => {
      const speech = await speak(a.text, defaultVoice, extra.mcpReq.signal)
      return {
        content: [
          {
            type: 'audio' as const,
            data: Buffer.from(speech.audio).toString('base64'),
            mimeType: 'audio/wav',
          },
        ],
      }
    }),
)
server.registerTool(
  'save_draft',
  {
    description: 'Validate and save a new course draft.',
    inputSchema: z.strictObject({ course: Course }),
  },
  async (a) =>
    safe(async () => {
      if (a.course.voice.provider !== 'kokoro')
        throw new Hint('Save with Kokoro first. Use quote_narration for a configured cloud voice.')
      return result(await keepDraft({ course: a.course }))
    }),
)
const publishing = { draft: AssetId, voice: z.enum(['local', 'configured']).optional() }
async function productionDraft(input: z.infer<ReturnType<typeof publishingSchema>>) {
  const draft = await readDraft(input.draft)
  if (input.voice === 'local') draft.course.voice = defaultVoice
  if (input.voice === 'configured') {
    await refreshCredentials()
    const configured = (await inventory()).voices.find((v) => v.provider === speechProvider)
    if (!configured || !configured.available)
      throw new Hint('Check setup_status for the selected voice or choose local narration.')
    const { provider, id, speed, model } = configured
    draft.course.voice = VoiceSchema.parse({ provider, id, speed, model })
  }
  return draft
}
function publishingSchema() {
  return z.strictObject(publishing)
}
server.registerTool(
  'quote_narration',
  {
    description:
      'Show the script character count and remaining process allowance. Voice configured means the operator’s selection at startup.',
    inputSchema: publishingSchema(),
  },
  async (a) =>
    safe(async () => {
      const draft = await productionDraft(a)
      return result({
        ...(await quoteRevision(draft.course, draft.target)),
        remaining: allowance,
        provider: speechProvider,
      })
    }),
)
server.registerTool(
  'render_course',
  {
    description:
      'Render a new course or publish a revision. A revision requires its exact base edition. For cloud speech select configured and check quote_narration first. Defaults to the draft voice.',
    inputSchema: z.strictObject({
      ...publishing,
      plan: z.union([lessonPlan, z.string().max(1000000)]).optional(),
      base: z.string().uuid().optional(),
      quality: z.enum(['draft', 'hd', 'full']).default('draft'),
    }),
  },
  async (a, extra) =>
    safe(async () => {
      const draft = await productionDraft(a)
      if (a.plan) {
        try {
          await requirePlanReviews(draft.course, a.plan)
        } catch {
          throw new Hint(
            'Review the current draft against its original plan. Use cold_read (CLI cold-read) for each lesson and resolve the outstanding findings before rendering.',
          )
        }
      }
      if (draft.target?.base !== a.base)
        throw new Hint('Check inspect_course and pass the exact base from revise_lesson.')
      await refreshCredentials()
      await preflight(draft.course, extra.mcpReq.signal)
      const { voice } = draft.course
      const { cloudCharacters: chars } = await quoteRevision(draft.course, draft.target)
      if (chars > 0) {
        if (a.voice !== 'configured' || speechProvider !== voice.provider || chars > allowance)
          throw new Hint(
            'This voice or character count exceeds the process allowance. Use quote_narration and select an approved voice or choose local.',
          )
        authorizeVoice(voice, true)
        allowance -= chars
      }
      const course = await publish(
        draft.course,
        { quality: a.quality, signal: extra.mcpReq.signal, speech: { remaining: chars } },
        draft.target,
      )
      return result({ id: course.id, edition: course.active.id, watch: '#/watch/' + course.id })
    }),
)
void serveStdio(() => server)
