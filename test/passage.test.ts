import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cutPassage, recordPassages, speechQuote, voiceDir } from '../engine/passage.ts'
import { ffmpeg, pcm, rate } from '../engine/ffmpeg.ts'
import { Course, type Voice } from '../shared/schema.ts'
import { json } from '../engine/files.ts'
import { renderLesson, movieRoot } from '../engine/render.ts'
import { narration } from '../engine/mix.ts'
import { installArchive, publish, quoteRevision } from '../server/library.ts'
import { withAudio } from '../server/portable.ts'

const voice: Voice = {
  provider: 'elevenlabs',
  id: 'test-voice',
  speed: 1,
  model: 'eleven_multilingual_v2',
}
test('aligns changes to a continuous take and refuses fabricated boundaries', () => {
  const frames = Buffer.alloc(2 * rate * 2)
  for (let i = 0; i < frames.length / 2; i++) {
    if (i < rate * 0.9 || i > rate * 1.1) frames.writeInt16LE(5000 * Math.sin(i / 20), i * 2)
  }
  const words = [
    { text: 'See?', start: 0.02, end: 0.93 },
    { text: 'Why?', start: 1.05, end: 1.96 },
  ]
  const parts = cutPassage(['See?', 'Why?'], frames, words)
  assert.equal(parts.length, 2)
  assert.ok(Math.abs(parts[0].samples.length / (rate * 2) - 0.99) < 0.01)
  assert.equal(parts[0].samples.length + parts[1].samples.length, frames.length)
  assert.ok(parts[1].words![0].start < 0.1)
  assert.throws(() => cutPassage(['See?', 'Why?'], frames, [...words].reverse()), /timing/)
  assert.throws(() => cutPassage(['See?', 'Why?'], frames), /timing/)
})
test('a narrated lesson reuses all but the edited cue and keeps exact subtitles', async () => {
  const root = await mkdtemp(join(tmpdir(), 'explain-stitch-'))
  const original = globalThis.fetch
  const env = { ...process.env }
  process.env.EXPLAIN_HOME = root
  process.env.ELEVENLABS_API_KEY = 'fake-test-only'
  const calls: { text: string; previous_text?: string; next_text?: string }[] = []
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'https://api.elevenlabs.io/v1/text-to-speech/test-voice/with-timestamps')
    const body = JSON.parse(String(options?.body))
    calls.push(body)
    const chars = Array.from(body.text as string)
    const audio = await ffmpeg([
      '-f',
      'lavfi',
      '-i',
      'sine=f=330:r=' + rate + ':d=' + chars.length * 0.1,
      '-f',
      'mp3',
      'pipe:1',
    ])
    return new Response(
      JSON.stringify({
        audio_base64: audio.toString('base64'),
        alignment: {
          characters: chars,
          character_start_times_seconds: chars.map((_, i) => i * 0.1),
          character_end_times_seconds: chars.map((_, i) => (i + 1) * 0.1),
        },
      }),
    )
  }
  try {
    const course = Course.parse(await json('examples/convex-optimization.json'))
    course.voice = voice
    const lesson = course.lessons[0]
    const section = lesson.sections[0]
    section.beats = ['I can see.', 'What now?', 'Try this.'].map((say) => ({
      say,
      visual: { kind: 'flow', headline: 'Look', items: ['Start', 'Finish'] },
    }))
    lesson.sections = [section]
    course.lessons = [lesson]
    assert.equal(speechQuote(course).cloudCharacters, 30)
    await assert.rejects(
      renderLesson(lesson, course, { quality: 'draft', speech: { remaining: 29 } }),
      /character limit/,
    )
    assert.equal(calls.length, 0)
    const movie = await renderLesson(lesson, course, { quality: 'draft', speech: { remaining: 30 } })
    assert.equal(calls.length, 1)
    assert.equal(calls[0].text, 'I can see.\nWhat now?\nTry this.')
    assert.equal(movie.cues.length, 3)
    assert.equal(speechQuote(course).cloudCharacters, 0)
    assert.match(await readFile(join(movieRoot(movie.id), 'captions.vtt'), 'utf8'), /What now\?/)
    const old = await readFile(join(voiceDir('Try this.', voice), 'sound.pcm'))
    section.beats[1].say = 'But why?'
    assert.equal(speechQuote(course).uncachedCharacters, 8)
    const edited = await renderLesson(lesson, course, { quality: 'draft', speech: { remaining: 8 } })
    assert.notEqual(edited.id, movie.id)
    assert.equal(calls.length, 2)
    assert.equal(calls[1].text, 'But why?')
    assert.equal(calls[1].previous_text, 'I can see.')
    assert.equal(calls[1].next_text, 'Try this.')
    await recordPassages(section, voice)
    assert.equal(calls.length, 2)
    assert.deepEqual(old, await readFile(join(voiceDir('Try this.', voice), 'sound.pcm')))
    assert.ok(
      (await ffmpeg([...pcm, '-i', 'pipe:0', '-f', 'wav', 'pipe:1'], undefined, old)).length > 0,
    )

    // Start from the movie alone, as a user editing a saved playlist on
    // another machine would. Neither quotes nor renders may rebill old lines.
    const first = await publish(structuredClone(course), { quality: 'draft' })
    await rm(join(root, 'speech'), { recursive: true })
    const target = { id: first.id, base: first.active.id, label: 'Explain the gap' }
    const extra = { ...section.beats[0], say: 'A step.' }
    section.beats.splice(1, 0, extra)
    const estimate = await quoteRevision(course, target)
    assert.equal(estimate.recoveredLines, 3)
    assert.equal(estimate.cloudCharacters, extra.say.length)
    assert.equal(estimate.requestsAtMost, 1)
    assert.equal(calls.length, 2)
    const next = await publish(
      course,
      { quality: 'draft', speech: { remaining: extra.say.length } },
      target,
    )
    assert.equal(calls.length, 3)
    assert.equal(calls[2].text, extra.say)
    assert.equal(calls[2].previous_text, 'I can see.')
    assert.equal(calls[2].next_text, 'But why?')
    const recovered = next.active.media[lesson.id].retained!
    assert.equal(Object.keys(recovered).length, 3)
    assert.ok(Object.values(recovered).every((r) => r.fromMovie))
    assert.deepEqual(next.active.course, course)
    assert.deepEqual(
      first.active.course.lessons[0].sections[0].beats.map((b) => b.say),
      ['I can see.', 'But why?', 'Try this.'],
    )
    const standalone = speechQuote(course)
    assert.ok(standalone.cloudCharacters > 0, 'do not insert imported readings into the provider cache')
    const again = { ...target, base: next.active.id }
    section.beats[0].hold = 0.1
    const screenOnly = await quoteRevision(course, again)
    assert.equal(screenOnly.cloudCharacters, 0)
    const recut = await publish(course, { quality: 'draft', speech: { remaining: 0 } }, again)
    assert.deepEqual(recut.active.media[lesson.id].retained, recovered)
    const portable = await withAudio(recut.active)
    assert.equal(
      portable.course.lessons[0].sections[0].beats[0].recording!.id,
      recovered[section.id + ':0'].id,
    )
    const imported = await installArchive(portable.course, portable.media)
    const released = structuredClone(imported.active.course)
    const firstLine = released.lessons[0].sections[0].beats[0]
    delete firstLine.recording
    const unpinned = await quoteRevision(released, {
      id: imported.id,
      base: imported.active.id,
      label: 'Read again',
    })
    assert.equal(unpinned.recoveredLines, 0)
    assert.equal(unpinned.cloudCharacters, firstLine.say.length)
    const other = { ...course, voice: { ...voice, id: 'new-voice' } }
    const newQuote = await quoteRevision(other, { ...target, base: recut.active.id })
    assert.equal(newQuote.recoveredLines, 0)
    assert.equal(newQuote.cloudCharacters, section.beats.map((b) => b.say).join('\n').length)
    assert.equal(calls.length, 3)
  } finally {
    globalThis.fetch = original
    for (const key of ['EXPLAIN_HOME', 'ELEVENLABS_API_KEY'])
      if (env[key] === undefined) delete process.env[key]
      else process.env[key] = env[key]
    await rm(root, { recursive: true, force: true })
  }
})

