import { homedir } from 'node:os'
import { join } from 'node:path'

import type { KokoroTTS } from 'kokoro-js'

import type { Voice } from '../shared/schema.ts'
import { cloudSpeech, cloudVoiceDefaults } from './cloud-speech.ts'
export type { Voice }

export function effectiveVoice(v: Voice) {
  if (v.provider === 'kokoro' || v.provider === 'elevenlabs' || v.model) return v
  const key = v.provider === 'openai' ? 'OPENAI_VOICE_MODEL' : 'GEMINI_VOICE_MODEL'
  return { ...v, model: process.env[key] || cloudVoiceDefaults[v.provider].model }
}

export type Speech = {
  audio: Uint8Array
  format: 'wav' | 'mp3'
  words?: { text: string; start: number; end: number }[]
}

const defaultModel = 'onnx-community/Kokoro-82M-v1.0-ONNX'
let loaded: Promise<KokoroTTS> | undefined

async function loadVoice() {
  const [{ env }, { KokoroTTS }] = await Promise.all([
    import('@huggingface/transformers'),
    import('kokoro-js'),
  ])
  env.cacheDir = join(homedir(), '.cache', 'explain-it')
  return KokoroTTS.from_pretrained(defaultModel, { dtype: 'q8', device: 'cpu' })
}

export async function speak(text: string, voice: Voice, signal?: AbortSignal): Promise<Speech> {
  if (typeof text !== 'string' || !text.trim() || text.length > 360)
    throw new Error('Speech text must contain 1 to 360 characters')
  if (
    !voice ||
    !['kokoro', 'elevenlabs', 'openai', 'gemini'].includes(voice.provider) ||
    typeof voice.id !== 'string' ||
    !voice.id.trim() ||
    !Number.isFinite(voice.speed) ||
    voice.speed < 0.7 ||
    voice.speed > 1.2 ||
    (voice.model !== undefined && (typeof voice.model !== 'string' || !voice.model.trim()))
  )
    throw new Error('Invalid voice configuration')
  signal?.throwIfAborted()
  if (voice.provider === 'kokoro') {
    if (voice.model && voice.model !== defaultModel) throw new Error('Unsupported Kokoro model')
    loaded ??= loadVoice().catch((error) => {
      loaded = undefined
      throw error
    })
    const tts = await loaded
    signal?.throwIfAborted()
    if (!Object.hasOwn(tts.voices, voice.id)) throw new Error('Unknown Kokoro voice')
    const audio = await tts.generate(text, {
      voice: voice.id as keyof typeof tts.voices,
      speed: voice.speed,
    })
    signal?.throwIfAborted()
    return { audio: new Uint8Array(await audio.toBlob().arrayBuffer()), format: 'wav' }
  }
  if (voice.provider === 'openai' || voice.provider === 'gemini') {
    return {
      audio: await cloudSpeech(text, { ...voice, provider: voice.provider }, signal),
      format: 'wav',
    }
  }
  return elevenPassage(text, voice, signal)
}

// Speech for adjacent beats is recorded as a continuous read. The full
// response is kept locally before splitting it into independently reusable cues.
export async function elevenPassage(
  text: string,
  voice: Voice,
  signal?: AbortSignal,
  context?: { previous?: string; next?: string },
): Promise<Speech> {
  if (voice.provider !== 'elevenlabs' || !text.trim() || text.length > 2400)
    throw new Error('Invalid ElevenLabs passage.')
  const model = voice.model ?? 'eleven_multilingual_v2'
  if (model === 'eleven_v4' && voice.speed !== 1)
    throw new Error('Set Eleven v4 speed to 1 or choose Multilingual v2 for adjustable pacing.')
  const stitched = ['eleven_multilingual_v2', 'eleven_flash_v2_5', 'eleven_turbo_v2_5'].includes(model)
    ? {
        previous_text: context?.previous,
        next_text: context?.next,
      }
    : {}
  const key = process.env.ELEVENLABS_API_KEY
  if (!key) throw new Error('ELEVENLABS_API_KEY is required')
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.id)}/with-timestamps`,
    {
      method: 'POST',
      redirect: 'error',
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(90000)])
        : AbortSignal.timeout(90000),
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: model === 'eleven_v4' ? undefined : { speed: voice.speed },
        ...stitched,
      }),
    },
  )
  if (!response.ok) throw new Error(`ElevenLabs speech request failed (${response.status})`)
  const result = (await response.json()) as {
    audio_base64?: unknown
    alignment?: {
      characters?: unknown
      character_start_times_seconds?: unknown
      character_end_times_seconds?: unknown
    }
  }
  if (typeof result.audio_base64 !== 'string' || !result.audio_base64)
    throw new Error('Invalid ElevenLabs audio response')
  const audio = Buffer.from(result.audio_base64, 'base64')
  if (!audio.length) throw new Error('Invalid ElevenLabs audio response')
  const a = result.alignment
  const words: NonNullable<Speech['words']> = []
  if (
    a &&
    Array.isArray(a.characters) &&
    Array.isArray(a.character_start_times_seconds) &&
    Array.isArray(a.character_end_times_seconds) &&
    a.characters.length === a.character_start_times_seconds.length &&
    a.characters.length === a.character_end_times_seconds.length
  ) {
    let word = ''
    let start = 0
    let end = 0
    for (let i = 0; i < a.characters.length; i++) {
      const c: unknown = a.characters[i],
        s: unknown = a.character_start_times_seconds[i],
        e: unknown = a.character_end_times_seconds[i]
      if (
        typeof c !== 'string' ||
        typeof s !== 'number' ||
        typeof e !== 'number' ||
        !Number.isFinite(s) ||
        !Number.isFinite(e) ||
        s < 0 ||
        e < s
      )
        throw new Error('Invalid ElevenLabs alignment')
      if (/^\s+$/.test(c)) {
        if (word) words.push({ text: word, start, end })
        word = ''
      } else {
        if (!word) start = s
        word += c
        end = e
      }
    }
    if (word) words.push({ text: word, start, end })
  }
  return { audio, format: 'mp3', ...(words.length ? { words } : {}) }
}
