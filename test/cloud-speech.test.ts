import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { cloudSpeech } from '../engine/cloud-speech.js'

test('Gemini returns WAV audio and sends the selected voice', async () => {
  const key = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = 'test-key'
  const audio = Buffer.from('RIFF0000WAVEaudio')
  const fetchMock = mock.method(
    globalThis,
    'fetch',
    async (_url: string | URL | Request, options?: RequestInit) => {
      const body = JSON.parse(String(options?.body))
      assert.equal(body.generationConfig.speechConfig.voiceConfig.voice, 'Kore')
      return new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: {
                parts: [{ inlineData: { mimeType: 'audio/wav', data: audio.toString('base64') } }],
              },
            },
          ],
        }),
      )
    },
  )
  try {
    assert.deepEqual(await cloudSpeech('Hello', { provider: 'gemini', id: 'Kore', speed: 1 }), audio)
  } finally {
    fetchMock.mock.restore()
    if (key === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = key
  }
})

test('rejects already cancelled narration', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(
    cloudSpeech('Hello', { provider: 'gemini', id: 'Kore', speed: 1 }, controller.signal),
  )
})

import { EventEmitter } from 'node:events'
import { spawnSync } from 'node:child_process'
import WebSocket from 'ws'
import { cloudSpeechTransport } from '../engine/cloud-speech.js'

class FakeSocket extends EventEmitter {
  sent: any[] = []
  terminated = false
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  terminate() {
    this.terminated = true
  }
  event(event: object) {
    this.emit('message', Buffer.from(JSON.stringify(event)))
  }
}

test('OpenAI realtime produces a playable WAV and rejects changed narration', async () => {
  const key = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'test-key'
  let socket = new FakeSocket()
  const factory = mock.method(
    cloudSpeechTransport,
    'createSocket',
    () => socket as unknown as WebSocket,
  )
  try {
    const voice = { provider: 'openai' as const, id: 'marin', speed: 1 }
    const audio = cloudSpeech('Hello world.', voice)
    socket.emit('open')
    assert.equal(socket.sent[0].type, 'session.update')
    socket.event({ type: 'session.updated' })
    assert.equal(socket.sent[1].item.content[0].text, 'Hello world.')
    assert.equal(socket.sent[2].type, 'response.create')
    socket.event({ type: 'response.output_audio.delta', delta: Buffer.alloc(4800).toString('base64') })
    socket.event({ type: 'response.output_audio_transcript.done', transcript: 'Hello, world!' })
    socket.event({ type: 'response.done', response: { status: 'completed' } })
    const wav = await audio
    assert.equal(wav.subarray(0, 4).toString(), 'RIFF')
    const ffmpeg = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-f', 'null', '-'], {
      input: wav,
    })
    assert.equal(ffmpeg.status, 0, ffmpeg.stderr.toString())
    assert.equal(socket.terminated, true)

    socket = new FakeSocket()
    const changed = cloudSpeech('Hello world.', voice)
    socket.event({ type: 'response.output_audio.delta', delta: Buffer.alloc(2).toString('base64') })
    socket.event({ type: 'response.output_audio_transcript.done', transcript: 'Goodbye world' })
    socket.event({ type: 'response.done', response: { status: 'completed' } })
    await assert.rejects(changed, /transcript differs/)

    socket = new FakeSocket()
    const failed = cloudSpeech('Hello world.', voice)
    socket.event({ type: 'response.done', response: { status: 'failed' } })
    await assert.rejects(failed, /did not finish/)

    socket = new FakeSocket()
    const controller = new AbortController()
    const cancelled = cloudSpeech('Hello world.', voice, controller.signal)
    controller.abort()
    await assert.rejects(cancelled, /aborted/)
    assert.equal(socket.terminated, true)
  } finally {
    factory.mock.restore()
    if (key === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = key
  }
})
