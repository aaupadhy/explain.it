import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { dataRoot, digest, hasCode, json, save } from '../engine/files.ts'
import { selectedModel } from './models.ts'
import type { Writer } from './teacher.ts'

// Only completed, validated steps go into the journal. Do not cache raw failed
// completions. A retry can then replace the failed step without re-buying earlier ones.
export type Checkpoints = {
  read: (key: string) => Promise<unknown>
  write: (key: string, value: unknown) => Promise<void>
}
export async function productionRun<T>(
  w: Writer,
  identity: unknown,
  build: (writer: Writer) => Promise<T>,
) {
  const key = digest(
    'production-2',
    JSON.stringify([
      identity,
      selectedModel(w.model),
      w.model,
      w.reviewer,
      w.reviewer && selectedModel(w.reviewer),
    ]),
  )
  const root = join(dataRoot(), 'work', key)
  const checkpoints: Checkpoints = {
    async read(step) {
      try {
        return await json(join(root, step + '.json'))
      } catch (e) {
        if (!hasCode(e, 'ENOENT')) throw e
      }
    },
    async write(step, value) {
      await save(join(root, step + '.json'), value)
    },
  }
  const output = await build({ ...w, checkpoints })
  await rm(root, { recursive: true, force: true }).catch(() => {})
  return output
}
