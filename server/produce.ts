import { z } from 'zod'
import { Course, type Model } from '../shared/schema.ts'
import {
  shotList,
  applyAsset,
  indexedBeats,
  quote,
  type Shot,
  type Inventory,
  type Limits,
  type Choices,
} from '../shared/tools.ts'
import type { Reporter } from '../shared/contracts.ts'
import { assetFile, type Asset } from '../engine/assets.ts'
import { ffmpeg } from '../engine/ffmpeg.ts'
import { cachedAsset, inventory, requestKey, runMedia } from './tools.ts'
import { visionEnabled } from './models.ts'
import { chooseTools } from './director.ts'

export async function assetStills(asset: Asset, signal?: AbortSignal) {
  const times =
    asset.kind === 'image'
      ? [0]
      : [0.08, 0.5, 0.92].map((f) => Math.min(Math.max(asset.duration - 0.08, 0), asset.duration * f))
  const frames: Buffer[] = []
  for (const t of times) {
    const frame = await ffmpeg(
      [
        '-ss',
        String(t),
        '-i',
        assetFile(asset),
        '-frames:v',
        '1',
        '-vf',
        'scale=1120:-2',
        '-q:v',
        '2',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        'pipe:1',
      ],
      signal,
    )
    if (!frame.length) throw new Error('No media to inspect.')
    frames.push(frame)
  }
  return frames
}

const verdict = z.strictObject({
  why: z.string().trim().min(3).max(700),
  focus: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
})
type Decision = z.infer<typeof verdict> & { use: boolean; remotion: boolean }
async function inspect(
  asset: Asset,
  shot: Shot,
  course: Course,
  model: Model,
  compose: Choices['compose'],
  signal: AbortSignal,
): Promise<Decision> {
  const images = await assetStills(asset, signal)
  const cues = indexedBeats(course)
  const types = [
    [
      'place_media',
      'Use this shot with the local full-bleed compositor. Optional highlight ring at focus [x,y] normalized from top left.',
    ],
    [
      'reject_media',
      'Preserve the source diagram. Reject an inaccurate mechanism, invented evidence or words, misleading anatomy, a wrong view, illegible details or a shot which teaches less.',
    ],
  ]
  if (asset.kind === 'image' && compose !== 'native')
    types.push([
      'compose_remotion',
      'Use this illustration with a timed Remotion composition and an optional highlight ring over one important detail.',
    ])
  const { $schema, ...parameters } = z.toJSONSchema(verdict)
  let decision: Decision | undefined
  const prompt = [
    'Read the why field first. Judge the media against that narrow visual purpose. An opening shot meant to establish height need only make scale palpable. A close-up meant to identify a leaf does not have to show its entire water supply. Other sentences are spoken context. Reject any technical cutaway that invites a false inference, even if beautiful.',
    'Inspect the attached generated image or chronological video frames. Choose exactly one action. Be an adversarial educational editor. Check the physics, orientation, relevant structures, consistency and whether the learner can actually see the claimed effect. Footage can locate or motivate an idea without proving it. Does it help this narration more than the current diagram? If uncertain about a critical point, reject it. In why, name the visible feature and explain your decision. Do not invent observations or use a pointer unless you can locate its target accurately. No new purchases.',
    JSON.stringify({
      shot,
      context: shot.targets.map((id) => cues.get(id)?.say),
      original: shot.targets.map((id) => cues.get(id)?.visual),
    }),
  ].join('\n')
  await chooseTools(
    { model, signal, images },
    types.map(([name, description]) => ({ name, description, parameters })),
    prompt,
    async (calls) => {
      if (calls.length !== 1 || !types.some(([name]) => name === calls[0].name))
        throw new Error('Choose one of the listed actions.')
      const { name, arguments: args } = calls[0]
      decision = {
        ...verdict.parse(args),
        use: name !== 'reject_media',
        remotion: name === 'compose_remotion',
      }
    },
  )
  return decision!
}

export async function estimate(course: Course, tools: Inventory) {
  const shots = shotList(course)
  const cached: string[] = []
  for (const s of shots) {
    const route = tools.routes.find((r) => r.id === s.route && r.kind === s.kind)
    if (!route) throw new Error('Mismatched shot type and tool.')
    if (await cachedAsset(requestKey(route, s.prompt))) cached.push(s.id)
  }
  return {
    shots,
    cached,
    limits: quote(
      shots.filter((s) => !cached.includes(s.id)),
      tools,
    ),
  }
}
type ProduceOptions = {
  limits: Limits
  ids?: string[]
  model?: Model
  compose?: Choices['compose']
  signal?: AbortSignal
  report?: Reporter
  tools?: Inventory
}
export async function produce(source: Course, options: ProduceOptions) {
  const course = Course.parse(source)
  const tools = options.tools ?? (await inventory())
  const estimateNow = await estimate(course, tools)
  const shots = estimateNow.shots.filter((s) => !options.ids || options.ids.includes(s.id))
  if (!shots.length || (options.ids && shots.length !== options.ids.length))
    throw new Error('Select valid shots from this plan.')
  const uncached = shots.filter((s) => !estimateNow.cached.includes(s.id))
  const cost = quote(uncached, tools),
    limits = { ...options.limits }
  if (uncached.some((s) => !tools.routes.find((r) => r.id === s.route)?.available))
    throw new Error('Connect the selected media tools and check the shot plan.')
  if (cost.images > limits.images || cost.videos > limits.videos || cost.tregMicro > limits.tregMicro)
    throw new Error(
      'The shot plan exceeds your approval. Review the counts and Treg limit before continuing.',
    )
  const compose =
    options.compose === 'remotion'
      ? 'remotion'
      : !tools.remotion
        ? 'native'
        : (options.compose ?? 'auto')
  if (compose === 'remotion' && !tools.remotion)
    throw new Error('Install the Remotion plugin first or choose automatic composition.')
  const signal = options.signal ?? new AbortController().signal
  const cues = indexedBeats(course)
  for (const [index, shot] of shots.entries()) {
    signal.throwIfAborted()
    options.report?.('Producing ' + shot.kind + ' · ' + shot.headlines[0], index, shots.length)
    const { asset, route, reused } = await runMedia(
      { route: shot.route, prompt: shot.prompt },
      tools,
      limits,
      signal,
    )
    options.report?.(
      (reused ? 'Reusing' : 'Checking') + ' ' + route.label + ' · ' + shot.headlines[0],
      index + 0.7,
      shots.length,
    )
    let decision: Decision | undefined
    if (options.model && visionEnabled(options.model)) {
      try {
        decision = await inspect(asset, shot, course, options.model, compose, signal)
      } catch {
        signal.throwIfAborted()
        decision = {
          use: false,
          remotion: false,
          why: 'The visual review could not finish. Inspect this asset manually.',
        }
      }
    }
    for (const id of shot.targets) {
      const beat = cues.get(id)!
      beat.footage!.result = {
        asset: asset.id,
        model: route.model,
        original: beat.visual,
        applied: false,
        review: decision?.why,
        focus: decision?.focus,
        compositor:
          asset.kind === 'image' && (compose === 'remotion' || decision?.remotion)
            ? 'remotion'
            : 'native',
      }
      applyAsset(beat, decision?.use ?? true)
    }
  }
  return Course.parse(course)
}
