import { constants, createReadStream, createWriteStream, existsSync } from 'node:fs'
import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { BriefInput, LearnerDefaults } from '../shared/memory.ts'
import { forgetMemory, readMemory, writeMemory, personalBrief } from './memory.ts'
import { Course, Palette, VoiceSchema, defaultVoice, describeError } from '../shared/schema.ts'
import { dataRoot, json, save } from '../engine/files.ts'
import { contactSheets } from '../engine/contact.ts'
import { movieRoot, record } from '../engine/render.ts'
import { spokenLines, useRecording } from '../engine/recording.ts'
import { ffmpeg, pcm } from '../engine/ffmpeg.ts'
import { audit } from '../engine/audit.ts'
import { teach } from './teach.ts'
import { teachSimple } from './streamlined.ts'
import { calibrate } from './calibration.ts'
import { exportEvidence } from './screening-evidence.ts'
import {
  lessonPlanPrompt,
  prepareLessonPlan,
  plannedPrompt,
  plannedDraft,
  coldReadPrompt,
  portableReview,
  requirePlanReviews,
} from './lesson-plan.ts'
import { screenLesson } from './screening.ts'
import { repairCourse } from './choreography.ts'
import { Department, productionGuide, stageVisuals, storyboard } from './storyboard.ts'
import { preflight } from '../engine/preflight.ts'
import { importAsset, assetSource } from '../engine/assets.ts'
import { registerMesh, registeredMeshes } from '../engine/mesh-library.ts'
import { BlenderShot } from '../shared/blender.ts'
import { blenderProject, previewBlender, renderBlender } from '../engine/blender.ts'
import { hasManim } from '../engine/manim.ts'
import { ready } from '../engine/ffmpeg.ts'
import { availableModels } from './models.ts'
import { cards, publish, readCourse, seed, samplePath, quoteRevision } from './library.ts'
import { importCourse } from './import.ts'
import { archive } from './export.ts'
import { hydrate, withAudio } from './portable.ts'
import { agentOptions, chosenModel, chosenReviewer, renderer, workAt, readTimeline } from './agent.ts'
import { setup } from './setup.ts'
import { plan, writeCourse, portablePrompt, portableDraft } from './teacher.ts'

