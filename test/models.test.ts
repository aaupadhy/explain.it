import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { complete } from '../server/models.ts'

const original = globalThis.fetch
for (const key of [
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'GEMINI_API_KEY',
  'COMPATIBLE_BASE_URL',
  'COMPATIBLE_API_KEY',
  'MODEL_MAX_OUTPUT_TOKENS',
  'MODEL_TIMEOUT_MS',
  'CODEX_MODEL',
  'OPENAI_MODEL',
])
  delete process.env[key]
process.env.DISABLE_CODEX = '1'

afterEach(() => {
  globalThis.fetch = original
  delete process.env.OPENAI_API_KEY
  delete process.env.ANTHROPIC_API_KEY
  delete process.env.GEMINI_API_KEY
  delete process.env.COMPATIBLE_BASE_URL
})
const request = (provider: 'openai' | 'compatible' | 'anthropic' | 'gemini' | 'codex') => ({
  system: 'system',
  prompt: 'prompt',
  model: { provider },
})
test('requires configuration and rejects unsafe model IDs', async () => {
  await assert.rejects(complete(request('openai')), /Missing/)
  await assert.rejects(complete(request('compatible')), /Missing/)
  await assert.rejects(
    complete({ ...request('gemini'), model: { provider: 'gemini', model: '../bad?' } }),
    /Invalid model/,
  )
  await assert.rejects(complete(request('codex')), /Sign in/)
})
test('extracts provider text', async () => {
  process.env.OPENAI_API_KEY = 'secret'
  process.env.ANTHROPIC_API_KEY = 'secret'
  process.env.GEMINI_API_KEY = 'secret'
  process.env.COMPATIBLE_BASE_URL = 'http://localhost:11434/v1'
  for (const [provider, payload] of [
    [
      'openai',
      {
        output: [
          { type: 'reasoning' },
          { type: 'message', content: [{ type: 'output_text', text: 'ok' }] },
        ],
      },
    ],
    ['compatible', { choices: [{ message: { content: 'ok' } }] }],
    ['anthropic', { content: [{ type: 'text', text: 'ok' }] }],
    ['gemini', { candidates: [{ content: { parts: [{ text: 'ok' }] } }] }],
  ] as const) {
    globalThis.fetch = async () => new Response(JSON.stringify(payload))
    assert.equal(await complete(request(provider)), 'ok')
  }
})
test('redacts server errors and handles cancellation', async () => {
  process.env.OPENAI_API_KEY = 'secret'
  globalThis.fetch = async () => new Response('secret', { status: 401 })
  await assert.rejects(
    complete(request('openai')),
    (error) =>
      error instanceof Error && !error.message.includes('secret') && error.message.includes('401'),
  )
  const controller = new AbortController()
  controller.abort()
  globalThis.fetch = async (_url, init) => {
    if (init?.signal?.aborted) throw new Error('secret')
    return new Response()
  }
  await assert.rejects(
    complete({ ...request('openai'), signal: controller.signal }),
    /cancelled or timed out/,
  )
})
