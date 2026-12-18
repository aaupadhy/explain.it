import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  AudioLines,
  BookOpen,
  Check,
  ChevronRight,
  CornerDownRight,
  Film,
  Lightbulb,
  ListVideo,
  MessageCircle,
  MessageCircleQuestion,
  Pause,
  Play,
  RefreshCcw,
  Square,
  X,
} from 'lucide-react'
import { clock, mediaUrl, type Anchor, type CourseView, type Question } from '../shared/contracts'
import type { Lesson, Mode } from '../shared/schema'
import {
  api,
  Busy,
  ErrorLine,
  Handoff,
  message,
  progress,
  providerName,
  ratio,
  useStudio,
} from './studio'

import { RememberPreference } from './LearnerMemory'

const MathExpression = lazy(() => import('./MathExpression'))
export type Revision = {
  anchor: Anchor
  mode: Mode
  through?: number
  instruction: string
  direct?: boolean
}
type Request = { anchor: Anchor; question: string }
type Props = {
  view: CourseView
  lesson: Lesson
  now: number
  capture: () => Anchor
  go: (id: string, at?: number) => void
  revise: (rev: Revision) => void
  request: Request | null
  clear: () => void
  preview: boolean
}
function excerpt(view: CourseView, anchor: Anchor) {
  return view.active.course.lessons
    .find((l) => l.id === anchor.lesson)
    ?.sections.find((s) => s.id === anchor.section)?.beats[anchor.beat]?.say
}
function Playlist({
  view,
  lesson,
  go,
  now,
  preview,
}: Pick<Props, 'view' | 'lesson' | 'go' | 'now' | 'preview'>) {
  const {
    active: { course, media },
  } = view
  const info = progress(view.id)
  const completed = course.lessons.filter((l) => info.positions[l.id]?.done).length
  const total = Object.values(media).reduce((n, m) => n + m.duration, 0)
  return (
    <div className="playlist">
      <div className="playlist-meta">
        <span>
          {course.lessons.length} {course.lessons.length === 1 ? 'lesson' : 'lessons'} · {clock(total)}
        </span>
        {!preview && (
          <span>
            {completed} of {course.lessons.length} complete
          </span>
        )}
      </div>
      <ol>
        {course.lessons.map((l, i) => {
          const active = l.id === lesson.id
          const pos = preview ? undefined : info.positions[l.id]
          const { duration, id } = media[l.id]
          const time = active ? now : pos?.seconds || 0
          return (
            <li key={l.id}>
              <button
                aria-current={active ? 'step' : undefined}
                onClick={() => go(l.id, active ? 0 : undefined)}
              >
                <span className="lesson-index">
                  {active ? <AudioLines /> : pos?.done ? <Check /> : String(i + 1).padStart(2, '0')}
                </span>
                <span className="thumbnail">
                  <img alt="" src={mediaUrl(id, 'poster.jpg')} />
                  <span>{clock(duration)}</span>
                  {!!time && (
                    <i style={{ width: (pos?.done ? 100 : 100 * ratio(time, duration)) + '%' }} />
                  )}
                </span>
                <span className="item-title">{l.title}</span>
                <span className="playlist-play">
                  <Play fill="currentColor" />
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function Tutor({ view, lesson, now, capture, go, revise, request, clear, preview }: Props) {
  const { status, settings, configure } = useStudio()
  const [tab, setTab] = useState<'lessons' | 'ask'>('lessons')
  const [items, setItems] = useState<Question[]>([])
  const [pending, setPending] = useState<Request | null>(null)
  const [manual, setManual] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState('')
  const [pin, setPin] = useState<Anchor | null>(null)
  const [follow, setFollow] = useState<Anchor | null>(null)
  const active = useRef<AbortController | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const endpoint = 'courses/' + view.id
  const { active: edition } = view
  const inLesson = items.filter((q) => q.anchor.lesson === lesson.id)
  const target = pin ?? follow
  useEffect(() => {
    const c = new AbortController()
    api<Question[]>(endpoint + '/questions?revision=' + edition.id, undefined, c.signal)
      .then((old) =>
        setItems((current) => [...old, ...current.filter((q) => !old.some((o) => o.id === q.id))]),
      )
      .catch((e) => {
        if (!c.signal.aborted) setError(message(e))
      })
    return () => {
      c.abort()
      active.current?.abort()
    }
  }, [endpoint, edition.id])
  useEffect(() => {
    const node = scroll.current
    if (!node || tab !== 'ask') return
    const element = node.querySelector('[data-last]')
    if (element)
      node.scrollTop =
        (element as HTMLElement).offsetTop - parseFloat(getComputedStyle(node).paddingTop)
  }, [tab, pending, items, manual, lesson.id])
  useEffect(() => {
    setPin(null)
    setFollow(null)
    setDraft('')
    setError('')
    setManual('')
    setPending(null)
    active.current?.abort()
    setBusy(false)
  }, [lesson.id])
  const ask = async (req: Request, reply?: string) => {
    if (!req.question.trim() || preview) return
    if (panel.current && panel.current.getBoundingClientRect().top > window.innerHeight * 0.58)
      panel.current.scrollIntoView({ block: 'start' })
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setTab('ask')
    setPending(req)
    setError('')
    setPin(null)
    setFollow(null)
    setDraft('')
    if (field.current) field.current.style.height = 'auto'
    try {
      const data = await api<Question | { prompt: string }>(
        endpoint + '/ask',
        {
          base: edition.id,
          ...req,
          model: settings.model
            ? {
                ...settings.model,
                vision:
                  status.ffmpeg && (settings.model.vision ?? settings.model.provider !== 'compatible'),
              }
            : undefined,
          manual: reply,
          promptOnly: !settings.model && !reply,
        },
        controller.signal,
      )
      if ('prompt' in data) {
        setManual(data.prompt)
        return
      }
      setItems((old) => [...old, data])
      setManual('')
      setPending(null)
    } catch (e) {
      if (!controller.signal.aborted) setError(message(e))
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  useEffect(() => {
    if (!request) return
    clear()
    setManual('')
    void ask(request)
    if (panel.current && panel.current.getBoundingClientRect().top > window.innerHeight * 0.55)
      panel.current.scrollIntoView({ block: 'start' })
  }, [request])
  const cancel = () => {
    active.current?.abort()
    setDraft(pending?.question ?? '')
    setPin(pending?.anchor ?? null)
    setManual('')
    setPending(null)
    setError('')
    setBusy(false)
  }
  const jump = (anchor: Anchor) => go(anchor.lesson, anchor.seconds)
  const followUp = (anchor: Anchor) => {
    capture()
    setFollow(anchor)
    setPin(null)
    field.current?.focus()
  }
  const composer = !preview && (
    <div className="composer">
      {target && (
        <div className="pin">
          <button onClick={() => jump(target)}>
            <Pause /> {clock(target.seconds)} <span>{excerpt(view, target)}</span>
          </button>
          <button
            aria-label="Use current playback time"
            onClick={() => {
              setPin(null)
              setFollow(null)
            }}
          >
            <X />
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) void ask({ question: draft.trim(), anchor: target ?? capture() })
        }}
      >
        <textarea
          placeholder={'Ask about ' + clock(target?.seconds ?? now) + '…'}
          aria-label="Ask about this moment"
          rows={1}
          onFocus={() => {
            const at = capture()
            if (!follow && !pin) setPin(at)
          }}
          onInput={(e) => {
            const el = e.currentTarget
            el.style.height = 'auto'
            el.style.height = el.scrollHeight + 'px'
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
          maxLength={2000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          ref={field}
          disabled={!!pending}
        />
        <div className="send-row">
          <button
            className="lost-shortcut"
            type="button"
            onClick={() => {
              if (!pending)
                void ask({ question: "I'm lost. What just happened?", anchor: target ?? capture() })
            }}
            disabled={!!pending}
          >
            <MessageCircleQuestion />
            I’m lost
          </button>
          {pending ? (
            <button
              className="send"
              type="button"
              title="Cancel request"
              aria-label="Cancel question"
              onClick={cancel}
            >
              <Square fill="currentColor" />
            </button>
          ) : (
            <button
              className="send"
              type="submit"
              disabled={!draft.trim()}
              title="Ask"
              aria-label="Send question"
            >
              <ArrowUp />
            </button>
          )}
        </div>
      </form>
      {tab === 'ask' && (
        <button className="provider-link" onClick={configure}>
          {providerName(settings, status)}
          {settings.model &&
          (settings.model.vision ?? settings.model.provider !== 'compatible') &&
          status.ffmpeg
            ? ' · Includes frame'
            : ''}{' '}
          <ChevronRight />
        </button>
      )}
    </div>
  )
  const promptBlock = (q: Request) => (
    <div className="asked">
      <button className="time-link" onClick={() => jump(q.anchor)}>
        <Play fill="currentColor" />
        {clock(q.anchor.seconds)}
      </button>
      <span>{q.question}</span>
    </div>
  )
  return (
    <aside className={'sidebar ' + tab} ref={panel} aria-label="Course companion">
      <div className="panel-tabs">
        <button aria-pressed={tab === 'lessons'} onClick={() => setTab('lessons')}>
          <ListVideo />
          Lessons
        </button>
        <button
          aria-pressed={tab === 'ask'}
          onClick={() => {
            setTab('ask')
            if (!preview && !pending) {
              capture()
              setTimeout(() => field.current?.focus(), 0)
            }
          }}
        >
          <MessageCircle />
          Ask{busy ? <Busy /> : inLesson.length > 0 ? <small>{inLesson.length}</small> : null}
        </button>
      </div>
      {tab === 'lessons' ? (
        <Playlist {...{ view, lesson, go, now, preview }} />
      ) : (
        <div ref={scroll} className="dialogue">
          {!inLesson.length && !pending && (
            <div className="tutor-intro">
              <div className="tip-mark">
                <Lightbulb />
              </div>
              <h3>{preview ? 'Earlier questions' : 'Where did you lose the thread?'}</h3>
              <p>
                {preview
                  ? 'This lesson has no questions from that version.'
                  : 'I can use the current line, the diagram and the steps that led here. Even “I’m lost” is enough.'}
              </p>
              {!preview &&
                [
                  'Walk me through the last step',
                  'Try a concrete example',
                  'What can I skip for now?',
                ].map((question) => (
                  <button
                    key={question}
                    onClick={() => void ask({ question, anchor: target ?? capture() })}
                  >
                    <CornerDownRight />
                    {question}
                  </button>
                ))}
            </div>
          )}
          {inLesson.map((q, i) => (
            <article
              className="answer"
              key={q.id}
              data-last={i === inLesson.length - 1 && !pending ? 'yes' : undefined}
            >
              {promptBlock(q)}
              <h3>{q.answer.headline}</h3>
              <p>{q.answer.explanation}</p>
              {!preview && (
                <button
                  className="secondary show-in-video"
                  onClick={() =>
                    revise({ mode: 'insert', anchor: q.anchor, instruction: q.answer.change })
                  }
                >
                  <Film />
                  Show this in the video
                </button>
              )}
              {q.answer.steps.map((step, j) => (
                <div key={j} className="reason">
                  <strong>{step.title}</strong>
                  <p>{step.detail}</p>
                  {step.math && (
                    <Suspense
                      fallback={
                        <div className="formula">
                          <Busy />
                        </div>
                      }
                    >
                      <MathExpression tex={step.math} />
                    </Suspense>
                  )}
                </div>
              ))}
              <div className="takeaway">
                <BookOpen />
                {q.answer.takeaway}
              </div>
              {!preview && (
                <div className="answer-actions">
                  <button className="text-button" onClick={() => followUp(q.anchor)}>
                    <CornerDownRight />
                    Follow up
                  </button>
                  <RememberPreference suggestion={q.answer.preference} />
                </div>
              )}
            </article>
          ))}
          {pending && (
            <div className="pending" data-last="yes">
              {promptBlock(pending)}
              {busy && <Busy>Working through that step…</Busy>}
              {manual && (
                <Handoff prompt={manual} busy={busy} onSubmit={(raw) => void ask(pending, raw)} />
              )}
            </div>
          )}
          <ErrorLine error={error} />
          {error && pending && !manual && (
            <button className="text-button" onClick={() => void ask(pending)}>
              <RefreshCcw />
              Try again
            </button>
          )}
        </div>
      )}
      {composer}
    </aside>
  )
}