import { loadCredentials } from './credentials.ts'
import { productionRun } from './checkpoints.ts'
import { writeStory } from './narrative.ts'
import { Limits } from '../shared/tools.ts'
import { produce, estimate } from './produce.ts'
import { directCourse, DirectionSettings, lessonCues } from './director.ts'
import { inventory, authorizeVoice } from './tools.ts'
const envFile = new URL('../.env', import.meta.url)
if (existsSync(envFile)) process.loadEnvFile(envFile)
await loadCredentials()
const usage = [
  'npm run studio -- <command>',
  '  setup [--json] [--client codex|claude|cursor|agents --project existing-directory] [--connect provider]',
  '  doctor [--json]',
  '  list [--json]',
  '  timeline <course-id> [--lesson id]',
  '  demo [--refresh]',
  '  register-model <file.glb> --label title --credit "creator, license and source"',
  '  list-models',
  '  blender <shot.json> <frame.jpg> [--at 0.5] [--quality hd|full]',
  '  blender <shot.json> <clip.mp4|project.blend> [--quality draft|hd|full]',
  '  guide motion|blender|media',
  '  storyboard <course.json> [--lesson id --section id]',
  '  stage <course.json> <new.json> --reply <patch.json>',
  '  check <course.json>',
  '  audit <course.json>',
  '  calibrate <report.json> --provider name [--model name] [--no-images] (up to 17 text calls + optional vision, before retries)',
  '  screen <course-id> <report.json> --lesson id --provider name [--model name]',
  '  repair <course.json> <new.json> --provider name [--model name]',
  '  frames <course.json> <new-directory>',
  '  lesson-plan <brief.json> [plan.json --reply design.json]',
  '  prompt <brief.json> [--plan plan.json]',
  '  cold-read <course.json> [--lesson id] [--plan plan.json --reply student.json [--verdict editor.json]]',
  '  screen <course-id> <folder> --packet [--lesson id]',
  '  assemble <brief.json> <course.json> --reply <reply.json> [--plan plan.json]',
  '  teach <brief.json> <new-directory> --provider name [--model name] [--review-provider name --review-model name] [--calibrate] [--quality draft|hd|full] [--packet] [--voice provider --accept-voice-charge --max-characters N] [--json]',
  '  write <brief.json> <course.json> --provider codex [--model name] [--fast] [--direct] [--manim] [--review-provider name --review-model name --review-text-only]',
  '  script <course.json> [--lesson id --section id --cue 1 --cue 2]',
  '  import-voice <course.json> <new.json> --audio file.mp3 [--lesson id --section id --cue 1 --cue 2 --label name]',
  '  quote <plan.json> [--update id --base edition] [--voice kokoro|elevenlabs|openai|gemini --voice-id id --voice-model name --speed 1]',
  '  narrate <line.txt> <take.wav> [--voice provider --accept-voice-charge --max-characters N]',
  '  produce <plan.json> <course.json> --max-images N --max-videos N --treg-budget USD [--provider codex] [--compose auto|native|remotion]',
  '  direct <course.json> <plan.json> --provider codex [--image route] [--video route] [--max-images N --max-videos N] [--direction text] [--lesson id --cue 1.2]',
  '  render <course.json> [--plan plan.json] [--quality draft|hd|full] [--voice provider --accept-voice-charge --max-characters N] [--screen --provider name]',
  '  asset <image-or-video>',
  '  import <course.zip>',
  '  hydrate <unpacked-course-directory>',
  '  inspect <course-id> --lesson id --at seconds [--frame still.jpg]',
  '  ask <course-id> "question" --lesson id --at seconds [--provider name | --reply reply.json]',
  '  revise <course-id> <draft.json> --screening report.json --pick 1 --provider name [--direct --review]',
  '  revise <course-id> [draft.json] --lesson id --at seconds --change "direction" [--scope beat|insert|section|lesson|remaining|course] [--provider name | --reply reply.json]',
  '  render <draft.json> --update <course-id> --base <revision-id> [--label "edit summary"]',
  '  export <course-id> <file.zip> [--with-audio]',
  '  memory show | set <file.json> | forget | unset <field>',
  '  Use --no-memory with lesson-plan, prompt, assemble, teach or write to ignore saved preferences.',
  '  Otherwise omitted learner fields may be included in prompts, provider requests and exports.',
  '  schema',
].join('\n')
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      ...agentOptions,
      'with-audio': { type: 'boolean' },
      audio: { type: 'string' },
      section: { type: 'string' },
      refresh: { type: 'boolean' },
      voice: { type: 'string' },
      'voice-id': { type: 'string' },
      'voice-model': { type: 'string' },
      speed: { type: 'string' },
      'max-characters': { type: 'string' },
      client: { type: 'string' },
      project: { type: 'string' },
      connect: { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean' },
      'no-memory': { type: 'boolean' },
      credit: { type: 'string' },
      quality: { type: 'string', default: 'hd' },
      direct: { type: 'boolean' },
      cue: { type: 'string', multiple: true },
      'no-custom': { type: 'boolean' },
      image: { type: 'string' },
      video: { type: 'string' },
      compose: { type: 'string' },
      direction: { type: 'string' },
      'max-images': { type: 'string' },
      'max-videos': { type: 'string' },
      'treg-budget': { type: 'string' },
      plan: { type: 'string' },
      verdict: { type: 'string' },
      packet: { type: 'boolean' },
      screen: { type: 'boolean' },
      fast: { type: 'boolean' },
      calibrate: { type: 'boolean' },
      'accept-voice-charge': { type: 'boolean' },
    },
  })
  const [command, file, out] = positionals
  if (values.help || command === 'help') {
    console.log(usage)
    return
  }
  if (command === 'memory') {
    if (file === 'show' && positionals.length === 2) {
      console.log(JSON.stringify(await readMemory(), null, 2))
      return
    }
    const report = ({ version, defaults }: Awaited<ReturnType<typeof readMemory>>) =>
      console.log(JSON.stringify({ version, fields: Object.keys(defaults) }))
    if (file === 'forget' && positionals.length === 2) return report(await forgetMemory())
    if (positionals.length !== 3 || !out || (file !== 'set' && file !== 'unset'))
      throw new Error('Use memory show, set <file.json>, forget, or unset <field>.')
    const { version, defaults } = await readMemory()
    if (file === 'set') Object.assign(defaults, LearnerDefaults.parse(await json(out)))
    else {
      if (!Object.hasOwn(LearnerDefaults.shape, out)) throw new Error('Unknown memory field.')
      delete defaults[out as keyof LearnerDefaults]
    }
    return report(await writeMemory({ version, defaults }))
  }
  if (command === 'setup' || (command === 'doctor' && values.json)) return setup(values)
  const selectVoice = async (current = defaultVoice) => {
    const source = values.voice
      ? (await inventory()).voices.find((v) => v.provider === values.voice)
      : current
    if (!source) throw new Error('Use --voice kokoro, elevenlabs, openai or gemini.')
    return VoiceSchema.parse({
      provider: source.provider,
      id: values['voice-id'] ?? source.id,
      model: values['voice-model'] ?? source.model,
      speed: values.speed === undefined ? source.speed : Number(values.speed),
    })
  }
  const revisionTarget = () => {
    if (!!values.update !== !!values.base)
      throw new Error('Give both --update and --base to update a course.')
    return values.update
      ? {
          id: values.update,
          base: values.base!,
          label: z
            .string()
            .trim()
            .min(1)
            .max(160)
            .parse(values.label ?? 'Revised from source'),
        }
      : undefined
  }
  const checkSpeech = (voice: typeof defaultVoice, characters: number) => {
    if (voice.provider === 'kokoro' || characters === 0) return
    if (values['max-characters'] === undefined)
      throw new Error(
        'Run quote first. Cloud speech requires --accept-voice-charge and an explicit --max-characters limit.',
      )
    const limit = z.coerce.number().int().min(0).parse(values['max-characters'])
    if (characters > limit)
      throw new Error(
        'This narration exceeds the approved number of script characters. Run quote first.',
      )
    authorizeVoice(voice, !!values['accept-voice-charge'])
  }
  if ((command === 'script' || command === 'import-voice') && file) {
    const course = Course.parse(await json(file))
    const beats = spokenLines(course, values.lesson, values.section, values.cue)
    if (command === 'script') {
      console.log(beats.map((b) => b.say).join(' '))
      return
    }
    if (!values.audio || !out || existsSync(out))
      throw new Error('Choose a --audio file and a new destination course.json.')
    const report = await useRecording(beats, values.audio, values.label || 'Imported narration')
    await writeFile(out, JSON.stringify(Course.parse(course), null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    console.log(JSON.stringify({ out, ...report }))
    return
  }
  if (command === 'narrate' && file && out) {
    if (!out.endsWith('.wav') || existsSync(out))
      throw new Error('Choose a new .wav path for the take.')
    const line = z
      .string()
      .trim()
      .min(1)
      .max(360)
      .parse(await readFile(file, 'utf8'))
    const voice = await selectVoice()
    checkSpeech(voice, line.length)
    const { dir, meta } = await record(line, voice, undefined, { remaining: line.length })
    const bytes = await ffmpeg([...pcm, '-i', join(dir, 'sound.pcm'), '-f', 'wav', 'pipe:1'])
    await writeFile(out, bytes, { flag: 'wx', mode: 0o600 })
    console.log(JSON.stringify({ out, voice, characters: line.length, words: meta.words }, null, 2))
    return
  }
  const review = values.review ?? ((command === 'write' || command === 'teach') && !values.fast)
  if (values.review && values.fast) throw new Error('Use either --review or --fast.')
  const settings = () =>
    DirectionSettings.parse({
      review,
      custom: !values['no-custom'],
      choices: { image: values.image, video: values.video, compose: values.compose },
      engine: renderer(values),
      instruction: values.direction,
      maxImages: values['max-images'] === undefined ? undefined : Number(values['max-images']),
      maxVideos: values['max-videos'] === undefined ? undefined : Number(values['max-videos']),
    })
  if (command === 'list-models') {
    console.log(JSON.stringify(await registeredMeshes(), null, 2))
    return
  }
  if (command === 'register-model' && file) {
    if (!values.label || !values.credit)
      throw new Error(
        'Add --label and --credit. The selected director can see model names and previews.',
      )
    console.log(JSON.stringify(await registerMesh(file, values.label, values.credit), null, 2))
    return
  }
  if (command === 'blender' && file && out) {
    if (existsSync(out)) throw new Error('Choose a new output path for the shot.')
    const shot = BlenderShot.parse(await json(file))
    if (out.endsWith('.jpg') || out.endsWith('.jpeg')) {
      const time = z.coerce
        .number()
        .min(0)
        .max(1)
        .parse(values.at ?? 0.5)
      const [frame] = await previewBlender(shot, [time], {
        stillQuality: z.enum(['draft', 'hd', 'full']).parse(values.quality),
      })
      await writeFile(out, frame, { flag: 'wx' })
      console.log(out)
    } else if (out.endsWith('.blend')) {
      const project = await blenderProject(shot, z.enum(['draft', 'hd', 'full']).parse(values.quality))
      await copyFile(project, out, constants.COPYFILE_EXCL)
      console.log(out)
    } else if (out.endsWith('.mp4')) {
      const quality = z.enum(['draft', 'hd', 'full']).parse(values.quality)
      const result = await renderBlender(shot, quality, {
        progress: (done, total) => {
          if (done === 1 || done === total || done % 20 === 0)
            console.error('Frame ' + done + ' / ' + total)
        },
      })
      await writeFile(out, await readFile(await assetSource(result.id)), { flag: 'wx' })
      console.log(JSON.stringify({ out, ...result }, null, 2))
    } else throw new Error('Give the destination a .jpg, .mp4 or .blend extension.')
    return
  }
  if (command === 'guide') {
    console.log(JSON.stringify(productionGuide(Department.parse(file)), null, 2))
    return
  }
  if (command === 'storyboard' && file) {
    console.log(
      JSON.stringify(
        storyboard(Course.parse(await json(file)), values.lesson, values.section),
        null,
        2,
      ),
    )
    return
  }
  if (command === 'stage' && file && out) {
    if (!values.reply) throw new Error('Use --reply patch.json to specify the new visuals.')
    if (existsSync(out)) throw new Error('Choose a new path for the updated draft.')
    const { course, findings } = await stageVisuals(
      Course.parse(await json(file)),
      await json(values.reply),
    )
    await writeFile(out, JSON.stringify(course, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    console.log(JSON.stringify({ out, findings }, null, 2))
    return
  }
  if (command === 'calibrate' && file) {
    if (existsSync(file)) throw new Error('Choose a new report file.')
    const result = await calibrate({
      model: chosenReviewer(values) ?? chosenModel(values),
      report: (stage) => console.error(stage),
    })
    await writeFile(file, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    console.log(JSON.stringify({ file, model: result.model, readiness: result.readiness }, null, 2))
    if (Object.values(result.readiness).includes('failed')) process.exitCode = 2
    return
  }
  if (command === 'cold-read' && file) {
    const c = Course.parse(await json(file))
    const lesson = values.lesson ?? c.lessons[0].id
    if (!values.reply && !values.verdict) {
      console.log(coldReadPrompt(c, lesson))
      return
    }
    if (!values.plan || !values.reply)
      throw Error('Supply the original --plan and student --reply for an independent verdict.')
    const result = await portableReview(
      c,
      lesson,
      await json(values.plan),
      await readFile(values.reply, 'utf8'),
      values.verdict ? await readFile(values.verdict, 'utf8') : undefined,
    )
    console.log(result.instructions ?? JSON.stringify(result, null, 2))
    if (result.status === 'needs-revision') process.exitCode = 2
    return
  }
  if (command === 'screen' && file && out) {
    if (existsSync(out)) throw new Error('Choose a new path for the review.')
    const { active } = await readCourse(file)
    const lesson = values.lesson ?? active.course.lessons[0].id
    if (values.packet) {
      console.log(JSON.stringify(await exportEvidence(active, lesson, out)))
      return
    }
    const review = await productionRun(
      { model: chosenReviewer(values) ?? chosenModel(values), report: (stage) => console.error(stage) },
      { command, file, edition: active.id, lesson },
      (w) => screenLesson(active, lesson, w),
    )
    await writeFile(out, JSON.stringify(review, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    console.log(out)
    return
  }
  if (command === 'repair' && file && out) {
    if (existsSync(out)) throw new Error('Choose a new path for the repaired source.')
    const source = Course.parse(await json(file))
    const model = chosenModel(values)
    await productionRun(
      { model, reviewer: chosenReviewer(values), report: (stage) => console.error(stage) },
      { command, file, out },
      async (w) => {
        const result = await repairCourse(source, w)
        await writeFile(out, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
        const { findings } = await audit(result)
        console.log(JSON.stringify({ out, findings }, null, 2))
        if (findings.length) process.exitCode = 2
      },
    )
    return
  }
  if (command === 'quote' && file) {
    const course = Course.parse(await json(file))
    course.voice = await selectVoice(course.voice)
    console.log(
      JSON.stringify(
        {
          ...(await estimate(course, await inventory())),
          narration: await quoteRevision(course, revisionTarget()),
        },
        null,
        2,
      ),
    )
    return
  }
  if (command === 'produce' && file && out) {
    if (existsSync(out)) throw new Error('Choose a new output path before producing media.')
    const limits = Limits.parse({
      images: Number(values['max-images'] ?? 0),
      videos: Number(values['max-videos'] ?? 0),
      tregMicro: Math.floor(Number(values['treg-budget'] ?? 0) * 1e6),
    })
    const course = await produce(Course.parse(await json(file)), {
      limits,
      model: values.provider ? chosenModel(values) : undefined,
      compose: settings().choices.compose,
      report: (stage) => console.error(stage),
    })
    await save(out, course)
    console.log(out)
    return
  }
  if (command === 'direct' && file && out) {
    if (existsSync(out)) throw new Error('Choose a new path for the shot plan.')
    const source = Course.parse(await json(file))
    let selection: Map<string, Set<string>> | undefined
    if (values.lesson || values.cue) {
      const lesson = source.lessons.find((l) => l.id === values.lesson)
      if (!lesson) throw new Error('Select one --lesson id for the cut.')
      const entries = lessonCues(lesson)
      const ids = new Set(values.cue ?? entries.keys())
      for (const id of ids) {
        const beat = entries.get(id)
        if (!beat) throw new Error('Unknown cue ' + id + '. Use one-based section.cue.')
        if (
          values.cue &&
          (beat.visual.kind === 'media' ||
            (beat.visual.kind === 'motion' && beat.visual.plate) ||
            beat.footage?.result)
        )
          throw new Error(
            'Cue ' + id + ' has finished footage. Use the storyboard camera editor to change it.',
          )
      }
      selection = new Map([[lesson.id, ids]])
    }
    const config = settings()
    const course = await productionRun(
      {
        model: chosenModel(values),
        reviewer: chosenReviewer(values),
        report: (stage) => console.error(stage),
      },
      { command, source, config, lesson: values.lesson, cues: values.cue },
      (w) => directCourse(source, w, config, selection),
    )
    await writeFile(out, JSON.stringify(course, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    console.log(out)
    return
  }
  if (command === 'doctor') {
    console.log({
      home: dataRoot(),
      ffmpeg: await ready(),
      manim: await hasManim(),
      models: await availableModels(),
      tools: await inventory(),
    })
    return
  }
  if (command === 'schema') {
    console.log(JSON.stringify(z.toJSONSchema(Course), null, 2))
    return
  }
  if (command === 'demo') {
    await seed(!!values.refresh)
    console.log('Installed the sample courses. Run npm start to watch.')
    return
  }
  if (command === 'timeline' && file) {
    console.log(JSON.stringify(await readTimeline(file, values.lesson), null, 2))
    return
  }
  if (command === 'list') {
    const library = (await cards()).map(({ id, title, lessons }) => ({ id, title, lessons }))
    if (values.json) console.log(JSON.stringify(library))
    else console.table(library)
    return
  }
  if (!file) {
    console.log(usage)
    if (command) process.exitCode = 1
    return
  }
  if (command === 'inspect' || command === 'ask' || command === 'revise') {
    const result = await workAt(command, file, out, values, values.direct ? settings() : undefined)
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2))
    return
  }
  if (command === 'import') {
    const id = await importCourse(createReadStream(file))
    console.log(JSON.stringify({ id, watch: '#/watch/' + id }))
    return
  }
  if (command === 'hydrate') {
    console.log(await hydrate(file))
    return
  }
  if (command === 'asset') {
    console.log(await importAsset(await readFile(file)))
    return
  }
  if (command === 'export' && out) {
    const { active } = await readCourse(file)
    const edition = values['with-audio'] ? await withAudio(active) : active
    await pipeline(
      Readable.from(archive(edition)),
      createWriteStream(out, { flags: 'wx', mode: 0o600 }),
    )
    console.log(out)
    return
  }
  if (command === 'frames' && out) {
    const course = Course.parse(await json(file === 'demo' ? samplePath : file))
    await mkdir(out)
    for (const lesson of course.lessons) {
      const pages = await contactSheets(lesson, course.palette, undefined, 720)
      for (const [index, page] of pages.entries()) {
        const path = join(out, lesson.id + '-' + (index + 1) + '.jpg')
        await writeFile(path, page, { flag: 'wx' })
        console.log(path)
      }
    }
    return
  }
  if (command === 'audit') {
    console.log(
      JSON.stringify(
        await audit(Course.parse(await json(file === 'demo' ? samplePath : file))),
        null,
        2,
      ),
    )
    return
  }
  if (command === 'check' || command === 'render') {
    const course = Course.parse(await json(file === 'demo' ? samplePath : file))
    if (values.plan) await requirePlanReviews(course, await json(values.plan))
    if (values.native || values.manim) {
      const selected = renderer(values)
      for (const l of course.lessons)
        for (const section of l.sections)
          for (const { visual } of section.beats) {
            if (visual.kind === 'plot' || visual.kind === 'region' || visual.kind === 'drawing') {
              if (selected === 'manim') visual.engine = 'manim'
              else delete visual.engine
            }
          }
    }
    if (command === 'check') {
      await preflight(course)
      console.log('Storyboard and visuals passed.')
      return
    }
    course.voice = await selectVoice(course.voice)
    const quality = z.enum(['draft', 'hd', 'full']).parse(values.quality)
    const edit = revisionTarget()
    const { cloudCharacters } = await quoteRevision(course, edit)
    checkSpeech(course.voice, cloudCharacters)
    const result = await publish(
      course,
      { quality, speech: { remaining: cloudCharacters }, report: (stage) => console.log(stage) },
      edit,
      values.screen
        ? {
            model: chosenReviewer(values) ?? chosenModel(values),
            report: (stage) => console.log(stage),
          }
        : undefined,
    )
    if (result.suggestions)
      console.error(
        result.active.label + '. Open the lesson review in the studio to inspect each edit.',
      )
    if (result.unreviewed.length)
      console.error(
        'No current film review for ' +
          result.unreviewed.join(', ') +
          '. Use screen to check the saved video.',
      )
    console.log('Saved course ' + result.id)
    for (const lesson of course.lessons)
      console.log(join(movieRoot(result.active.media[lesson.id].id), 'video.mp4'))
    return
  }
  if (
    command === 'lesson-plan' ||
    command === 'prompt' ||
    ((command === 'write' || command === 'teach' || command === 'assemble') && out)
  ) {
    const { sources, ...rawBrief } = BriefInput.extend({ sources: Course.shape.sources }).parse(
      await json(file),
    )
    const brief = await personalBrief(rawBrief, !values['no-memory'])
    const prod = {
      brief,
      voice: await selectVoice(),
      sources,
      palette: Palette.parse('midnight'),
      engine: renderer(values),
    }
    if (command === 'teach') {
      if (values.fast || values.plan || values.reply || values.update || values.base)
        throw Error(
          'Teach starts a new course from the brief and runs all teaching reviews. Use write, assemble or render for a partial run.',
        )
      if (
        (values.image && values.image !== 'off') ||
        (values.video && values.video !== 'off') ||
        Number(values['max-images'] ?? 0) !== 0 ||
        Number(values['max-videos'] ?? 0) !== 0 ||
        values['treg-budget']
      )
        throw Error(
          'Teach never buys images or video. Use write --direct, quote and produce for external media.',
        )
      const direction = DirectionSettings.parse({
        ...settings(),
        choices: { image: 'off', video: 'off', compose: 'native' },
        maxImages: 0,
        maxVideos: 0,
      })
      const quality = z.enum(['draft', 'hd', 'full']).parse(values.quality)
      const remaining = z.coerce
        .number()
        .int()
        .min(0)
        .parse(values['max-characters'] ?? 0)
      if (prod.voice.provider !== 'kokoro') checkSpeech(prod.voice, 1)
      const report = (stage: string) => console.error(stage)
      const run =
        values.direct ||
        values.direction ||
        values.calibrate ||
        values.manim ||
        values.review ||
        values['no-custom']
          ? teach
          : teachSimple
      const receipt = await run(
        prod,
        { model: chosenModel(values), reviewer: chosenReviewer(values), report },
        {
          folder: out,
          direction,
          render: { quality, speech: { remaining }, report },
          packet: values.packet,
          calibrate: values.calibrate,
        },
      )
      if (values.json) console.log(JSON.stringify(receipt, null, 2))
      else {
        console.log('Saved course ' + receipt.courseId + ' · ' + receipt.status)
        console.log(join(out, 'index.html'))
        console.log(join(out, 'review.html'))
        console.log(join(out, 'manifest.json'))
        for (const limit of receipt.reviewLimits) console.log(limit)
        if (receipt.status !== 'screened')
          console.log('Review the remaining findings and coverage in the report before sharing.')
      }
      return
    }
    if (command === 'lesson-plan') {
      if (!out && !values.reply) {
        console.log(lessonPlanPrompt(prod))
        return
      }
      if (!out || !values.reply)
        throw new Error('Supply the planning reply with --reply design.json and a new output path.')
      const artifact = prepareLessonPlan(prod, await readFile(values.reply, 'utf8'))
      await writeFile(out, JSON.stringify(artifact, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
      console.log(out)
      return
    }
    if (command === 'prompt') {
      console.log(values.plan ? plannedPrompt(prod, await json(values.plan)) : portablePrompt(prod))
      return
    }
    if (existsSync(out)) throw new Error('The output file already exists. Choose a new path.')
    if (command === 'assemble') {
      if (!values.reply) throw new Error('Supply the agent’s response with --reply reply.json.')
      const reply = await readFile(values.reply, 'utf8')
      const draft = values.plan
        ? await plannedDraft(prod, await json(values.plan), reply)
        : await portableDraft(prod, reply)
      await writeFile(out, JSON.stringify(draft, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
      console.log(out)
      return
    }
    const model = chosenModel(values)
    await productionRun(
      { model, reviewer: chosenReviewer(values), report: (stage: string) => console.log(stage) },
      { prod, out, settings: settings(), direct: values.direct, review },
      async (w) => {
        const outline = await plan(brief, w)
        const course = values.direct
          ? await directCourse(await writeStory(prod, outline, w, review), w, settings())
          : await writeCourse(prod, outline, w, review)
        await save(out, course)
      },
    )
    console.log(out)
    return
  }
  throw new Error(usage)
}
main().catch((error) => {
  console.error(describeError(error))
  process.exitCode = 1
})
