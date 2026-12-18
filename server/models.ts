import { z } from 'zod'
import type { Model } from '../shared/schema.ts'
import { codexReady, runCodex } from './codex.ts'
import { claudeReady, runClaude } from './claude.ts'
import { attachFunctions, readCalls, type FunctionTool } from './model-tools.ts'
export type { Model }

export type Completion = {
  system: string
  prompt: string
  model: Model
  signal?: AbortSignal
  images?: Buffer[]
  functions?: FunctionTool[]
}
export const visionEnabled = (model: Model) => model.vision ?? model.provider !== 'compatible'
const options = () => {
  const env = process.env
  return {
    codex: { label: 'Codex · ChatGPT login', model: env.CODEX_MODEL || '', available: false },
    claude: {
      label: 'Claude Code · Claude login',
      model: env.CLAUDE_CODE_MODEL || 'claude-opus-5-5',
      available: false,
    },
    openai: {
      label: 'OpenAI',
      model: env.OPENAI_MODEL || 'gpt-5-mini',
      available: !!env.OPENAI_API_KEY,
    },
    compatible: {
      label: 'OpenAI compatible / Ollama',
      model: env.COMPATIBLE_MODEL || 'qwen3:8b',
      available: !!env.COMPATIBLE_BASE_URL,
    },
    anthropic: {
      label: 'Anthropic',
      model: env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
      available: !!env.ANTHROPIC_API_KEY,
    },
    gemini: {
      label: 'Gemini',
      model: env.GEMINI_MODEL || 'gemini-4-neon',
      available: !!env.GEMINI_API_KEY,
    },
  }
}
export const selectedModel = (model: Model) => model.model || options()[model.provider].model
export async function availableModels() {
  const all = options()
  const [codex, claude] = await Promise.all([codexReady(), claudeReady()])
  all.codex.available = codex
  all.claude.available = claude
  return (Object.keys(all) as Model['provider'][]).map((provider) => ({
    provider,
    ...all[provider],
    vision: visionEnabled({ provider }),
  }))
}
const chat = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })) })
const parts = z.array(
  z.object({
    type: z.string().optional(),
    text: z.string().optional(),
    thought: z.boolean().optional(),
  }),
)
const openai = z.object({ output: z.array(z.object({ type: z.string(), content: parts.optional() })) })
const anthropic = z.object({ content: parts })
const gemini = z.object({ candidates: z.array(z.object({ content: z.object({ parts }) })) })
function extract(provider: Model['provider'], data: unknown) {
  switch (provider) {
    case 'openai':
      return openai
        .parse(data)
        .output.filter((item) => item.type === 'message')
        .flatMap((item) => item.content ?? [])
        .filter((p) => p.type === 'output_text')
        .map((p) => p.text)
        .join('')
    case 'anthropic':
      return anthropic
        .parse(data)
        .content.filter((p) => p.type === 'text')
        .map((p) => p.text)
        .join('')
    case 'gemini':
      return gemini
        .parse(data)
        .candidates[0]?.content.parts.filter((p) => !p.thought)
        .map((p) => p.text)
        .join('')
    case 'compatible':
      return chat.parse(data).choices[0]?.message.content
  }
}
export class ModelTimeoutError extends Error {}

