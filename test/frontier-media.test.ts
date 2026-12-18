import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frontierMedia, frontierDefaults } from '../server/frontier-media.js'

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0])
const mp4 = Buffer.from([0, 0, 0, 8, 102, 116, 121, 112])

test('frontier requests use configured models and return provider bytes', async () => {
  const original = globalThis.fetch
  const oldOpenai = process.env.OPENAI_API_KEY
  const oldGemini = process.env.GEMINI_API_KEY
  process.env.OPENAI_API_KEY = 'test'
  process.env.GEMINI_API_KEY = 'test'
  const requests: any[] = []
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body))
    requests.push(body)
    const bytes = body.response_format?.type === 'video' ? mp4 : png
    return Response.json(
      body.prompt
        ? { data: [{ b64_json: bytes.toString('base64') }] }
        : {
            steps: [
              {
                type: 'model_output',
                content: [{ type: body.response_format.type, data: bytes.toString('base64') }],
              },
            ],
          },
    )
  }
  try {
    assert.deepEqual(await frontierMedia('openai', 'image', 'test', new AbortController().signal), png)
    assert.deepEqual(await frontierMedia('gemini', 'image', 'test', new AbortController().signal), png)
    assert.deepEqual(await frontierMedia('gemini', 'video', 'test', new AbortController().signal), mp4)
    assert.equal(requests[0].model, frontierDefaults.openaiImage)
    assert.equal(requests[0].quality, 'high')
    assert.equal(requests[1].response_format.aspect_ratio, '16:9')
    assert.equal(requests[2].model, frontierDefaults.geminiVideo)
    await assert.rejects(
      frontierMedia('openai', 'video', 'test', new AbortController().signal),
      /unavailable/,
    )
    globalThis.fetch = async () => new Response('secret provider error', { status: 401 })
    await assert.rejects(frontierMedia('gemini', 'image', 'test', new AbortController().signal), {
      message: 'gemini media request failed (HTTP 401)',
    })
  } finally {
    globalThis.fetch = original
    if (oldOpenai === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = oldOpenai
    if (oldGemini === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = oldGemini
  }
})

test('Gemini video URI delivery polls and downloads only through the Google API', async () => {
  const original = globalThis.fetch
  const old = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = 'test'
  const urls: string[] = []
  globalThis.fetch = async (url, init) => {
    urls.push(String(url))
    assert.equal(init?.redirect, 'error')
    if (urls.length === 1) {
      assert.equal(JSON.parse(String(init?.body)).response_format.delivery, 'uri')
      return Response.json({
        steps: [
          {
            type: 'model_output',
            content: [
              {
                type: 'video',
                uri: 'https://generativelanguage.googleapis.com/v1beta/files/abc-123:download?alt=media',
              },
            ],
          },
        ],
      })
    }
    if (urls.length === 2) return Response.json({ state: 'ACTIVE' })
    return new Response(mp4)
  }
  try {
    assert.deepEqual(await frontierMedia('gemini', 'video', 'test', new AbortController().signal), mp4)
    assert.deepEqual(urls.slice(1), [
      'https://generativelanguage.googleapis.com/v1beta/files/abc-123',
      'https://generativelanguage.googleapis.com/v1beta/files/abc-123:download?alt=media',
    ])
    globalThis.fetch = async () =>
      Response.json({
        steps: [
          {
            type: 'model_output',
            content: [{ type: 'video', uri: 'https://evil.example/v1beta/files/abc' }],
          },
        ],
      })
    await assert.rejects(
      frontierMedia('gemini', 'video', 'test', new AbortController().signal),
      /invalid video URI/,
    )
    globalThis.fetch = async (_url, init) => {
      if (init?.method === 'POST')
        return Response.json({
          steps: [{ type: 'model_output', content: [{ type: 'video', uri: 'files/abc' }] }],
        })
      return Response.json({ state: 'FAILED' })
    }
    await assert.rejects(
      frontierMedia('gemini', 'video', 'test', new AbortController().signal),
      /processing failed/,
    )
  } finally {
    globalThis.fetch = original
    if (old === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = old
  }
})
