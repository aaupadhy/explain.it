import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  root: 'web',
  publicDir: false,
  server: {
    host: '127.0.0.1',
    fs: { strict: true, allow: ['web', 'shared', 'node_modules'].map((p) => resolve(p)) },
  },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
})
