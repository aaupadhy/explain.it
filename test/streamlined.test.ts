import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Brief, defaultVoice } from '../shared/schema.ts'
import { cached, json } from '../engine/files.ts'
import { rate } from '../engine/ffmpeg.ts'
import { audioKey } from '../engine/render.ts'
import { DirectionSettings } from '../server/director.ts'
import { cards, readCourse } from '../server/library.ts'
import { teachSimple } from '../server/streamlined.ts'
import { hash } from '../server/teach.ts'
import type { Writer } from '../server/writer.ts'

const plan = {
  title: 'Measure a table',
  summary: 'Choose units, then compare.',
  thread: 'Measure the long edge with identical tiles.',
  lessons: ['Count tiles', 'Compare lengths'].map((title) => ({
    title,
    objective: title,
    demonstration: 'Three tiles span the table.',
    takeaway: 'Use matching units.',
  })),
}
const cue = (say: string, n: number) => ({
  say,
  board: { headline: 'Tiles', rows: [{ label: 'Table', cells: Array(n).fill('tile') }] },
})
const first = cue('I can fit three tiles along this edge.', 3)
const second = cue('A shorter edge holds just two of those tiles.', 2)
const draft = (n: number) => ({
  sections: [{ title: 'Table', cues: [n === 1 ? cue(first.say, 4) : second] }],
  check: { question: 'Which is longer?', answer: 'The edge with three matching tiles.' },
})
const critic = {
  explanation: 'The board needs three tiles.',
  edits: [{ cue: 1, reason: 'An extra tile is shown.', replacement: first }],
  unresolved: [],
}

async function environment(t: TestContext) {
  const original = { ...process.env }
  const home = await mkdtemp(join(tmpdir(), 'small-course-'))
  t.after(async () => {
    process.env = original
    await rm(home, { recursive: true, force: true })
  })
  Object.assign(process.env, {
    EXPLAIN_HOME: home,
    EXPLAIN_ALIGNMENT: 'off',
    DISABLE_CODEX: '1',
    DISABLE_CLAUDE: '1',
    DISABLE_TREG_CLI: '1',
  })
  delete process.env.EXPLAIN_WHISPER_MODEL
  for (const { say } of [first, second])
    await cached(join(home, 'speech', audioKey(say, defaultVoice)), async (dir) => {
      const samples = rate / 2,
        pcm = Buffer.alloc(2 * samples)
      for (let n = 0; n < samples; n++) pcm.writeInt16LE(Math.floor(9000 * Math.sin(n / 7)), 2 * n)
      await writeFile(join(dir, 'sound.pcm'), pcm)
      return { samples }
    })
  const folder = join(home, 'films')
  const calls: string[] = []
  const run = (request: NonNullable<Writer['request']>) =>
    teachSimple(
      {
        brief: Brief.parse({ topic: 'Measure a table', lessonCount: 2, minutes: 4 }),
        voice: defaultVoice,
        palette: 'midnight',
        engine: 'native',
        sources: [],
      },
      {
        model: { provider: 'claude' },
        reviewer: { provider: 'codex' },
        request: async (r) => {
          calls.push(r.model.provider)
          return request(r)
        },
      },
      {
        folder,
        direction: DirectionSettings.parse({ maxImages: 0, maxVideos: 0 }),
        render: { quality: 'draft', speech: { remaining: 0 } },
      },
    )
  return { folder, run, calls }
}

test('one plan, one writer and one critic per lesson, with ordered delivery after a local correction', async (t) => {
  const { folder, run, calls } = await environment(t)
  const result = await run(async (r) => {
    const { lesson, outline, cues } = JSON.parse(r.prompt.split('\n').at(-1)!)
    if (!lesson) return JSON.stringify(plan)
    assert.deepEqual(outline, plan)
    if (!cues) return JSON.stringify(draft(lesson))
    assert.equal(cues[0].cue, 1)
    return JSON.stringify(
      lesson === 1 ? critic : { explanation: 'Two tiles match.', edits: [], unresolved: [] },
    )
  })
  assert.deepEqual(calls.sort(), ['claude', 'claude', 'claude', 'codex', 'codex'])
  assert.equal(result.status, 'limited-review')
  assert.deepEqual(
    result.corrections.map((c) => c.edits),
    [1, 0],
  )
  assert.equal(result.cloudCharactersReserved, 0)
  assert.deepEqual(await json(join(folder, 'lesson-01-draft.json')), draft(1))
  assert.deepEqual(await json(join(folder, 'lesson-01-script.json')), {
    ...draft(1),
    sections: [{ title: 'Table', cues: [first] }],
  })
  assert.deepEqual(
    result.playlist.map((item) => item.lesson),
    ['l1', 'l2'],
  )
  assert.equal(await readFile(join(folder, 'playlist.m3u'), 'utf8'), 'lesson-01.mp4\nlesson-02.mp4\n')
  const { active } = await readCourse(result.courseId)
  for (const item of result.playlist) {
    assert.equal(item.movie, active.media[item.lesson].id)
    for (const file of item.files) assert.equal(await hash(join(folder, file.name)), file.sha256)
  }
  assert.equal((await cards()).length, 1)
  await assert.rejects(
    run(async () => {
      throw Error('Must not overwrite')
    }),
    { code: 'EEXIST' },
  )
})

test('a writer failure leaves completed movies on disk and the shared library unchanged', async (t) => {
  const { folder, run } = await environment(t)
  await assert.rejects(
    run(async (r) => {
      const { lesson, cues } = JSON.parse(r.prompt.split('\n').at(-1)!)
      if (lesson === 2) throw Error('Writer unavailable')
      return JSON.stringify(!lesson ? plan : cues ? critic : draft(1))
    }),
    /Writer unavailable/,
  )
  assert.ok((await stat(join(folder, 'lesson-01.mp4'))).size > 0)
  assert.deepEqual(await cards(), [])
  await assert.rejects(stat(join(folder, 'manifest.json')), { code: 'ENOENT' })
})

test('missing and unresolved critiques remain explicit even when all movies render', async (t) => {
  const { run } = await environment(t)
  const result = await run(async (r) => {
    const { lesson, cues } = JSON.parse(r.prompt.split('\n').at(-1)!)
    if (!lesson) return JSON.stringify(plan)
    if (!cues) return JSON.stringify(draft(lesson))
    if (lesson === 2) throw Error('Reviewer offline')
    return JSON.stringify({ ...critic, unresolved: ['The unit choice needs an example.'] })
  })
  assert.equal(result.status, 'needs-review')
  assert.equal(result.playlist.length, 2)
  assert.ok(result.reviewLimits.some((line) => line.includes('unit choice')))
  assert.ok(result.reviewLimits.some((line) => line.includes('No valid critique')))
})
