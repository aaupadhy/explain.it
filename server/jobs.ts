import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { readdir } from 'node:fs/promises'
import { dataRoot, json, save } from '../engine/files.ts'
import type { Job, Reporter } from '../shared/contracts.ts'
import { describeError } from '../shared/schema.ts'
import { Missing, Conflict } from './library.ts'

type Result = Pick<Job, 'courseId' | 'draft' | 'target' | 'screening' | 'suggestions'>
type Run = (signal: AbortSignal, report: Reporter) => Promise<Result>
const jobs = new Map<string, { job: Job; abort: AbortController }>()
const jobDir = () => join(dataRoot(), 'jobs')
const jobFile = (id: string) => join(jobDir(), id + '.json')
let tail = Promise.resolve()

export async function startJob(stage: string, run: Run) {
  if (jobs.size >= 6)
    throw new Conflict('The render queue is full. Wait for a job to finish or cancel one.')
  const job: Job = { id: randomUUID(), stage, done: 0, total: 1, state: 'queued' }
  const abort = new AbortController()
  jobs.set(job.id, { job, abort })
  try {
    await save(jobFile(job.id), job)
  } catch (e) {
    jobs.delete(job.id)
    throw e
  }
  const execute = async () => {
    try {
      abort.signal.throwIfAborted()
      job.state = 'running'
      const result = await run(abort.signal, (stage, done, total) =>
        Object.assign(job, { stage, done, total }),
      )
      const count = result.suggestions ?? result.screening?.cuts.length
      const stage = count
        ? 'Needs review · ' + count + (count === 1 ? ' suggestion' : ' suggestions')
        : 'Ready'
      Object.assign(job, result, { done: job.total, state: 'complete', stage })
    } catch (e) {
      if (abort.signal.aborted) Object.assign(job, { state: 'cancelled', stage: 'Cancelled' })
      else
        Object.assign(job, {
          state: 'failed',
          stage: 'Stopped',
          error: describeError(e).slice(0, 1700),
        })
    } finally {
      await save(jobFile(job.id), job)
      jobs.delete(job.id)
    }
  }
  tail = tail.then(execute, execute).catch(() => {
    job.state = 'failed'
    job.error = 'Could not save the job. Check your disk space.'
  })
  return { ...job }
}
export async function getJob(id: string): Promise<Job> {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Missing('Job not found.')
  const active = jobs.get(id)
  if (active) return active.job
  const record = await json<Job>(jobFile(id)).catch(() => {
    throw new Missing('Job not found.')
  })
  if (record.state === 'queued' || record.state === 'running')
    return {
      ...record,
      state: 'failed',
      error: 'Interrupted by a studio restart. Run again to reuse completed clips.',
    }
  return record
}
export function cancel(id: string) {
  const item = jobs.get(id)
  if (!item) throw new Missing('This job has already finished.')
  item.abort.abort()
  item.job.stage = 'Cancelling'
}
export async function recentJobs() {
  const files = await readdir(jobDir()).catch(() => [])
  return Promise.all(files.filter((f) => f.endsWith('.json')).map((f) => getJob(f.slice(0, -5))))
}
