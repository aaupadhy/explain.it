import { z } from 'zod'
import type { Model, Voice } from './schema.ts'

export const ImageRoute = z.enum(['treg-image', 'openai-image', 'gemini-image', 'replicate-image'])
export const VideoRoute = z.enum(['treg-veo', 'treg-seedance', 'gemini-video', 'replicate-video'])
export const MediaRoute = z.enum([...ImageRoute.options, ...VideoRoute.options])
export type MediaRoute = z.infer<typeof MediaRoute>
export const Choices = z.strictObject({
  image: z.enum(['auto', 'off', ...ImageRoute.options]).default('auto'),
  video: z.enum(['auto', 'off', ...VideoRoute.options]).default('auto'),
  compose: z.enum(['auto', 'native', 'remotion']).default('auto'),
})
export type Choices = z.infer<typeof Choices>
export const defaults: Choices = { image: 'auto', video: 'auto', compose: 'auto' }
export type Role = 'image' | 'video'
export type Route = {
  id: MediaRoute
  kind: Role
  label: string
  model: string
  available: boolean
  micro?: number
}
export type VoiceOption = Voice & { label: string; available: boolean }
export type Inventory = {
  routes: Route[]
  voices: VoiceOption[]
  tregCli: boolean
  blender?: boolean
  meshes?: import('./blender.ts').RegisteredMesh[]
  remotion: boolean
  manim: boolean
}
export const keys = [
  'OPENAI_API_KEY',
  'GEMINI_API_KEY',
  'ANTHROPIC_API_KEY',
  'ELEVENLABS_API_KEY',
  'TREG_TOKEN',
  'REPLICATE_API_TOKEN',
  'COMPATIBLE_API_KEY',
] as const
export const Key = z.enum(keys)
export type Key = z.infer<typeof Key>
export type KeyStatus = Record<Key, 'environment' | 'local' | 'empty'>

export function routeFor(
  inventory: Inventory,
  provider: Model['provider'],
  kind: Role,
  choice: Choices,
) {
  const id = choice[kind]
  if (id === 'off') return
  const routes = inventory.routes.filter((r) => r.kind === kind && r.available)
  if (id !== 'auto') return routes.find((r) => r.id === id)
  return routes.find((r) => r.id === provider + '-' + kind) ?? routes[0]
}
export function voiceFor(inventory: Inventory, provider: Model['provider']) {
  const voices = inventory.voices.filter((v) => v.available)
  return (
    voices.find((v) => v.provider === 'elevenlabs') ??
    voices.find((v) => v.provider === provider) ??
    voices.find((v) => v.provider === 'kokoro')!
  )
}

export const Limits = z.strictObject({
  images: z.number().int().min(0).max(120).default(0),
  videos: z.number().int().min(0).max(60).default(0),
  tregMicro: z.number().int().min(0).max(1000000000).default(0),
})
export type Limits = z.infer<typeof Limits>
export const dollars = (micro: number) => '$' + (micro / 1e6).toFixed(3)
export const ProductionRequest = z.strictObject({
  route: MediaRoute,
  prompt: z.string().trim().min(3).max(2500),
})
export type ProductionRequest = z.infer<typeof ProductionRequest>
// Only use short, operator-facing configuration errors here. These may
// cross the MCP boundary. Provider responses and filesystem errors must not.
export class AllowanceError extends Error {}
export const checkCost = (route: Route, limits: Limits) => {
  const count = route.kind === 'image' ? 'images' : 'videos'
  if (!route.available)
    throw new AllowanceError('Connect ' + route.label + ' before producing this shot.')
  if (limits[count] < 1) throw new AllowanceError('No remaining approval for ' + count + '.')
  if ((route.micro ?? 0) > limits.tregMicro)
    throw new AllowanceError('The remaining Treg budget does not cover this shot.')
  limits[count]--
  limits.tregMicro -= route.micro ?? 0
}

export type Shot = {
  id: string
  route: MediaRoute
  kind: Role
  prompt: string
  why: string
  targets: string[]
  headlines: string[]
}
export function indexedBeats(course: import('./schema.ts').Course) {
  return new Map(
    course.lessons.flatMap((l, k) =>
      l.sections.flatMap((s, i) =>
        s.beats.map((b, j) => [[k + 1, i + 1, j + 1].join('.'), b] as const),
      ),
    ),
  )
}
export function shotList(course: import('./schema.ts').Course) {
  const planned = new Map<string, Shot>()
  for (const [id, b] of indexedBeats(course)) {
    const f = b.footage
    if (!f?.route || f.result || b.visual.kind === 'media') continue
    const key = JSON.stringify([f.route, f.kind, f.prompt.trim()])
    const shot = planned.get(key) ?? {
      id,
      route: f.route,
      kind: f.kind,
      prompt: f.prompt,
      why: f.why,
      targets: [],
      headlines: [],
    }
    shot.targets.push(id)
    shot.headlines.push(b.visual.headline)
    planned.set(key, shot)
  }
  return [...planned.values()]
}
export function quote(shots: Shot[], tools: Inventory) {
  const cost: Limits = { images: 0, videos: 0, tregMicro: 0 }
  for (const shot of shots) {
    const route = tools.routes.find((r) => r.id === shot.route && r.kind === shot.kind)
    if (!route) throw new Error('A shot in the plan has the wrong type of tool.')
    cost[shot.kind === 'image' ? 'images' : 'videos']++
    cost.tregMicro += route.micro ?? 0
  }
  return cost
}
export function applyAsset(beat: import('./schema.ts').Beat, enabled: boolean) {
  const result = beat.footage?.result
  if (!result) return
  result.applied = enabled
  const v = result.original
  beat.visual = enabled
    ? {
        kind: 'media',
        asset: result.asset,
        fit: 'cover',
        headline: v.headline,
        ...(v.note ? { note: v.note } : {}),
        focus: result.focus,
        compositor: result.compositor,
        playback: 'fit',
      }
    : structuredClone(v)
}
