import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile, stat } from 'node:fs/promises'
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

async function environment(t: TestContext, voice = defaultVoice) {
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
        voice,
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

const complete: NonNullable<Writer['request']> = async (r) => {
  const { lesson, cues } = JSON.parse(r.prompt.split('\n').at(-1)!)
  if (!lesson) return JSON.stringify(plan)
  return JSON.stringify(
    !cues
      ? draft(lesson)
      : lesson === 1
        ? critic
        : { explanation: 'Checked', edits: [], unresolved: [] },
  )
}

test('a reporting failure preserves finished movies without adding a duplicate to the library', async (t) => {
  const { folder, run } = await environment(t)
  await assert.rejects(
    run(async (r) => {
      if (!JSON.parse(r.prompt.split('\n').at(-1)!).lesson) await mkdir(join(folder, 'review.html'))
      return complete(r)
    }),
    /EISDIR|ENOTDIR|EEXIST|EPERM/,
  )
  assert.ok((await stat(join(folder, 'lesson-02.mp4'))).size > 0)
  assert.equal((await cards()).length, 0)
})

test('cloud narration checks the entire revised script before reserving any speech', async (t) => {
  const { folder, run } = await environment(t, { ...defaultVoice, provider: 'elevenlabs' })
  await assert.rejects(run(complete), /script exceeds the approved speech allowance/)
  const quote = await json<{ cloudCharacters: number }>(join(folder, 'speech-quote.json'))
  assert.equal(quote.cloudCharacters, first.say.length + second.say.length)
  assert.equal((await cards()).length, 0)
})
test('the voice gets spoken words while the board retains leading zeros', async () => {
  const { writeScript } = await import('../server/lesson-script.ts')
  const prompts: string[] = []
  const script = await writeScript(
    {
      model: { provider: 'compatible' },
      request: async ({ prompt }) => {
        prompts.push(prompt)
        const say =
          prompts.length === 1
            ? 'The locker code is 0047.'
            : 'The locker code is zero, zero, four, seven.'
        return JSON.stringify({
          sections: [
            {
              title: 'Lockers',
              cues: [
                {
                  say,
                  board: { headline: 'Code', rows: [{ label: 'Locker', cells: ['0', '0', '4', '7'] }] },
                },
              ],
            },
          ],
          check: draft(1).check,
        })
      },
    },
    Brief.parse({ topic: 'Lockers' }),
    plan,
    0,
  )
  assert.equal(prompts.length, 2)
  assert.ok(prompts[1].includes('Write every digit in say as spoken words'))
  assert.equal(script.sections[0].cues[0].say, 'The locker code is zero, zero, four, seven.')
  assert.deepEqual(script.sections[0].cues[0].board?.rows[0].cells, ['0', '0', '4', '7'])
})
test('a failed receipt write identifies the saved course so an agent can recover it', async (t) => {
  const { folder, run } = await environment(t)
  let message = ''
  await assert.rejects(
    run(async (r) => {
      if (!JSON.parse(r.prompt.split('\n').at(-1)!).lesson) await mkdir(join(folder, 'manifest.json'))
      return complete(r)
    }),
    (e: Error) => {
      message = e.message
      return message.includes('Could not write manifest.json')
    },
  )
  const saved = await cards()
  assert.equal(saved.length, 1)
  assert.ok(message.includes('#/watch/' + saved[0].id))
  assert.ok((await stat(join(folder, 'index.html'))).size > 0)
})

test('one film by default, with an editable shared construction, timed shots and a critic', async (t) => {
  assert.equal(Brief.parse({ topic: 'A question' }).lessonCount, 1)
  const { folder, run } = await environment(t)
  const program = {
    source:
      "point(300+450*t,450,'gold');tex('length',800,160,54);text(String(Math.round(t*100)),800,700)",
    formulas: { length: ['x(t)=t', 'gold'] },
  }
  const visible: string[][] = []
  const { courseId } = await run(async (r) => {
    const data = JSON.parse(r.prompt.split('\n').at(-1)!)
    if (!data.lesson) return JSON.stringify(plan)
    if (data.lesson === 2) return complete(r)
    if (data.cues) {
      assert.deepEqual(data.sections[0].program, program)
      for (const frame of data.sections[0].samples) visible.push(frame.labels)
      return JSON.stringify({ explanation: 'Two continuous positions.', edits: [], unresolved: [] })
    }
    return JSON.stringify({
      sections: [
        {
          title: 'Move',
          program,
          cues: [
            { say: first.say, shot: 'Start' },
            { say: second.say, shot: 'Continue' },
          ],
        },
      ],
      check: draft(1).check,
    })
  })
  const course = (await readCourse(courseId)).active.course
  const section = course.lessons[0].sections[0]
  assert.deepEqual(section.program, program)
  assert.equal(visible.length, 10)
  assert.ok(visible[1].includes('25'))
  assert.ok(visible[7].includes('150'))
  assert.deepEqual(
    section.beats.map((b) => b.visual),
    [
      { kind: 'motion', headline: 'Start', range: [0, 1] },
      { kind: 'motion', headline: 'Continue', range: [1, 2] },
    ],
  )
  assert.ok((await stat(join(folder, 'lesson-01.mp4'))).size > 0)
})

test('a missing or broken construction is repaired before synthesis', async () => {
  const { writeScript } = await import('../server/lesson-script.ts')
  let attempt = 0
  const progress: string[] = []
  await writeScript(
    {
      model: { provider: 'compatible' },
      report: (stage) => progress.push(stage),
      request: async ({ prompt }) => {
        attempt++
        if (attempt === 2) assert.match(prompt, /needs a shared section program/)
        if (attempt === 3) assert.match(prompt, /Missing spoken phrase/)
        const source = attempt === 2 ? "point(100,at('absent'))" : 'point(100,200)'
        return JSON.stringify({
          sections: [
            {
              title: 'Move',
              program: attempt === 1 ? undefined : { source },
              cues: [{ say: first.say, shot: 'Slide' }],
            },
          ],
          check: draft(1).check,
        })
      },
    },
    Brief.parse({ topic: 'Motion' }),
    plan,
    0,
  )
  assert.equal(attempt, 3)
  assert.equal(progress.length, 2)
  assert.match(progress[0], /1\/2.*needs a shared section program/)
  assert.match(progress[1], /2\/2.*Missing spoken phrase/)
  assert.ok(progress.every((message) => !message.includes(first.say)))
})

test('the critic fixes shared motion without changing unrelated shots or the saved draft', async (t) => {
  const { folder, run } = await environment(t)
  const source = "point(200+t*400,450,'mint');point(200,250,'blue')"
  const result = await run(async (r) => {
    const data = JSON.parse(r.prompt.split('\n').at(-1)!)
    if (data.lesson !== 1) return complete(r)
    if (data.cues)
      return JSON.stringify({
        explanation: 'The moving point should stop after the first cue.',
        edits: [],
        motionEdits: [
          {
            section: 1,
            reason: 'Keep the second view still.',
            before: 't*400',
            after: 'Math.min(t,1)*400',
          },
        ],
      })
    return JSON.stringify({
      sections: [
        {
          title: 'Measure',
          program: { source },
          cues: [
            { say: first.say, shot: 'Move' },
            { say: second.say, shot: 'Hold' },
          ],
        },
      ],
      check: draft(1).check,
    })
  })
  const original = await json<{ sections: { program: { source: string } }[] }>(
    join(folder, 'lesson-01-draft.json'),
  )
  assert.equal(original.sections[0].program.source, source)
  const section = (await readCourse(result.courseId)).active.course.lessons[0].sections[0]
  assert.equal(section.program?.source, "point(200+Math.min(t,1)*400,450,'mint');point(200,250,'blue')")
  assert.deepEqual(
    section.beats.map((b) => b.say),
    [first.say, second.say],
  )
  assert.equal(result.corrections[0].edits, 1)
  assert.ok((await stat(join(folder, 'lesson-01.mp4'))).size > 0)
})

test('motion corrections must target a unique fragment and pass the same animation preflight', async () => {
  const { critiqueScript } = await import('../server/lesson-script.ts')
  const progress: string[] = []
  let attempt = 0
  const review = await critiqueScript(
    {
      model: { provider: 'compatible' },
      report: (stage) => progress.push(stage),
      request: async () => {
        attempt++
        return JSON.stringify({
          explanation: 'Inspect both points.',
          edits: [],
          motionEdits: [
            {
              section: 1,
              reason: 'Wrong position',
              before: attempt === 1 ? 'point' : '200+t',
              after: attempt === 2 ? 'invalid()' : '210+t',
            },
          ],
        })
      },
    },
    Brief.parse({ topic: 'Motion' }),
    plan,
    0,
    {
      sections: [
        {
          title: 'Two points',
          program: { source: 'point(200+t,240);point(450,500)', formulas: {} },
          cues: [{ say: first.say, shot: 'Look' }],
        },
      ],
      check: draft(1).check,
    },
  )
  assert.equal(review.motionEdits[0].after, '210+t')
  assert.match(progress[0], /unique exact/)
  assert.match(progress[1], /invalid/)
})

test('a motion edit that obscures a label gets the measured collision and a bounded retry', async () => {
  const { critiqueScript } = await import('../server/lesson-script.ts')
  for (const repair of [true, false]) {
    let calls = 0
    const result = await critiqueScript(
      {
        model: { provider: 'compatible' },
        request: async ({ prompt }) => {
          calls++
          if (calls > 1) {
            assert.match(prompt, /New label overlap in section 1, cue 1/)
            if (!repair) throw Error('offline')
          }
          return JSON.stringify({
            explanation: 'Correct the unit and shift its label.',
            edits: [],
            motionEdits: [
              {
                section: 1,
                reason: 'Wrong unit',
                before: "'km',250",
                after: calls === 1 ? "'cm',800" : "'cm',600",
              },
            ],
          })
        },
      },
      Brief.parse({ topic: 'Units' }),
      plan,
      0,
      {
        sections: [
          {
            title: 'Units',
            program: { source: "text('km',250,400,44);text('value',800,400,44)", formulas: {} },
            cues: [{ say: first.say, shot: 'Units' }],
          },
        ],
        check: draft(1).check,
      },
    )
    assert.equal(calls, 2)
    assert.equal(result.motionEdits[0].after, repair ? "'cm',600" : "'cm',800")
    assert.equal(result.unresolved.length, repair ? 0 : 1)
  }
})
