import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { Brief, defaultVoice } from '../shared/schema.ts'
import type { Edition, Screening } from '../shared/contracts.ts'
import { cached, json } from '../engine/files.ts'
import { rate } from '../engine/ffmpeg.ts'
import { audioKey, movieRoot } from '../engine/render.ts'
import { DirectionSettings } from '../server/director.ts'
import { readCourse, publishReviewed } from '../server/library.ts'
import { recutContext, verifyCorrections } from '../server/recut.ts'
import { lastScreening } from '../server/screening.ts'
import { teach } from '../server/teach.ts'
import type { Writer } from '../server/writer.ts'

const topic = {
  title: 'A fair share',
  objective: 'Share an even number of pears equally between two friends.',
}
const design = {
  ...topic,
  question: 'How do we split six pears?',
  startingAssumption: 'Give them all to the first person.',
  experiment: 'Give both people one each until the basket is empty.',
  inferenceSteps: ['Every round adds one to both.'],
  transfer: 'Try eight.',
  technicalAssumptions: 'Can count.',
}
const paragraphs = [
  'I have six pears and two friends coming for lunch. How can I divide the pears fairly? I could give one friend all six, but then my other friend would have none.',
  'I am going to give one pear to each of them, and then another to each. Four pears have gone out. Can you see what I should do with the remaining pair?',
  'I hand out one to each again. Both have three pears now. Each round gave them the same amount, so their piles stay equal. Three plus three accounts for all six.',
]
const check = {
  question: 'Share eight pears by the same method. How many does each get?',
  answer: 'Four each. Four pairs use eight.',
}
const listener = {
  claim: 'I can share pears evenly.',
  reason: 'Each person gets one at a time.',
  moments: [{ cue: 3, question: 'How many?', ground: 'They share.', missing: 'Show the final count.' }],
}
const attempt = { answer: 'Four pears each.', support: [2, 3], gap: '' }
const verdict = {
  learned: 'One per person.',
  test: { prediction: 'Share ten.', explanation: 'Five each.' },
  cuts: [],
}
const fault = {
  question: 'Why a different total?',
  evidence: 'The last cue shows five.',
  instruction: 'Correct the final count to three.',
}
const read = {
  about: 'Pears',
  evidence: 'Three pairs',
  lost: 'None',
  prediction: 'Two pairs give two each.',
}
const frames = (wrong: boolean) => ({
  observations: paragraphs.map((_, i) => ({
    cue: i + 1,
    visible: i === 2 && wrong ? 'Five' : 'Correct count',
    fault: wrong && i === 2 ? fault : null,
  })),
})
const choice = { question: 'How?', experiment: 'Share', insight: 'Equal', weakness: 'None' }
const result = (n: number) => ({ source: 'text(String(t<1?6:t<2?2:' + n + "),800,450,80,'mint')" })
const outputs = [
  {
    title: 'Sharing',
    summary: 'Pears',
    thread: 'One at a time.',
    teaching: {
      assumes: ['Counting'],
      introduces: ['Sharing'],
      approach: 'Pairs',
      destination: 'Equal groups',
    },
    lessons: [topic],
  },
  { lessons: [design] },
  {
    items: [1, 2].map((id) => ({
      id,
      stem: 'Hidden exam ' + id,
      options: [1, 2, 3, 4].map((id) => ({ id, text: String(id) })),
      correct: 1,
      reason: 'Sealed reference',
      cumulative: false,
    })),
  },
  {
    candidates: [choice, choice, choice],
    pick: 1,
    opening: 'Pears',
    hinge: 'Give each one',
    objection: 'Extras?',
    payoff: 'Count',
  },
  { paragraphs, check },
  // An overlong alternate and both retries must leave the valid script intact.
  ...Array(3).fill({ paragraphs: Array(7).fill(paragraphs[0]), check }),
  { choice: 'A', listener: 'Three each', repairs: [] },
  {
    crux: 'Equal groups',
    misconception: 'One left',
    evidence: 'Three pairs',
    sections: [
      {
        title: 'Pears',
        beats: paragraphs.map((_, i) => ({ paragraph: i + 1, show: 'Give each one.' })),
      },
    ],
  },
  // An internal explanation once exhausted every retry while repairing a real lesson.
  // Its length is unrelated to limits on delivered speech or exercises.
  {
    reconstruction: 'Count them.',
    prediction: 'Three each because each person gets one per round. '.repeat(16),
    changes: [],
  },
  read,
  { issues: [] },
  { shots: paragraphs.map(() => ({ kind: 'equation', headline: 'Pears', lines: ['3+3=6'] })) },
  {
    calls: [
      {
        name: 'animate_sequence',
        arguments: { targets: ['1.1', '1.2', '1.3'], why: 'Show the count.' },
      },
    ],
  },
  result(5),
  { issues: [] },
  listener,
  attempt,
  frames(true),
  verdict,
  {
    decisions: [{ finding: 1, action: 'picture', reason: 'The answer on screen is wrong.' }],
    changes: [{ cue: 3, show: 'Count three pears.' }],
  },
  result(3),
  listener,
  attempt,
  frames(false),
  verdict,
  { keep: 'B', reason: 'This count matches.' },
  { keep: 'A', reason: 'The two piles are equal.' },
  {
    answers: [1, 2].map((item) => ({
      item,
      choice: item === 1 ? 1 : null,
      quotes: [],
      missing: item === 1 ? '' : 'How to share',
    })),
  },
  {
    answers: [1, 2].map((item) => ({
      item,
      choice: 1,
      quotes: [{ lesson: 1, cue: 3, quote: 'Each round gave them the same amount' }],
      missing: '',
    })),
  },
  {
    answers: [1, 2].map((item) => ({
      item,
      choice: null,
      quotes: [],
      missing: 'The method is missing.',
    })),
  },
  {
    verdicts: [1, 2].map((item) => ({
      item,
      solve: 1,
      novelty: 'new-case',
      citation: 'sufficient',
      method: 'Pairs.',
    })),
  },
]

