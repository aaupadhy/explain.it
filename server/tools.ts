import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { hasRemotion } from '../engine/remotion.ts'
import {
  type Inventory,
  checkCost,
  type Route,
  type Limits,
  ProductionRequest,
} from '../shared/tools.ts'
import { defaultVoice, type Voice } from '../shared/schema.ts'
import { registeredMeshes } from '../engine/mesh-library.ts'
import { hasBlender } from '../engine/blender.ts'
import { hasManim } from '../engine/manim.ts'
import { cloudVoiceDefaults } from '../engine/cloud-speech.ts'
import { getAsset, importAsset, type Asset } from '../engine/assets.ts'
import { dataRoot, hasCode, json, save, digest } from '../engine/files.ts'
import { frontierDefaults, frontierMedia } from './frontier-media.ts'
import { generateMedia } from './generate-media.ts'
import { tregMedia, tregSpecs } from './treg.ts'

export async function inventory(): Promise<Inventory> {
  const e = process.env
  const tregCli =
    e.DISABLE_TREG_CLI !== '1' &&
    !!e.PATH?.split(delimiter).some(
      (p) => p && existsSync(join(p, process.platform === 'win32' ? 'treg.exe' : 'treg')),
    )
  const treg = !!e.TREG_TOKEN || tregCli
  const google = !!e.GEMINI_API_KEY,
    openai = !!e.OPENAI_API_KEY,
    replicate = !!e.REPLICATE_API_TOKEN
  return {
    tregCli,
    blender: hasBlender(),
    meshes: await registeredMeshes(),
    manim: await hasManim(),
    remotion: hasRemotion(),
    routes: [
      {
        id: 'treg-image',
        label: 'GPT Image 2 · Treg',
        kind: 'image',
        available: treg,
        model: tregSpecs['treg-image'].endpoint,
        micro: tregSpecs['treg-image'].micro,
      },
      {
        id: 'treg-veo',
        label: 'Veo 3.1 Fast · Treg',
        kind: 'video',
        available: treg,
        model: tregSpecs['treg-veo'].endpoint,
        micro: tregSpecs['treg-veo'].micro,
      },
      {
        id: 'treg-seedance',
        label: 'Seedance 1 Lite · Treg',
        kind: 'video',
        available: treg,
        model: tregSpecs['treg-seedance'].endpoint,
        micro: tregSpecs['treg-seedance'].micro,
      },
      {
        id: 'openai-image',
        label: 'OpenAI Images',
        kind: 'image',
        available: openai,
        model: e.OPENAI_IMAGE_MODEL || frontierDefaults.openaiImage,
      },
      {
        id: 'gemini-image',
        label: 'Google Images',
        kind: 'image',
        available: google,
        model: e.GEMINI_IMAGE_MODEL || frontierDefaults.geminiImage,
      },
      {
        id: 'gemini-video',
        label: 'Google Video',
        kind: 'video',
        available: google,
        model: e.GEMINI_VIDEO_MODEL || frontierDefaults.geminiVideo,
      },
      {
        id: 'replicate-image',
        label: 'FLUX Schnell · Replicate',
        model: 'black-forest-labs/flux-schnell',
        kind: 'image',
        available: replicate,
      },
      {
        id: 'replicate-video',
        label: 'Wan 2.2 · Replicate',
        model: 'wan-video/wan-2.2-t2v-fast',
        kind: 'video',
        available: replicate,
      },
    ],
    voices: [
      { ...defaultVoice, label: 'Kokoro · local', available: true },
      {
        provider: 'elevenlabs',
        label: 'ElevenLabs',
        available: !!e.ELEVENLABS_API_KEY,
        id: e.ELEVENLABS_VOICE_ID || 'iP95p4xoKVk53GoZ742B',
        speed: 1,
        model: e.ELEVENLABS_MODEL || 'eleven_v4',
      },
      {
        provider: 'openai',
        label: 'OpenAI',
        available: openai,
        id: cloudVoiceDefaults.openai.id,
        speed: 1,
        model: e.OPENAI_VOICE_MODEL || cloudVoiceDefaults.openai.model,
      },
      {
        provider: 'gemini',
        label: 'Google',
        available: google,
        id: cloudVoiceDefaults.gemini.id,
        speed: 1,
        model: e.GEMINI_VOICE_MODEL || cloudVoiceDefaults.gemini.model,
      },
    ],
  }
}
export function authorizeVoice(voice: Voice, allowed: boolean) {
  if (voice.provider === 'kokoro') return
  if (!allowed) throw new Error('Confirm the cost of cloud narration before rendering.')
  const key = { openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', elevenlabs: 'ELEVENLABS_API_KEY' }[
    voice.provider
  ]
  if (!process.env[key]) throw new Error('Connect ' + voice.provider + ' or switch to a local voice.')
}

export function requestKey(route: Route, prompt: string) {
  return digest('media-request-1', route.id, route.model, prompt.trim())
}
const mediaHome = () => join(dataRoot(), 'generated')
export async function cachedAsset(key: string) {
  let data: { asset: string }
  try {
    data = await json(join(mediaHome(), key + '.json'))
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return
    throw error
  }
  try {
    return await getAsset(data.asset)
  } catch {
    throw new Error(
      'The previously generated file is missing. Restore the local assets before trying again.',
    )
  }
}
async function fetchAsset(route: Route, prompt: string, key: string, signal: AbortSignal) {
  if (route.id === 'openai-image' || route.id === 'gemini-image' || route.id === 'gemini-video') {
    return importAsset(
      await frontierMedia(
        route.id === 'openai-image' ? 'openai' : 'gemini',
        route.kind,
        prompt,
        signal,
      ),
      signal,
    )
  }
  if (route.id === 'replicate-image' || route.id === 'replicate-video') {
    return generateMedia({ kind: route.kind, prompt, acceptCharge: true }, signal)
  }
  return importAsset(
    await tregMedia(route, prompt, key, join(mediaHome(), key + '.task.json'), signal),
    signal,
  )
}

export async function runMedia(
  input: ProductionRequest,
  tools: Inventory,
  limits: Limits,
  outer: AbortSignal,
): Promise<{ asset: Asset; route: Route; reused: boolean }> {
  const { route: id, prompt } = ProductionRequest.parse(input)
  const route = tools.routes.find((r) => r.id === id)
  if (!route) throw new Error('Choose an installed tool.')
  const key = requestKey(route, prompt)
  const hit = await cachedAsset(key)
  if (hit) return { asset: hit, route, reused: true }
  await mkdir(mediaHome(), { recursive: true, mode: 0o700 })
  const lock = join(mediaHome(), key + '.lock')
  try {
    await mkdir(lock)
  } catch (error) {
    if (!hasCode(error, 'EEXIST')) throw error
    throw new Error(
      'This request is locked to avoid duplicate charges. Check pending jobs before retrying.',
    )
  }
  try {
    const hit = await cachedAsset(key)
    if (hit) return { asset: hit, route, reused: true }
    outer.throwIfAborted()
    checkCost(route, limits)
    const asset = await fetchAsset(
      route,
      prompt,
      key,
      AbortSignal.any([outer, AbortSignal.timeout(900000)]),
    )
    if (asset.kind !== route.kind) throw new Error('The provider returned an unexpected asset type.')
    await save(join(mediaHome(), key + '.json'), {
      route: id,
      model: route.model,
      asset: asset.id,
      created: new Date().toISOString(),
    })
    return { asset, route, reused: false }
  } finally {
    await rm(lock, { recursive: true, force: true })
  }
}
