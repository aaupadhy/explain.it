import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { unzipSync, zipSync } from 'fflate'
import { api } from '../server/api.ts'
import { speechQuote } from '../engine/passage.ts'
import { seed } from '../server/library.ts'
import { cached, digest } from '../engine/files.ts'
import { audioKey, movieRoot } from '../engine/render.ts'
import { probe, rate } from '../engine/ffmpeg.ts'
import {
  locate,
  mediaUrl,
  type Anchor,
  type CourseView,
  type Job,
  type Question,
} from '../shared/contracts.ts'
import { Course, type Beat, type Voice } from '../shared/schema.ts'

let home: string, root: string, server: Server
const sample = 'convex-optimization'
const path = '/api/courses/' + sample
const headers = { 'Content-Type': 'application/json', 'X-Explain-Studio': '1' }
const run = (route: string, body?: unknown) =>
  fetch(root + route, body === undefined ? {} : { method: 'POST', headers, body: JSON.stringify(body) })
async function data<T>(route: string, body?: unknown) {
  const response = await run(route, body)
  const value = await response.json()
  assert.ok(response.ok, JSON.stringify(value).slice(0, 500))
  return value as T
}
async function waitJob(job: Job) {
  for (let i = 0; i < 500; i++) {
    if (job.state !== 'running' && job.state !== 'queued') return job
    await delay(40)
    job = await data<Job>('/api/jobs/' + job.id)
  }
  throw new Error('Job did not finish')
}
const input = {
  say: 'Try one tenth.',
  visual: { kind: 'equation', headline: 'Ten percent', lines: ['10(0.9)+6(0.1)=9.6'] },
} satisfies Beat
const advice = {
  headline: 'Why is the mixture cheaper?',
  explanation: 'The weight on the cheaper endpoint is positive.',
  steps: [{ title: 'Mix', detail: 'Take one tenth from the second price.', math: '9+0.6=9.6' }],
  takeaway: 'A positive contribution moves the average below ten.',
  change: 'Show a new bar for the lower average.',
}
async function audio(say: string, voice: Voice) {
  await cached(join(home, 'speech', audioKey(say, voice)), async (dir) => {
    const samples = rate / 2
    const bytes = Buffer.alloc(2 * samples)
    for (let i = 0; i < samples; i++)
      bytes.writeInt16LE(Math.floor(6400 * Math.sin((2 * Math.PI * 300 * i) / rate)), 2 * i)
    await writeFile(join(dir, 'sound.pcm'), bytes)
    return { samples }
  })
}
before(async () => {
  home = await mkdtemp(join(tmpdir(), '.explain-it-'))
  process.env.EXPLAIN_HOME = home
  process.env.EXPLAIN_ALIGNMENT = 'off'
  process.env.DISABLE_CODEX = '1'
  process.env.DISABLE_CLAUDE = '1'
  for (const key of [
    'ELEVENLABS_API_KEY',
    'OPENAI_API_KEY',
    'ANTHROPIC_API_KEY',
    'GEMINI_API_KEY',
    'COMPATIBLE_BASE_URL',
    'REPLICATE_API_TOKEN',
  ])
    delete process.env[key]
  await seed()
  await seed()
  server = api().listen(0, '127.0.0.1')
  await once(server, 'listening')
  root = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
})
after(async () => {
  server?.closeAllConnections()
  server?.close()
  if (home) await rm(home, { recursive: true, force: true })
})
test('fresh install provides six movies, seeking, editable sources and an offline playlist', async () => {
  const { active, history } = await data<CourseView>(path)
  assert.equal(history.length, 1)
  assert.equal(active.course.lessons.length, 6)
  const cards = await data<{ id: string }[]>('/api/courses')
  assert.deepEqual(cards.map((c) => c.id).sort(), [
    sample,
    'gears',
    'heart',
    'levers',
    'optimizer',
    'redwood',
    'two-knobs',
    'two-metrics',
  ])
  const files = await fetch(root + path + '/archive')
  assert.equal(files.status, 200)
  const unpacked = unzipSync(new Uint8Array(await files.arrayBuffer()))
  assert.deepEqual(
    Course.parse(JSON.parse(Buffer.from(unpacked['course.json']).toString())),
    active.course,
  )
  assert.equal(Object.keys(unpacked).length, 28)
  assert.ok(Buffer.from(unpacked['index.html']).toString().includes('lesson-06.mp4'))
  for (const [i, lesson] of active.course.lessons.entries()) {
    const m = active.media[lesson.id]
    assert.equal(m.cues.length, lesson.sections.flatMap((s) => s.beats).length)
    assert.equal(m.cues[0].start, 0)
    assert.ok(Math.abs(m.cues.at(-1)!.end - m.duration) < 0.0001)
    const response = await fetch(root + mediaUrl(m.id), { headers: { Range: 'bytes=0-127' } })
    assert.equal(response.status, 206)
    assert.equal(response.headers.get('Content-Type'), 'video/mp4')
    const markdown = await run(path + '/transcript/' + lesson.id + '?revision=' + active.id)
    assert.equal(markdown.status, 200)
    assert.equal(await markdown.text(), Buffer.from(unpacked['lesson-0' + (i + 1) + '.md']).toString())
    const file = unpacked['lesson-0' + (i + 1) + '.mp4']
    assert.equal(response.headers.get('Content-Range'), 'bytes 0-127/' + file.length)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), Buffer.from(file.slice(0, 128)))
    const caption = await fetch(root + mediaUrl(m.id, 'captions.vtt'))
    assert.match(await caption.text(), /^WEBVTT/)
    for (const [k, cue] of m.cues.entries()) {
      assert.ok(cue.start < cue.spokenEnd && cue.spokenEnd <= cue.end)
      if (k > 0) assert.ok(Math.abs(m.cues[k - 1].end - cue.start) < 0.0001)
      const roundTrip = Math.floor(cue.start * 1e6) / 1e6
      assert.equal(locate(lesson, m, roundTrip).cue, cue)
    }
  }
})
test('API limits external writes, media traversal, secrets and unconfirmed credit use', async () => {
  process.env.OPENAI_API_KEY = 'test-private-key'
  const status = await run('/api/status')
  assert.ok(!(await status.text()).includes('test-private-key'))
  delete process.env.OPENAI_API_KEY
  const hostile = await fetch(root + '/api/render', {
    method: 'POST',
    headers: { ...headers, Origin: 'https://untrusted.invalid' },
    body: '{}',
  })
  assert.equal(hostile.status, 403)
  assert.equal((await fetch(root + '/api/render', { method: 'POST', body: '{}' })).status, 403)
  const { active } = await data<CourseView>(path)
  assert.equal((await run('/media/' + active.media.proof.id + '/meta.json')).status, 400)
  assert.equal((await run(path + '?revision=not-an-edition')).status, 400)
  assert.equal(
    (await run('/api/assets/create', { prompt: 'A schematic of a wheel', kind: 'image' })).status,
    400,
  )
  const paid = { ...active.course, voice: { provider: 'elevenlabs', id: 'privateVoice', speed: 1 } }
  assert.equal((await run('/api/render', { course: paid })).status, 400)
  const inner = await run('/api/preview', {
    title: 'One idea',
    visual: input.visual,
    index: 0,
    count: 1,
    palette: 'midnight',
  })
  assert.match((await inner.json()).image, /^data:image\/jpeg;base64,/)
  assert.equal(
    (
      await run('/api/preview', {
        title: 'Fail',
        visual: { ...input.visual, lines: ['\\badcommand{1}'] },
        index: 0,
        count: 1,
        palette: 'chalk',
      })
    ).status,
    400,
  )
})
test('a tutor suggestion stays with the question until the learner accepts it', async () => {
  const coursePath = '/api/courses/two-knobs'
  const { active } = await data<CourseView>(coursePath)
  const cue = active.media.l1.cues[0]
  const request = {
    base: active.id,
    anchor: { lesson: 'l1', section: cue.section, beat: cue.beat, seconds: cue.start },
    question: 'Please always show an example before using symbols.',
  }
  const preference = 'Start each formula with a worked numerical example.'
  const reply = await data<Question>(coursePath + '/ask', {
    ...request,
    manual: JSON.stringify({ ...advice, preference }),
  })
  assert.equal(reply.answer.preference, preference)
  assert.deepEqual(await data('/api/memory'), { version: null, defaults: {} })
  const followUp = await data<{ prompt: string }>(coursePath + '/ask', {
    ...request,
    question: 'How does that work?',
    promptOnly: true,
  })
  assert.ok(followUp.prompt.includes(request.question))
  assert.ok(!followUp.prompt.includes(preference))
  const handoff = await data<{ prompt: string }>('/api/handoff', {
    stage: 'plan',
    settings: { brief: { topic: 'Shadows' }, voice: active.course.voice, palette: 'midnight' },
  })
  assert.ok(!handoff.prompt.includes(request.question))
  assert.ok(!handoff.prompt.includes(preference))
})
test('ask at a rounded timestamp, add a clip, publish only one movie, reject stale work and restore', async () => {
  const before = await data<CourseView>(path)
  const base = before.active.id
  const clip = before.active.media.proof.cues.find((c) => c.section === 'proof-step' && c.beat === 1)!
  const anchor: Anchor = {
    lesson: 'proof',
    section: 'proof-step',
    seconds: Number(clip.start.toFixed(5)),
    beat: 1,
  }
  const req = { base, anchor, question: 'idk wtf happened' }
  const handoff = await data<{ prompt: string }>(path + '/ask', { ...req, promptOnly: true })
  assert.ok(handoff.prompt.includes(before.active.course.lessons[1].sections[1].beats[anchor.beat].say))
  assert.ok(handoff.prompt.includes(before.active.course.brief.background))
  assert.equal(
    (await run(path + '/ask', { ...req, anchor: { ...anchor, seconds: 0 }, promptOnly: true })).status,
    400,
  )
  const q = await data<Question>(path + '/ask', { ...req, manual: JSON.stringify(advice) })
  assert.deepEqual(q.anchor, anchor)
  assert.equal(q.edition, base)
  const edit = { mode: 'insert', anchor, instruction: q.answer.change }
  const prompt = await data<{ prompt: string }>(path + '/revise', { base, edit, promptOnly: true })
  assert.ok(prompt.prompt.includes(q.question))
  const proposal = await waitJob(
    await data<Job>(path + '/revise', { base, edit, manual: JSON.stringify({ beats: [input] }) }),
  )
  assert.equal(proposal.state, 'complete', proposal.error)
  const course = proposal.draft!
  assert.equal(course.lessons[1].sections[1].beats[2].say, input.say)
  assert.equal((await data<CourseView>(path)).active.id, base)
  for (const b of course.lessons[1].sections.flatMap((s) => s.beats)) await audio(b.say, course.voice)
  const body = { course, quality: 'draft', edit: { base, id: sample, label: 'A tenth of the cost' } }
  const change = await waitJob(await data<Job>('/api/render', body))
  assert.equal(change.state, 'complete', change.error)
  const after = await data<CourseView>(path)
  assert.equal(after.history.length, 2)
  for (const key of Object.keys(after.active.media)) {
    assert.equal(after.active.media[key].id === before.active.media[key].id, key !== 'proof')
  }
  const updated = after.active.media.proof
  assert.equal(updated.cues.length, before.active.media.proof.cues.length + 1)
  const result = await probe(join(movieRoot(updated.id), 'video.mp4'))
  assert.deepEqual(
    result.streams.map((s) => s.codec_name),
    ['h264', 'aac', 'mov_text'],
  )
  assert.match(await readFile(join(movieRoot(updated.id), 'transcript.md'), 'utf8'), /Try one tenth/)
  assert.equal((await run('/api/render', body)).status, 409)
  assert.equal((await run(path + '/ask', { ...req, promptOnly: true })).status, 409)
  const old = await data<CourseView>(path + '?revision=' + base)
  assert.deepEqual(old.active, before.active)
  const restore = { base: after.active.id, revision: base }
  const responses = await Promise.all([
    run(path + '/restore', restore),
    run(path + '/restore', restore),
  ])
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409])
  const final = await data<CourseView>(path)
  assert.equal(final.history.length, 3)
  assert.deepEqual(final.active.media, before.active.media)
  assert.equal((await data<Question[]>(path + '/questions'))[0].id, q.id)
  for (const id of [final.active.id, base]) {
    assert.deepEqual(
      (await data<Question[]>(path + '/questions?revision=' + id)).map((q) => q.id),
      [q.id],
    )
  }
  assert.deepEqual(await data<Question[]>(path + '/questions?revision=' + after.active.id), [])
})
test('failed validation leaves the active version untouched', async () => {
  const { active } = await data<CourseView>(path)
  const course = structuredClone(active.course)
  course.lessons[0].sections[0].beats[0].visual = {
    kind: 'media',
    asset: digest('missing'),
    headline: 'Missing illustration',
    fit: 'cover',
  }
  const result = await waitJob(
    await data<Job>('/api/render', {
      course,
      quality: 'hd',
      edit: { id: sample, base: active.id, label: 'Broken' },
    }),
  )
  assert.equal(result.state, 'failed')
  assert.equal((await data<CourseView>(path)).active.id, active.id)
})

