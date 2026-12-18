import express, { type Request, type Response, type NextFunction } from 'express'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { join } from 'node:path'
import { calibrate, readCalibration } from './calibration.ts'
import { transcript } from '../engine/captions.ts'
import { z } from 'zod'
import {
  Advice,
  AnchorSchema,
  AssetId,
  Course,
  Engine,
  ModelSchema,
  Outline,
  Palette,
  Reference,
  Steering,
  VoiceSchema,
  describeError,
} from '../shared/schema.ts'
import type { Edition } from '../shared/contracts.ts'
import { BriefInput } from '../shared/memory.ts'
import { readMemory, writeMemory, personalBrief } from './memory.ts'
import { movieRoot } from '../engine/render.ts'
import { ready } from '../engine/ffmpeg.ts'
import { importAsset, assetFile, getAsset, maxBytes } from '../engine/assets.ts'
import { availableModels } from './models.ts'
import {
  Conflict,
  Missing,
  cards,
  readCourse,
  restore,
  questions,
  saveQuestion,
  quoteRevision,
} from './library.ts'
import { startJob, getJob, cancel } from './jobs.ts'
import { adapt } from './adapt.ts'
import {
  ask,
  moment,
  pausedContext,
  parseResponse,
  plan,
  portableDraft,
  portablePrompt,
  questionPrompt,
  revisionPrompt,
  writeCourse,
} from './teacher.ts'
import { lessonPlanPrompt, prepareLessonPlan, plannedPrompt, plannedDraft } from './lesson-plan.ts'
import { lastScreening, screenLesson } from './screening.ts'
import { preview } from './preview.ts'
import { BlenderShot } from '../shared/blender.ts'
import { previewBlender } from '../engine/blender.ts'
import { renderInProcess } from './render-process.ts'
import { keepDraft, readDraft, listDrafts, discardDraft } from './drafts.ts'
import { withAudio } from './portable.ts'
import { archiveLimit, importCourse } from './import.ts'
import { archive } from './export.ts'
import { productionRun } from './checkpoints.ts'
import { writeStory } from './narrative.ts'
import { inventory, authorizeVoice, runMedia } from './tools.ts'
import { Choices, Limits, ProductionRequest } from '../shared/tools.ts'
import { directCourse, DirectionSettings } from './director.ts'
import { estimate, produce } from './produce.ts'
import { changeKey, keyStatus, refreshCredentials } from './credentials.ts'
import { DraftTarget } from './drafts.ts'

