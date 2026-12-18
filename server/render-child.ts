import type { RenderMessage, RenderTask } from './render-process.ts'
import { publish } from './library.ts'
import { describeError } from '../shared/schema.ts'

const controller = new AbortController()
function send(event: RenderMessage) {
  if (process.connected) process.send?.(event)
}
process.on('disconnect', () => controller.abort())
process.on('message', (message) => {
  if (message === 'cancel') controller.abort()
})
process.once('message', async (task: RenderTask) => {
  try {
    const view = await publish(
      task.course,
      {
        quality: task.quality,
        signal: controller.signal,
        speech: { remaining: task.cloudCharacters },
        report: (stage, done, total) => send({ type: 'progress', stage, done, total }),
      },
      task.edit,
    )
    send({ type: 'result', courseId: view.id })
  } catch (error) {
    send({ type: 'error', error: describeError(error).slice(0, 1500) })
  } finally {
    if (process.connected) process.disconnect()
  }
})
