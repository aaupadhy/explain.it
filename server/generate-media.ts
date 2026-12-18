import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { importAsset, maxBytes } from '../engine/assets.ts'

export const MediaRequest = z.strictObject({
  kind: z.enum(['image', 'video']),
  prompt: z.string().trim().min(3).max(2500),
  acceptCharge: z.literal(true),
})
export const prediction = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  status: z.enum(['starting', 'processing', 'succeeded', 'failed', 'canceled', 'aborted']),
  output: z.union([z.string(), z.array(z.string())]).nullish(),
})

export async function download(src: string, signal: AbortSignal) {
  const u = new URL(src)
  if (
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    (u.hostname !== 'replicate.delivery' && !u.hostname.endsWith('.replicate.delivery'))
  )
    throw new Error('Unexpected media location.')
  const response = await fetch(u, { redirect: 'error', signal })
  if (!response.ok || !response.body) throw new Error('Could not download the finished media.')
  const reader = response.body.getReader()
  const parts: Buffer[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > maxBytes) throw new Error('The generated file is over 100 MiB.')
      parts.push(Buffer.from(value))
    }
  } finally {
    await reader.cancel()
  }
  return Buffer.concat(parts)
}
export async function generateMedia(input: z.infer<typeof MediaRequest>, outer: AbortSignal) {
  const { kind, prompt } = MediaRequest.parse(input)
  const token = process.env.REPLICATE_API_TOKEN
  if (!token) throw new Error('Configure REPLICATE_API_TOKEN to generate visuals.')
  const signal = AbortSignal.any([outer, AbortSignal.timeout(600000)])
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
  const base = 'https://api.replicate.com/v1'
  const model = kind === 'image' ? 'black-forest-labs/flux-schnell' : 'wan-video/wan-2.2-t2v-fast'
  const body = JSON.stringify({
    input: {
      prompt,
      aspect_ratio: '16:9',
      ...(kind === 'image' ? { output_format: 'png', num_outputs: 1 } : { num_frames: 81 }),
    },
  })
  const get = async (path: string, body?: string) => {
    const res = await fetch(base + path, {
      headers,
      method: body ? 'POST' : 'GET',
      body,
      redirect: 'error',
      signal,
    })
    if (!res.ok)
      throw new Error('Replicate returned HTTP ' + res.status + '. Check model access and credits.')
    const result = prediction.safeParse(await res.json())
    if (!result.success) throw new Error('Invalid prediction response.')
    return result.data
  }
  let job = await get('/models/' + model + '/predictions', body)
  const path = '/predictions/' + job.id
  try {
    while (job.status === 'processing' || job.status === 'starting') {
      await delay(2000, undefined, { signal })
      job = await get(path)
    }
    const url = Array.isArray(job.output) ? job.output[0] : job.output
    if (job.status !== 'succeeded' || !url) throw new Error('Media generation ' + job.status + '.')
    return await importAsset(await download(url, signal), signal)
  } finally {
    if (signal.aborted && ['starting', 'processing'].includes(job.status)) {
      await fetch(base + path + '/cancel', {
        method: 'POST',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      }).catch(() => {})
    }
  }
}
