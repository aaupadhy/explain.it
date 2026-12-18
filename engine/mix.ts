import { readFile } from 'node:fs/promises'
import { recordingFor, type Section } from '../shared/schema.ts'
import type { CueTime } from '../shared/contracts.ts'
import { ffmpeg, pcm, rate } from './ffmpeg.ts'

export type AudioClip = { path: string; section: Section; cues: CueTime[] }

async function* clips(tracks: AudioClip[], signal?: AbortSignal) {
  for (const { path, section, cues } of tracks) {
    signal?.throwIfAborted()
    const samples = await readFile(path)
    for (const cue of cues) {
      const mastered = recordingFor(section.beats[cue.beat])?.fromMovie === true
      const bytes = samples.subarray(Math.round(cue.start * rate) * 2, Math.round(cue.end * rate) * 2)
      yield { mastered, bytes }
    }
  }
}

// Measure each source as a whole. Running a compressor on every sentence
// would erase intentional variation and change the sound at every edit.
async function integrated(tracks: AudioClip[], mastered: boolean, signal?: AbortSignal) {
  async function* source() {
    for await (const chunk of clips(tracks, signal)) if (chunk.mastered === mastered) yield chunk.bytes
  }
  const meter =
    "apad=pad_dur=0.4,ebur128=metadata=1,ametadata=mode=print:key=lavfi.r128.I:file='pipe\\:1'"
  const data = await ffmpeg([...pcm, '-i', 'pipe:0', '-af', meter, '-f', 'null', '-'], signal, source())
  const last = data.toString().trim().split('\n').at(-1)
  const value = Number(last?.split('=')[1])
  return Number.isFinite(value) && value > -70 ? value : undefined
}

// AAC extracted from a finished film has already been loudness-normalized.
// Match it with dry, newly generated speech before mastering the new mix.
// Only attenuate the hotter source and never change samples in the cache.
export async function* narration(tracks: AudioClip[], signal?: AbortSignal) {
  const sources = new Set(
    tracks.flatMap(({ section }) => section.beats.map((b) => recordingFor(b)?.fromMovie === true)),
  )
  let trim = 0
  if (sources.size > 1) {
    const [mastered, dry] = await Promise.all([
      integrated(tracks, true, signal),
      integrated(tracks, false, signal),
    ])
    if (mastered !== undefined && dry !== undefined) trim = mastered - dry
  }
  const hotterIsMovie = trim > 0
  const gain = 10 ** (-Math.min(Math.abs(trim), 12) / 20)
  for await (const { mastered, bytes } of clips(tracks, signal)) {
    if (gain < 1 && mastered === hotterIsMovie) {
      for (let i = 0; i < bytes.length; i += 2)
        bytes.writeInt16LE(Math.round(bytes.readInt16LE(i) * gain), i)
    }
    yield bytes
  }
}
