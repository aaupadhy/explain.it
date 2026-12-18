import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { z } from 'zod'

const exec = promisify(execFile)
const settings = [
  '--setting-sources',
  'project',
  '--settings',
  JSON.stringify({ disableAllHooks: true, forceLoginMethod: 'claudeai' }),
]
const scratch = () => mkdtemp(join(tmpdir(), 'explain-it-claude-'))
// Use the CLI's own subscription sign-in. Do not forward API keys, auth
// overrides, provider switches, project secrets or a custom proxy.
function cliEnv() {
  const {
    PATH,
    HOME,
    USERPROFILE,
    SystemRoot,
    USER,
    LANG,
    TMPDIR,
    TMP,
    TEMP,
    PATHEXT,
    APPDATA,
    LOCALAPPDATA,
    CLAUDE_CODE_GIT_BASH_PATH,
  } = process.env
  return {
    PATH,
    HOME,
    USERPROFILE,
    SystemRoot,
    USER,
    LANG,
    TMPDIR,
    TMP,
    TEMP,
    PATHEXT,
    APPDATA,
    LOCALAPPDATA,
    CLAUDE_CODE_GIT_BASH_PATH,
    DISABLE_AUTOUPDATER: '1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  }
}
const login = z.object({
  loggedIn: z.literal(true),
  authMethod: z.literal('claude.ai'),
  apiProvider: z.literal('firstParty'),
  forcedLoginMethod: z.literal('claudeai'),
  apiKeySource: z.literal('none').optional(),
  subscriptionType: z.string().trim().min(1),
})
async function subscribed(cwd: string, signal?: AbortSignal) {
  if (process.env.DISABLE_CLAUDE === '1') return false
  try {
    const { stdout } = await exec('claude', [...settings, 'auth', 'status', '--json'], {
      cwd,
      env: cliEnv(),
      timeout: 5500,
      maxBuffer: 65536,
      killSignal: 'SIGKILL',
      signal,
    })
    return login.safeParse(JSON.parse(stdout)).success
  } catch {
    return false
  }
}

export async function claudeReady() {
  if (process.env.DISABLE_CLAUDE === '1') return false
  const cwd = await scratch()
  try {
    return await subscribed(cwd)
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 3 })
  }
}

const init = z.object({
  type: z.literal('system'),
  subtype: z.literal('init'),
  apiKeySource: z.literal('none'),
  tools: z.array(z.unknown()).length(0),
  mcp_servers: z.array(z.unknown()).length(0),
})
const done = z.object({
  type: z.literal('result'),
  subtype: z.literal('success'),
  is_error: z.literal(false),
  num_turns: z.literal(1),
  result: z.string().trim().min(1),
})
export function readClaudeResult(stdout: string) {
  const events = stdout
    .trim()
    .split('\n')
    .map((row) => JSON.parse(row) as unknown)
  if (!events.some((e) => init.safeParse(e).success)) throw new Error('Unexpected Claude session')
  return done.parse(events.at(-1)).result
}

export async function runClaude(
  system: string,
  prompt: string,
  model: string,
  signal: AbortSignal,
  images: Buffer[] = [],
) {
  signal.throwIfAborted()
  if (
    images.some((b) => b.length > 3750000 || b[0] !== 255 || b[1] !== 216) ||
    images.reduce((n, b) => n + b.length, 0) > 18 * 1024 * 1024
  )
    throw Error('Provide JPEG frames under 3.75 MB each and 18 MiB in total.')
  const cwd = await scratch()
  try {
    if (!(await subscribed(cwd, signal))) {
      signal.throwIfAborted()
      throw Error('Sign in to Claude Code with your Claude plan or choose another teacher.')
    }
    // Keep both the learner's private context and long tool schemas out of argv.
    const instructions = join(cwd, 'system.txt')
    await writeFile(instructions, system, { mode: 0o600, flag: 'wx' })
    const args = [
      ...settings,
      '-p',
      '--verbose',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--no-session-persistence',
      '--no-chrome',
      '--disable-slash-commands',
      '--permission-mode',
      'dontAsk',
      '--strict-mcp-config',
      '--tools',
      '',
      '--model=' + model,
      '--system-prompt-file',
      instructions,
    ]
    const content = [
      ...images.map((image) => ({
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: image.toString('base64') },
      })),
      { type: 'text', text: prompt },
    ]
    try {
      const result = exec('claude', args, {
        cwd,
        env: cliEnv(),
        signal,
        maxBuffer: 8 * 1024 * 1024,
        killSignal: 'SIGKILL',
      })
      result.child.stdin?.on('error', () => undefined)
      result.child.stdin?.end(
        JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n',
      )
      return readClaudeResult((await result).stdout)
    } catch {
      if (signal.aborted) throw Error('Claude Code cancelled or timed out.')
      throw Error(
        'Claude Code could not complete a tool-free request. Check the CLI version, sign-in, model access and plan usage.',
      )
    }
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 3 })
  }
}
