import type { Key } from './tools.ts'

// These are links to the provider's own pages. This catalog never holds credentials.
type Connection = { name: string; key: Key; roles: string[]; url?: string; help: string }
export const connections = {
  elevenlabs: {
    name: 'ElevenLabs',
    key: 'ELEVENLABS_API_KEY',
    roles: ['speech'],
    url: 'https://elevenlabs.io/app/developers/api-keys',
    help: 'Create a restricted key with Text to Speech access. Set an expiry and a credit limit that fits your plan.',
  },
  openai: {
    name: 'OpenAI',
    key: 'OPENAI_API_KEY',
    roles: ['teacher', 'image', 'speech'],
    url: 'https://platform.openai.com/api-keys',
    help: 'Choose an API project with access to the models you plan to use. ChatGPT users can also sign in to Codex for writing.',
  },
  gemini: {
    name: 'Google Gemini',
    key: 'GEMINI_API_KEY',
    roles: ['teacher', 'image', 'video', 'speech'],
    url: 'https://aistudio.google.com/apikey',
    help: 'Choose your Google AI Studio project. Some media models need separate access or billing.',
  },
  anthropic: {
    name: 'Anthropic',
    key: 'ANTHROPIC_API_KEY',
    roles: ['teacher'],
    url: 'https://platform.claude.com/settings/keys',
    help: 'Choose the workspace you want to use for writing and reviewing lessons.',
  },
  treg: {
    name: 'Treg',
    key: 'TREG_TOKEN',
    roles: ['image', 'video'],
    url: 'https://treg.to/',
    help: 'If you already use the Treg CLI, run treg login locally instead. Check the available balance before producing footage.',
  },
  replicate: {
    name: 'Replicate',
    key: 'REPLICATE_API_TOKEN',
    roles: ['image', 'video'],
    url: 'https://replicate.com/account/api-tokens',
    help: 'Choose a token for the image and video models you want to use.',
  },
  compatible: {
    name: 'OpenAI-compatible server',
    key: 'COMPATIBLE_API_KEY',
    roles: ['teacher'],
    help: 'Configure COMPATIBLE_BASE_URL and COMPATIBLE_MODEL on the studio server first. Local servers such as Ollama may need no key.',
  },
} satisfies Record<string, Connection>
export type ConnectionId = keyof typeof connections
export const providers = Object.keys(connections) as ConnectionId[]
export function connection(id?: string): Connection | undefined {
  return id && Object.hasOwn(connections, id) ? connections[id as ConnectionId] : undefined
}
export function connectionPath(id: ConnectionId) {
  return '#/connect/' + id
}
