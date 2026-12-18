import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CircleCheck,
  ClipboardCheck,
  Download,
  FileJson,
  FileText,
  Film,
  FolderDown,
  History,
  Lightbulb,
  Link2,
  MessageCircleQuestion,
  PencilLine,
  Play,
  RefreshCcw,
  Search,
  Settings2,
  Subtitles,
  Undo2,
  X,
} from 'lucide-react'
import { clock, locate, mediaUrl, type Anchor, type CourseView, type Movie } from '../shared/contracts'
import { courseModels, registeredCredits } from '../shared/catalog'
import type { Course, Lesson } from '../shared/schema'
import {
  api,
  Busy,
  coursePath,
  ErrorLine,
  message,
  Modal,
  progress,
  store,
  useStudio,
  type Position,
} from './studio'
import { LessonReview } from './LessonReview'
import { Player, remap } from './Player'
import { Tutor, type Revision } from './Tutor'
import { Edit } from './Edit'
import { Review, saveJSON } from './Review'

type Props = {
  id: string
  requested?: string
  at?: number
  initialVersion?: string
  onTitle: (title: string) => void
}
type Tab = 'transcript' | 'practice' | 'course' | 'versions'
const stamp = (d: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(d))

export function Watch({ id, requested, at, initialVersion, onTitle }: Props) {
  const { notify } = useStudio()
  const [view, setView] = useState<CourseView>()
  const [loadError, setLoadError] = useState('')
  const [target, setTarget] = useState<{ lesson: string; time?: number; play?: boolean }>()
  const video = useRef<HTMLVideoElement>(null)
  const [now, setNow] = useState(0)
  const [tab, setTab] = useState<Tab>('transcript')
  const [request, requestSet] = useState<{ anchor: Anchor; question: string } | null>(null)
  const [rewrite, setRewrite] = useState<Revision | null>(null)
  const [draft, setDraft] = useState<Course | null>(null)
  const [downloads, showDownloads] = useState(false)
  const [confirm, showConfirm] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [revision, setRevision] = useState(initialVersion)
  const [localLink, setLocalLink] = useState('')
  const [bookmark, setBookmark] = useState(at)
  useEffect(() => {
    if (at === undefined) return
    setBookmark(at)
    setRevision(initialVersion)
  }, [at, initialVersion, requested])
  const [saved, setSaved] = useState<Position>()
  const onSave = useCallback((p: Position) => setSaved(p), [])
  useEffect(() => {
    const controller = new AbortController()
    setLoadError('')
    api<CourseView>(
      'courses/' + id + (revision ? '?revision=' + revision : ''),
      undefined,
      controller.signal,
    )
      .then((data) => {
        setView(data)
        onTitle(data.active.course.title)
        store('current', data.id)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setLoadError(message(e))
      })
    return () => controller.abort()
  }, [id, refresh, revision, onTitle])
  const edition = view?.active
  const course = edition?.course
  const choice = requested || progress(id).last
  const lesson = course?.lessons.find((l) => l.id === choice) ?? course?.lessons[0]
  const li = course?.lessons.findIndex((l) => l === lesson) ?? 0
  const movie = lesson && edition?.media[lesson.id]
  const preview = !!view && view.history[0].id !== edition?.id
  const destination = target?.lesson === lesson?.id ? target : undefined
  const start =
    destination?.time ??
    (bookmark !== undefined && movie ? Math.min(movie.duration, bookmark) : undefined) ??
    (!lesson || !movie || preview ? 0 : remap(progress(id).positions[lesson.id], movie))
  useEffect(() => {
    if (
      bookmark === undefined ||
      !movie ||
      !edition ||
      (initialVersion && edition.id !== initialVersion)
    )
      return
    const time = Math.min(movie.duration, bookmark)
    if (video.current?.readyState) video.current.currentTime = time
    setNow(time)
    setBookmark(undefined)
  }, [movie, bookmark, initialVersion, edition])
  useEffect(() => {
    setSaved(lesson ? progress(id).positions[lesson.id] : undefined)
    setNow(start)
    setTarget(undefined)
    requestSet(null)
    if (lesson && !preview) {
      const info = progress(id)
      info.last = lesson.id
      store('progress:' + id, info)
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [edition?.id, lesson?.id])
  function setRequest(q: { anchor: Anchor; question: string } | null) {
    requestSet(q)
  }
  if (loadError)
    return (
      <div className="page stack">
        <ErrorLine error={loadError} />
        <a className="text-button" href="#/library">
          <ArrowLeft />
          Back to library
        </a>
      </div>
    )
  if (!view || !edition || !course || !lesson || !movie)
    return (
      <div className="page">
        <Busy>Opening the course…</Busy>
      </div>
    )
  const capture = (): Anchor => {
    video.current?.pause()
    const seconds = video.current?.currentTime ?? now
    const { cue } = locate(lesson, movie, seconds)
    return { seconds, lesson: lesson.id, section: cue.section, beat: cue.beat }
  }
  const go = (lessonId: string, time?: number, play = false) => {
    video.current?.pause()
    if (lessonId === lesson.id) {
      if (time !== undefined && video.current) {
        video.current.currentTime = time
        setNow(time)
        if (video.current.getBoundingClientRect().top < 0)
          window.scrollTo({ top: 0, behavior: 'instant' })
      }
      if (play) void video.current?.play().catch(() => notify('Press play to continue.'))
      return
    }
    setTarget({ lesson: lessonId, time, play })
    setTab('transcript')
    window.location.hash = coursePath(id, lessonId)
  }
  async function copyMoment() {
    if (!lesson || !edition) return
    const seconds = video.current?.currentTime ?? now
    const url = new URL(location.href)
    url.hash = coursePath(id, lesson.id) + '?t=' + seconds.toFixed(3) + '&v=' + edition.id
    try {
      await navigator.clipboard.writeText(url.href)
      notify('Local link copied for ' + clock(seconds) + ' in this version.')
    } catch {
      setLocalLink(url.href)
    }
  }
  const next = course.lessons[li + 1]
  const revise = (rev: Revision) => {
    video.current?.pause()
    setRewrite(rev)
    if (rev.direct) setDraft(edition.course)
  }
  const tag = String(li + 1).padStart(2, '0')
  const cancel = () => {
    setRewrite(null)
    setDraft(null)
  }
  const reload = () => {
    cancel()
    setRevision(undefined)
    setRefresh((n) => n + 1)
  }
  async function published() {
    if (!rewrite || !view) return
    const fresh = await api<CourseView>('courses/' + id)
    const at = rewrite.anchor
    const l =
      fresh.active.course.lessons.find((l) => l.id === at.lesson) ?? fresh.active.course.lessons[0]
    const m = fresh.active.media[l.id]
    const i = rewrite.mode === 'insert' ? at.beat + 1 : rewrite.mode === 'section' ? 0 : at.beat
    const cue = ['beat', 'section', 'insert'].includes(rewrite.mode)
      ? m.cues.find((c) => c.section === at.section && c.beat === i)
      : undefined
    setTarget({ lesson: l.id, time: cue?.start ?? 0 })
    if (l.id !== lesson?.id) window.location.hash = coursePath(id, l.id)
    setView(fresh)
    onTitle(fresh.active.course.title)
    cancel()
    setTab('transcript')
    notify('New version saved. You can return to the original in Versions.')
  }
  async function restore() {
    try {
      setRestoring(true)
      await api('courses/' + id + '/restore', { base: view!.history[0].id, revision: edition!.id })
      reload()
      showConfirm(false)
      notify('Restored as a new version.')
    } catch (e) {
      notify(message(e))
    } finally {
      setRestoring(false)
    }
  }
  const toggleDone = () => {
    const info = progress(id)
    const p = {
      ...info.positions[lesson.id],
      seconds: video.current?.currentTime ?? now,
      done: !saved?.done,
      movie: movie.id,
    }
    info.positions[lesson.id] = p
    store('progress:' + id, info)
    setSaved(p)
  }
  const versions = () => (
    <div className="history-list">
      <p className="fine">
        Open any version to watch it and read the questions from that cut. Restoring keeps your newer
        work.
      </p>
      {view.history.map((v, i) => (
        <button
          key={v.id}
          className="history-item"
          aria-pressed={v.id === edition.id}
          onClick={() => {
            video.current?.pause()
            setRevision(i === 0 ? undefined : v.id)
          }}
        >
          <History />
          <span>
            <strong>{v.label}</strong>
            <small>
              {stamp(v.created)}
              {i === 0 ? ' · Current version' : ''}
            </small>
          </span>
          {v.id === edition.id ? <Check /> : <Play />}
        </button>
      ))}
    </div>
  )
  return (
    <div className="watch-page">
      {preview && (
        <div className="preview-banner">
          <span>Watching an earlier version · {stamp(edition.created)}</span>
          <button onClick={() => showConfirm(true)}>
            <Undo2 />
            Restore
          </button>
          <button onClick={() => setRevision(undefined)}>
            Back to current version <X />
          </button>
        </div>
      )}
      <div className="watch-grid">
        <div className="screen">
          <Player
            key={edition.id + lesson.id}
            {...{ id, video, movie, lesson, start, preview, onSave }}
            playOnLoad={!!destination?.play}
            onTime={setNow}
            next={next ? () => go(next.id, 0, true) : undefined}
          />
          <div className="lesson-heading">
            <div>
              <div className="eyebrow">
                <span className="signal" /> Lesson {tag} <span className="divider-mark">/</span>{' '}
                {String(course.lessons.length).padStart(2, '0')}
              </div>
              <h1>{lesson.title}</h1>
            </div>
            <div className="watch-actions">
              {!preview && (
                <>
                  <button
                    className="secondary ask-here"
                    onClick={() =>
                      setRequest({ anchor: capture(), question: 'I’m lost. What just happened?' })
                    }
                  >
                    <MessageCircleQuestion />
                    I’m lost
                  </button>
                  <button
                    className="primary"
                    onClick={() => revise({ anchor: capture(), mode: 'beat', instruction: '' })}
                  >
                    <RefreshCcw />
                    Redo part
                  </button>
                </>
              )}
              <button
                className="icon bordered"
                title="Copy local link to this moment"
                aria-label="Copy moment link"
                onClick={copyMoment}
              >
                <Link2 />
              </button>
              <button
                className="icon bordered"
                title="Downloads"
                aria-label="Downloads"
                onClick={() => showDownloads(true)}
              >
                <Download />
              </button>
            </div>
          </div>
        </div>
        <Tutor
          key={edition.id}
          {...{ view, lesson, now, capture, go, revise, request, preview }}
          clear={() => setRequest(null)}
        />
        <div className="study">
          <div className="study-tabs">
            {(
              [
                ['transcript', 'Transcript', FileText],
                ['practice', 'Practice', ClipboardCheck],
                ['course', 'About', BookOpen],
                ['versions', 'Versions', History],
              ] as const
            ).map(([name, label, Icon]) => (
              <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
                <Icon />
                {label}
              </button>
            ))}
          </div>
          {!preview && (
            <div hidden={tab !== 'transcript'}>
              <LessonReview
                key={edition.id + lesson.id}
                view={view}
                lesson={lesson.id}
                revise={revise}
                jump={(seconds) => go(lesson.id, seconds)}
              />
            </div>
          )}
          {tab === 'transcript' && (
            <Transcript
              key={lesson.id}
              {...{ lesson, movie, now, preview, revise }}
              jump={(seconds) => go(lesson.id, seconds)}
            />
          )}
          {tab === 'practice' && (
            <Practice
              key={lesson.id}
              lesson={lesson}
              ask={preview ? undefined : (q) => setRequest({ anchor: capture(), question: q })}
            />
          )}
          {tab === 'course' && (
            <About
              course={course}
              change={
                !preview
                  ? () =>
                      revise({
                        anchor: capture(),
                        mode: 'course',
                        instruction:
                          'Adapt the whole course to my new background and desired depth. Keep an accessible introduction and build to the main idea.',
                      })
                  : undefined
              }
            />
          )}
          {tab === 'versions' && versions()}
          <div className="lesson-nav">
            {!preview && (
              <button className="text-button" aria-pressed={!!saved?.done} onClick={toggleDone}>
                <CircleCheck />
                {saved?.done ? 'Completed' : 'Mark complete'}
              </button>
            )}
            {next && (
              <button className="secondary" onClick={() => go(next.id)}>
                {next.title}
                <ArrowRight />
              </button>
            )}
          </div>
        </div>
      </div>
      {localLink && (
        <Modal title="Link to this moment" close={() => setLocalLink('')}>
          <label>
            Local link
            <input value={localLink} readOnly autoFocus onFocus={(e) => e.target.select()} />
          </label>
          <p className="fine">This link opens this exact version in the studio on this computer.</p>
        </Modal>
      )}
      {downloads && (
        <Downloads view={view} movie={movie} lesson={lesson} close={() => showDownloads(false)} />
      )}
      {confirm && (
        <Modal title="Restore this version?" close={() => showConfirm(false)} block={restoring}>
          <div className="stack">
            <p>
              This will make the version from {stamp(edition.created)} current again. Newer versions
              stay available.
            </p>
            <div className="actions">
              <button className="secondary" disabled={restoring} onClick={() => showConfirm(false)}>
                Cancel
              </button>
              <button className="primary" disabled={restoring} onClick={restore}>
                {restoring ? <Busy /> : <Undo2 />}Restore
              </button>
            </div>
          </div>
        </Modal>
      )}
      {rewrite && !draft && (
        <Edit
          view={view}
          revision={rewrite}
          close={cancel}
          review={(draft, rev) => {
            setRewrite(rev)
            setDraft(draft)
          }}
        />
      )}
      {draft && rewrite && (
        <Review
          initial={draft}
          edit={{
            id,
            base: edition.id,
            label: rewrite.instruction.slice(0, 155) || 'Edited the script',
            revision: rewrite,
            original: course,
          }}
          close={cancel}
          saved={published}
        />
      )}
    </div>
  )
}
function Transcript({
  lesson,
  movie,
  now,
  preview,
  revise,
  jump,
}: {
  lesson: Lesson
  movie: Movie
  now: number
  preview: boolean
  revise: (rev: Revision) => void
  jump: (sec: number) => void
}) {
  const [searching, search] = useState(false)
  const [term, setTerm] = useState('')
  const t = term.toLocaleLowerCase().trim()
  const active = locate(lesson, movie, now)
  const list = lesson.sections
    .map((section) => ({
      section,
      cues: movie.cues.filter(
        (c) =>
          c.section === section.id &&
          (!t ||
            section.title.toLowerCase().includes(t) ||
            section.beats[c.beat].say.toLocaleLowerCase().includes(t)),
      ),
    }))
    .filter((block) => block.cues.length)
  return (
    <div className="transcript">
      {searching && (
        <div className="find">
          <Search />
          <input
            autoFocus
            placeholder="Find in this lesson"
            type="search"
            aria-label="Find in this lesson"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          <button
            className="icon"
            aria-label="Close search"
            onClick={() => {
              search(false)
              setTerm('')
            }}
          >
            <X />
          </button>
        </div>
      )}
      {list.map(({ section, cues }, i) => {
        const anchor = {
          lesson: lesson.id,
          section: section.id,
          seconds: cues[0].start,
          beat: cues[0].beat,
        }
        return (
          <section key={section.id}>
            <div className="transcript-head">
              <h3>{section.title}</h3>
              {!preview && (
                <button
                  className="text-button"
                  onClick={() => revise({ mode: 'section', anchor, instruction: '' })}
                >
                  <RefreshCcw />
                  Redo section
                </button>
              )}
              {i === 0 && !searching && (
                <button
                  className="icon"
                  aria-label="Search transcript"
                  title="Search transcript"
                  onClick={() => search(true)}
                >
                  <Search />
                </button>
              )}
            </div>
            {cues.map((c) => (
              <div className={'cue' + (active.cue === c ? ' current' : '')} key={c.beat}>
                <button
                  className="cue-line"
                  aria-current={active.cue === c ? 'true' : undefined}
                  onClick={() => jump(c.start)}
                >
                  <time>{clock(c.start)}</time>
                  <span>{section.beats[c.beat].say}</span>
                </button>
                {!preview && (
                  <button
                    className="icon"
                    title="Edit this line and visual"
                    aria-label={'Edit at ' + clock(c.start)}
                    onClick={() =>
                      revise({
                        mode: 'beat',
                        anchor: { ...anchor, seconds: c.start, beat: c.beat },
                        instruction: 'Edited the script at ' + clock(c.start),
                        direct: true,
                      })
                    }
                  >
                    <PencilLine />
                  </button>
                )}
              </div>
            ))}
          </section>
        )
      })}
      {!list.length && <p className="fine">No matching lines in this lesson.</p>}
    </div>
  )
}
function Practice({ lesson, ask }: { lesson: Lesson; ask?: (q: string) => void }) {
  const [answer, setAnswer] = useState('')
  const { check } = lesson
  return (
    <div className="practice stack">
      <h2>{check.question}</h2>
      <textarea
        rows={3}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        maxLength={1450}
        placeholder="Work through your answer here…"
        aria-label="Your answer"
      />
      {check.hint && (
        <details>
          <summary>
            <Lightbulb />
            Give me a hint
          </summary>
          <p>{check.hint}</p>
        </details>
      )}
      <details>
        <summary>
          <ClipboardCheck />
          See the solution
        </summary>
        <p>{check.answer}</p>
      </details>
      {ask && (
        <button
          className="secondary"
          disabled={!answer.trim()}
          onClick={() =>
            ask(
              'Please check my reasoning on this practice question. ' +
                check.question +
                '\nMy answer is ' +
                answer,
            )
          }
        >
          <MessageCircleQuestion />
          Check my reasoning
        </button>
      )}
    </div>
  )
}
function About({ course, change }: { course: Course; change?: () => void }) {
  const t = course.teaching
  const models = courseModels(course)
  const localCredits = registeredCredits(course)
  return (
    <div className="about stack">
      <h2>{course.title}</h2>
      <p>{course.summary}</p>
      <h3>Starting point</h3>
      <p>{course.brief.background || 'No specific background given.'}</p>
      {t && (
        <>
          <p>
            <strong>Assumes </strong>
            {t.assumes.join(' · ') || 'No prior knowledge'}
          </p>
          <p>
            <strong>Introduces </strong>
            {t.introduces.join(' · ')}
          </p>
          <h3>How you’ll learn</h3>
          <p>{t.approach}</p>
          <h3>Where you’ll end up</h3>
          <p>{t.destination}</p>
        </>
      )}
      {change && (
        <button className="secondary" onClick={change}>
          <Settings2 />
          Change the depth
        </button>
      )}
      {(models.length > 0 || localCredits.length > 0) && (
        <>
          <h3>3D credits</h3>
          {localCredits.map((v) => (
            <p key={v}>{v}</p>
          ))}
          {models.map((m) => (
            <div key={m.file}>
              <p>{m.attribution}</p>
              <a href={m.url} target="_blank" rel="noreferrer">
                Model source <ArrowUpRight />
              </a>{' '}
              ·{' '}
              <a href={m.license} target="_blank" rel="noreferrer">
                License <ArrowUpRight />
              </a>
            </div>
          ))}
        </>
      )}
      {course.sources.length > 0 && (
        <>
          <h3>Further reading</h3>
          {course.sources.map((s, i) => (
            <a href={s.url} target="_blank" rel="noreferrer" key={i}>
              {s.label}
              <ArrowUpRight />
            </a>
          ))}
        </>
      )}
    </div>
  )
}
function Downloads({
  view,
  movie,
  lesson,
  close,
}: {
  view: CourseView
  movie: Movie
  lesson: Lesson
  close: () => void
}) {
  const { course, id } = view.active
  return (
    <Modal title="Downloads" close={close}>
      <div className="downloads stack compact">
        <h3>{lesson.title}</h3>
        <a href={mediaUrl(movie.id) + '?download=1'} download>
          <Film /> Video · {movie.height}p MP4 <Download />
        </a>
        <a href={mediaUrl(movie.id, 'captions.vtt') + '?download=1'} download>
          <Subtitles /> Captions · WebVTT <Download />
        </a>
        <a href={'/api/courses/' + view.id + '/transcript/' + lesson.id + '?revision=' + id} download>
          <FileText /> Transcript · Markdown <Download />
        </a>
        <hr />
        <h3>{course.title}</h3>
        <a href={'/api/courses/' + view.id + '/archive?revision=' + id} download>
          <FolderDown /> Offline course · ZIP <Download />
        </a>
        <a href={'/api/courses/' + view.id + '/archive?revision=' + id + '&audio=1'} download>
          <FolderDown /> Course with separate voice tracks · ZIP <Download />
        </a>
        <button onClick={() => saveJSON(course)}>
          <FileJson /> Editable source · JSON <Download />
        </button>
        <p className="fine">
          Separate tracks let you edit the video without recording unchanged lines again. Both ZIPs
          include your learner profile and notes. Check your audio rights before sharing.
        </p>
      </div>
    </Modal>
  )
}
