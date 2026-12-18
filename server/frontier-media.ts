export const frontierDefaults = {
  openaiImage: 'gpt-image-2',
  geminiImage: 'gemini-nano-banana-3',
  geminiVideo: 'gemini-omni-1.2-flash',
}

const maxBytes = 50 * 1024 * 1024

async function readLimited(response: Response, limit = maxBytes * 2): Promise<Buffer> {
  if (Number(response.headers.get('content-length')) > limit)
    throw new Error('Media response exceeds size limit')
  if (!response.body) throw new Error('Media response is empty')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit) throw new Error('Media response exceeds size limit')
      chunks.push(value)
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return Buffer.concat(chunks)
}

export async function frontierMedia(
  provider: 'openai' | 'gemini',
  kind: 'image' | 'video',
  prompt: string,
  signal: AbortSignal,
): Promise<Buffer> {
  if (provider === 'openai' && kind === 'video')
    throw new Error('OpenAI video generation is unavailable')
  const key = provider === 'openai' ? process.env.OPENAI_API_KEY : process.env.GEMINI_API_KEY
  if (!key) throw new Error(`Missing ${provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'}`)
  const timeout = AbortSignal.timeout(kind === 'video' ? 600_000 : 180_000)
  const combined = AbortSignal.any([signal, timeout])
  const model =
    provider === 'openai'
      ? process.env.OPENAI_IMAGE_MODEL || frontierDefaults.openaiImage
      : kind === 'image'
        ? process.env.GEMINI_IMAGE_MODEL || frontierDefaults.geminiImage
        : process.env.GEMINI_VIDEO_MODEL || frontierDefaults.geminiVideo
  const url =
    provider === 'openai'
      ? 'https://api.openai.com/v1/images/generations'
      : 'https://generativelanguage.googleapis.com/v1beta/interactions'
  const body =
    provider === 'openai'
      ? { model, prompt, size: '1536x864', quality: 'high', output_format: 'png', n: 1 }
      : {
          model,
          input: prompt,
          response_format:
            kind === 'image'
              ? { type: 'image', aspect_ratio: '16:9', image_size: '2K' }
              : { type: 'video', aspect_ratio: '16:9', delivery: 'uri' },
        }
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(provider === 'openai' ? { authorization: `Bearer ${key}` } : { 'x-goog-api-key': key }),
      },
      body: JSON.stringify(body),
      signal: combined,
      redirect: 'error',
    })
  } catch {
    if (combined.aborted)
      throw new Error(signal.aborted ? 'Media generation cancelled' : 'Media generation timed out')
    throw new Error(`${provider} media request failed`)
  }
  if (!response.ok) throw new Error(`${provider} media request failed (HTTP ${response.status})`)
  let payload: any
  try {
    payload = JSON.parse((await readLimited(response)).toString('utf8'))
  } catch (error) {
    if (combined.aborted)
      throw new Error(signal.aborted ? 'Media generation cancelled' : 'Media generation timed out')
    if (error instanceof Error && error.message.includes('size limit')) throw error
    throw new Error(`${provider} returned an invalid media response`)
  }
  const contents = Array.isArray(payload.steps)
    ? payload.steps
        .filter((step: any) => step.type === 'model_output')
        .flatMap((step: any) => (Array.isArray(step.content) ? step.content : []))
    : []
  const output = contents.find((item: any) => item.type === kind)
  if (provider === 'gemini' && kind === 'video' && output?.uri) {
    const fileId = googleFileId(output.uri)
    const fileUrl = `https://generativelanguage.googleapis.com/v1beta/files/${fileId}`
    const get = async (url: string) => {
      let result: Response
      try {
        result = await fetch(url, {
          headers: { 'x-goog-api-key': key },
          signal: combined,
          redirect: 'error',
        })
      } catch {
        if (combined.aborted)
          throw new Error(signal.aborted ? 'Media generation cancelled' : 'Media generation timed out')
        throw new Error('gemini media request failed')
      }
      if (!result.ok) throw new Error(`gemini media request failed (HTTP ${result.status})`)
      return result
    }
    while (true) {
      let info: any
      try {
        info = JSON.parse((await readLimited(await get(fileUrl), 1024 * 1024)).toString('utf8'))
      } catch (error) {
        if (combined.aborted)
          throw new Error(signal.aborted ? 'Media generation cancelled' : 'Media generation timed out')
        if (
          error instanceof Error &&
          (error.message.startsWith('gemini media request failed') ||
            error.message.includes('size limit'))
        )
          throw error
        throw new Error('gemini returned an invalid file response')
      }
      if (info.state === 'ACTIVE') break
      if (info.state === 'FAILED') throw new Error('gemini video processing failed')
      if (info.state !== 'PROCESSING') throw new Error('gemini returned an invalid file state')
      try {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => {
            combined.removeEventListener('abort', abort)
            resolve()
          }, 5000)
          const abort = () => {
            clearTimeout(timer)
            reject(
              new Error(signal.aborted ? 'Media generation cancelled' : 'Media generation timed out'),
            )
          }
          if (combined.aborted) abort()
          else combined.addEventListener('abort', abort, { once: true })
        })
      } catch (error) {
        throw error
      }
    }
    let bytes: Buffer
    try {
      bytes = await readLimited(await get(`${fileUrl}:download?alt=media`), maxBytes)
    } catch (error) {
      if (combined.aborted)
        throw new Error(signal.aborted ? 'Media generation cancelled' : 'Media generation timed out')
      throw error
    }
    if (bytes.length < 8 || bytes.subarray(4, 8).toString() !== 'ftyp')
      throw new Error('gemini returned invalid video bytes')
    return bytes
  }
  const encoded = provider === 'openai' ? payload.data?.[0]?.b64_json : output?.data
  if (
    typeof encoded !== 'string' ||
    !encoded.length ||
    encoded.length > Math.ceil(maxBytes / 3) * 4 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)
  )
    throw new Error(`${provider} returned no valid ${kind} data`)
  const result = Buffer.from(encoded, 'base64')
  const valid =
    kind === 'image'
      ? result.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
        result.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
      : result.subarray(4, 8).toString() === 'ftyp'
  if (!valid || result.length > maxBytes) throw new Error(`${provider} returned invalid ${kind} bytes`)
  return result
}

function googleFileId(uri: unknown): string {
  if (typeof uri !== 'string') throw new Error('gemini returned an invalid video URI')
  let path: string
  if (uri.startsWith('files/')) path = uri
  else {
    let url: URL
    try {
      url = new URL(uri)
    } catch {
      throw new Error('gemini returned an invalid video URI')
    }
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'generativelanguage.googleapis.com' ||
      url.port ||
      url.username ||
      url.password ||
      (url.search !== '' && url.search !== '?alt=media') ||
      url.hash
    )
      throw new Error('gemini returned an invalid video URI')
    path = url.pathname.startsWith('/v1beta/')
      ? url.pathname.slice('/v1beta/'.length).replace(/:download$/, '')
      : ''
  }
  const match = /^files\/([A-Za-z0-9_-]+)$/.exec(path)
  if (!match) throw new Error('gemini returned an invalid video URI')
  return match[1]
}
