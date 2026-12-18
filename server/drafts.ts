import { join } from 'node:path'
import { readdir, rm } from 'node:fs/promises'
import { z } from 'zod'
import { AssetId, AnchorSchema, Course, Mode } from '../shared/schema.ts'
import { dataRoot, digest, hasCode, json, save } from '../engine/files.ts'
import { readCourse } from './library.ts'
import type { DraftEntry, DraftSummary } from '../shared/contracts.ts'

export const DraftTarget = z.strictObject({
  id: z.string().max(64),
  base: z.string().uuid(),
  anchor: AnchorSchema,
  mode: Mode,
  label: z.string().min(1).max(160),
})
const input = z.strictObject({ course: Course, target: DraftTarget.optional() })
const folder = () => join(dataRoot(), 'drafts')
const file = (id: string) => join(folder(), AssetId.parse(id) + '.json')

export async function keepDraft(value: unknown) {
  const draft = input.parse(value)
  if (draft.target) await readCourse(draft.target.id, draft.target.base)
  const id = digest('draft', JSON.stringify(draft))
  await save(file(id), { ...draft, id, created: new Date().toISOString() })
  return { id }
}
export function readDraft(id: string) {
  return json<DraftEntry>(file(id))
}
export async function listDrafts() {
  const names = await readdir(folder()).catch((e) => {
    if (hasCode(e, 'ENOENT')) return []
    throw e
  })
  const cards: DraftSummary[] = []
  for (const name of names.filter((n) => n.endsWith('.json'))) {
    try {
      const { id, course, target, created } = await readDraft(name.slice(0, -5))
      cards.push({
        id,
        created,
        title: course.title,
        lessons: course.lessons.length,
        label: target?.label,
      })
    } catch (error) {
      if (!hasCode(error, 'ENOENT')) throw error
    }
  }
  return cards.sort((a, b) => b.created.localeCompare(a.created))
}
export async function discardDraft(id: string) {
  await rm(file(id), { force: true })
}
