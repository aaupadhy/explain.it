import { setTimeout as delay } from 'node:timers/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { cached } from './files.ts'
import { ffmpeg, pcm, rate } from './ffmpeg.ts'
import type { Speech, Voice } from './speech.ts'

type Words = NonNullable<Speech['words']>
type Emissions = {
  data: ArrayLike<number>
  frames: number
  vocabulary: readonly string[]
  duration: number
}
const identifier = 'Xenova/wav2vec2-base-960h'
export const alignmentVersion = 'wav2vec2-ctc-1'
export const usesAlignment = (v: Voice) =>
  v.provider === 'kokoro' && ['a', 'b'].includes(v.id[0]) && process.env.EXPLAIN_ALIGNMENT !== 'off'

// Find the highest likelihood monotone CTC path for the *given* spelling.
// Each letter has one state with optional intervening blanks. Adjacent
// identical letters require a blank between them. Keep the original words,
// capitalization and punctuation in the returned caption/timing metadata.
export function alignTranscript(
  text: string,
  { data, frames, vocabulary, duration }: Emissions,
): Words | undefined {
  const words = text.trim().split(/\s+/u)
  const lookup = new Map(vocabulary.map((symbol, i) => [symbol, i]))
  const blank = lookup.get('<pad>'),
    space = lookup.get('|')
  if (
    blank === undefined ||
    space === undefined ||
    data.length !== frames * vocabulary.length ||
    frames < 1 ||
    duration <= 0
  )
    return
  const tokens: number[] = []
  const spans: { from: number; to: number }[] = []
  for (const word of words) {
    const letters = word
      .toUpperCase()
      .normalize('NFKD')
      .replaceAll('’', "'")
      .replace(/^\p{P}+|\p{P}+$/gu, '')
    const from = tokens.length
    for (const symbol of letters) {
      if (symbol !== "'" && /[\p{M}\p{P}]/u.test(symbol)) continue
      const token = lookup.get(symbol)
      // Spoken digits, symbols and unsupported scripts need a pronunciation
      // dictionary. Keep the normal duration fallback for these passages.
      if (token === undefined || token === blank || token === space) return
      tokens.push(token)
    }
    if (tokens.length === from) return
    spans.push({ from, to: tokens.length - 1 })
    tokens.push(space)
  }
  tokens.pop()
  if (tokens.length > frames || frames > 40000) return
  const states = 2 * tokens.length + 1
  // For whole-lesson imports, keep a broad diagonal corridor. A short
  // utterance keeps the exact full trellis. Bound traceback memory even
  // when the input script or recording is unusually large.
  const stride = Math.min(states, Math.max(256, Math.floor(64000000 / frames)))
  const column = (f: number) =>
    Math.min(states - stride, Math.max(0, Math.floor((f * states) / frames - stride / 2)))
  const back = new Uint8Array(stride * frames)
  const best = new Int32Array(frames)
  let previous = new Float64Array(states).fill(-Infinity)
  let next = new Float64Array(states)
  previous[0] = 0
  for (let f = 0; f < frames; f++) {
    const offset = f * vocabulary.length
    for (let i = 1; i < vocabulary.length; i++)
      if (data[offset + i] > data[offset + best[f]]) best[f] = i
    const start = column(f)
    const limit = start + stride
    for (let k = start; k < limit; k++) {
      const current: number = k % 2 ? tokens[k >> 1] : blank
      let source = k
      if (k > 0 && previous[k - 1] > previous[source]) source = k - 1
      if (
        k > 1 &&
        current !== blank &&
        tokens[(k >> 1) - 1] !== current &&
        previous[k - 2] > previous[source]
      )
        source = k - 2
      // Normalizing logits would subtract the same constant on every path.
      next[k] = previous[source] + data[offset + current]
      back[f * stride + k - start] = k - source
    }
    if (start > 0) next.fill(-Infinity, Math.max(start - 2, 0), start)
    if (limit < states) next.fill(-Infinity, limit, Math.min(states, column(f + 1) + stride))
    const old = previous
    previous = next
    next = old
  }
  let k = previous[states - 1] > previous[states - 2] ? states - 1 : states - 2
  if (!Number.isFinite(previous[k])) return
  const starts = new Int32Array(tokens.length).fill(frames)
  const ends = new Int32Array(tokens.length)
  const matched = new Set<number>()
  for (let f = frames - 1; f >= 0; f--) {
    const start = column(f)
    if ((start > 0 && k === start) || (start + stride < states && k === start + stride - 1)) return
    if (k % 2) {
      const i = k >> 1
      starts[i] = f
      ends[i] = Math.max(ends[i], f + 1)
      if (tokens[i] === best[f]) matched.add(i)
    }
    k -= back[f * stride + k - column(f)]
  }
  // Never force an unrelated recording or silence into a precise-looking cue.
  if (k !== 0 || matched.size < tokens.length * 0.55) return
  return spans.map(({ from, to }, i) => ({
    text: words[i],
    start: (starts[from] * duration) / frames,
    end: (ends[to] * duration) / frames,
  }))
}

