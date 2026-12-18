import { finishRevision, type PreparedRevision } from './library.ts'
import type { Model } from '../shared/schema.ts'
import { fork } from 'node:child_process'
import type { Quality } from '../engine/render.ts'
import type { Course } from '../shared/schema.ts'
import type { Reporter } from '../shared/contracts.ts'

export type RenderTask = {
  course: Course
  quality: Quality
  cloudCharacters: number
  edit?: { id: string; base: string; label: string; force?: boolean }
}
export type RenderMessage =
  | { type: 'progress'; stage: string; done: number; total: number }
  | { type: 'result'; prepared: PreparedRevision }
  | { type: 'error'; error: string }

export async function renderInProcess(
  task: RenderTask,
  signal: AbortSignal,
  report: Reporter,
  screen?: Model,
) {
  signal.throwIfAborted()
  const {
    PATH,
    HOME,
    USERPROFILE,
    LANG,
    SystemRoot,
    TMPDIR,
    DISPLAY,
    XAUTHORITY,
    EXPLAIN_HOME,
    EXPLAIN_ALIGNMENT,
    BLENDER_PYTHON,
    BLENDER_DEVICE,
    MANIMGL_BIN,
    ELEVENLABS_API_KEY,
    HTTPS_PROXY,
    NO_PROXY,
    NODE_EXTRA_CA_CERTS,
  } = process.env
  const child = fork(new URL('./render-child.ts', import.meta.url), [], {
    env: {
      PATH,
      HOME,
      USERPROFILE,
      LANG,
      SystemRoot,
      TMPDIR,
      DISPLAY,
      XAUTHORITY,
      EXPLAIN_HOME,
      EXPLAIN_ALIGNMENT,
      BLENDER_PYTHON,
      BLENDER_DEVICE,
      MANIMGL_BIN,
      HTTPS_PROXY,
      NO_PROXY,
      NODE_EXTRA_CA_CERTS,
      OPENAI_API_KEY:
        task.cloudCharacters > 0 && task.course.voice.provider === 'openai'
          ? process.env.OPENAI_API_KEY
          : undefined,
      GEMINI_API_KEY:
        task.cloudCharacters > 0 && task.course.voice.provider === 'gemini'
          ? process.env.GEMINI_API_KEY
          : undefined,
      OPENAI_VOICE_MODEL: process.env.OPENAI_VOICE_MODEL,
      GEMINI_VOICE_MODEL: process.env.GEMINI_VOICE_MODEL,
      ELEVENLABS_API_KEY:
        task.cloudCharacters > 0 && task.course.voice.provider === 'elevenlabs'
          ? ELEVENLABS_API_KEY
          : undefined,
    },
    execArgv: ['--import', 'tsx'],
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
  })
  const abort = () => {
    if (child.connected) child.send('cancel', () => {})
  }
  signal.addEventListener('abort', abort, { once: true })
  try {
    const prepared = await new Promise<PreparedRevision>((resolve, reject) => {
      let result: RenderMessage | undefined
      child.on('message', (message: RenderMessage) => {
        if (message.type === 'progress') {
          if (!signal.aborted) report(message.stage, message.done, message.total)
        } else result = message
      })
      child.once('error', reject)
      child.once('close', () => {
        if (result?.type === 'result') resolve(result.prepared)
        else
          reject(
            new Error(
              result?.type === 'error'
                ? result.error
                : 'The renderer exited before publishing. Your previous version is safe.',
            ),
          )
      })
      child.send(task, (e) => {
        if (e) reject(e)
      })
    })
    signal.throwIfAborted()
    const view = await finishRevision(
      prepared,
      task.edit,
      screen ? { model: screen, signal, report } : undefined,
    )
    return { courseId: view.id, suggestions: view.suggestions }
  } finally {
    signal.removeEventListener('abort', abort)
    if (child.connected) child.disconnect()
  }
}
