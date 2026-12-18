import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { finishRevision, readCourse, seed, restore } from '../server/library.ts'
import { screenLesson, lastScreening } from '../server/screening.ts'
import type { Writer } from '../server/teacher.ts'
import { movieRoot } from '../engine/render.ts'

const listener = {
  claim: 'I can track the two controls.',
  reason: 'Each has a different effect.',
  moments: [
    {
      cue: 1,
      question: 'What moves?',
      ground: 'There are two knobs.',
      missing: 'I need to see the moves.',
    },
  ],
}
const good = {
  learned: 'Each control changes the score.',
  test: { prediction: 'Turn both up one. What happens?', explanation: 'Their effects add.' },
  cuts: [],
}
const fault = {
  question: 'Which dial turned?',
  evidence: 'The label names the other knob.',
  instruction: 'Hold the untouched knob still and name the one you move.',
}

test('review checks every delivered cue, retains visual faults, and leaves the library intact on failure', async (t) => {
  const old = { ...process.env }
  const home = await mkdtemp(join(tmpdir(), 'explain-screen-'))
  t.after(async () => {
    process.env = old
    await rm(home, { recursive: true, force: true })
  })
  process.env.EXPLAIN_HOME = home
  delete process.env.EXPLAIN_WHISPER_MODEL
  await seed()
  const { active, id } = await readCourse('two-knobs')
  const lesson = active.course.lessons[0]
  const movie = active.media[lesson.id]
  const edit = { id, base: active.id, label: 'Edited' }
  const prepared = {
    candidate: { ...active, id: randomUUID(), label: edit.label },
    changed: [lesson.id],
  }
  const author = { provider: 'compatible' as const }
  const reviewer = { provider: 'codex' as const, model: 'local-test' }
  const noReview: Writer = {
    model: author,
    request: async () => {
      throw Error('unavailable reviewer')
    },
  }
  await assert.rejects(finishRevision(prepared, edit, noReview), /unavailable reviewer/)
  const ctl = new AbortController()
  ctl.abort()
  await assert.rejects(finishRevision(prepared, edit, { ...noReview, signal: ctl.signal }), {
    name: 'AbortError',
  })
  assert.equal((await readCourse(id)).active.id, active.id)
  assert.equal(await lastScreening(prepared.candidate, lesson.id), null)
  let listened = 0,
    seen = 0,
    refused = false
  const w: Writer = {
    model: author,
    reviewer,
    request: async ({ model, prompt, images }) => {
      assert.deepEqual(model, reviewer)
      const body = JSON.parse(prompt.split('\n').find((line) => line.startsWith('{'))!)
      if (body.transcript) {
        listened++
        assert.deepEqual(Object.keys(body).sort(), ['background', 'depth', 'transcript'])
        assert.equal(images, undefined)
        assert.equal(body.transcript.length, movie.cues.length)
        assert.equal(body.transcript[0].say, lesson.sections[0].beats[0].say)
        return JSON.stringify(listener)
      }
      if (body.question) {
        assert.equal(body.question, lesson.check.question)
        assert.equal(prompt.includes(lesson.check.answer), false)
        if (lesson.check.hint) assert.equal(prompt.includes(lesson.check.hint), false)
        assert.equal(prompt.includes(lesson.objective), false)
        return JSON.stringify({
          answer: 'Start at six and adjust the score.',
          support: [1, 3],
          gap: '',
        })
      }
      if (body.cues) {
        assert.equal(body.exposures.length, body.cues.length * 6)
        assert.equal(body.context.totalCues, movie.cues.length)
        const adjacent = lesson.sections.flatMap((s) => s.beats)
        assert.equal(body.context.next, adjacent[body.cues.at(-1).cue]?.say)
        assert.equal(body.context.previous, adjacent[body.cues[0].cue - 2]?.say)
        assert.equal(images?.length, body.cues.length + (seen ? 1 : 0))
        assert.ok(images?.every((image) => image.length > 1000))
        if (!refused) {
          refused = true
          return JSON.stringify({ observations: [{ cue: 99, visible: 'Wrong cue', fault: null }] })
        }
        assert.equal(body.cues[0].cue, seen + 1)
        seen += body.cues.length
        return JSON.stringify({
          observations: body.cues.map(({ cue }: { cue: number }) => ({
            cue,
            visible: 'Knobs and score.',
            fault: cue === 7 ? fault : null,
          })),
        })
      }
      assert.equal(body.input.objective, lesson.objective)
      assert.deepEqual(body.attempt.support, [1, 3])
      assert.equal(body.listener.claim, listener.claim)
      assert.equal(body.observations.length, movie.cues.length)
      return JSON.stringify({
        ...good,
        cuts: [
          {
            first: 7,
            last: 7,
            focus: 7,
            question: 'What is a step?',
            evidence: 'The spoken line assumes a step is familiar.',
            instruction: 'Define one step.',
          },
        ],
      })
    },
  }
  const next = await finishRevision(prepared, edit, w)
  assert.equal(listened, 1)
  assert.equal(seen, movie.cues.length)
  assert.match(next.active.label, /Needs review/)
  const saved = await lastScreening(next.active, lesson.id)
  assert.equal(saved?.movie, movie.id)
  assert.equal(saved?.frames, movie.cues.length * 6)
  assert.equal(saved?.coveredCues, movie.cues.length)
  assert.equal(saved?.practice?.question, lesson.check.question)
  assert.equal(saved?.audioTranscribed, false)
  assert.equal(saved?.cuts.length, 2)
  assert.equal(saved?.cuts[0].source, 'explanation')
  assert.equal(saved?.cuts[0].instruction, 'Define one step.')
  assert.equal(saved?.cuts[1].watch, movie.cues[6].start)
  assert.equal(saved?.cuts[1].source, 'picture')
  assert.equal(saved?.cuts[1].instruction, fault.instruction)
  assert.equal(await lastScreening(active, lesson.id), null)
  await seed()
  assert.equal((await readCourse(id)).active.id, next.active.id)
  const restored = await restore(id, active.id, next.active.id)
  await seed()
  assert.equal((await readCourse(id)).active.id, restored.active.id)
  const captions = join(movieRoot(movie.id), 'captions.vtt')
  await writeFile(
    captions,
    (await readFile(captions, 'utf8')) + '\n\n00:00:00.000 --> 00:00:02.000\nExtraneous words\n',
  )
  await assert.rejects(screenLesson(active, lesson.id, noReview), /caption|transcript|WebVTT/i)
})
