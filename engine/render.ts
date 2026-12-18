import { readFile, writeFile, copyFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { cached, dataRoot, digest } from './files.ts'
import { ffmpeg, pcm, rate, probe } from './ffmpeg.ts'
import { courseCredits } from '../shared/catalog.ts'
import { captions, vtt, transcript, type Subtitle } from './captions.ts'
import { prepare } from './stage.ts'
import { manimFrames, wantsManim, manimVersion } from './manim.ts'
import { preflight } from './preflight.ts'
import { remotionFrames, remotionVersion } from './remotion.ts'
import { mediaFrames, timedFootage } from './assets.ts'
import { localTiming, usesAlignment, alignmentVersion } from './alignment.ts'
import { speak, effectiveVoice, type Speech } from './speech.ts'
import { voiceDir, checkAudio, recordPassages, reserveSpeech, type SpeechAllowance } from './passage.ts'
export { audioKey } from './passage.ts'
import {
  recordingFor,
  type Course,
  type Lesson,
  type Section,
  type Voice,
  type Beat,
} from '../shared/schema.ts'
import { readRecording } from './recording.ts'
import { narration, type AudioClip } from './mix.ts'
import { cueLead, type Movie, type CueTime, type Reporter } from '../shared/contracts.ts'

export const qualities = {
  draft: { width: 960, fps: 24, crf: 21 },
  hd: { width: 1280, fps: 30, crf: 18 },
  full: { width: 1920, fps: 30, crf: 17 },
}
export type Quality = keyof typeof qualities
export interface RenderOptions {
  quality: Quality
  signal?: AbortSignal
  report?: Reporter
  speech?: SpeechAllowance
}
type AudioMeta = { samples: number; words?: Speech['words'] }
type Take = { dir: string; meta: AudioMeta; frames: number; lead: number }
interface Clip {
  frames: number
  cues: CueTime[]
  subs: Subtitle[]
}
const engineVersion = (sections: Section[], voice: Voice) => {
  const beats = sections.flatMap((s) => s.beats)
  const timed = beats.some(
    (b) => (b.visual.kind === 'motion' && b.visual.plate) || b.spatial?.state === 'baked',
  )
  return (
    'explain-4' +
    (voice.provider === 'elevenlabs' ? '-passage-1' : '') +
    (usesAlignment(voice) ? '-' + alignmentVersion : '') +
    (timed ? '-timed-plates-2' : '') +
    (beats.some((b) => b.visual.kind === 'motion') ? '-motion-2' : '') +
    (beats.some((b) => wantsManim(b.visual)) ? '-' + manimVersion : '') +
    (beats.some(
      (b) => b.visual.kind === 'levelSet' || /[\u2070-\u209f]/u.test(JSON.stringify(b.visual)),
    )
      ? '-numerals-2'
      : '') +
    (beats.some((b) => b.visual.kind === 'flow') ? '-flow-2' : '') +
    (beats.some((b) => b.visual.kind === 'model') ? '-geometry-2' : '') +
    (beats.some((b) => b.visual.kind === 'media' && b.visual.compositor === 'remotion')
      ? '-' + remotionVersion
      : '')
  )
}
export const movieRoot = (id: string) => join(dataRoot(), 'movies', id)
const sceneRoot = (id: string) => join(dataRoot(), 'scenes', id)
const pictureData = (value: Lesson | Section) =>
  JSON.stringify(value, (key, data) =>
    key === 'learner' || key === 'staging' || key === 'productionNote' || key === 'footage'
      ? undefined
      : data,
  )
export const sceneKey = (s: Section, course: Course, q: Quality) =>
  digest(
    engineVersion([s], course.voice),
    q,
    course.palette,
    JSON.stringify(effectiveVoice(course.voice)),
    pictureData(s),
  )
export const movieKey = (l: Lesson, course: Course, q: Quality) =>
  digest(
    engineVersion(l.sections, course.voice),
    q,
    course.palette,
    JSON.stringify(effectiveVoice(course.voice)),
    pictureData(l),
  )
export async function record(
  say: string,
  voice: Voice,
  signal?: AbortSignal,
  budget?: SpeechAllowance,
) {
  const dir = voiceDir(say, voice)
  const meta = await cached<AudioMeta>(dir, async (tmp) => {
    reserveSpeech(voice, say, budget)
    const { audio, words } = await speak(say, voice, signal)
    const samples = await ffmpeg(
      ['-i', 'pipe:0', '-vn', '-af', 'highpass=f=55', ...pcm, 'pipe:1'],
      signal,
      audio,
    )
    checkAudio(samples)
    await writeFile(join(tmp, 'sound.pcm'), samples)
    return { samples: samples.length / 2, words }
  })
  if (!meta.words && usesAlignment(voice))
    meta.words = await localTiming(dir, meta.samples, say, signal)
  return { dir, meta }
}
export function takeFor(beat: Beat, voice: Voice, signal?: AbortSignal, budget?: SpeechAllowance) {
  const recording = recordingFor(beat)
  return recording ? readRecording(recording) : record(beat.say, voice, signal, budget)
}
async function* frames(
  section: Section,
  course: Course,
  takes: Take[],
  opt: RenderOptions,
  poster: string,
) {
  const { width, fps } = qualities[opt.quality]
  for (const [i, beat] of section.beats.entries()) {
    opt.signal?.throwIfAborted()
    const count = takes[i].frames,
      v = beat.visual
    const before = section.beats[i - 1]?.visual
    const duration = takes[i].meta.samples / rate
    const active = v.kind === 'motion' ? duration : Math.min(count / fps, duration + 0.22)
    const stage = await prepare({
      width,
      palette: course.palette,
      title: section.title,
      index: i,
      count: section.beats.length,
      visual: v,
      seconds: active,
      program: section.program,
      say: beat.say,
      words: takes[i].meta.words,
      continuation:
        v.kind === 'plot' &&
        before?.kind === 'plot' &&
        JSON.stringify(v.coefficients) === JSON.stringify(before.coefficients),
    })
    const remotion = v.kind === 'media' && v.compositor === 'remotion'
    const underlay =
      v.kind === 'motion'
        ? v.plate?.asset
        : v.kind === 'media' && beat.spatial?.state === 'baked' && !remotion
          ? v.asset
          : undefined
    const source = underlay
      ? timedFootage(underlay, width, fps, count, takes[i].lead, duration, opt.signal)
      : remotion
        ? remotionFrames(v, course.palette, width, fps, count, opt.signal)
        : v.kind === 'media'
          ? mediaFrames(v.asset, width, fps, count, opt.signal, v.playback === 'fit')
          : wantsManim(v)
            ? manimFrames(v, course.palette, width, fps, count, active, opt.signal)
            : undefined
    try {
      for (let n = 0; n < count; n++) {
        opt.signal?.throwIfAborted()
        const media = source ? await source.next() : undefined
        const current =
          remotion && !media?.done && media?.value && 'encode' in media.value
            ? media.value
            : stage.frame(
                Math.max(0, n / fps - (v.kind === 'motion' ? takes[i].lead : 0)),
                media?.value,
              )
        if (!i && n === Math.floor(count * (v.kind === 'surface' ? 0.09 : 0.84)))
          await writeFile(poster, await current.encode('jpeg', 92))
        yield Buffer.from(current.data())
      }
    } finally {
      await source?.return(undefined)
    }
  }
}
async function renderSection(
  section: Section,
  course: Course,
  opt: RenderOptions,
  progress: (msg: string) => void,
) {
  const { width, fps, crf } = qualities[opt.quality]
  const id = sceneKey(section, course, opt.quality)
  const dir = sceneRoot(id)
  const clip = await cached<Clip>(dir, async (tmp) => {
    if (course.voice.provider === 'elevenlabs') {
      progress('Recording ' + section.title + ' with ElevenLabs')
      await recordPassages(section, course.voice, opt.signal, opt.speech)
    }
    const takes: Take[] = []
    const cues: CueTime[] = [],
      subs: Subtitle[] = []
    let total = 0
    const chunks: Buffer[] = []
    for (const [i, beat] of section.beats.entries()) {
      opt.signal?.throwIfAborted()
      progress('Narrating ' + section.title + ' · ' + (i + 1) + ' / ' + section.beats.length)
      const t = await takeFor(beat, course.voice, opt.signal, opt.speech)
      const lead = cueLead(i)
      const attached = recordingFor(beat)
      const pause = attached ? (attached.gap ?? 0) : course.voice.provider === 'elevenlabs' ? 0 : 0.23
      const rest = (i === section.beats.length - 1 ? 0.53 : pause) + (beat.hold ?? 0)
      const count = Math.ceil((lead + t.meta.samples / rate + rest) * fps)
      const sound = await readFile(join(t.dir, 'sound.pcm'))
      const data = Buffer.alloc(((count * rate) / fps) * 2)
      sound.copy(data, Math.round(lead * rate) * 2)
      chunks.push(data)
      takes.push({ ...t, lead, frames: count })
      const start = total / fps
      total += count
      const spokenEnd = start + lead + t.meta.samples / rate
      cues.push({
        section: section.id,
        beat: i,
        start,
        end: total / fps,
        spokenEnd,
        ...(t.meta.words && beat.visual.kind === 'motion' ? { words: t.meta.words } : {}),
      })
      subs.push(...captions(beat.say, start + lead, spokenEnd, t.meta.words))
    }
    await writeFile(join(tmp, 'sound.pcm'), Buffer.concat(chunks))
    progress('Animating ' + section.title)
    await ffmpeg(
      [
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s:v',
        width + 'x' + (width * 9) / 16,
        '-r',
        String(fps),
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-threads',
        '4',
        '-preset',
        'veryfast',
        '-crf',
        String(crf),
        '-g',
        String(fps * 2),
        '-pix_fmt',
        'yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-vf',
        'scale=out_color_matrix=bt709',
        '-video_track_timescale',
        '90000',
        join(tmp, 'visual.mp4'),
      ],
      opt.signal,
      frames(section, course, takes, opt, join(tmp, 'poster.jpg')),
    )
    return { frames: total, cues, subs }
  })
  return { id, ...clip }
}
export async function renderLesson(lesson: Lesson, course: Course, opt: RenderOptions) {
  const id = movieKey(lesson, course, opt.quality)
  const { width, fps } = qualities[opt.quality]
  return cached<Movie>(movieRoot(id), async (dir) => {
    const cues: CueTime[] = [],
      subs: Subtitle[] = [],
      ids: string[] = [],
      tracks: AudioClip[] = []
    let frames = 0
    for (const [i, section] of lesson.sections.entries()) {
      opt.signal?.throwIfAborted()
      const clip = await renderSection(section, course, opt, (msg) =>
        opt.report?.(msg, i, lesson.sections.length),
      )
      const offset = frames / fps
      cues.push(
        ...clip.cues.map((c) => ({
          ...c,
          start: c.start + offset,
          end: c.end + offset,
          spokenEnd: c.spokenEnd + offset,
        })),
      )
      subs.push(...clip.subs.map((s) => ({ ...s, start: s.start + offset, end: s.end + offset })))
      frames += clip.frames
      ids.push(clip.id)
      tracks.push({ path: join(sceneRoot(clip.id), 'sound.pcm'), section, cues: clip.cues })
    }
    opt.report?.('Assembling ' + lesson.title, lesson.sections.length - 0.25, lesson.sections.length)
    const video = join(dir, 'video.mp4'),
      list = join(dir, 'frames.txt'),
      track = join(dir, 'captions.vtt')
    await Promise.all([
      writeFile(track, vtt(subs)),
      writeFile(join(dir, 'transcript.md'), transcript(lesson, cues)),
      copyFile(join(sceneRoot(ids[0]), 'poster.jpg'), join(dir, 'poster.jpg')),
      writeFile(list, ids.map((key) => "file '../../scenes/" + key + "/visual.mp4'").join('\n') + '\n'),
    ])
    const attribution = courseCredits({ lessons: [lesson] }).join('\n')
    await ffmpeg(
      [
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        list,
        ...pcm,
        '-i',
        'pipe:0',
        '-f',
        'webvtt',
        '-i',
        track,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-map',
        '2:s:0',
        '-c:v',
        'copy',
        '-af',
        'loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-c:s',
        'mov_text',
        '-disposition:s:0',
        '0',
        ...(attribution ? ['-metadata', 'comment=' + attribution] : []),
        '-movflags',
        '+faststart',
        video,
      ],
      opt.signal,
      narration(tracks, opt.signal),
    )
    await rm(list)
    const { streams } = await probe(video, opt.signal)
    const v = streams.find((s) => s.codec_type === 'video'),
      a = streams.find((s) => s.codec_type === 'audio')
    const duration = frames / fps
    if (
      !v ||
      !a ||
      Number(v.nb_frames) !== frames ||
      Math.abs(Number(a.duration) - duration) > 0.12 ||
      !streams.some((s) => s.codec_type === 'subtitle')
    )
      throw new Error('Stream verification failed. The lesson was not published.')
    return { id, width, height: (width * 9) / 16, fps, duration, cues }
  })
}
export async function renderCourse(course: Course, opt: RenderOptions) {
  opt.report?.('Checking visuals and equations', 0, 1)
  await preflight(course, opt.signal)
  const media: Record<string, Movie> = {}
  const total = course.lessons.reduce((a, b) => a + b.sections.length, 0)
  let done = 0
  for (const lesson of course.lessons) {
    opt.signal?.throwIfAborted()
    media[lesson.id] = await renderLesson(lesson, course, {
      ...opt,
      report: (msg, n) => opt.report?.(msg, done + n, total),
    })
    done += lesson.sections.length
    opt.report?.('Ready · ' + lesson.title, done, total)
  }
  return media
}
