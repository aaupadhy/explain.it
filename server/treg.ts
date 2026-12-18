import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { hasCode, json, save } from '../engine/files.ts'
import { download, prediction } from './generate-media.ts'
import type { Route } from '../shared/tools.ts'

export const tregSpecs = {
  'treg-image': {
    endpoint: 'replicate.image-gen.gpt-image-2',
    micro: 128000,
    input: { quality: 'high', number_of_images: 1, output_format: 'png' },
  },
  'treg-veo': {
    endpoint: 'replicate.video-gen.veo-3.1-fast',
    micro: 400000,
    input: { resolution: '720p', duration: 4, generate_audio: false },
  },
  'treg-seedance': {
    endpoint: 'replicate.video-gen.seedance-1-lite',
    micro: 144000,
    input: { resolution: '720p', duration: 4 },
  },
} as const
const run = promisify(execFile)
const envelope = z.object({
  result: z.unknown(),
  _treg: z.object({
    http_status: z.number(),
    call_id: z.string().optional(),
    reserved_micro: z.number().int().nonnegative().optional(),
    charged_micro: z.number().int().nonnegative().optional(),
  }),
})
type Request = {
  endpoint: string
  signal: AbortSignal
  micro: number
  body?: unknown
  key?: string
  id?: string
}
export async function tregCall({ endpoint, signal, micro, body, key, id }: Request) {
  const headers: Record<string, string> = { 'X-Treg-Route-Max-Cost': (micro / 1e6).toFixed(6) }
  if (key) headers['Idempotency-Key'] = 'explain-it-' + key
  let payload: unknown
  if (process.env.TREG_TOKEN) {
    const url = new URL('https://treg.to/call/' + endpoint)
    if (id) url.searchParams.set('id', id)
    const res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        ...headers,
        'content-type': 'application/json',
        'X-Treg-Token': process.env.TREG_TOKEN,
      },
      signal,
      redirect: 'error',
    })
    if (!res.ok)
      throw new Error(
        'Treg returned HTTP ' + res.status + '. Check access, balance and the per-shot cap.',
      )
    const amount = res.headers.get('X-Treg-Cost-Micro')
    payload = {
      result: await res.json(),
      _treg: {
        http_status: res.status,
        call_id: res.headers.get('X-Treg-Call-Id') ?? undefined,
        [res.headers.has('X-Treg-Async') ? 'reserved_micro' : 'charged_micro']: amount
          ? Number(amount)
          : undefined,
      },
    }
  } else {
    const dir = await mkdtemp(join(tmpdir(), 'explain-treg-'))
    try {
      const args = ['--json', 'call', endpoint]
      if (body) {
        const file = join(dir, 'input.json')
        await save(file, body)
        args.push('--file', file)
      }
      if (id) args.push('--query', 'id=' + id)
      for (const [k, v] of Object.entries(headers)) args.push('--header', k + ': ' + v)
      let out: string
      try {
        out = (
          await run('treg', args, {
            signal,
            timeout: 120000,
            maxBuffer: 2 * 1024 * 1024,
            windowsHide: true,
          })
        ).stdout
      } catch (error) {
        signal.throwIfAborted()
        const result = error instanceof Error && 'stdout' in error ? String(error.stdout) : ''
        let status: unknown
        try {
          status = JSON.parse(result)?._treg?.http_status
        } catch {}
        throw new Error(
          'Treg CLI request failed' +
            (typeof status === 'number' ? ' (HTTP ' + status + ')' : '') +
            '. Check login, balance and per-shot cap. No automatic retry.',
        )
      }
      try {
        payload = JSON.parse(out)
      } catch {
        throw new Error('Unexpected Treg CLI output. Use a current CLI with JSON support.')
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
  const { _treg: meta, result } = envelope.parse(payload)
  if (meta.http_status < 200 || meta.http_status >= 300)
    throw new Error('Treg returned HTTP ' + meta.http_status)
  return { job: prediction.parse(result), meta }
}

const Receipt = z.object({
  endpoint: z.string(),
  id: prediction.shape.id,
  callId: z.string().optional(),
  reservation: z.number().int().nonnegative().optional(),
})
export async function tregMedia(
  route: Route,
  prompt: string,
  key: string,
  receiptFile: string,
  signal: AbortSignal,
) {
  if (!Object.hasOwn(tregSpecs, route.id)) throw new Error('Unknown Treg tool')
  const { endpoint, micro, input } = tregSpecs[route.id as keyof typeof tregSpecs]
  if (micro !== route.micro) throw new Error('Refresh the Treg quote before continuing.')
  let receipt: z.infer<typeof Receipt> | undefined
  let job: z.infer<typeof prediction> | undefined
  try {
    receipt = Receipt.parse(await json(receiptFile))
  } catch (e) {
    if (!hasCode(e, 'ENOENT')) throw e
  }
  if (!receipt) {
    const result = await tregCall({
      endpoint,
      body: { input: { prompt, aspect_ratio: '16:9', ...input } },
      key,
      micro,
      signal,
    })
    const { meta } = result
    job = result.job
    receipt = {
      endpoint,
      id: job.id,
      callId: meta.call_id,
      reservation: meta.reserved_micro ?? meta.charged_micro,
    }
    await save(receiptFile, receipt)
  }
  if (receipt.endpoint !== endpoint || (receipt.reservation ?? 0) > micro)
    throw new Error('Unexpected Treg reservation. Check the Treg activity log.')
  let wait = 60000
  while (!job || job.status === 'starting' || job.status === 'processing') {
    if (job) await delay(wait, undefined, { signal })
    wait = 35000
    const result = await tregCall({
      endpoint: 'replicate.predictions.get',
      id: receipt.id,
      micro: 0,
      signal,
    })
    job = result.job
    if (job.id !== receipt.id) throw new Error('Treg returned a different prediction.')
  }
  const url = Array.isArray(job.output) ? job.output[0] : job.output
  if (job.status !== 'succeeded' || !url)
    throw new Error(
      'Treg job ' + job.status + '. Review the original task in Treg before ordering another shot.',
    )
  return download(url, signal)
}
