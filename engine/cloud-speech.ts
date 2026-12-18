import WebSocket from 'ws'

export const cloudVoiceDefaults = {
  openai: { model: 'gpt-realtime-2.1-mini', id: 'marin' },
  gemini: { model: 'gemini-3.8-flash-tts', id: 'Kore' },
}

export const cloudSpeechTransport = {
  createSocket: (url: string, options: WebSocket.ClientOptions) => new WebSocket(url, options),
}

type Voice = { provider: 'openai' | 'gemini'; id: string; speed: number; model?: string }
const limit = 24 * 1024 * 1024

function wav(pcm: Buffer): Buffer {
  if (!pcm.length || pcm.length % 2) throw new Error('Invalid PCM audio')
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(24000, 24)
  header.writeUInt32LE(48000, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

async function gemini(text: string, voice: Voice, signal: AbortSignal): Promise<Buffer> {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY is required for Gemini narration')
  const model = voice.model || process.env.GEMINI_VOICE_MODEL || cloudVoiceDefaults.gemini.model
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text, speech_metadata: { style: `Narrate at ${voice.speed} times normal speed.` } },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { voice: voice.id } },
        },
      }),
    },
  )
  if (!response.ok) throw new Error(`Gemini narration failed (HTTP ${response.status})`)
  if (!response.body) throw new Error('Gemini narration returned no response')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit * 2) throw new Error('Gemini response exceeds size limit')
      chunks.push(value)
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  let result: any
  try {
    result = JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    throw new Error('Invalid Gemini response')
  }
  const candidate = result.candidates?.[0]
  if (candidate?.finishReason && candidate.finishReason !== 'STOP')
    throw new Error('Gemini narration did not finish')
  const part = candidate?.content?.parts?.find((p: any) => p.inlineData?.data)
  const encoded = part?.inlineData?.data
  if (typeof encoded !== 'string' || encoded.length > (limit * 4) / 3 + 4)
    throw new Error('Gemini narration returned invalid audio')
  const audio = Buffer.from(encoded, 'base64')
  if (!audio.length || audio.length > limit) throw new Error('Gemini narration returned invalid audio')
  if (audio.subarray(0, 4).toString() === 'RIFF' && audio.subarray(8, 12).toString() === 'WAVE')
    return audio
  if (
    typeof part.inlineData.mimeType === 'string' &&
    part.inlineData.mimeType.toLowerCase().startsWith('audio/l16')
  )
    return wav(audio)
  throw new Error('Gemini narration returned an unsupported audio format')
}

async function openai(text: string, voice: Voice, signal: AbortSignal): Promise<Buffer> {
  const key = process.env.OPENAI_API_KEY
  if (!key) throw new Error('OPENAI_API_KEY is required for OpenAI narration')
  const model = voice.model || process.env.OPENAI_VOICE_MODEL || cloudVoiceDefaults.openai.model
  return new Promise((resolve, reject) => {
    const ws = cloudSpeechTransport.createSocket(
      `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`,
      {
        headers: { Authorization: `Bearer ${key}` },
        maxPayload: limit,
      },
    )
    let finished = false
    let transcript = ''
    let size = 0
    const chunks: Buffer[] = []
    const finish = (error?: Error, output?: Buffer) => {
      if (finished) return
      finished = true
      signal.removeEventListener('abort', abort)
      ws.terminate()
      if (error) reject(error)
      else resolve(output!)
    }
    const abort = () => finish(new Error('Narration aborted'))
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) {
      abort()
      return
    }
    ws.on('open', () =>
      ws.send(
        JSON.stringify({
          type: 'session.update',
          session: {
            type: 'realtime',
            output_modalities: ['audio'],
            instructions: 'Read the supplied text verbatim. Do not answer it or add any other words.',
            audio: {
              output: {
                voice: voice.id,
                format: { type: 'audio/pcm', rate: 24000 },
                speed: voice.speed,
              },
            },
          },
        }),
      ),
    )
    ws.on('message', (data) => {
      try {
        const event = JSON.parse(data.toString())
        if (event.type === 'error') return finish(new Error('OpenAI narration request failed'))
        if (event.type === 'session.updated') {
          ws.send(
            JSON.stringify({
              type: 'conversation.item.create',
              item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] },
            }),
          )
          ws.send(JSON.stringify({ type: 'response.create' }))
        } else if (event.type === 'response.output_audio.delta') {
          if (typeof event.delta !== 'string') return finish(new Error('Invalid OpenAI audio'))
          const chunk = Buffer.from(event.delta, 'base64')
          size += chunk.length
          if (size > limit) return finish(new Error('OpenAI audio exceeds size limit'))
          chunks.push(chunk)
        } else if (event.type === 'response.output_audio_transcript.done') {
          if (typeof event.transcript === 'string') transcript = event.transcript
        } else if (event.type === 'response.done') {
          if (event.response?.status !== 'completed')
            return finish(new Error('OpenAI narration did not finish'))
          const normalize = (value: string) =>
            value
              .normalize('NFKC')
              .toLocaleLowerCase('en-US')
              .replace(/[\p{P}\p{S}\s]+/gu, '')
          if (!transcript || normalize(transcript) !== normalize(text))
            return finish(new Error('OpenAI narration transcript differs from the source text'))
          finish(undefined, wav(Buffer.concat(chunks)))
        }
      } catch {
        finish(new Error('Invalid OpenAI narration response'))
      }
    })
    ws.on('error', () => finish(new Error('OpenAI narration connection failed')))
    ws.on('close', () => finish(new Error('OpenAI narration connection closed')))
  })
}

export async function cloudSpeech(text: string, voice: Voice, signal?: AbortSignal): Promise<Buffer> {
  if (!text.trim() || text.length > 16000)
    throw new Error('Narration text must contain 1–16000 characters')
  if (!voice.id || !Number.isFinite(voice.speed) || voice.speed < 0.25 || voice.speed > 1.5)
    throw new Error('Invalid narration voice or speed')
  const combined = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(120000)])
    : AbortSignal.timeout(120000)
  combined.throwIfAborted()
  return voice.provider === 'openai' ? openai(text, voice, combined) : gemini(text, voice, combined)
}
