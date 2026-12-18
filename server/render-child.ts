import type { RenderMessage, RenderTask } from './render-process.ts'
import { prepareRevision } from './library.ts'
import { describeError } from '../shared/schema.ts'

const controller = new AbortController()
// A prepared edition can exceed the IPC write buffer. Disconnect only
// after the complete final message has reached the parent's channel.
function finish(event: Exclude<RenderMessage, { type: 'progress' }>) {
  return new Promise<void>((resolve) => {
    if (!process.connected || !process.send) return resolve()
    process.send(event, (error: Error | null) => {
      if (error) process.exitCode = 1
      resolve()
    })
  })
}
process.on('disconnect', () => controller.abort())
process.on('message', (message) => {
  if (message === 'cancel') controller.abort()
})
process.once('message', async (task: RenderTask) => {
  try {
    const prepared = await prepareRevision(
      task.course,
      {
        quality: task.quality,
        signal: controller.signal,
        speech: { remaining: task.cloudCharacters },
        report: (stage, done, total) => {
          if (process.connected) process.send?.({ type: 'progress', stage, done, total }, () => {})
        },
      },
      task.edit,
    )
    await finish({ type: 'result', prepared })
  } catch (error) {
    await finish({ type: 'error', error: describeError(error).slice(0, 1500) })
  } finally {
    if (process.connected) process.disconnect()
  }
})
