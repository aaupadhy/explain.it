import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { tmpdir } from 'node:os'
import { chooseTools } from '../server/director.ts'
import { productionRun } from '../server/checkpoints.ts'
import type { Writer } from '../server/writer.ts'
import { ModelTimeoutError } from '../server/models.ts'

const tools = [
  { name: 'keep_shot', description: 'Keep the supplied drawing', parameters: { type: 'object' } },
]
const batch = JSON.stringify({ calls: [{ name: 'keep_shot', arguments: {} }] })

test('an interrupted production revalidates saved direction, including tool schemas and frames', async (t) => {
  const home = await mkdtemp(join(tmpdir(), 'explain-direction-'))
  const env = process.env
  process.env = { ...env, EXPLAIN_HOME: home }
  t.after(async () => {
    process.env = env
    await rm(home, { recursive: true, force: true })
  })
  const received: string[] = []
  let validations = 0
  const writer: Writer = {
    model: { provider: 'openai' },
    request: async (input) => {
      assert.equal(input.functions?.[0].name, 'keep_shot')
      received.push(input.prompt)
      return received.length === 1 ? '{"calls":[]}' : batch
    },
  }
  const direct = (w: Writer, frame = 'A', description = tools[0].description) =>
    chooseTools(
      { ...w, images: [Buffer.from(frame)] },
      [{ ...tools[0], description }],
      'lesson',
      async (calls) => {
        if (!calls.length) throw Error('one choice required')
        assert.equal(calls[0].name, 'keep_shot')
        validations++
      },
    )
  await assert.rejects(
    productionRun(writer, 1, async (w) => {
      await direct(w)
      throw Error('later failure')
    }),
    /later failure/,
  )
  assert.equal(received.length, 2)
  assert.match(received[1], /one choice required/)
  await productionRun(writer, 1, async (w) => {
    await direct(w)
    assert.equal(received.length, 2)
    assert.equal(validations, 2)
    await direct(w, 'B')
    await direct(w, 'B', 'Keep only if static')
    assert.equal(received.length, 4)
  })
  await productionRun(writer, 1, async (w) => {
    await direct(w)
  })
  assert.equal(received.length, 5)
})

test(
  'a real CLI timeout retries the interrupted selection once, without a user restart',
  { skip: process.platform === 'win32' },
  async (t) => {
    const bin = await mkdtemp(join(tmpdir(), 'explain-fake-cli-'))
    const env = process.env
    process.env = {
      ...env,
      PATH: bin + delimiter + env.PATH,
      CODEX_HOME: bin,
      DISABLE_CODEX: '0',
      MODEL_TIMEOUT_MS: '1000',
    }
    t.after(async () => {
      process.env = env
      await rm(bin, { recursive: true, force: true })
    })
    const counter = join(bin, 'attempts')
    await writeFile(
      join(bin, 'codex'),
      [
        '#!/usr/bin/env node',
        "const fs=require('node:fs');const count=process.env.CODEX_HOME+'/attempts'",
        "if(process.argv[2]==='login'){console.log('ChatGPT');process.exit()}",
        "fs.appendFileSync(count,'x');fs.readFileSync(0)",
        'if(fs.statSync(count).size===1)setTimeout(()=>{},10000)',
        'else console.log(' + JSON.stringify(batch) + ')',
      ].join('\n'),
      { mode: 0o700 },
    )
    const messages: string[] = []
    await chooseTools(
      { model: { provider: 'codex' }, report: (m) => messages.push(m) },
      tools,
      'lesson',
      async (calls) => {
        assert.equal(calls.length, 1)
      },
    )
    assert.equal(await readFile(counter, 'utf8'), 'xx')
    assert.equal(messages.length, 1)
  },
)

test('timeouts stay bounded, user cancellation and API failures never retry a call', async () => {
  for (const [provider, cancel, limit] of [
    ['codex', false, 2],
    ['claude', false, 2],
    ['claude', true, 1],
    ['openai', false, 1],
  ] as const) {
    const c = new AbortController()
    let calls = 0
    await assert.rejects(
      chooseTools(
        {
          model: { provider },
          signal: c.signal,
          request: async () => {
            calls++
            if (cancel) c.abort()
            throw new ModelTimeoutError()
          },
        },
        tools,
        'lesson',
        async () => {},
      ),
    )
    assert.equal(calls, limit)
  }
})
