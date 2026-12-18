import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Course, visualAsset } from '../shared/schema.ts'
import { digest, json } from '../engine/files.ts'
import type { Edition } from '../shared/contracts.ts'
import { recoverReading } from './readings.ts'
import { restoreRecordings } from '../engine/recording.ts'
import { importAsset, maxBytes } from '../engine/assets.ts'

export async function hydrate(dir: string, signal?: AbortSignal) {
  const course = Course.parse(await json(join(dir, 'course.json')))
  const recordings = await restoreRecordings(course, dir)
  const media = new Set<string>()
  for (const l of course.lessons)
    for (const s of l.sections)
      for (const { visual, footage } of s.beats) {
        if (footage?.result) media.add(footage.result.asset)
        const asset = visualAsset(visual)
        if (asset) media.add(asset)
      }
  if (!media.size) return { title: course.title, assets: 0, ...(recordings ? { recordings } : {}) }
  const root = join(dir, 'assets')
  if (!(await lstat(root)).isDirectory())
    throw new Error('Expected the assets folder from the exported course.')
  for (const id of media) {
    signal?.throwIfAborted()
    const file = join(root, id)
    const stat = await lstat(file)
    if (!stat.isFile() || stat.size > maxBytes)
      throw new Error('The asset must be a regular file under 100 MiB.')
    const content = await readFile(file)
    if (digest('media-1', content) !== id)
      throw new Error('An asset has changed since export. Check ' + id)
    await importAsset(content, signal)
  }
  return { title: course.title, assets: media.size, ...(recordings ? { recordings } : {}) }
}

export async function withAudio(edition: Edition, signal?: AbortSignal): Promise<Edition> {
  const course = structuredClone(edition.course)
  for (const lesson of course.lessons) {
    const movie = edition.media[lesson.id]
    let ordinal = 0
    for (const section of lesson.sections)
      for (const [index, beat] of section.beats.entries()) {
        const cue = movie.cues[ordinal++]
        if (cue?.section !== section.id || cue.beat !== index)
          throw new Error('This movie does not match the course transcript.')
        await recoverReading(beat, course, { movie, cue }, signal)
      }
  }
  return { ...edition, course }
}