const learnerInput = { brief: BriefInput, useMemory: z.boolean().optional() }
const production = z.strictObject({
  ...learnerInput,
  voice: VoiceSchema,
  palette: Palette,
  sources: z.array(Reference).max(20).default([]),
  engine: Engine.default('auto'),
})
async function resolveSettings({ brief, useMemory, ...options }: z.infer<typeof production>) {
  return { ...options, brief: await personalBrief(brief, useMemory) }
}
const version = z.string().uuid()
const author = z.strictObject({
  model: ModelSchema.optional(),
  manual: z.string().trim().max(1000000).optional(),
  promptOnly: z.boolean().default(false),
})
const query = author.extend({
  base: version,
  anchor: AnchorSchema,
  question: z.string().trim().min(1).max(2000),
})
const directing = {
  reviewer: ModelSchema.optional(),
  direct: z.boolean().default(false),
  choices: Choices.optional(),
  review: z.boolean().default(true),
}
const editRequest = author.extend({ base: version, edit: Steering, ...directing })
const renderRequest = z.strictObject({
  screen: ModelSchema.optional(),
  course: Course,
  quality: z.enum(['draft', 'hd', 'full']).default('hd'),
  acceptVoiceCharge: z.boolean().default(false),
  maxCharacters: z.number().int().min(0).optional(),
  edit: z
    .strictObject({
      id: z.string().max(64),
      base: version,
      label: z.string().trim().min(1).max(160),
      force: z.boolean().optional(),
    })
    .optional(),
})
function checkBase(active: Edition, base: string) {
  if (active.id !== base) throw new Conflict('Another edit is active. Reload the course first.')
}
function requestSignal(res: Response) {
  const stop = new AbortController()
  res.on('close', () => {
    if (!res.writableEnded) stop.abort()
  })
  return stop.signal
}
function guard(req: Request, res: Response, next: NextFunction) {
  const host = req.get('host') ?? ''
  const origin = req.get('origin')
  if (
    !/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(host) ||
    (origin && origin !== 'http://' + host) ||
    req.get('sec-fetch-site') === 'cross-site'
  ) {
    res.status(403).json({ error: 'This studio accepts local same-origin requests only.' })
    return
  }
  if (!['GET', 'HEAD'].includes(req.method) && req.get('x-explain-studio') !== '1') {
    res.status(403).json({ error: 'Use the local studio to make changes.' })
    return
  }
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store')
  next()
}
export function api() {
  const app = express()
  app.disable('x-powered-by')
  app.use(guard)
  app.use(express.json({ limit: '10mb' }))
  app.post('/api/import', async (req, res) => {
    if (!req.is('application/zip') || Number(req.get('content-length')) > archiveLimit)
      throw new Error('Use an explain.it course ZIP up to 2 GiB.')
    const id = await importCourse(req, requestSignal(res))
    res.status(201).json({ id })
  })
  app.get('/api/memory', async (_req, res) => {
    res.json(await readMemory())
  })
  app.post('/api/memory', async (req, res) => {
    res.json(await writeMemory(req.body))
  })
  app.post('/api/credentials', async (req, res) => {
    await changeKey(req.body)
    res.json({ ok: true })
  })
  app.post('/api/calibration/read', async (req, res) => {
    const { model } = z.strictObject({ model: ModelSchema }).parse(req.body)
    res.json(await readCalibration(model))
  })
  app.post('/api/calibration/run', async (req, res) => {
    const { model } = z
      .strictObject({ model: ModelSchema, acceptCharge: z.literal(true) })
      .parse(req.body)
    res.json(await calibrate({ model, signal: requestSignal(res) }))
  })
  app.get('/api/status', async (_req, res) => {
    await refreshCredentials()
    const [models, ffmpeg, tools] = await Promise.all([availableModels(), ready(), inventory()])
    const can = (kind: string) => tools.routes.some((r) => r.available && r.kind === kind)
    res.json({
      models,
      ffmpeg,
      manim: tools.manim,
      tools,
      credentials: keyStatus(),
      elevenlabs: !!process.env.ELEVENLABS_API_KEY,
      media: { image: can('image'), video: can('video') },
    })
  })
  app.get('/api/drafts', async (_req, res) => {
    res.json(await listDrafts())
  })
  app.get('/api/drafts/:id', async (req, res) => {
    res.json(await readDraft(req.params.id))
  })
  app.post('/api/drafts', async (req, res) => {
    res.json(await keepDraft(req.body))
  })
  app.post('/api/drafts/:id/discard', async (req, res) => {
    await discardDraft(req.params.id)
    res.json({ ok: true })
  })
  app.get('/api/courses', async (_req, res) => {
    res.json(await cards())
  })
  app.get('/api/courses/:id', async (req, res) => {
    const rev = req.query.revision ? version.parse(req.query.revision) : undefined
    res.json(await readCourse(req.params.id, rev))
  })
  app.get('/api/courses/:id/transcript/:lesson', async (req, res) => {
    const rev = req.query.revision ? version.parse(req.query.revision) : undefined
    const { active } = await readCourse(req.params.id, rev)
    const lesson = active.course.lessons.find((l) => l.id === req.params.lesson)
    if (!lesson) throw new Missing('Unknown lesson.')
    res
      .attachment('explain-it-' + lesson.id + '.md')
      .send(transcript(lesson, active.media[lesson.id].cues))
  })
  app.get('/api/courses/:id/archive', async (req, res) => {
    const { active } = await readCourse(
      req.params.id,
      req.query.revision ? version.parse(req.query.revision) : undefined,
    )
    const portable = req.query.audio === '1'
    const exported = portable ? await withAudio(active, requestSignal(res)) : active
    res.attachment('explain-it-' + req.params.id + (portable ? '-editable' : '') + '.zip')
    await pipeline(Readable.from(archive(exported)), res)
  })
  app.get('/api/courses/:id/questions', async (req, res) => {
    const rev = req.query.revision ? version.parse(req.query.revision) : undefined
    const { active } = await readCourse(req.params.id, rev)
    res.json(await questions(req.params.id, rev ? active : undefined))
  })
  app.post('/api/blender/preview', async (req, res) => {
    const shot = BlenderShot.parse(req.body)
    const frames = await previewBlender(shot, [0, 0.5, 1], { signal: requestSignal(res) })
    res.json({ images: frames.map((image) => 'data:image/jpeg;base64,' + image.toString('base64')) })
  })
  app.post('/api/preview', async (req, res) => {
    res.json(await preview(req.body, requestSignal(res)))
  })
  app.post('/api/plan', async (req, res) => {
    const { brief, model, useMemory } = z
      .strictObject({ ...learnerInput, model: ModelSchema })
      .parse(req.body)
    res.json(await plan(await personalBrief(brief, useMemory), { model, signal: requestSignal(res) }))
  })
  app.post('/api/write', async (req, res) => {
    const {
      settings: input,
      outline,
      model,
      reviewer,
      review,
      direct,
      choices,
    } = z
      .strictObject({ settings: production, outline: Outline, model: ModelSchema, ...directing })
      .parse(req.body)
    const settings = await resolveSettings(input)
    res.status(202).json(
      await startJob('Writing the course', async (signal, report) => {
        return productionRun(
          { model, reviewer, signal, report },
          { settings, outline, review, direct, choices },
          async (w) => {
            if (!direct) return { draft: await writeCourse(settings, outline, w, review) }
            const course = await writeStory(settings, outline, w, review)
            return {
              draft: await directCourse(
                course,
                w,
                DirectionSettings.parse({ choices, review, engine: settings.engine }),
              ),
            }
          },
        )
      }),
    )
  })
  app.post('/api/handoff', async (req, res) => {
    const {
      settings: input,
      stage,
      raw,
      plan,
    } = z
      .strictObject({
        settings: production,
        stage: z.enum(['plan', 'course']).optional(),
        raw: z.string().max(1500000).optional(),
        plan: z.unknown().optional(),
      })
      .parse(req.body)
    const settings = await resolveSettings(input)
    if (stage === 'plan') {
      if (!raw) return res.json({ prompt: lessonPlanPrompt(settings) })
      const prepared = prepareLessonPlan(settings, raw)
      return res.json({ plan: prepared, prompt: plannedPrompt(settings, prepared) })
    }
    if (stage === 'course' || plan !== undefined) {
      if (!raw) return res.json({ prompt: plannedPrompt(settings, plan) })
      return res.json({ draft: await plannedDraft(settings, plan, raw) })
    }
    // Earlier studios supply neither field.
    if (raw) res.json({ draft: await portableDraft(settings, raw) })
    else res.json({ prompt: portablePrompt(settings) })
  })
  app.post('/api/courses/:id/ask', async (req, res) => {
    const { anchor, question, model, base, promptOnly, manual } = query.parse(req.body)
    const { active, id } = await readCourse(req.params.id)
    checkBase(active, base)
    moment(active, anchor)
    const history = await questions(id, active)
    if (promptOnly) {
      res.json({
        prompt: questionPrompt(active, anchor, question, history, await pausedContext(active, anchor)),
      })
      return
    }
    const answer = manual
      ? Advice.parse(parseResponse(manual))
      : await ask(active, anchor, question, history, {
          model: ModelSchema.parse(model),
          signal: requestSignal(res),
        })
    res.json(
      await saveQuestion(id, {
        edition: base,
        movie: active.media[anchor.lesson].id,
        anchor,
        question,
        answer,
      }),
    )
  })
  app.get('/api/courses/:id/screen/:lesson', async (req, res) => {
    const rev = req.query.revision ? version.parse(req.query.revision) : undefined
    const { active } = await readCourse(req.params.id, rev)
    res.json(await lastScreening(active, req.params.lesson))
  })
  app.post('/api/courses/:id/screen', async (req, res) => {
    const { base, lesson, model } = z
      .strictObject({ base: version, lesson: z.string().max(64), model: ModelSchema })
      .parse(req.body)
    const { active } = await readCourse(req.params.id)
    checkBase(active, base)
    res.status(202).json(
      await startJob('Reviewing the lesson', async (signal, report) => ({
        courseId: req.params.id,
        screening: await productionRun({ model, signal, report }, { edition: active.id, lesson }, (w) =>
          screenLesson(active, lesson, w),
        ),
      })),
    )
  })
  app.post('/api/courses/:id/revise', async (req, res) => {
    const { edit, model, reviewer, base, manual, promptOnly, direct, choices, review } =
      editRequest.parse(req.body)
    const { active, id } = await readCourse(req.params.id)
    checkBase(active, base)
    const history = await questions(id, active)
    if (promptOnly) {
      res.json({
        prompt: revisionPrompt(active, edit, history, await pausedContext(active, edit.anchor)),
      })
      return
    }
    const selected = manual ? { provider: 'compatible' as const } : ModelSchema.parse(model)
    res.status(202).json(
      await startJob('Adapting the explanation', async (signal, report) => {
        const w = { model: selected, reviewer, signal, report }
        const direction =
          direct && !manual
            ? DirectionSettings.parse({ choices, review, engine: edit.engine })
            : undefined
        const draft = await adapt(active, edit, history, w, manual, direction, review)
        return {
          draft,
          target: {
            id,
            base,
            anchor: edit.anchor,
            mode: edit.mode,
            label: edit.instruction.slice(0, 155),
          },
        }
      }),
    )
  })
  app.post('/api/narration-quote', async (req, res) => {
    const { course, edit } = renderRequest.parse(req.body)
    res.json(await quoteRevision(course, edit))
  })
  app.post('/api/render', async (req, res) => {
    const { course, quality, acceptVoiceCharge, edit, maxCharacters, screen } = renderRequest.parse(
      req.body,
    )
    const { cloudCharacters } = await quoteRevision(course, edit)
    if (cloudCharacters > 0) {
      authorizeVoice(course.voice, acceptVoiceCharge)
      if (maxCharacters === undefined || cloudCharacters > maxCharacters)
        throw new Error('Check the narration cost again and confirm the character limit.')
    }
    res
      .status(202)
      .json(
        await startJob('Preparing video', (signal, report) =>
          renderInProcess({ course, quality, edit, cloudCharacters }, signal, report, screen),
        ),
      )
  })
  app.post('/api/courses/:id/restore', async (req, res) => {
    const { revision, base } = z.strictObject({ revision: version, base: version }).parse(req.body)
    res.json(await restore(req.params.id, revision, base))
  })
  app.get('/api/jobs/:id', async (req, res) => {
    res.json(await getJob(req.params.id))
  })
  app.post('/api/jobs/:id/cancel', (req, res) => {
    cancel(req.params.id)
    res.json({ ok: true })
  })
  app.post(
    '/api/assets',
    express.raw({ type: 'application/octet-stream', limit: maxBytes }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body)) throw new Error('Send media as binary data.')
      res.json(await importAsset(req.body, requestSignal(res)))
    },
  )
  app.post('/api/assets/create', async (req, res) => {
    const input = ProductionRequest.extend({ acceptCharge: z.literal(true), limits: Limits }).parse(
      req.body,
    )
    const { asset } = await runMedia(
      { route: input.route, prompt: input.prompt },
      await inventory(),
      input.limits,
      requestSignal(res),
    )
    res.json(asset)
  })
  app.post('/api/quote', async (req, res) => {
    const { course } = z.strictObject({ course: Course }).parse(req.body)
    res.json(await estimate(course, await inventory()))
  })
  app.post('/api/produce', async (req, res) => {
    const { course, limits, ids, model, target, compose } = z
      .strictObject({
        course: Course,
        model: ModelSchema.optional(),
        target: DraftTarget.optional(),
        compose: Choices.shape.compose,
        acceptCharge: z.literal(true),
        limits: Limits,
        ids: z.array(z.string().max(16)).min(1).max(180),
      })
      .parse(req.body)
    if (target) checkBase((await readCourse(target.id)).active, target.base)
    res.status(202).json(
      await startJob('Producing selected shots', async (signal, report) => ({
        draft: await produce(course, { model, compose, limits, ids, signal, report }),
        target,
      })),
    )
  })
  app.post('/api/direct', async (req, res) => {
    const { course, settings, model, reviewer, target } = z
      .strictObject({
        course: Course,
        settings: DirectionSettings,
        reviewer: ModelSchema.optional(),
        model: ModelSchema,
        target: DraftTarget.optional(),
      })
      .parse(req.body)
    res.status(202).json(
      await startJob('Planning the shots', async (signal, report) => ({
        draft: await directCourse(course, { model, reviewer, signal, report }, settings),
        target,
      })),
    )
  })
  app.get('/api/assets/:id', async (req, res) => {
    res.sendFile(assetFile(await getAsset(AssetId.parse(req.params.id))), { dotfiles: 'allow' })
  })
  app.get('/media/:id/:file', (req, res) => {
    const file = z
      .enum(['video.mp4', 'poster.jpg', 'captions.vtt', 'transcript.md'])
      .parse(req.params.file)
    const path = join(movieRoot(AssetId.parse(req.params.id)), file)
    if (req.query.download) res.attachment(file)
    res.sendFile(path, { dotfiles: 'allow', maxAge: '365d', immutable: true })
  })
  app.use(['/api', '/media'], (_req, res) => {
    res.status(404).json({ error: 'Studio route not found.' })
  })
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err)
      return
    }
    const meta = err as { status?: number; code?: string }
    const status =
      err instanceof Conflict
        ? 409
        : err instanceof Missing || meta.code === 'ENOENT'
          ? 404
          : (meta.status ?? 400)
    const error =
      _req.path === '/api/credentials' && err instanceof SyntaxError
        ? 'Invalid credentials request. Send valid JSON.'
        : meta.code === 'ENOENT'
          ? 'The requested file could not be found.'
          : describeError(err)
    res.status(status).json({ error: error.slice(0, 1700) })
  })
  return app
}