test('an unattended run repairs a delivered picture, screens again and commits only the matching cut', async (t) => {
  const original = { ...process.env }
  const home = await mkdtemp(join(tmpdir(), 'teach-'))
  t.after(async () => {
    process.env = original
    await rm(home, { force: true, recursive: true })
  })
  process.env.EXPLAIN_HOME = home
  process.env.DISABLE_TREG_CLI = '1'
  process.env.DISABLE_CODEX = '1'
  process.env.DISABLE_CLAUDE = '1'
  delete process.env.EXPLAIN_WHISPER_MODEL
  // Fixture speech here is a generated tone, unsuitable for word alignment.
  process.env.EXPLAIN_ALIGNMENT = 'off'
  const folder = join(home, 'result')
  const queue = [...outputs]
  const calls: { system: string; prompt: string; images: number }[] = []
  const w: Writer = {
    model: { provider: 'compatible', vision: true },
    request: async (r) => {
      const value = queue.shift()
      assert.ok(value, 'Unexpected request ' + r.prompt.slice(0, 250))
      calls.push({ ...r, images: r.images?.length ?? 0 })
      return JSON.stringify(value)
    },
  }
  for (const line of paragraphs) {
    await cached(join(home, 'speech', audioKey(line, defaultVoice)), async (dir) => {
      const samples = rate / 2,
        buffer = Buffer.alloc(samples * 2)
      for (let i = 0; i < samples; i++) buffer.writeInt16LE(Math.floor(9000 * Math.sin(i / 7)), i * 2)
      await writeFile(join(dir, 'sound.pcm'), buffer)
      return { samples }
    })
  }
  const receipt = await teach(
    {
      brief: Brief.parse({ topic: 'Share pears', lessonCount: 1, minutes: 1 }),
      voice: defaultVoice,
      palette: 'midnight',
      engine: 'native',
      sources: [],
    },
    w,
    {
      folder,
      direction: DirectionSettings.parse({ maxImages: 0, maxVideos: 0 }),
      render: { quality: 'draft', speech: { remaining: 0 } },
      packet: true,
    },
  )
  assert.equal(queue.length, 0)
  assert.ok(!calls[2].prompt.includes(design.transfer))
  assert.ok(!calls[2].prompt.includes(design.question))
  assert.ok(calls[3].prompt.includes(design.experiment))
  assert.ok(calls.slice(3, 29).every((c) => !c.prompt.includes('Hidden exam')))
  assert.ok(calls.every((c) => !c.prompt.includes('Sealed reference')))
  assert.deepEqual(
    receipt.unseenTest.items.map((i) => i.status),
    ['non-diagnostic-pretest', 'evidence'],
  )
  assert.ok(!calls[11].prompt.includes(check.answer))
  assert.equal(calls[19].images, 3)
  assert.equal(calls[21].images, 1)
  assert.equal(calls[22].images, 1)
  assert.equal(calls[25].images, 3)
  assert.equal(receipt.status, 'limited-review')
  const firstRead = await json(join(folder, 'lesson-01-reading-1.json'))
  assert.deepEqual(firstRead, {
    lesson: 1,
    reading: 1,
    transcript: paragraphs,
    learner: read,
    issues: [],
  })
  assert.equal(receipt.reviewLimits.length, 4)
  assert.ok(receipt.reviewLimits.some((limit) => limit.includes('one valid script')))
  assert.ok(!JSON.parse(calls[8].prompt).B)
  assert.ok(receipt.reviewLimits.includes('The writer and reviewer used the same model.'))
  assert.ok(receipt.reviewLimits.includes('No calibration is available for this reviewer.'))
  assert.ok(receipt.reviewLimits.includes('The spoken audio was not checked in every lesson.'))
  assert.deepEqual(receipt.withoutSpeechRecognition, ['l1'])
  assert.equal(receipt.corrections[0].keep, 'revision')
  assert.equal(receipt.cloudCharactersReserved, 0)
  const { active, history } = await readCourse(receipt.courseId)
  assert.equal(history.length, 1)
  assert.match(active.label, /Limited review/)
  assert.deepEqual(
    active.course.lessons[0].sections[0].beats.map((b) => b.say),
    paragraphs,
  )
  assert.equal(active.course.lessons[0].sections[0].program?.source, result(3).source)
  const first = await json<Screening>(join(folder, 'lesson-01-first-review.json'))
  const final = await lastScreening(active, 'l1')
  assert.equal(first.cuts.length, 1)
  assert.notEqual(final?.movie, first.movie)
  assert.equal(final?.movie, active.media.l1.id)
  assert.equal(final?.frames, 18)
  assert.equal(final?.cuts.length, 0)
  await assert.rejects(publishReviewed(active, [first]), /Review every delivered lesson/)
  const digest = async (file: string) =>
    createHash('sha256')
      .update(await readFile(file))
      .digest('hex')
  assert.equal(
    await digest(join(folder, 'lesson-01.mp4')),
    await digest(join(movieRoot(active.media.l1.id), 'video.mp4')),
  )
  assert.equal(await digest(join(folder, 'course.json')), receipt.sourceSha256)
  const page = await readFile(join(folder, 'index.html'), 'utf8')
  assert.match(page, /href="review.html"/)
  assert.match(page, /Limited review/)
  const report = await readFile(join(folder, 'review.html'), 'utf8')
  assert.match(report, /Limited review/)
  assert.match(report, /one valid script/)
  assert.ok(
    report.includes('Kept the revision') && report.includes('Soundtrack not independently transcribed'),
  )
  assert.ok(
    report.includes('Answered correctly before this lesson') && !report.includes('Sealed reference'),
  )
  const cold = await readFile(join(folder, 'lesson-01-evidence', '1-listener.txt'), 'utf8')
  assert.ok(!cold.includes(check.question) && !cold.includes(check.answer))
  const practice = await readFile(join(folder, 'lesson-01-evidence', '1b-practice.txt'), 'utf8')
  assert.ok(practice.includes(check.question) && !practice.includes(check.answer))
})

