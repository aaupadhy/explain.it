#!/usr/bin/env node
// This file intentionally uses only Node built-ins until dependency setup succeeds.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
const command = args[0] ?? 'setup'
const setup = command === 'setup'
const install = command === 'studio' || (setup && args.includes('--install'))
const asJson = args.includes('--json')
const problem = (what, action) => {
  if (asJson) console.log(JSON.stringify({ status: 'blocked', problem: what, next: action }))
  else console.error(what + '\n' + action)
  process.exit(1)
}
const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 14))
  problem(
    'Node 22.14 or newer is required.',
    'Install a supported Node.js LTS from https://nodejs.org/ and rerun setup.',
  )
const invocation = process.cwd()
if (process.env.EXPLAIN_HOME) process.env.EXPLAIN_HOME = resolve(process.env.EXPLAIN_HOME)
process.chdir(root)
const installed = () =>
  ['tsx', 'express', '@napi-rs/canvas', 'vite', '@modelcontextprotocol/server'].every((name) =>
    existsSync('node_modules/' + name + '/package.json'),
  )
if (!installed() && install) {
  if (existsSync('node_modules'))
    problem(
      'There is a partial install.',
      'Inspect this checkout and run npm ci from its root to rebuild node_modules.',
    )
  if (!asJson) console.error('Installing the locked dependencies for explain.it…')
  const result = spawnSync(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['ci', '--no-audit', '--no-fund', '--loglevel=error'],
    {
      stdio: ['ignore', 2, 2],
      shell: process.platform === 'win32',
    },
  )
  if (result.status !== 0)
    problem(
      'Dependency installation failed.',
      'Check the npm output on stderr. Fix the installation and rerun setup.',
    )
}
if (!installed())
  problem(
    'This checkout needs its locked dependencies.',
    'node bin/explain-it.mjs setup --install --json',
  )
await import('tsx/esm')
process.argv = [
  ...process.argv.slice(0, 2),
  ...(command === 'mcp' || command === 'studio'
    ? args.slice(1)
    : setup
      ? [command, ...args.slice(1).filter((a) => a !== '--install')]
      : args),
]
if (command === 'mcp') await import('../server/mcp.ts')
else if (command === 'studio') {
  process.argv.push('--build')
  await import('../server/index.ts')
} else {
  // Agent projects can invoke this launcher by absolute path. Resolve the
  // learner's files from their project, never inside the tool's checkout.
  process.chdir(invocation)
  await import('../server/cli.ts')
}