test('mixed edits match mastered and dry speech without changing the frame clock or cached samples', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'explain-mix-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'sound.pcm')
  const section = Course.parse(await json('examples/convex-optimization.json')).lessons[0].sections[0]
  section.beats = section.beats.slice(0, 2)
  const b = section.beats[0]
  b.recording = { id: 'a'.repeat(64), text: b.say, label: 'Recovered audio', fromMovie: true }
  const cues = section.beats.map((_, beat) => ({
    section: section.id,
    beat,
    start: beat,
    spokenEnd: beat + 0.9,
    end: beat + 1,
  }))
  const tone = (level: number) => {
    const bytes = Buffer.alloc(rate * 2)
    for (let i = 0; i < rate; i++)
      bytes.writeInt16LE(Math.round(level * Math.sin((2 * Math.PI * i * 330) / rate)), i * 2)
    return bytes
  }
  for (const [a, b] of [
    [7100, 3100],
    [3100, 7100],
  ]) {
    const original = Buffer.concat([tone(a), tone(b)])
    await writeFile(path, original)
    const output: Buffer[] = []
    for await (const bytes of narration([{ section, cues, path }])) output.push(bytes)
    const peaks = output.map((bytes) =>
      new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2).reduce(
        (m, v) => Math.max(m, v),
        0,
      ),
    )
    assert.equal(output.length, 2)
    assert.ok(Math.abs(peaks[1] - peaks[0]) < 30)
    assert.equal(Buffer.concat(output).length, original.length)
    assert.deepEqual(await readFile(path), original)
  }
})
