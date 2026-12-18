import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

test('CLI and MCP share versioned learner defaults', async () => {
  const home = await mkdtemp(join(tmpdir(), 'explain-memory-agent-'))
  const env = { ...process.env, EXPLAIN_HOME: home }
  const cli = (...args: string[]) =>
    JSON.parse(
      execFileSync(process.execPath, ['bin/explain-it.mjs', ...args], {
        env,
        encoding: 'utf8',
      }),
    )
  const client = new Client({ name: 'test', version: '1' })
  try {
    const patch = join(home, 'patch.json')
    await writeFile(patch, JSON.stringify({ background: 'A sailor' }))
    const receipt = cli('memory', 'set', patch)
    assert.deepEqual(receipt.fields, ['background'])
    assert.doesNotMatch(JSON.stringify(receipt), /A sailor/)
    await writeFile(patch, JSON.stringify({ minutes: 4 }))
    assert.deepEqual(cli('memory', 'set', patch).fields, ['background', 'minutes'])
    assert.deepEqual(cli('memory', 'unset', 'minutes').fields, ['background'])
    assert.equal(cli('memory', 'show').defaults.background, 'A sailor')
    const brief = join(home, 'brief.json')
    await writeFile(brief, JSON.stringify({ topic: 'Sailing' }))
    const prompt = (...args: string[]) =>
      execFileSync(process.execPath, ['bin/explain-it.mjs', 'lesson-plan', brief, ...args], {
        env,
        encoding: 'utf8',
      })
    assert.match(prompt(), /A sailor/)
    assert.doesNotMatch(prompt('--no-memory'), /A sailor/)
    await writeFile(brief, JSON.stringify({ topic: 'Sailing', background: '' }))
    assert.doesNotMatch(prompt(), /A sailor/)
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ['--import', 'tsx', 'server/mcp.ts'],
        env: env as Record<string, string>,
      }),
    )
    const plan = async (brief: object, useMemory?: boolean) =>
      client.callTool({
        name: 'lesson_plan',
        arguments: { brief, ...(useMemory === undefined ? {} : { useMemory }) },
      })
    assert.match(JSON.stringify(await plan({ topic: 'Sailing' })), /A sailor/)
    assert.doesNotMatch(JSON.stringify(await plan({ topic: 'Sailing' }, false)), /A sailor/)
    assert.doesNotMatch(JSON.stringify(await plan({ topic: 'Sailing', background: '' })), /A sailor/)
    const read = await client.callTool({ name: 'read_learner_memory', arguments: {} })
    const current = JSON.parse((read.content as any[])[0].text)
    assert.equal(current.defaults.background, 'A sailor')
    const updated = await client.callTool({
      name: 'update_learner_memory',
      arguments: { version: current.version, defaults: {} },
    })
    assert.equal(updated.isError, undefined)
    assert.deepEqual(cli('memory', 'show').defaults, {})
    const stale = await client.callTool({
      name: 'update_learner_memory',
      arguments: { version: current.version, defaults: {} },
    })
    assert.equal(stale.isError, true)
    await writeFile(join(home, 'learner-memory.json'), 'damaged file')
    assert.deepEqual(cli('memory', 'forget').fields, [])
    assert.equal(cli('memory', 'show').version, null)
  } finally {
    await client.close()
    await rm(home, { recursive: true, force: true })
  }
})
