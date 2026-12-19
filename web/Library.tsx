import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  Trash2,
  FileUp,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { Course, describeError } from '../shared/schema'
import {
  clock,
  mediaUrl,
  type Card,
  type Job,
  type CourseView,
  type DraftTarget,
  type DraftSummary,
  type DraftEntry,
} from '../shared/contracts'
import {
  api,
  Busy,
  coursePath,
  ErrorLine,
  JobStatus,
  message,
  Modal,
  progress,
  read,
  store,
} from './studio'
import { Review, type EditBase } from './Review'

export function Library() {
  const [opening, setOpening] = useState(false)
  const [cards, setCards] = useState<Card[]>()
  const [draft, setDraft] = useState<Course>()
  const [edit, setEdit] = useState<EditBase>()
  const [drafts, setDrafts] = useState<DraftSummary[]>([])
  const [discard, setDiscard] = useState<DraftSummary>()
  const [stale, setStale] = useState<Course>()
  const [term, setTerm] = useState('')
  const [error, setError] = useState('')
  const [jobId, pickJob] = useState(() => read('last-job', ''))
  const [job, setJob] = useState<Job>()
  const [refresh, reload] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([
      api<Card[]>('courses', undefined, controller.signal),
      api<DraftSummary[]>('drafts', undefined, controller.signal),
    ])
      .then(([courses, items]) => {
        setCards(courses)
        setDrafts(items)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e))
      })
    return () => controller.abort()
  }, [refresh])
  useEffect(() => {
    if (!jobId) return
    const controller = new AbortController()
    let timer: number
    const load = async () => {
      try {
        const item = await api<Job>('jobs/' + jobId, undefined, controller.signal)
        setJob(item)
        if (item.state === 'running' || item.state === 'queued') timer = window.setTimeout(load, 1000)
        else if (item.courseId) reload((n) => n + 1)
      } catch (e) {
        if (!controller.signal.aborted) setError(message(e))
      }
    }
    void load()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [jobId])
  const dismiss = () => {
    pickJob('')
    store('last-job', '')
    setJob(undefined)
  }
  const recover = async (course: Course, target?: DraftTarget) => {
    setError('')
    setEdit(undefined)
    try {
      if (target) {
        const { active } = await api<CourseView>('courses/' + target.id)
        if (active.id !== target.base) {
          setStale(course)
          return
        }
        setEdit({
          id: target.id,
          base: target.base,
          label: target.label,
          revision: { anchor: target.anchor, mode: target.mode, instruction: target.label },
          original: active.course,
        })
      }
      setDraft(course)
    } catch (e) {
      setError(message(e))
    }
  }
  async function openDraft(id: string) {
    try {
      const item = await api<DraftEntry>('drafts/' + id)
      await recover(item.course, item.target)
    } catch (e) {
      setError(message(e))
    }
  }
  async function remove() {
    if (!discard) return
    try {
      await api('drafts/' + discard.id + '/discard', {})
      reload((n) => n + 1)
    } catch (e) {
      setError(message(e))
    } finally {
      setDiscard(undefined)
    }
  }
  const upload = async (file: File) => {
    if (opening) return
    setOpening(true)
    setError('')
    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        if (file.size > 2 * 1024 ** 3) throw new Error('Choose an explain.it course ZIP up to 2 GiB.')
        const res = await fetch('/api/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/zip', 'X-Explain-Studio': '1' },
          body: file,
        })
        const result = await res.json()
        if (!res.ok) throw new Error(result.error || 'Could not open this course archive.')
        location.hash = coursePath(result.id)
        return
      }
      if (file.size > 3000000) throw new Error('Choose a course JSON file under 3 MB.')
      const data = Course.parse(JSON.parse(await file.text()))
      setEdit(undefined)
      setDraft(data)
    } catch (e) {
      setError(describeError(e))
    } finally {
      setOpening(false)
    }
  }
  const results = cards?.filter((c) =>
    (c.title + ' ' + c.summary).toLocaleLowerCase().includes(term.trim().toLocaleLowerCase()),
  )
  return (
    <div className="page library">
      <div className="library-head">
        <div>
          <div className="eyebrow">
            <span className="signal" /> Saved on this computer
          </div>
          <h1>Your library</h1>
        </div>
        <div className="library-tools">
          <div className="find">
            <Search />
            <input
              type="search"
              aria-label="Search your library"
              placeholder="Search your library"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>
          <label className="upload secondary">
            {opening ? <Busy /> : <FileUp />}
            {opening ? 'Opening course…' : 'Import course'}
            <input
              type="file"
              disabled={opening}
              accept=".zip,.json,application/zip,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void upload(file)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </div>
      <ErrorLine error={error} />
      {job &&
        (job.state === 'running' || job.state === 'queued' ? (
          <JobStatus
            job={job}
            cancel={() => void api('jobs/' + jobId + '/cancel', {}).catch((e) => setError(message(e)))}
          />
        ) : (
          <div className="recovery box row">
            <span>
              {job.error ||
                (job.draft
                  ? 'A draft is ready for review.'
                  : job.courseId
                    ? 'Your video is ready.'
                    : 'Job canceled.')}
            </span>
            {job.draft && (
              <button className="text-button" onClick={() => void recover(job.draft!, job.target)}>
                Open draft <ArrowRight />
              </button>
            )}
            {job.courseId && (
              <a href={coursePath(job.courseId, job.screening?.lesson)}>
                {job.screening ? 'Open reviewed lesson' : 'Watch course'}
              </a>
            )}
            <button className="icon" aria-label="Dismiss" onClick={dismiss}>
              <X />
            </button>
          </div>
        ))}
      {!cards && !error && <Busy>Loading library…</Busy>}
      {drafts.length > 0 && !term && (
        <section className="draft-list">
          <h3>
            <Bookmark />
            Saved drafts
          </h3>
          {drafts.map((d) => (
            <div className="draft-item" key={d.id}>
              <button onClick={() => void openDraft(d.id)}>
                <span>
                  <strong>{d.title}</strong>
                  <small>
                    {d.label || d.lessons + (d.lessons === 1 ? ' lesson' : ' lessons')} ·{' '}
                    {new Date(d.created).toLocaleDateString()}
                  </small>
                </span>
                <ArrowRight />
              </button>
              <button
                className="icon"
                aria-label={'Discard draft of ' + d.title}
                onClick={() => setDiscard(d)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </section>
      )}
      <div className="shelf">
        {results?.map((c) => {
          const info = progress(c.id)
          const completed = Object.values(info.positions).filter((p) => p.done).length
          return (
            <a className="course-card" key={c.id} href={coursePath(c.id)}>
              <div className="cover">
                <img alt="" src={mediaUrl(c.poster, 'poster.jpg')} />
                <span>
                  <Play fill="currentColor" /> {clock(c.duration)}
                </span>
              </div>
              <div className="card-stats">
                {c.lessons} {c.lessons === 1 ? 'video' : 'videos'} <span>·</span>{' '}
                {completed === c.lessons ? (
                  <>
                    <Check />
                    Complete
                  </>
                ) : completed > 0 ? (
                  completed + ' complete'
                ) : info.last ? (
                  'Continue watching'
                ) : (
                  'Start watching'
                )}
              </div>
              <h2>{c.title}</h2>
              <p>{c.summary}</p>
            </a>
          )
        })}
        {!term && (
          <a className="new-card" href="#/new">
            <Plus /> New explanation
          </a>
        )}
      </div>
      {term && results?.length === 0 && (
        <div className="no-results">
          <BookOpen />
          No videos found.{' '}
          <button className="text-button" onClick={() => setTerm('')}>
            Clear search
          </button>
        </div>
      )}
      {discard && (
        <Modal title="Discard this draft?" close={() => setDiscard(undefined)}>
          <div className="stack">
            <p>
              Only this saved script for {discard.title} will be removed. Published videos and their
              history will stay in your library.
            </p>
            <div className="actions">
              <button className="secondary" onClick={() => setDiscard(undefined)}>
                Keep draft
              </button>
              <button className="primary" onClick={remove}>
                Discard draft
              </button>
            </div>
          </div>
        </Modal>
      )}
      {stale && (
        <Modal title="A newer version is available" close={() => setStale(undefined)}>
          <div className="stack">
            <p>
              The original course has changed since this draft. You can still render it as a separate
              course.
            </p>
            <div className="actions">
              <button className="secondary" onClick={() => setStale(undefined)}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => {
                  setDraft(stale)
                  setStale(undefined)
                }}
              >
                Open as a copy
              </button>
            </div>
          </div>
        </Modal>
      )}
      {draft && (
        <Review
          initial={draft}
          edit={edit}
          close={() => {
            setDraft(undefined)
            setEdit(undefined)
            reload((n) => n + 1)
          }}
          saved={(id) => {
            dismiss()
            window.location.hash = coursePath(id)
          }}
        />
      )}
    </div>
  )
}
