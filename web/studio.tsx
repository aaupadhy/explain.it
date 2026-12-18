import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Copy, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import type { Health, Job } from '../shared/contracts'
import type { Choices } from '../shared/tools'
import type { Brief, Course, Engine, Model, Palette, Reference, Voice } from '../shared/schema'

export type Production = {
  brief: Brief
  voice: Voice
  palette: Palette
  engine: Engine
  sources: Reference[]
}
export type Quality = 'draft' | 'hd' | 'full'
export interface Preferences {
  model: Model | null
  voice: Voice
  quality: Quality
  palette: Palette
  engine: Engine
  review: boolean
  reviewer?: Model
  choices: Choices
  direct: boolean
  voiceAuto: boolean
  teacherAuto: boolean
}
export const Studio = createContext<{
  status: Health
  settings: Preferences
  update: (values: Partial<Preferences>) => void
  configure: () => void
  refreshStatus: () => Promise<Health>
  notify: (message: string) => void
}>(null!)
export const useStudio = () => useContext(Studio)

export async function api<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const binary = body instanceof File
  const res = await fetch(
    '/api/' + url,
    body === undefined
      ? { signal }
      : {
          method: 'POST',
          signal,
          headers: {
            'Content-Type': binary ? 'application/octet-stream' : 'application/json',
            'X-Explain-Studio': '1',
          },
          body: binary ? body : JSON.stringify(body),
        },
  )
  const value = await res.json().catch(() => {
    throw new Error('The studio is not responding. Check that it is running.')
  })
  if (!res.ok) throw new Error(value.error ?? 'Something went wrong.')
  return value as T
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
export function recommendedTeacher(status: Health) {
  const priority = ['openai', 'gemini', 'anthropic', 'codex', 'compatible', 'claude']
  for (const provider of priority) {
    const route = status.models.find((m) => m.available && m.provider === provider)
    if (route) return route
  }
}
export const coursePath = (id: string, lesson?: string) =>
  '#/watch/' + id + (lesson ? '/' + lesson : '')
export function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem('explain:' + key)
    return v === null ? fallback : JSON.parse(v)
  } catch {
    return fallback
  }
}
export function store(key: string, item: unknown) {
  try {
    localStorage.setItem('explain:' + key, JSON.stringify(item))
  } catch {
    return
  }
}
export type Position = {
  seconds: number
  done: boolean
  section?: string
  beat?: number
  fraction?: number
  movie?: string
}
export interface Progress {
  last?: string
  positions: Record<string, Position>
}
export const progress = (id: string) => read<Progress>('progress:' + id, { positions: {} })
export const ratio = (n: number, d: number) => Math.max(0, Math.min(1, d > 0 ? n / d : 0))

export function ErrorLine({ error }: { error: string }) {
  if (!error) return null
  return (
    <div className="error-line" role="alert">
      <TriangleAlert size={18} />
      <span>{error}</span>
    </div>
  )
}
export function Busy({ children }: { children?: ReactNode }) {
  return (
    <span className="busy" role="status">
      <LoaderCircle className="spin" size={18} />
      {children}
    </span>
  )
}
export function Modal({
  title,
  close,
  children,
  large = false,
  block = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  large?: boolean
  block?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={large ? 'wide-dialog' : ''}
      onCancel={(e) => {
        e.preventDefault()
        if (!block) close()
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current && !block) {
          const rect = ref.current.getBoundingClientRect()
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            close()
        }
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        {!block && (
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        )}
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  )
}
export function CopyButton({ value, label = 'Copy prompt' }: { value: string; label?: string }) {
  const [copied, set] = useState(false)
  const { notify } = useStudio()
  return (
    <button
      type="button"
      className="secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          set(true)
          setTimeout(() => set(false), 1800)
        } catch {
          notify('Select the text to copy it manually.')
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : label}
    </button>
  )
}
export function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string
  onChange: (value: string) => void
  options: [string, string, boolean?][]
  label: string
}) {
  return (
    <div className="select">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, name, disabled]) => (
          <option key={id} value={id} disabled={disabled}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
export function Handoff({
  prompt,
  onSubmit,
  busy = false,
}: {
  prompt: string
  onSubmit: (value: string) => void
  busy?: boolean
}) {
  const [raw, set] = useState('')
  return (
    <div className="stack compact handoff">
      <p>Copy this prompt into your preferred chat. Paste the JSON reply here to continue.</p>
      <details>
        <summary>View prompt</summary>
        <textarea rows={5} readOnly value={prompt} aria-label="Prompt to copy" />
      </details>
      <CopyButton value={prompt} />
      <textarea
        rows={5}
        value={raw}
        onChange={(e) => set(e.target.value)}
        placeholder="Paste the reply here"
        aria-label="Model response"
      />
      <button className="primary" disabled={busy || !raw.trim()} onClick={() => onSubmit(raw)}>
        {busy ? <Busy /> : 'Use reply'}
      </button>
    </div>
  )
}

export function useJob() {
  const [job, setJob] = useState<Job | null>(null)
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )
  async function start(path: string, input: unknown, done: (result: Job) => void) {
    const stop = new AbortController()
    active.current?.abort()
    active.current = stop
    setError('')
    setJob({ id: '', state: 'queued', stage: 'Starting', done: 0, total: 1 })
    try {
      let item = await api<Job>(path, input, stop.signal)
      store('last-job', item.id)
      while (item.state === 'running' || item.state === 'queued') {
        setJob(item)
        await new Promise((resolve) => setTimeout(resolve, 700))
        item = await api<Job>('jobs/' + item.id, undefined, stop.signal)
      }
      if (item.state === 'failed') throw new Error(item.error || 'This job failed.')
      if (item.state === 'complete') {
        done(item)
        store('last-job', '')
      }
    } catch (e) {
      if (!stop.signal.aborted) setError(message(e))
    } finally {
      if (!stop.signal.aborted) setJob(null)
    }
  }
  return {
    job,
    error,
    setError,
    start,
    cancel: async () => {
      if (job?.id) await api('jobs/' + job.id + '/cancel', {}).catch((e) => setError(message(e)))
    },
  }
}
export function JobStatus({ job, cancel }: { job: Job; cancel: () => void }) {
  return (
    <div className="job box" aria-live="polite">
      <div className="row">
        <Busy>{job.stage}</Busy>
        <button className="text-button" disabled={!job.id} onClick={cancel}>
          Cancel
        </button>
      </div>
      <progress max={Math.max(1, job.total)} value={job.done || undefined} aria-label="Job progress" />
      <p className="fine">
        Completed clips are cached. You can recover work from the library if you leave this page.
      </p>
    </div>
  )
}
export function providerName(settings: Preferences, status: Health) {
  return status.models.find((m) => m.provider === settings.model?.provider)?.label ?? 'Copy and paste'
}
export function lessonStats(course: Course) {
  const all = course.lessons.flatMap((l) => l.sections.flatMap((s) => s.beats))
  return {
    beats: all.length,
    chars: all.reduce((n, b) => n + b.say.length, 0),
    words: all.reduce((n, b) => n + b.say.split(/\s+/).length, 0),
  }
}
