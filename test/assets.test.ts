import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { importAsset, mediaFrames, timedFootage } from '../engine/assets.ts'
import { ffmpeg } from '../engine/ffmpeg.ts'
import { generateMedia } from '../server/generate-media.ts'
import { preview } from '../server/preview.ts'
import { cancel, getJob, startJob } from '../server/jobs.ts'
import { setTimeout as delay } from 'node:timers/promises'

let home: string, still: Buffer, movie: Buffer
const realFetch = globalThis.fetch
before(async () => {
  home = await mkdtemp(join(tmpdir(), '.explain-assets-'))
  process.env.EXPLAIN_HOME = home
  const canvas = createCanvas(256, 144),
    ctx = canvas.getContext('2d')
  ctx.fillStyle = '#259e91'
  ctx.fillRect(0, 0, 256, 144)
  still = await canvas.encode('png')
  const path = join(home, 'test.mp4')
  await ffmpeg([
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=320x180:rate=24:duration=0.5',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    path,
  ])
  movie = await readFile(path)
})
after(async () => {
  globalThis.fetch = realFetch
  delete process.env.REPLICATE_API_TOKEN
  if (home) await rm(home, { recursive: true, force: true })
})
test('ingest real media, deduplicate, loop short clips and render a frame preview', async () => {
  const image = await importAsset(still)
  assert.equal(image.kind, 'image')
  assert.equal(image.width, 256)
  assert.deepEqual(await importAsset(still), image)
  const clip = await importAsset(movie)
  assert.equal(clip.kind, 'video')
  assert.equal(clip.width, 320)
  assert.equal(clip.height, 180)
  const sizes: number[] = []
  for await (const frame of mediaFrames(clip.id, 320, 24, 36)) sizes.push(frame.height)
  assert.equal(sizes.length, 36)
  assert.ok(sizes.every((h) => h === 180))
  for (const asset of [image, clip]) {
    const { image: frame } = await preview(
      {
        title: 'What changed?',
        index: 0,
        count: 1,
        palette: 'chalk',
        visual: { kind: 'media', asset: asset.id, headline: 'Watch the moving edge', fit: 'contain' },
      },
      new AbortController().signal,
    )
    assert.ok(frame.startsWith('data:image/jpeg;base64,'))
  }
  await assert.rejects(importAsset(Buffer.from('only a text file')), /Choose/)
  await assert.rejects(importAsset(still.subarray(0, 10)), /ffmpeg/)
})
test('a composited clip stays still during a lead-in and a question hold', async () => {
  const clip = await importAsset(movie)
  const sequence: Buffer[] = []
  for await (const frame of timedFootage(clip.id, 320, 24, 48, 0.25, 0.5)) {
    assert.ok('data' in frame)
    sequence.push(Buffer.from(frame.data()))
  }
  assert.equal(sequence.length, 48)
  assert.ok(sequence.slice(0, 7).every((v) => v.equals(sequence[0])))
  assert.ok(!sequence[6].equals(sequence[17]))
  assert.ok(sequence.slice(17).every((v) => v.equals(sequence[17])))
})
test('paid image and video routes require confirmation, isolate credentials and keep durable copies', async () => {
  process.env.REPLICATE_API_TOKEN = 'test-token'
  for (const kind of ['image', 'video'] as const) {
    const requests: string[] = []
    globalThis.fetch = async (input, init) => {
      const url = String(input)
      requests.push(url)
      if (requests.length === 1) {
        assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer test-token')
        assert.equal(init?.method, 'POST')
        assert.ok(url.includes(kind === 'image' ? 'flux-schnell' : 'wan-2.2-t2v-fast'))
        const settings = JSON.parse(String(init?.body)).input
        assert.equal(settings.aspect_ratio, '16:9')
        if (kind === 'image') assert.equal(settings.output_format, 'png')
        else assert.equal(settings.num_frames, 81)
        const source = 'https://files.replicate.delivery/sample'
        return Response.json({
          id: 'unit-test',
          status: 'succeeded',
          output: kind === 'image' ? [source] : source,
        })
      }
      assert.equal(new Headers(init?.headers).get('authorization'), null)
      assert.equal(init?.redirect, 'error')
      return new Response(new Uint8Array(kind === 'image' ? still : movie))
    }
    const result = await generateMedia(
      { prompt: 'Blue arrows on a plain diagram', kind, acceptCharge: true },
      new AbortController().signal,
    )
    assert.equal(result.kind, kind)
    assert.equal(requests.length, 2)
  }
  globalThis.fetch = async () =>
    Response.json({
      id: 'test',
      status: 'succeeded',
      output: 'https://replicate.delivery.bad.invalid/photo.jpg',
    })
  await assert.rejects(
    generateMedia(
      { prompt: 'New frame', kind: 'image', acceptCharge: true },
      new AbortController().signal,
    ),
    /Unexpected media location/,
  )
  globalThis.fetch = realFetch
})
test('cancelling a render does not run queued work that was cancelled and the next job can finish', async () => {
  let began = false
  const first = await startJob('Blocking', async (signal) => {
    began = true
    await delay(8000, undefined, { signal })
    return {}
  })
  let ran = false
  const second = await startJob('Queue', async () => {
    ran = true
    return {}
  })
  assert.ok(began)
  cancel(second.id)
  cancel(first.id)
  const last = await startJob('Recovery', async () => ({ courseId: 'recovered' }))
  for (let i = 0; i < 150 && (await getJob(last.id)).state !== 'complete'; i++) await delay(10)
  assert.equal((await getJob(first.id)).state, 'cancelled')
  assert.equal((await getJob(second.id)).state, 'cancelled')
  assert.equal(ran, false)
  assert.equal((await getJob(last.id)).courseId, 'recovered')
})
