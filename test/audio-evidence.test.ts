import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { audioEvidence } from '../server/audio-evidence.ts'
import type { Edition } from '../shared/contracts.ts'

test('audio evidence is opt-in and transcribes the actual media with timestamps', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'audio-test-'))
  const original = { ...process.env }
  try {
    const edition = {
      course: { lessons: [{ id: 'lesson' }] },
      media: { lesson: { id: 'movie', duration: 1, cues: [{ start: 0.2, spokenEnd: 0.7 }] } },
    } as unknown as Edition
    delete process.env.EXPLAIN_WHISPER_MODEL
    assert.equal(await audioEvidence(edition, 'lesson'), undefined)
    process.env.EXPLAIN_HOME = dir
    process.env.EXPLAIN_WHISPER_MODEL = join(dir, 'model')
    await writeFile(process.env.EXPLAIN_WHISPER_MODEL, 'model')
    await mkdir(join(dir, 'movies/movie'), { recursive: true })
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1',
      '-c:a',
      'aac',
      join(dir, 'movies/movie/video.mp4'),
    ])
    const bin = join(dir, 'bin')
    await mkdir(bin)
    await writeFile(
      join(bin, 'whisper-cli'),
      `#!/bin/sh\nwhile [ "$1" != "-of" ]; do shift; done\nshift\nprintf '%s' '{"transcription":[{"offsets":{"from":100,"to":900},"text":" hello "}]}' > "$1.json"\n`,
      { mode: 0o755 },
    )
    process.env.PATH = bin + ':' + original.PATH
    assert.deepEqual(await audioEvidence(edition, 'lesson'), [{ start: 0.1, end: 0.9, text: 'hello' }])
    await assert.rejects(audioEvidence(edition, 'missing'), /rendered lesson/)
    await assert.rejects(audioEvidence(edition, 'lesson', undefined, 2), /spoken cue/)
    // Confirm the actual audio sent to the local recognizer is just this interval.
    await writeFile(
      join(bin, 'whisper-cli'),
      `#!/bin/sh
while [ "$1" != "-of" ]; do shift; done
shift
frames=$(ffprobe -v error -show_entries stream=duration_ts -of default=nw=1:nk=1 "$2")
test "$frames" = "8000" || exit 2
printf '%s' '{"transcription":[{"offsets":{"from":50,"to":300},"text":"excerpt"}]}' > "$1.json"
`,
    )
    assert.deepEqual(await audioEvidence(edition, 'lesson', undefined, 1), [
      { start: 0.25, end: 0.5, text: 'excerpt' },
    ])
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(audioEvidence(edition, 'lesson', controller.signal), { name: 'AbortError' })
  } finally {
    process.env = original
    await rm(dir, { recursive: true, force: true })
  }
})
