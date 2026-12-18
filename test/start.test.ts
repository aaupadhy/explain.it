import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createInterface } from 'node:readline'
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

test(
  'first agent run plays without FFmpeg and only reuses this checkout and library',
  { timeout: 60000 },
  async (t) => {
    const home = await realpath(await mkdtemp(join(tmpdir(), 'explain first run ')))
    const checkout = join(home, 'explain.it')
    await mkdir(checkout)
    const children = new Set<ReturnType<typeof spawn>>()
    const portProbe = createServer()
    t.after(async () => {
      portProbe.close()
      for (const child of children) {
        if (child.exitCode !== null || child.signalCode !== null) continue
        const closed = once(child, 'close')
        child.kill()
        await closed
      }
      await rm(home, { recursive: true, force: true })
    })
    // Build in a disposable checkout, without access to the developer's .env or dist.
    for (const file of ['package.json', 'bin', 'server', 'shared', 'web', 'vite.config.ts'])
      await cp(file, join(checkout, file), { recursive: true })
    for (const dir of ['node_modules', 'engine', 'examples'])
      await symlink(resolve(dir), join(checkout, dir), 'junction')
    portProbe.listen(0, '127.0.0.1')
    await once(portProbe, 'listening')
    const port = (portProbe.address() as AddressInfo).port
    const url = 'http://127.0.0.1:' + port + '/'
    await new Promise<void>((done) => portProbe.close(() => done()))
    async function run(library = 'library') {
      const child = spawn(
        process.execPath,
        [join(checkout, 'bin/explain-it.mjs'), 'studio', '--json'],
        {
          cwd: home,
          env: {
            HOME: home,
            PATH: home,
            SystemRoot: process.env.SystemRoot,
            EXPLAIN_PORT: String(port),
            EXPLAIN_HOME: join(home, library),
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      )
      children.add(child)
      let err = ''
      child.stderr.on('data', (data) => {
        err += data
      })
      const exited = once(child, 'exit')
      const lines = createInterface({ input: child.stdout })
      for await (const line of lines) return { report: JSON.parse(line), exited }
      throw new Error('Studio stopped without a readiness line. ' + err)
    }
    const { report } = await run()
    assert.equal(report.status, 'ready')
    assert.equal(report.reused, false)
    assert.equal(report.canRender, false)
    assert.equal(report.studio.library, url + '#/library')
    assert.equal(report.studio.example, url + '#/watch/convex-optimization/proof?t=150')
    assert.equal((await fetch(report.studio.library)).status, 200)
    const proof = await (await fetch(url + 'api/courses/convex-optimization')).json()
    const movie = proof.active.media.proof
    const first = await fetch(url + 'media/' + movie.id + '/video.mp4', {
      headers: { Range: 'bytes=0-127' },
    })
    assert.equal(first.status, 206)
    assert.equal((await first.arrayBuffer()).byteLength, 128)
    const repeat = await run()
    assert.equal(repeat.report.reused, true)
    assert.deepEqual(repeat.report.studio, report.studio)
    assert.equal((await repeat.exited)[0], 0)
    const other = await run('other')
    assert.equal(other.report.status, 'blocked')
    assert.match(other.report.problem, /EXPLAIN_PORT/)
    assert.equal((await other.exited)[0], 1)
    assert.equal((await fetch(url + 'healthz')).status, 200)
  },
)
