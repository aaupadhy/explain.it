import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { api } from '../server/api.ts'
import { forgetMemory, personalBrief, readMemory, writeMemory } from '../server/memory.ts'
import { Brief, defaultVoice } from '../shared/schema.ts'

async function isolated(run: (file: string) => Promise<void>) {
  const home = await mkdtemp(join(tmpdir(), 'explain-memory-'))
  const previous = process.env.EXPLAIN_HOME
  try {
    process.env.EXPLAIN_HOME = home
    await run(join(home, 'learner-memory.json'))
  } finally {
    if (previous === undefined) delete process.env.EXPLAIN_HOME
    else process.env.EXPLAIN_HOME = previous
    await rm(home, { recursive: true, force: true })
  }
}

const defaults = {
  background: 'I know fractions.',
  preferences: 'Show the measurements first.',
  rigor: 'technical',
  lessonCount: 1,
  minutes: 5,
}
const topic = 'Why do shadows move?'

test('saved defaults enter a fresh studio plan, explicit edits win and a plan never silently changes audience', () =>
  isolated(async (file) => {
    const app = api().listen(0, '127.0.0.1')
    await once(app, 'listening')
    const root = 'http://127.0.0.1:' + (app.address() as AddressInfo).port + '/api/'
    const post = (route: string, body: unknown) =>
      fetch(root + route, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-explain-studio': '1' },
        body: JSON.stringify(body),
      })
    const plan = (brief: object, useMemory?: boolean, extra = {}) =>
      post('handoff', {
        stage: 'plan',
        settings: { brief, useMemory, voice: defaultVoice, palette: 'midnight' },
        ...extra,
      })
    const readBrief = async (brief: object, useMemory?: boolean) => {
      const response = await plan(brief, useMemory)
      const body = await response.json()
      assert.equal(response.status, 200, body.error)
      return JSON.parse(body.prompt.split('\n').at(-1)).brief
    }
    try {
      const initial = await fetch(root + 'memory')
      assert.equal(initial.headers.get('cache-control'), 'no-store')
      assert.deepEqual(await initial.json(), { version: null, defaults: {} })
      await assert.rejects(lstat(file), { code: 'ENOENT' })
      assert.equal(
        (await fetch(root + 'memory', { headers: { origin: 'https://untrusted.invalid' } })).status,
        403,
      )
      assert.equal((await fetch(root + 'memory', { method: 'POST' })).status, 403)
      for (const field of ['apiKey', 'topic', 'notes', 'history', 'question', 'goal']) {
        assert.equal(
          (await post('memory', { version: null, defaults: { [field]: 'keep out' } })).status,
          400,
        )
      }
      assert.equal((await post('memory', { version: null, defaults: { minutes: 13 } })).status, 400)
      const stored = await (await post('memory', { version: null, defaults })).json()
      assert.deepEqual(stored.defaults, defaults)
      if (process.platform !== 'win32') assert.equal((await lstat(file)).mode & 0o777, 0o600)
      assert.deepEqual(await readBrief({ topic }), Brief.parse({ topic, ...defaults }))
      assert.deepEqual(await readBrief({ topic }, false), Brief.parse({ topic }))
      assert.deepEqual(
        await readBrief({ topic, background: '', rigor: 'balanced', minutes: 3 }),
        Brief.parse({ topic, ...defaults, background: '', rigor: 'balanced', minutes: 3 }),
      )
      assert.deepEqual(await readMemory(), stored)
      const raw = JSON.stringify({
        lessons: [
          {
            title: 'A moving shadow',
            objective: 'Predict where the shadow falls.',
            question: 'Which way does the shadow shift?',
            startingAssumption: 'The light moves.',
            experiment: 'Slide the torch to the right.',
            inferenceSteps: ['Trace a ray past the post.'],
            transfer: 'Predict what happens when the torch moves left.',
            technicalAssumptions: 'Straight rays.',
          },
        ],
      })
      const prepared = await (await plan({ topic }, true, { raw })).json()
      assert.ok(prepared.plan, prepared.error)
      const update = await (
        await post('memory', { version: stored.version, defaults: { rigor: 'intuitive' } })
      ).json()
      assert.notEqual(stored.version, update.version)
      const mismatch = await plan({ topic }, true, { stage: 'course', plan: prepared.plan })
      assert.equal(mismatch.status, 400)
      assert.match((await mismatch.json()).error, /does not match/)
      assert.equal((await post('memory', { version: stored.version, defaults: {} })).status, 409)
      assert.deepEqual(await readMemory(), update)
      assert.equal((await post('memory', { version: update.version, defaults: {} })).status, 200)
      await assert.rejects(lstat(file), { code: 'ENOENT' })
      assert.deepEqual(await readBrief({ topic }), Brief.parse({ topic }))
    } finally {
      app.close()
    }
  }))

test('simultaneous writers cannot overwrite one another and a crashed owner does not permanently lock memory', () =>
  isolated(async (file) => {
    await mkdir(join(file + '.lock', '2147483647-dead-owner'), { recursive: true })
    const first = await writeMemory({ version: null, defaults })
    const results = await Promise.allSettled(
      [2, 4, 6].map((minutes) => writeMemory({ version: first.version, defaults: { minutes } })),
    )
    const successes = results.filter((r) => r.status === 'fulfilled')
    assert.equal(successes.length, 1)
    assert.deepEqual(await readMemory(), successes[0].value)
  }))

test('a damaged file cannot leak data or stop bypass, fully specified briefs and explicit forget', () =>
  isolated(async (file) => {
    await writeFile(file, 'private and malformed')
    await assert.rejects(
      readMemory(),
      (e: Error) => !e.message.includes('private') && e.message.includes('memory forget'),
    )
    await assert.rejects(personalBrief({ topic }))
    assert.deepEqual(await personalBrief({ topic }, false), Brief.parse({ topic }))
    assert.deepEqual(await personalBrief(Brief.parse({ topic })), Brief.parse({ topic }))
    await forgetMemory()
    assert.deepEqual(await readMemory(), { version: null, defaults: {} })
    if (process.platform === 'win32') return
    const target = file + '.unrelated'
    await writeFile(target, 'other file')
    await symlink(target, file)
    await assert.rejects(readMemory())
    await forgetMemory()
    assert.equal(await readFile(target, 'utf8'), 'other file')
  }))
