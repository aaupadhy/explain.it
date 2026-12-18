import { randomUUID } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, rename, rm, rmdir } from 'node:fs/promises'
import { join } from 'node:path'
import { dataRoot, hasCode, json, save } from '../engine/files.ts'
import { BriefInput, LearnerDefaults, LearnerMemory } from '../shared/memory.ts'
import { Brief } from '../shared/schema.ts'
import { Conflict } from './library.ts'

const path = () => join(dataRoot(), 'learner-memory.json')
const empty = (): LearnerMemory => ({ version: null, defaults: {} })

// Studio, CLI and MCP can be separate processes sharing the same library.
export async function readMemory(): Promise<LearnerMemory> {
  const file = path()
  try {
    if (!(await lstat(file)).isFile()) throw Error('Expected a regular file.')
    const stored = LearnerMemory.parse(await json(file))
    if (!stored.version) throw Error('Missing version.')
    return stored
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return empty()
    throw new Error(
      'Cannot read learner-memory.json. Use --no-memory to skip it or run memory forget to clear it.',
    )
  }
}

// Publish a non-empty directory atomically. Only the owner (or a writer that
// verified its process exited) removes its unique marker, never another lock.
async function withLock(change: (file: string) => Promise<LearnerMemory>) {
  const file = path()
  const lock = file + '.lock'
  await mkdir(dataRoot(), { recursive: true, mode: 0o700 })
  const temp = await mkdtemp(lock + '-')
  const marker = process.pid + '-' + randomUUID()
  const busy = new Conflict('Another update is saving learning preferences. Reload and try again.')
  try {
    await mkdir(join(temp, marker), { mode: 0o700 })
    try {
      await rename(temp, lock)
    } catch (e) {
      if (!hasCode(e, 'ENOTEMPTY', 'EEXIST', 'EPERM')) throw e
      if (!(await lstat(lock)).isDirectory()) throw busy
      const owners = await readdir(lock)
      const pid = Number(owners[0]?.split('-')[0])
      if (owners.length !== 1 || !Number.isSafeInteger(pid) || pid <= 0) throw busy
      try {
        process.kill(pid, 0)
        throw busy
      } catch (error) {
        if (!hasCode(error, 'ESRCH')) throw busy
      }
      await rmdir(join(lock, owners[0])).catch(() => {
        throw busy
      })
      await rename(temp, lock).catch(() => {
        throw busy
      })
    }
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
  try {
    return await change(file)
  } finally {
    await rmdir(join(lock, marker))
    // A concurrent writer may already have replaced the now-empty directory.
    await rmdir(lock).catch((e) => {
      if (!hasCode(e, 'ENOENT', 'ENOTEMPTY', 'EEXIST')) throw e
    })
  }
}

// Explicit CLI recovery also works when a damaged file cannot be parsed.
// Studio and MCP deletes go through the normal version check below.
export const forgetMemory = () =>
  withLock(async (file) => {
    await rm(file, { force: true })
    return empty()
  })

export async function writeMemory(input: unknown): Promise<LearnerMemory> {
  const { defaults, version } = LearnerMemory.parse(input)
  return withLock(async (file) => {
    if ((await readMemory()).version !== version)
      throw new Conflict('Learning preferences changed on this device. Reload before saving.')
    for (const key of ['background', 'preferences'] as const) {
      const value = defaults[key]?.trim()
      if (value) defaults[key] = value
      else delete defaults[key]
    }
    if (!Object.values(defaults).some((value) => value !== undefined)) {
      await rm(file, { force: true })
      return empty()
    }
    const next = { version: randomUUID(), defaults }
    await save(file, next)
    return next
  })
}

export async function personalBrief(raw: unknown, useMemory = true): Promise<Brief> {
  const explicit = BriefInput.parse(raw)
  const fields = Object.keys(LearnerDefaults.shape) as (keyof LearnerDefaults)[]
  if (!useMemory || fields.every((key) => explicit[key] !== undefined)) return Brief.parse(explicit)
  const { defaults } = await readMemory()
  return Brief.parse({
    ...defaults,
    ...Object.fromEntries(Object.entries(explicit).filter(([, value]) => value !== undefined)),
  })
}
