import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { dataRoot, digest, hasCode } from '../engine/files.ts'
import { ready } from '../engine/ffmpeg.ts'
import { api } from './api.ts'
import { seed } from './library.ts'
import { loadCredentials } from './credentials.ts'
import { studioAddress } from './studio-address.ts'

const json = process.argv.includes('--json')
const dev = process.argv.includes('--dev')
if (existsSync('.env')) process.loadEnvFile('.env')

async function start() {
  const { port, url, library } = studioAddress()
  const samples = process.env.EXPLAIN_SAMPLE !== '0'
  const instance = digest(import.meta.url, dataRoot(), String(samples), String(dev))
  const studio = {
    url,
    library,
    ...(samples && { example: url + '#/watch/convex-optimization/proof?t=150' }),
  }
  function announce(reused: boolean, canRender: boolean) {
    const next = canRender
      ? 'Ask what the learner wants to learn and what they know. Follow skills/explain-it/SKILL.md.'
      : 'Playback is available. Install FFmpeg with libx264, AAC and ffprobe to render new lessons.'
    if (json) console.log(JSON.stringify({ status: 'ready', reused, studio, canRender, next }))
    else {
      console.log('explain.it ' + (reused ? 'is already running at ' : 'is ready at ') + library)
      if (studio.example) console.log('Try a pause in lesson two at ' + studio.example)
      if (!canRender) console.log(next)
    }
  }

  // A second agent may have already opened this checkout. Never send the
  // learner to an unrelated app or a different library on the same port.
  async function reuse() {
    try {
      const res = await fetch(url + 'healthz', {
        redirect: 'error',
        signal: AbortSignal.timeout(1500),
      })
      if (!res.ok || !res.headers.get('content-type')?.startsWith('application/json')) return false
      const current = await res.json()
      if (current.instance !== instance || typeof current.canRender !== 'boolean') return false
      announce(true, current.canRender)
      return true
    } catch {
      return false
    }
  }
  if (!dev && (await reuse())) return
  await loadCredentials()
  const app = api()
  if (samples) await seed()
  const canRender = await ready()
  app.get('/healthz', async (_req, res) => res.json({ instance, canRender: await ready() }))
  if (dev) {
    const vite = await import('vite')
    const server = await vite.createServer({ server: { middlewareMode: true, hmr: false } })
    app.use(server.middlewares)
  } else {
    const dir = fileURLToPath(new URL('../dist/', import.meta.url))
    if (process.argv.includes('--build')) {
      const { build } = await import('vite')
      await build({ logLevel: 'error' })
    }
    if (!existsSync(dir + 'index.html')) throw new Error('Run npm run build first.')
    app.use((_req, res, next) => {
      res.set(
        'Content-Security-Policy',
        "default-src 'self'; object-src 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; base-uri 'none'; form-action 'none'",
      )
      next()
    })
    app.use(express.static(dir))
  }

  const server = app.listen(port, '127.0.0.1')
  try {
    await once(server, 'listening')
  } catch (error) {
    if (!hasCode(error, 'EADDRINUSE')) throw error
    if (!dev && (await reuse())) return
    throw new Error(
      'Port ' + port + ' is in use. Set EXPLAIN_PORT to a free port for all studio and CLI commands.',
    )
  }
  announce(false, canRender)
}

try {
  await start()
} catch (error) {
  const problem = error instanceof Error ? error.message : 'Could not start the studio.'
  if (json) console.log(JSON.stringify({ status: 'blocked', problem }))
  else console.error(problem)
  process.exit(1)
}
