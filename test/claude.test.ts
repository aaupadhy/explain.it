import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, delimiter } from 'node:path'
import { claudeReady, readClaudeResult } from '../server/claude.ts'
import { complete } from '../server/models.ts'

const session = { type: 'system', subtype: 'init', apiKeySource: 'none', tools: [], mcp_servers: [] }
const response = { type: 'result', subtype: 'success', num_turns: 1, is_error: false, result: 'result' }
const output = (init: object, last: object) => [init, last].map((x) => JSON.stringify(x)).join('\n')
test('subscription sessions reject unexpected tools, keys and extra turns', () => {
  assert.equal(readClaudeResult(output(session, response)), 'result')
  for (const change of [
    { apiKeySource: 'user' },
    { tools: ['Bash'] },
    { mcp_servers: [{ name: 'any' }] },
  ])
    assert.throws(() => readClaudeResult(output({ ...session, ...change }, response)))
  for (const change of [{ num_turns: 3 }, { is_error: true }, { result: '' }, { subtype: 'error' }])
    assert.throws(() => readClaudeResult(output(session, { ...response, ...change })))
})

test(
  'the Claude CLI adapter checks plan sign-in and sends only an isolated prompt and JPEG',
  { skip: process.platform === 'win32' },
  async (t) => {
    const old = { ...process.env }
    const dir = await mkdtemp(join(tmpdir(), 'teacher-cli-'))
    t.after(async () => {
      process.env = old
      await rm(dir, { recursive: true, force: true })
    })
    process.env.PATH = dir + delimiter + process.env.PATH
    process.env.ANTHROPIC_API_KEY = 'test-secret'
    process.env.CLAUDE_CODE_OAUTH_TOKEN = 'test-secret'
    process.env.ELEVENLABS_API_KEY = 'test-secret'
    process.env.ANTHROPIC_BASE_URL = 'http://invalid.invalid'
    delete process.env.DISABLE_CLAUDE
    const cli = join(dir, 'claude')
    const install = async (auth: string) =>
      writeFile(
        cli,
        [
          '#!/usr/bin/env node',
          "const {readFileSync,readdirSync,statSync}=require('node:fs'),args=process.argv.slice(2)",
          "if(Object.keys(process.env).some(k=>k.startsWith('ANTHROPIC')||k.endsWith('TOKEN')||k==='ELEVENLABS_API_KEY')||readdirSync('.').some(f=>f!=='system.txt'))process.exit(4)",
          "if(!args.includes('--setting-sources')||args[args.indexOf('--setting-sources')+1]!=='project')process.exit(5)",
          "const policy=JSON.parse(args[args.indexOf('--settings')+1]);if(policy.disableAllHooks!==true||policy.forceLoginMethod!=='claudeai')process.exit(5)",
          "if(args.includes('auth')){console.log(JSON.stringify({loggedIn:true,authMethod:'" +
            auth +
            "',subscriptionType:'max',apiProvider:'firstParty',forcedLoginMethod:'claudeai'}));process.exit()}",
          "for(const flag of ['--strict-mcp-config','--disable-slash-commands','--no-chrome','--tools','--no-session-persistence','--model=test-model'])if(!args.includes(flag))process.exit(6)",
          "if(args[args.indexOf('--tools')+1]!==''||args[args.indexOf('--permission-mode')+1]!=='dontAsk')process.exit(7)",
          "const file=args[args.indexOf('--system-prompt-file')+1];if(!file||statSync(file).mode&0o077||readFileSync(file,'utf8')!=='Explain'.repeat(30000)||args.some(arg=>arg.includes('Explain')))process.exit(8)",
          "const [image,prompt]=JSON.parse(readFileSync(0,'utf8')).message.content",
          "if(image.source.media_type!=='image/jpeg'||prompt.text!=='The learner question')process.exit(9)",
          'console.log(' + JSON.stringify(output(session, response)) + ')',
        ].join('\n'),
        { mode: 0o700 },
      )
    await install('api_key')
    assert.equal(await claudeReady(), false)
    const request = {
      model: { provider: 'claude' as const, model: 'test-model' },
      system: 'Explain'.repeat(30000),
      prompt: 'The learner question',
      images: [Buffer.from([255, 216, 255, 217])],
    }
    await assert.rejects(complete(request), /Claude plan/)
    await install('claude.ai')
    assert.equal(await claudeReady(), true)
    assert.equal(await complete(request), 'result')
    await assert.rejects(complete({ ...request, images: [Buffer.from('invalid')] }), /JPEG/)
    process.env.DISABLE_CLAUDE = '1'
    assert.equal(await claudeReady(), false)
    await assert.rejects(complete(request), /Claude plan/)
  },
)