async function load() {
  const { AutoProcessor, AutoModelForCTC, AutoTokenizer, env } =
    await import('@huggingface/transformers')
  env.cacheDir = join(homedir(), '.cache', 'explain-it')
  const [tokenizer, processor] = await Promise.all([
    AutoTokenizer.from_pretrained(identifier),
    AutoProcessor.from_pretrained(identifier),
  ])
  const model = await AutoModelForCTC.from_pretrained(identifier, {
    device: 'cpu',
    dtype: 'q8',
    session_options: { intraOpNumThreads: 4, interOpNumThreads: 1 },
  })
  const vocabulary = tokenizer.model.vocab
  return async (file: string, duration: number, text: string, signal?: AbortSignal) => {
    if (duration > 45) {
      // Adjacent 22-second windows share 1 s of context at each end.
      // Discard the margins and align the merged emissions against the
      // exact supplied script once. No cutting on punctuation or word count.
      const chunks: Float32Array[] = []
      const width = vocabulary.length
      for (let start = 0; start < duration; start += 20) {
        signal?.throwIfAborted()
        const lo = Math.max(0, start - 1)
        const hi = Math.min(start + 21, duration)
        const bytes = await ffmpeg(
          [
            ...pcm,
            '-ss',
            String(lo),
            '-i',
            file,
            '-t',
            String(hi - lo),
            '-ar',
            '16000',
            '-f',
            'f32le',
            'pipe:1',
          ],
          signal,
        )
        const raw = new Float32Array(
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
        )
        const { logits } = await model(await processor(raw))
        const from = Math.round((start - lo) * 50),
          to = Math.min(logits.dims[1], Math.round((start + 20 - lo) * 50))
        if (to > from) chunks.push(Float32Array.from(logits.data.subarray(from * width, to * width)))
      }
      const data = new Float32Array(chunks.reduce((sum, c) => sum + c.length, 0))
      let offset = 0
      for (const c of chunks) {
        data.set(c, offset)
        offset += c.length
      }
      return alignTranscript(text, { data, frames: data.length / width, vocabulary, duration })
    }
    const samples = await ffmpeg([...pcm, '-i', file, '-ar', '16000', '-f', 'f32le', 'pipe:1'], signal)
    const input = new Float32Array(
      samples.buffer.slice(samples.byteOffset, samples.byteOffset + samples.length),
    )
    const { logits } = await model(await processor(input))
    signal?.throwIfAborted()
    return alignTranscript(text, { data: logits.data, frames: logits.dims[1], vocabulary, duration })
  }
}
let network: ReturnType<typeof load> | undefined
function getNetwork() {
  if (!network) {
    network = load().catch((error) => {
      network = undefined
      throw error
    })
  }
  return network
}
export async function recordingWords(
  file: string,
  duration: number,
  script: string,
  signal?: AbortSignal,
) {
  if (duration < 0.2 || duration > 780)
    throw new Error(
      'A recording should run from 0.2 seconds to 13 minutes. Split longer recordings by section.',
    )
  const recognize = await getNetwork()
  return recognize(file, duration, script, signal)
}
export async function localTiming(dir: string, samples: number, text: string, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const duration = samples / rate
  if (duration > 45 || duration < 0.2 || process.env.EXPLAIN_ALIGNMENT === 'off') return
  try {
    const timing = await cached(join(dir, alignmentVersion), async () => {
      signal?.throwIfAborted()
      const recognize = await getNetwork()
      signal?.throwIfAborted()
      // A local decode or inference can fail transiently under load. Reuse
      // the same recording. Never resynthesize or cache a failed alignment.
      const align = () => recognize(join(dir, 'sound.pcm'), duration, text, signal)
      try {
        return { words: await align() }
      } catch {
        signal?.throwIfAborted()
        await delay(500, undefined, { signal })
        return { words: await align() }
      }
    })
    return timing.words
  } catch (cause) {
    signal?.throwIfAborted()
    throw new Error(
      'Could not align words to the recording. Retry with the timing model available or set EXPLAIN_ALIGNMENT=off for approximate timing.',
      { cause },
    )
  }
}