test('a picture correction cannot covertly alter speech or an unrelated cue', () => {
  const cut = {
    id: 'v',
    media: { l: { id: 'm', cues: paragraphs.map(() => ({ start: 0, end: 1 })) } },
    course: {
      lessons: [
        {
          id: 'l',
          sections: [
            { id: 's1', beats: [{ say: paragraphs[0], visual: { kind: 'flow' } }] },
            { id: 's2', beats: paragraphs.slice(1).map((say) => ({ say, visual: { kind: 'flow' } })) },
          ],
        },
      ],
    },
  } as unknown as Edition
  const report = {
    edition: 'v',
    movie: 'm',
    lesson: 'l',
    cuts: [
      {
        ...fault,
        source: 'picture',
        anchor: { lesson: 'l', section: 's2', beat: 0, seconds: 0 },
        through: 0,
        watch: 0,
      },
    ],
  } satisfies Partial<Screening>
  const context = recutContext(cut, report as Screening)
  assert.equal(context.findings[0].first, 2)
  const decisions = [{ finding: 1, action: 'picture' as const, reason: 'Change the count.' }]
  assert.throws(
    () =>
      verifyCorrections(context, { decisions, changes: [{ cue: 2, say: 'Different', show: 'three' }] }),
    /original words/,
  )
  assert.throws(
    () => verifyCorrections(context, { decisions, changes: [{ cue: 1, show: 'three' }] }),
    /inside a finding/,
  )
  assert.throws(() => verifyCorrections(context, { decisions: [], changes: [] }), /every finding/)
  assert.doesNotThrow(() =>
    verifyCorrections(context, { decisions, changes: [{ cue: 2, show: 'three' }] }),
  )
})
