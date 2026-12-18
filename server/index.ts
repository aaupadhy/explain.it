import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { api } from './api.ts'
import { seed } from './library.ts'

import { loadCredentials } from './credentials.ts'
if (existsSync('.env')) process.loadEnvFile('.env')
await loadCredentials()
const port = Number(process.env.EXPLAIN_PORT || 4317)
const app = api()
if (process.env.EXPLAIN_SAMPLE !== '0') await seed()
if (process.argv.includes('--dev')) {
  const vite = await import('vite')
  const server = await vite.createServer({ server: { middlewareMode: true, hmr: false } })
  app.use(server.middlewares)
} else {
  const dir = fileURLToPath(new URL('../dist/', import.meta.url))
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
app.listen(port, '127.0.0.1', () => console.log('explain.it is ready at http://127.0.0.1:' + port))
