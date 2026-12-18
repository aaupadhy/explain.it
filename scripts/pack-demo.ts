import { mkdir, readFile, writeFile, copyFile, access } from 'node:fs/promises'
import { join } from 'node:path'
import { Course } from '../shared/schema.ts'
import { json, digest, save, hasCode } from '../engine/files.ts'
import { ffmpeg } from '../engine/ffmpeg.ts'
import { renderCourse, movieRoot } from '../engine/render.ts'
import type { Movie } from '../shared/contracts.ts'
import { showcase } from '../server/library.ts'

for (const { source, preview: out, id } of showcase) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
  const course = Course.parse(await json(source))
  const movies = await renderCourse(course, { quality: 'full', report: console.log })
  await mkdir(out, { recursive: true })
  type Bundle = Movie & { sourceMovie: string }
  const index: Record<string, Bundle> = {}
  const prior = (await json<Record<string, Bundle>>(join(out, 'index.json')).catch((e) => {
    if (hasCode(e, 'ENOENT')) return {}
    throw e
  })) as Record<string, Bundle>
  for (const [key, meta] of Object.entries(movies)) {
    const root = movieRoot(meta.id)
    const file = join(out, key + '.mp4')
    if (prior[key]?.sourceMovie === meta.id) {
      try {
        await Promise.all(['.mp4', '.vtt', '.jpg'].map((ext) => access(join(out, key + ext))))
        if (digest('bundled-1', await readFile(file)) === prior[key].id) {
          index[key] = prior[key]
          console.log(key, 'unchanged')
          continue
        }
      } catch (e) {
        if (!hasCode(e, 'ENOENT')) throw e
      }
    }
    await ffmpeg([
      '-i',
      join(root, 'video.mp4'),
      '-map',
      '0:v:0',
      '-map',
      '0:a:0',
      '-map',
      '0:s:0',
      '-vf',
      'scale=1280:720:flags=lanczos',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-threads',
      '4',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '80k',
      '-c:s',
      'copy',
      '-movflags',
      '+faststart',
      file,
    ])
    const bytes = await readFile(file)
    console.log(key, bytes.length)
    index[key] = {
      ...meta,
      sourceMovie: meta.id,
      id: digest('bundled-1', bytes),
      width: 1280,
      height: 720,
    }
    await copyFile(join(root, 'captions.vtt'), join(out, key + '.vtt'))
    await writeFile(
      join(out, key + '.jpg'),
      await ffmpeg([
        '-i',
        join(root, 'poster.jpg'),
        '-vf',
        'scale=960:-2',
        '-frames:v',
        '1',
        '-c:v',
        'mjpeg',
        '-q:v',
        '3',
        '-f',
        'image2pipe',
        'pipe:1',
      ]),
    )
  }
  await save(join(out, 'index.json'), index)
}
