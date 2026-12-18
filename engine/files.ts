import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { homedir } from 'node:os'

export function dataRoot() {
  return resolve(process.env.EXPLAIN_HOME || join(homedir(), '.local', 'share', 'explain-it'))
}
export function digest(...parts: (string | Uint8Array)[]) {
  const h = createHash('sha256')
  for (const part of parts) {
    h.update(String(Buffer.byteLength(part)) + ':')
    h.update(part)
  }
  return h.digest('hex')
}
export async function json<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, 'utf8')) as T
}
export function hasCode(error: unknown, ...codes: string[]) {
  return error instanceof Error && 'code' in error && codes.includes(String(error.code))
}
export async function atomic(file: string, contents: string | Uint8Array) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  const tmp = file + '.' + randomUUID() + '.part'
  try {
    await writeFile(tmp, contents, { mode: 0o600 })
    await rename(tmp, file)
  } finally {
    await rm(tmp, { force: true })
  }
}
export async function save(file: string, data: unknown) {
  return atomic(file, JSON.stringify(data, null, 2) + '\n')
}
export async function cached<T>(folder: string, produce: (dir: string) => Promise<T>): Promise<T> {
  const meta = join(folder, 'meta.json')
  try {
    return await json<T>(meta)
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error
  }
  await mkdir(dirname(folder), { recursive: true, mode: 0o700 })
  const tmp = await mkdtemp(folder + '.work-')
  try {
    const result = await produce(tmp)
    await save(join(tmp, 'meta.json'), result)
    try {
      await rename(tmp, folder)
    } catch (error) {
      if (hasCode(error, 'EEXIST', 'ENOTEMPTY')) return await json<T>(meta)
      throw error
    }
    return result
  } finally {
    await rm(tmp, { force: true, recursive: true })
  }
}