export async function complete(request: Completion): Promise<string> {
  const { provider } = request.model
  const config = options()[provider]
  if (!config) throw new Error('Unknown model provider')
  const model = request.model.model || config.model
  if ((provider !== 'codex' || model) && !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/.test(model))
    throw new Error('Invalid model ID')
  const limit = Number(process.env.MODEL_MAX_OUTPUT_TOKENS || 16384)
  const login = provider === 'codex' || provider === 'claude'
  const timeout = Number(process.env.MODEL_TIMEOUT_MS || (login ? 600000 : 240000))
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 65536 ||
    !Number.isInteger(timeout) ||
    timeout < 1 ||
    timeout > 3600000
  )
    throw new Error('Invalid model limits')
  const deadline = AbortSignal.timeout(timeout)
  const signal = request.signal ? AbortSignal.any([request.signal, deadline]) : deadline
  const { system, prompt } = request
  const frames = visionEnabled(request.model) ? (request.images ?? []) : []
  if (login) {
    try {
      return provider === 'claude'
        ? await runClaude(system, prompt, model, signal, frames)
        : await runCodex(system, prompt, model || undefined, signal, frames)
    } catch (error) {
      if (deadline.aborted && !request.signal?.aborted) {
        throw new ModelTimeoutError(config.label + ' timed out after ' + timeout + 'ms.')
      }
      throw error
    }
  }
  const images = frames.map((frame) => frame.toString('base64'))
  const uri = (image: string) => 'data:image/jpeg;base64,' + image
  if (!config.available) throw new Error('Missing configuration for ' + config.label)
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  let url: string, body: object
  switch (provider) {
    case 'openai':
      url = 'https://api.openai.com/v1/responses'
      headers.authorization = 'Bearer ' + process.env.OPENAI_API_KEY
      body = {
        model,
        instructions: system,
        input: images.length
          ? [
              {
                role: 'user',
                content: [
                  { type: 'input_text', text: prompt },
                  ...images.map((data) => ({ type: 'input_image', image_url: uri(data) })),
                ],
              },
            ]
          : prompt,
        max_output_tokens: limit,
        store: false,
      }
      break
    case 'compatible': {
      const base = new URL(process.env.COMPATIBLE_BASE_URL!)
      if (
        !['https:', 'http:'].includes(base.protocol) ||
        base.username ||
        base.password ||
        base.search ||
        base.hash
      )
        throw new Error('Invalid compatible base URL')
      if (
        base.protocol === 'http:' &&
        !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) &&
        process.env.ALLOW_INSECURE_MODEL !== '1'
      )
        throw new Error('Use HTTPS or a loopback server for your model.')
      url = base.href.replace(/\/$/, '') + '/chat/completions'
      if (process.env.COMPATIBLE_API_KEY)
        headers.authorization = 'Bearer ' + process.env.COMPATIBLE_API_KEY
      body = {
        model,
        messages: [
          { role: 'system', content: system },
          {
            role: 'user',
            content: images.length
              ? [
                  { type: 'text', text: prompt },
                  ...images.map((data) => ({ type: 'image_url', image_url: { url: uri(data) } })),
                ]
              : prompt,
          },
        ],
        max_tokens: limit,
      }
      break
    }
    case 'anthropic':
      url = 'https://api.anthropic.com/v1/messages'
      headers['x-api-key'] = process.env.ANTHROPIC_API_KEY!
      headers['anthropic-version'] = '2023-06-01'
      body = {
        model,
        system,
        messages: [
          {
            role: 'user',
            content: images.length
              ? [
                  ...images.map((data) => ({
                    type: 'image',
                    source: { type: 'base64', media_type: 'image/jpeg', data },
                  })),
                  { type: 'text', text: prompt },
                ]
              : prompt,
          },
        ],
        max_tokens: limit,
      }
      break
    case 'gemini':
      url =
        'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) +
        ':generateContent'
      headers['x-goog-api-key'] = process.env.GEMINI_API_KEY!
      body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: [
          {
            role: 'user',
            parts: [
              ...images.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } })),
              { text: prompt },
            ],
          },
        ],
        generationConfig: { maxOutputTokens: limit },
      }
      break
  }
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(attachFunctions(provider, request.functions ?? [], body)),
      signal,
      redirect: 'error',
    })
  } catch {
    throw new Error(
      signal.aborted
        ? 'Model request cancelled or timed out'
        : 'Model request failed. Check the connection to ' + config.label + '.',
    )
  }
  if (!response.ok)
    throw new Error(
      config.label +
        ' returned HTTP ' +
        response.status +
        '. Check the model ID, access and rate limits.',
    )
  let result: string | undefined
  try {
    const payload = await response.json()
    result =
      (request.functions?.length ? readCalls(provider, payload) : undefined) ??
      extract(provider, payload)
  } catch {
    throw new Error('Invalid response from ' + config.label)
  }
  if (!result?.trim())
    throw new Error('No text from ' + config.label + '. Check the output token limit.')
  return result
}
