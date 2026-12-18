import { createCanvas } from '@napi-rs/canvas'
import { join } from 'node:path'
import { visualAsset, type DraftLesson, type Palette } from '../shared/schema.ts'
import type { Anchor, Edition } from '../shared/contracts.ts'
import { label } from './paint.ts'
import { prepare } from './stage.ts'
import { mediaStill } from './assets.ts'
import { ffmpeg } from './ffmpeg.ts'
import { movieRoot } from './render.ts'

export async function pausedFrame(edition: Edition, anchor: Anchor, signal?: AbortSignal) {
  const movie = edition.media[anchor.lesson]
  const seconds = Math.min(anchor.seconds, Math.max(0, movie.duration - 2 / movie.fps))
  const frame = await ffmpeg(
    [
      '-ss',
      String(seconds),
      '-i',
      join(movieRoot(movie.id), 'video.mp4'),
      '-frames:v',
      '1',
      '-vf',
      'scale=1024:-2',
      '-q:v',
      '3',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      'pipe:1',
    ],
    signal,
  )
  if (frame.length === 0)
    throw new Error('Could not read the current video frame. Try turning off image input in settings.')
  return frame
}

export async function contactSheets(
  lesson: Pick<DraftLesson, 'sections'>,
  palette: Palette,
  signal?: AbortSignal,
  maxCues = 18,
  focus: ReadonlyMap<number, number> = new Map(),
) {
  const clips = lesson.sections.flatMap((section, s) =>
    section.beats.map((beat, i) => ({ beat, i, s, section })),
  )
  const selected =
    clips.length <= maxCues
      ? clips
      : Array.from(
          { length: maxCues },
          (_, i) => clips[Math.round((i * (clips.length - 1)) / (maxCues - 1))],
        )
  const panels: Buffer[] = []
  const width = 560,
    height = 315,
    pad = 34
  for (let n = 0; n < selected.length; n += 5) {
    const batch = selected.slice(n, n + 5)
    const page = createCanvas(width * 2, (height + pad) * batch.length)
    const ctx = page.getContext('2d')
    ctx.fillStyle = '#f7f0dc'
    ctx.fillRect(0, 0, page.width, page.height)
    for (const [row, { beat, i, s, section }] of batch.entries()) {
      signal?.throwIfAborted()
      const y = row * (height + pad)
      const visual = { ...beat.visual }
      if ('engine' in visual) delete visual.engine
      const stage = await prepare({
        visual,
        palette,
        program: section.program,
        say: beat.say,
        title: section.title,
        index: i,
        count: section.beats.length,
        width: 960,
        seconds: 8,
      })
      const asset = visualAsset(visual)
      const draw = async (left: number, t: number) => {
        label(
          ctx,
          'Section ' + (s + 1) + '   /   Cue ' + (i + 1) + '   /   ' + Math.round(t * 100) + '%',
          left + 14,
          y + pad / 2,
          18,
          '#142234',
          'left',
          'Mono',
        )
        ctx.drawImage(
          stage.frame(t * 8, asset ? await mediaStill(asset, 960, t, signal) : undefined),
          left,
          y + pad,
          width,
          height,
        )
      }
      const trouble = focus.get(i + 1)
      await draw(0, trouble !== undefined && trouble <= 0.6 ? trouble : 0.28)
      await draw(width, trouble !== undefined && trouble > 0.6 ? trouble : 0.91)
    }
    panels.push(await page.encode('jpeg', 91))
  }
  return panels
}
