import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { register } from 'node:module'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { localTiming } from '../engine/alignment.ts'
import { rate } from '../engine/ffmpeg.ts'

// Exercise the actual lazy model import in this test's isolated Node process.
// No weights or network access are needed.
test('a model load failure stays uncached and a transient inference failure recovers in the same take', async (t) => {
  const stub = [
    'let attempts = 0',
    'export const env = {}',
    'export const AutoTokenizer = {async from_pretrained() {',
    "if (++attempts === 1) throw Error('model unavailable')",
    "return {model:{vocab:['<pad>', '|', 'A']}} }}",
    'export const AutoProcessor = {async from_pretrained() {return x=>x}}',
    'export const AutoModelForCTC = {async from_pretrained() {',
    'let calls = 0',
    'return async () => { if (++calls !== 2) throw Error("inference failed");',
    'return {logits:{dims:[1,3,3],data:[1,0,0, 0,0,1, 1,0,0]}} } }}',
  ].join('\n')
  const url = (source: string) => 'data:text/javascript,' + encodeURIComponent(source)
  register(
    url(
      "export function resolve(name,ctx,next) { if (name === '@huggingface/transformers') return {shortCircuit:true,url:" +
        JSON.stringify(url(stub)) +
        '}; return next(name,ctx) }',
    ),
  )
  const before = process.env.EXPLAIN_ALIGNMENT
  const dir = await mkdtemp(join(tmpdir(), 'explain-timing-'))
  t.after(async () => {
    if (before === undefined) delete process.env.EXPLAIN_ALIGNMENT
    else process.env.EXPLAIN_ALIGNMENT = before
    await rm(dir, { recursive: true, force: true })
  })
  await writeFile(join(dir, 'sound.pcm'), Buffer.alloc(rate * 2))
  process.env.EXPLAIN_ALIGNMENT = 'off'
  assert.equal(await localTiming(dir, rate, 'A'), undefined)
  delete process.env.EXPLAIN_ALIGNMENT
  await assert.rejects(localTiming(dir, rate, 'A', AbortSignal.abort()), { name: 'AbortError' })
  await assert.rejects(localTiming(dir, rate, 'A'), {
    message: /Could not align words/,
    cause: new Error('model unavailable'),
  })
  assert.deepEqual(await readdir(dir), ['sound.pcm'])
  const expected = [{ text: 'A', start: 1 / 3, end: 2 / 3 }]
  assert.deepEqual(await localTiming(dir, rate, 'A'), expected)
  assert.deepEqual(await localTiming(dir, rate, 'A'), expected)
  const other = await mkdtemp(join(dir, 'other-'))
  await writeFile(join(other, 'sound.pcm'), Buffer.alloc(rate * 2))
  await assert.rejects(localTiming(other, rate, 'A'), { cause: new Error('inference failed') })
  assert.deepEqual(await readdir(other), ['sound.pcm'])
})
