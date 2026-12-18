import { z } from 'zod'
import { MotionScript, Palette, Visual, visualAsset } from '../shared/schema.ts'
import { mediaStill } from '../engine/assets.ts'
import { prepare } from '../engine/stage.ts'

const Frame = z.strictObject({
  title: z.string().min(1).max(76),
  index: z.number().int().min(0).max(13),
  say: z.string().max(360).optional(),
  program: MotionScript.optional(),
  count: z.number().int().min(1).max(14),
  palette: Palette,
  visual: Visual,
  progress: z.number().min(0).max(1).default(0.84),
})
export async function preview(raw: unknown, signal: AbortSignal) {
  const input = Frame.parse(raw)
  if ('engine' in input.visual) delete input.visual.engine
  const stage = await prepare({ ...input, width: 960, seconds: 8 })
  const visual = input.visual
  const asset = visualAsset(visual)
  const image = asset ? await mediaStill(asset, 960, input.progress, signal) : undefined
  const frame = stage.frame(input.progress * 8, image)
  return { image: frame.toDataURL('image/jpeg', 0.92) }
}
