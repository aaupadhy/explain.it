import { join } from 'node:path'
import { z } from 'zod'
import { Key, keys, type KeyStatus } from '../shared/tools.ts'
import { dataRoot, hasCode, json, save } from '../engine/files.ts'

const token = z
  .string()
  .trim()
  .min(5)
  .max(4096)
  .regex(/^[\x21-\x7E]+$/)
const Stored = z.partialRecord(Key, token)
export const KeyUpdate = z.strictObject({ key: Key, value: token.nullable() })
const file = () => join(dataRoot(), 'credentials.json')
const env = new Set<Key>()
let local: z.infer<typeof Stored> = {}
let loaded = false
async function readLocal() {
  try {
    local = Stored.parse(await json(file()))
  } catch (error) {
    if (!hasCode(error, 'ENOENT'))
      throw new Error('Check the format of credentials.json in the studio data directory.')
    local = {}
  }
  for (const key of keys) {
    if (env.has(key)) continue
    if (local[key]) process.env[key] = local[key]
    else delete process.env[key]
  }
}
export async function loadCredentials() {
  if (loaded) return
  for (const key of keys) if (process.env[key]) env.add(key)
  await readLocal()
  loaded = true
}
export function refreshCredentials() {
  const job = pending.then(() => (loaded ? readLocal() : loadCredentials()))
  pending = job.catch(() => {})
  return job
}
export function keyStatus() {
  return Object.fromEntries(
    keys.map((k) => [k, env.has(k) ? 'environment' : local[k] ? 'local' : 'empty']),
  ) as KeyStatus
}
let pending = Promise.resolve()
export function changeKey(update: unknown) {
  const parsed = KeyUpdate.safeParse(update)
  if (!parsed.success) throw new Error('Enter a valid key without spaces or line breaks.')
  const { key, value } = parsed.data
  const result = pending.then(async () => {
    await (loaded ? readLocal() : loadCredentials())
    if (env.has(key) && value)
      throw new Error(
        'This key is configured in the environment. Remove that setting before overriding it here.',
      )
    const next = { ...local }
    if (value) next[key] = value
    else delete next[key]
    await save(file(), next)
    local = next
    if (!env.has(key)) {
      if (value) process.env[key] = value
      else delete process.env[key]
    }
  })
  pending = result.catch(() => {})
  return result
}
