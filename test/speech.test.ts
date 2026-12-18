import { test } from 'node:test'
import assert from 'node:assert/strict'
import { speak } from '../engine/speech.ts'

const voice = { provider: 'elevenlabs' as const, id: 'voice', speed: 1 }
test('rejects invalid cues and configuration', async () => {
  await assert.rejects(speak('', voice))
  await assert.rejects(speak('x'.repeat(361), voice))
  await assert.rejects(speak('hello', { ...voice, speed: NaN }))
})
test('requests timestamped speech and builds word timings', async () => {
  const originalFetch = globalThis.fetch
  const originalKey = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test'
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /voice\/with-timestamps$/)
    assert.equal(JSON.parse(String(init?.body)).voice_settings.speed, 1)
    return new Response(
      JSON.stringify({
        audio_base64: Buffer.from('audio').toString('base64'),
        alignment: {
          characters: ['H', 'i', ' ', 'a'],
          character_start_times_seconds: [0, 0.1, 0.2, 0.3],
          character_end_times_seconds: [0.1, 0.2, 0.3, 0.4],
        },
      }),
    )
  }
  try {
    const result = await speak('Hi a', voice)
    assert.equal(result.format, 'mp3')
    assert.deepEqual(result.words, [
      { text: 'Hi', start: 0, end: 0.2 },
      { text: 'a', start: 0.3, end: 0.4 },
    ])
  } finally {
    globalThis.fetch = originalFetch
    if (originalKey === undefined) delete process.env.ELEVENLABS_API_KEY
    else process.env.ELEVENLABS_API_KEY = originalKey
  }
})