test('ZIP round trip opens original video and reuses narration on another machine, corrupt imports never publish', async () => {
  const source = '/api/courses/two-knobs'
  const before = await data<CourseView>(source)
  const download = await run(source + '/archive?audio=1')
  assert.equal(download.status, 200)
  const bytes = await download.arrayBuffer()
  const files = unzipSync(new Uint8Array(bytes))
  const post = (content: ArrayBuffer) =>
    fetch(root + '/api/import', {
      method: 'POST',
      body: content,
      headers: { ...headers, 'Content-Type': 'application/zip' },
    })
  const entry = Course.parse(JSON.parse(Buffer.from(files['course.json']).toString()))
  const lines = entry.lessons[0].sections.flatMap((s) => s.beats)
  assert.ok(lines.length > 1)
  assert.equal(speechQuote(entry).recordedLines, lines.length)
  assert.equal(speechQuote(entry).uncachedCharacters, 0)
  const id = lines[0].recording!.id
  const homeBefore = process.env.EXPLAIN_HOME
  const other = await mkdtemp(join(tmpdir(), 'explain-move-'))
  process.env.EXPLAIN_HOME = other
  try {
    const opened = await post(bytes)
    assert.equal(opened.status, 201, opened.ok ? undefined : await opened.text())
    const result = (await opened.json()) as { id: string }
    assert.notEqual(result.id, before.id)
    const copy = await data<CourseView>('/api/courses/' + result.id)
    assert.deepEqual(copy.active.course, entry)
    const movie = copy.active.media.l1
    assert.deepEqual(movie.cues, before.active.media.l1.cues)
    const playable = await run(mediaUrl(movie.id))
    assert.deepEqual(new Uint8Array(await playable.arrayBuffer()), files['lesson-01.mp4'])
    assert.deepEqual(
      new Uint8Array(await readFile(join(other, 'recordings', id, 'sound.pcm'))),
      files['audio/' + id + '.pcm'],
    )
    const bad = { ...files }
    const timing = JSON.parse(Buffer.from(bad['timeline.json']).toString())
    timing.lessons[0].cues[0].end += 1
    bad['timeline.json'] = Buffer.from(JSON.stringify(timing))
    const rejected = async (parts: Record<string, Uint8Array>) =>
      assert.equal((await post(Uint8Array.from(zipSync(parts, { level: 0 })).buffer)).status, 400)
    await rejected(bad)
    await rejected({ ...files, ['audio/' + id + '.pcm']: new Uint8Array([0, 0]) })
    await rejected({ ...files, '../outside': new Uint8Array([1]) })
    assert.equal((await data<unknown[]>('/api/courses')).length, 1)
  } finally {
    process.env.EXPLAIN_HOME = homeBefore!
    await rm(other, { force: true, recursive: true })
  }
})
