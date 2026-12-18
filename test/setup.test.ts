import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { keys } from '../shared/tools.ts'
import { Course } from '../shared/schema.ts'

const run = promisify(execFile)
test('an external agent installs the skills, checks a private link, and builds in the learner project', async () => {
  const dir = await realpath(await mkdtemp(join(tmpdir(), 'explain agent ')))
  const launch = resolve('bin/explain-it.mjs')
  const room = join(dir, 'learning project')
  const noProviders = Object.fromEntries(keys.map((k) => [k, '']))
  const env = {
    ...process.env,
    ...noProviders,
    EXPLAIN_HOME: join(dir, 'data'),
    DISABLE_CODEX: '1',
    DISABLE_TREG_CLI: '1',
    EXPLAIN_PORT: '5317',
  }
  const cli = async (...args: string[]) =>
    (await run(process.execPath, [launch, ...args], { cwd: room, env })).stdout
  try {
    await mkdir(room)
    // A learner project must never override the harness's trusted configuration.
    await writeFile(join(room, '.env'), 'ELEVENLABS_API_KEY=learner-project-placeholder\n')
    await writeFile(join(room, 'voice.txt'), 'Explain this line.')
    const speech = [
      'narrate',
      'voice.txt',
      'test.wav',
      '--voice',
      'elevenlabs',
      '--accept-voice-charge',
    ]
    await assert.rejects(cli(...speech), /--max-characters/)
    await assert.rejects(cli(...speech, '--max-characters', '2'), /approved number/)
    await assert.rejects(cli(...speech, '--max-characters', '120'), /Connect elevenlabs/)
    const setup = [
      'setup',
      '--install',
      '--json',
      '--connect',
      'elevenlabs',
      '--client',
      'codex',
      '--project',
      '.',
    ]
    const first = JSON.parse(await cli(...setup))
    assert.equal(first.status, 'needs_connection')
    assert.equal(first.connections.length, 1)
    assert.equal(first.connections[0].connect, 'http://127.0.0.1:5317/#/connect/elevenlabs')
    assert.equal(first.connections[0].key, 'empty')
    assert.deepEqual(first.agent.mcpServers['explain-it'].args, [launch, 'mcp'])
    const skills = first.agent.installed as string[]
    assert.equal(skills.length, 2)
    assert.ok(skills.every((v) => v.startsWith(join(room, '.agents', 'skills'))))
    assert.deepEqual(JSON.parse(await cli(...setup)).agent.installed, skills)
    const path = skills[0]
    assert.ok((await readFile(path, 'utf8')).includes('setup --install --json'))
    await writeFile(path, 'do not replace me')
    await assert.rejects(cli(...setup), /left untouched/)
    assert.equal(await readFile(path, 'utf8'), 'do not replace me')
    if (process.platform !== 'win32') {
      await symlink(dir, join(room, '.cursor'))
      await assert.rejects(
        cli('setup', '--client', 'cursor', '--project', '.'),
        /ordinary skill directories/,
      )
    }
    const source = Course.parse(JSON.parse(await readFile('examples/levels/metric.json', 'utf8')))
    const { brief, title, summary, thread, teaching } = source
    const lessons = source.lessons.map(({ title, objective, sections, check }) => ({
      title,
      objective,
      check,
      sections: sections.map(({ title, beats }) => ({ title, beats })),
    }))
    const sources = [{ label: 'Convex Optimization', url: 'https://web.stanford.edu/~boyd/cvxbook/' }]
    await writeFile(join(room, 'brief.json'), JSON.stringify({ ...brief, sources }))
    await writeFile(
      join(room, 'response.json'),
      JSON.stringify({ title, summary, thread, teaching, lessons }),
    )
    assert.ok((await cli('prompt', 'brief.json')).includes(brief.topic))
    await cli('assemble', 'brief.json', 'draft.json', '--reply', 'response.json')
    const draft = Course.parse(JSON.parse(await readFile(join(room, 'draft.json'), 'utf8')))
    assert.equal(draft.lessons[0].id, 'l1')
    assert.equal(draft.voice.provider, 'kokoro')
    assert.equal(draft.brief.rigor, brief.rigor)
    assert.deepEqual(draft.sources, sources)
    assert.equal(JSON.parse(await cli('quote', 'draft.json')).narration.cloudCharacters, 0)
    await assert.rejects(
      cli('assemble', 'brief.json', 'draft.json', '--reply', 'response.json'),
      /already exists/,
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
