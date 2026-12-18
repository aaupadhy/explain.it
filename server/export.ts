import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import { Zip, ZipPassThrough } from 'fflate'
import { movieRoot } from '../engine/render.ts'
import { recordingIds, recordingPath } from '../engine/recording.ts'
import { visualAsset } from '../shared/schema.ts'
import { assetSource } from '../engine/assets.ts'
import { courseCredits } from '../shared/catalog.ts'
import type { Edition } from '../shared/contracts.ts'

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const seq = (n: number) => 'lesson-' + String(n + 1).padStart(2, '0')
function page({ course }: Edition) {
  const html = course.lessons
    .map((l, i) => {
      const path = seq(i)
      return (
        '<article id="' +
        path +
        '"><h2>' +
        String(i + 1) +
        '. ' +
        escape(l.title) +
        '</h2><p>' +
        escape(l.objective) +
        '</p><video controls playsinline preload="metadata" poster="' +
        path +
        '.jpg" src="' +
        path +
        '.mp4"><track kind="captions" label="Transcript" src="' +
        path +
        '.vtt"></video><p><a href="' +
        path +
        '.md">Read transcript</a></p><details><summary>' +
        escape(l.check.question) +
        '</summary><p>' +
        escape(l.check.answer) +
        '</p></details></article>'
      )
    })
    .join('\n')
  const references = course.sources
    .map((s) => '<li><a href="' + escape(s.url) + '">' + escape(s.label) + '</a></li>')
    .join('')
  const attribution = courseCredits(course)
    .map((m) => '<p>' + escape(m) + '</p>')
    .join('')
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    escape(course.title) +
    '</title><style>body{font:1.125rem/1.5 system-ui;background:#f9f8f2;color:#162529;max-width:54rem;margin:auto;padding:4%}h1,h2{font-family:Georgia,serif;line-height:1.14}h1{font-size:clamp(2rem,6vw,4rem)}video{width:100%;border-radius:1rem}article{border-top:1px solid #c1c1bb;padding-block:2rem}summary{cursor:pointer;font-weight:600}a{color:#115951}</style><body><strong>explain.it</strong><h1>' +
    escape(course.title) +
    '</h1><p>' +
    escape(course.summary) +
    '</p>' +
    html +
    '<ul>' +
    references +
    '</ul>' +
    attribution +
    '</body></html>'
  )
}
export async function* archive(edition: Edition) {
  const chunks: Uint8Array[] = []
  const zip = new Zip((err, data) => {
    if (err) throw err
    chunks.push(data)
  })
  const add = (name: string, content: string) => {
    const file = new ZipPassThrough(name)
    zip.add(file)
    file.push(Buffer.from(content), true)
  }
  async function* append(name: string, path: string) {
    const file = new ZipPassThrough(name)
    zip.add(file)
    for await (const part of createReadStream(path)) {
      file.push(part)
      yield* chunks.splice(0)
    }
    file.push(new Uint8Array(), true)
    yield* chunks.splice(0)
  }
  try {
    add('course.json', JSON.stringify(edition.course, null, 2))
    const timeline = edition.course.lessons.map((l) => {
      const { width, height, fps, duration, cues } = edition.media[l.id]
      return { lesson: l.id, width, height, fps, duration, cues }
    })
    add('timeline.json', JSON.stringify({ format: 1, lessons: timeline }))
    add('index.html', page(edition))
    const models = courseCredits(edition.course)
    if (models.length) add('CREDITS.txt', models.join('\n'))
    add('playlist.m3u', edition.course.lessons.map((_, i) => seq(i) + '.mp4').join('\n') + '\n')
    const assets = new Set<string>()
    for (const [i, l] of edition.course.lessons.entries()) {
      const path = movieRoot(edition.media[l.id].id)
      for (const [file, ext] of [
        ['video.mp4', 'mp4'],
        ['captions.vtt', 'vtt'],
        ['poster.jpg', 'jpg'],
        ['transcript.md', 'md'],
      ]) {
        yield* append(seq(i) + '.' + ext, join(path, file))
      }
      for (const s of l.sections)
        for (const { visual, footage } of s.beats) {
          const asset = visualAsset(visual)
          if (asset) assets.add(asset)
          if (footage?.result) assets.add(footage.result.asset)
        }
    }
    for (const id of assets) yield* append('assets/' + id, await assetSource(id))
    for (const id of recordingIds(edition.course)) {
      yield* append('audio/' + id + '.pcm', join(recordingPath(id), 'sound.pcm'))
      yield* append('audio/' + id + '.json', join(recordingPath(id), 'meta.json'))
    }
    zip.end()
    yield* chunks.splice(0)
  } finally {
    zip.terminate()
  }
}
