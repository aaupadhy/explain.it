import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { base, pad } from './graphics.mjs'

export async function exportFilm(canvas, values, draw) {
  const n = Number(values.width)
  const fps = 30
  const sound = values.remix ? join(base, 'remix') : base
  const folder = join(sound, 'stills')
  if (values.stills) {
    await mkdir(folder, { recursive: true })
    for (const id of values.stills.split(',')) {
      const f = Math.round(Number(id) * 12)
      await draw(f / 12, f)
      await writeFile(join(folder, pad(f) + '.jpg'), await canvas.encode('jpeg', 95))
    }
    return
  }
  const start = Math.round(Number(values.start) * 12),
    end = Math.round(Number(values.end) * 12)
  if (start < 0 || end <= start || end > 1776) throw Error('Choose 0 ≤ start < end ≤ 148 beats.')
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-s:v',
    n + 'x' + (n * 9) / 16,
    '-pix_fmt',
    'rgba',
    '-r',
    '30',
    '-i',
    'pipe:0',
    '-ss',
    String(start / fps),
    '-t',
    String((end - start) / fps),
    '-i',
    join(sound, 'master.wav'),
  ]
  const full = start === 0 && end === 1776
  if (full)
    args.push(
      '-i',
      values.remix ? join(sound, 'explain-it.vtt') : '.local/release/explain-it-recut.vtt',
    )
  args.push('-map', '0:v:0', '-map', '1:a:0')
  if (full)
    args.push(
      '-map',
      '2:s:0',
      '-c:s',
      'mov_text',
      '-metadata:s:s:0',
      'language=eng',
      '-disposition:s:0',
      '0',
    )
  // Reserve headroom for intersample peaks after AAC encoding.
  if (values.remix) args.push('-af', 'volume=-1.6dB')
  args.push(
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    values.remix ? '18' : n === 1920 ? '15' : '17',
    '-preset',
    n === 1920 ? 'medium' : 'veryfast',
    '-g',
    '60',
    '-threads',
    '5',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-vf',
    'scale=out_color_matrix=bt709',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    '-metadata',
    'title=explain.it / A course you can interrupt',
    '-metadata',
    'comment=Original score, animation and editing by explain.it. Synthetic speech powered by ElevenLabs. Adapted anatomy, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). BodyParts3D, © The Database Center for Life Science, https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html. Kristen Browne and Heidi Schlehlein, 3D Reference Organ for Heart, Female v1.2, 2022, https://doi.org/10.48539/HBM384.VWVH.465. Surfaces recolored, sectioned and animated for teaching. Redwood imagery generated with GPT Image 2 and Veo via Treg.',
    values.out,
  )
  const writer = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] })
  const closed = once(writer, 'close')
  try {
    for (let f = start; f < end; f++) {
      if (f % 60 === 0) console.log(new Date().toISOString(), f, '/', end)
      await draw(f / 12, f)
      const data = Buffer.from(canvas.data())
      if (!writer.stdin.write(data)) await once(writer.stdin, 'drain')
    }
  } finally {
    writer.stdin.end()
  }
  const [exit] = await closed
  if (exit) throw Error('ffmpeg exited ' + exit)
}
