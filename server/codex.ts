import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
const exec = promisify(execFile)
const cliEnv = () => {
  const { PATH, HOME, USERPROFILE, SystemRoot, CODEX_HOME, LANG, TMPDIR } = process.env
  return { PATH, HOME, USERPROFILE, SystemRoot, CODEX_HOME, LANG, TMPDIR }
}

export async function codexReady() {
  if (process.env.DISABLE_CODEX === '1') return false
  try {
    const status = await exec('codex', ['login', 'status'], { timeout: 5000, env: cliEnv() })
    return (status.stdout + status.stderr).includes('ChatGPT')
  } catch {
    return false
  }
}

export function cliArgs(model?: string, files: string[] = []) {
  const disable = ['shell_tool', 'view_image', 'plugins', 'apps', 'memories', 'multi_agent', 'hooks']
  return [
    '-a',
    'never',
    'exec',
    '--ephemeral',
    '--ignore-user-config',
    '--skip-git-repo-check',
    '--sandbox',
    'read-only',
    ...disable.flatMap((feature) => ['--disable', feature]),
    '-c',
    'web_search="disabled"',
    '-c',
    'project_doc_max_bytes=0',
    ...(model ? ['--model', model] : []),
    ...files.flatMap((file) => ['--image', file]),
    '-',
  ]
}

export async function runCodex(
  system: string,
  prompt: string,
  model: string | undefined,
  signal: AbortSignal,
  images: Buffer[] = [],
) {
  if (!(await codexReady()))
    throw new Error('Sign in to the Codex CLI with ChatGPT, or choose a different model.')
  const dir = await mkdtemp(join(tmpdir(), 'explain-it-writer-'))
  try {
    signal.throwIfAborted()
    const files = await Promise.all(
      images.map(async (image, index) => {
        const file = join(dir, 'frame-' + index + '.jpg')
        await writeFile(file, image, { mode: 0o600 })
        return file
      }),
    )
    const result = exec('codex', cliArgs(model, files), {
      cwd: dir,
      env: cliEnv(),
      signal,
      maxBuffer: 4 * 1024 * 1024,
      killSignal: 'SIGTERM',
    })
    result.child.stdin?.on('error', () => undefined)
    result.child.stdin?.end(system + '\n\n' + prompt)
    const { stdout } = await result
    if (!stdout.trim()) throw new Error('No response')
    return stdout.trim()
  } catch {
    if (signal.aborted) throw new Error('Codex request cancelled or timed out.')
    throw new Error(
      'Codex could not finish. Check your CLI version, model access and ChatGPT usage limit.',
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
