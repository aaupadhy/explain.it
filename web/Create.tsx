import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  FileUp,
  Link2,
  NotebookPen,
  Plus,
  Settings2,
  X,
} from 'lucide-react'
import { Brief, Outline, Reference, describeError, type Course } from '../shared/schema'
import {
  api,
  Busy,
  coursePath,
  ErrorLine,
  Handoff,
  JobStatus,
  message,
  read,
  store,
  useJob,
  useStudio,
  type Production,
} from './studio'
import { Renderer } from './Settings'
import { Level, TeacherChoice } from './Edit'
import { Review } from './Review'
import type { LearnerMemory } from '../shared/memory'
import { RememberPreference } from './LearnerMemory'

type TeachingPlan = {
  version: 1
  fingerprint: string
  lessons: {
    title: string
    objective: string
    question: string
    startingAssumption: string
    experiment: string
    inferenceSteps: string[]
    transfer: string
    technicalAssumptions: string
  }[]
}

const initial: Brief = {
  topic: '',
  background: '',
  goal: '',
  preferences: '',
  notes: '',
  rigor: 'balanced',
  lessonCount: 4,
  minutes: 3,
}
function Syllabus({ outline, change }: { outline: Outline; change: (o: Outline) => void }) {
  const t = outline.teaching
  const lesson = (i: number, values: Partial<Outline['lessons'][number]>) =>
    change({ ...outline, lessons: outline.lessons.map((l, j) => (i === j ? { ...l, ...values } : l)) })
  const move = (a: number, b: number) => {
    const next = [...outline.lessons]
    const item = next.splice(a, 1)[0]
    next.splice(b, 0, item)
    change({ ...outline, lessons: next })
  }
  return (
    <div className="stack syllabus">
      <label>
        Course title
        <input
          maxLength={96}
          value={outline.title}
          onChange={(e) => change({ ...outline, title: e.target.value })}
        />
      </label>
      <label>
        What you’ll learn
        <textarea
          maxLength={480}
          rows={2}
          value={outline.summary}
          onChange={(e) => change({ ...outline, summary: e.target.value })}
        />
      </label>
      {t && (
        <section className="teaching stack compact">
          <h3>
            <BookOpen />
            How I’ll teach this
          </h3>
          <p>
            <strong>Assumes </strong>
            {t.assumes.join(' · ') || 'No prerequisites'}
          </p>
          <p>
            <strong>Introduces </strong>
            {t.introduces.join(' · ')}
          </p>
          <p>{t.approach}</p>
          <details>
            <summary>Adjust assumptions & approach</summary>
            <div className="stack compact">
              <label>
                Assumed knowledge, one item per line
                <textarea
                  rows={3}
                  value={t.assumes.join('\n')}
                  onChange={(e) =>
                    change({
                      ...outline,
                      teaching: { ...t, assumes: e.target.value ? e.target.value.split('\n') : [] },
                    })
                  }
                />
              </label>
              <label>
                New ideas, one per line
                <textarea
                  rows={4}
                  value={t.introduces.join('\n')}
                  onChange={(e) =>
                    change({ ...outline, teaching: { ...t, introduces: e.target.value.split('\n') } })
                  }
                />
              </label>
              <label>
                Approach
                <textarea
                  rows={3}
                  maxLength={600}
                  value={t.approach}
                  onChange={(e) => change({ ...outline, teaching: { ...t, approach: e.target.value } })}
                />
              </label>
              <label>
                End goal
                <textarea
                  rows={2}
                  maxLength={360}
                  value={t.destination}
                  onChange={(e) =>
                    change({ ...outline, teaching: { ...t, destination: e.target.value } })
                  }
                />
              </label>
            </div>
          </details>
        </section>
      )}
      <label>
        Thread across lessons
        <textarea
          rows={3}
          maxLength={900}
          value={outline.thread}
          onChange={(e) => change({ ...outline, thread: e.target.value })}
        />
      </label>
      <h2>Lesson plan</h2>
      {outline.lessons.map((l, i) => (
        <div className="outline-row" key={i}>
          <div className="outline-index">{String(i + 1).padStart(2, '0')}</div>
          <div className="stack compact">
            <input
              aria-label={'Lesson ' + (i + 1) + ' title'}
              value={l.title}
              placeholder="Lesson title"
              maxLength={76}
              onChange={(e) => lesson(i, { title: e.target.value })}
            />
            <textarea
              rows={2}
              maxLength={360}
              aria-label={'Lesson ' + (i + 1) + ' outcome'}
              value={l.objective}
              placeholder="What should you be able to do?"
              onChange={(e) => lesson(i, { objective: e.target.value })}
            />
          </div>
          <div className="arrange">
            <button
              className="icon"
              aria-label={'Move lesson ' + (i + 1) + ' up'}
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ChevronUp />
            </button>
            <button
              className="icon"
              aria-label={'Move lesson ' + (i + 1) + ' down'}
              disabled={i === outline.lessons.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ChevronDown />
            </button>
            <button
              className="icon"
              aria-label={'Remove lesson ' + (i + 1)}
              disabled={outline.lessons.length === 1}
              onClick={() => change({ ...outline, lessons: outline.lessons.filter((_, j) => i !== j) })}
            >
              <X />
            </button>
          </div>
        </div>
      ))}
      <button
        className="secondary"
        disabled={outline.lessons.length >= 12}
        onClick={() =>
          change({ ...outline, lessons: [...outline.lessons, { title: '', objective: '' }] })
        }
      >
        <Plus />
        Add lesson
      </button>
    </div>
  )
}

export function Create() {
  const { settings } = useStudio()
  const [inputs, setInputs] = useState<Partial<Brief>>(() => {
    const draft = read<Partial<Brief>>('brief', {})
    // Previous versions persisted every field even on an untouched, empty form.
    const untouched = (Object.keys(initial) as (keyof Brief)[]).every(
      (key) => draft[key] === initial[key],
    )
    return untouched ? {} : draft
  })
  const [memory, setMemory] = useState<LearnerMemory>()
  const [skipMemory, setSkipMemory] = useState(() => read('skip-memory', false))
  const [memoryError, setMemoryError] = useState('')
  const brief = { ...initial, ...(skipMemory ? {} : memory?.defaults), ...inputs }
  const [sources, setSources] = useState<Reference[]>(() => read('sources', []))
  const [engine, setEngine] = useState(settings.engine)
  const [review, setReview] = useState(settings.review)
  const [outline, setOutline] = useState<Outline>()
  const [draft, setDraft] = useState<Course>()
  const [manual, setManual] = useState('')
  const [teachingPlan, setTeachingPlan] = useState<TeachingPlan>()
  const [handoffSettings, setHandoffSettings] = useState<Production>()
  const [working, setWorking] = useState(false)
  const { job, start, error, setError, cancel } = useJob()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    store('brief', inputs)
    store('skip-memory', skipMemory)
    store('sources', sources)
  }, [inputs, skipMemory, sources])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [!!outline, !!manual, !!job])
  const editing = !outline && !manual && !job && !draft && !working
  useEffect(() => {
    if (!editing) return
    let active: AbortController
    const load = () => {
      active?.abort()
      const controller = new AbortController()
      active = controller
      void api<LearnerMemory>('memory', undefined, controller.signal).then(
        (value) => {
          if (controller.signal.aborted) return
          setMemory(value)
          setMemoryError('')
        },
        (e) => {
          if (controller.signal.aborted) return
          setMemory(undefined)
          setMemoryError(message(e))
        },
      )
    }
    load()
    window.addEventListener('explain:memory', load)
    window.addEventListener('focus', load)
    return () => {
      active.abort()
      window.removeEventListener('explain:memory', load)
      window.removeEventListener('focus', load)
    }
  }, [editing])
  const change = (b: Partial<Brief>) => setInputs((o) => ({ ...o, ...b }))
  const source = (i: number, data: Partial<Reference>) =>
    setSources((o) => o.map((s, j) => (i !== j ? s : { ...s, ...data })))
  const prod = (): Production => ({
    brief: Brief.parse({ ...brief, lessonCount: outline?.lessons.length ?? brief.lessonCount }),
    sources: sources.map((s) => Reference.parse(s)),
    engine,
    voice: settings.voice,
    palette: settings.palette,
  })
  async function plan(raw?: string) {
    const active = new AbortController()
    controller.current = active
    try {
      setError('')
      setWorking(true)
      const settingsForCourse = prod()
      if (raw || !settings.model) {
        const context = handoffSettings ?? settingsForCourse
        if (raw && teachingPlan) {
          const result = await api<{ draft: Course }>(
            'handoff',
            {
              settings: context,
              stage: 'course',
              plan: teachingPlan,
              raw,
            },
            active.signal,
          )
          setDraft(result.draft)
        } else if (raw) {
          const result = await api<{ plan: TeachingPlan; prompt: string }>(
            'handoff',
            {
              settings: context,
              stage: 'plan',
              raw,
            },
            active.signal,
          )
          setTeachingPlan(result.plan)
          setManual(result.prompt)
        } else {
          const result = await api<{ prompt: string }>(
            'handoff',
            {
              settings: context,
              stage: 'plan',
            },
            active.signal,
          )
          setHandoffSettings(context)
          setManual(result.prompt)
        }
      } else {
        const data = await api<Outline>(
          'plan',
          { brief: settingsForCourse.brief, model: settings.model },
          active.signal,
        )
        setOutline(data)
      }
    } catch (e) {
      if (!active.signal.aborted) setError(describeError(e))
    } finally {
      setWorking(false)
    }
  }
  async function write() {
    try {
      if (!settings.model)
        throw new Error('Choose a connected teacher or go back to get a copyable prompt.')
      await start(
        'write',
        {
          settings: prod(),
          outline: Outline.parse(outline),
          model: settings.model,
          review,
          reviewer: settings.reviewer,
          direct: settings.direct,
          choices: settings.choices,
        },
        (job) => setDraft(job.draft),
      )
    } catch (e) {
      setError(describeError(e))
    }
  }
  const back = () => {
    setOutline(undefined)
    setManual('')
    setTeachingPlan(undefined)
    setHandoffSettings(undefined)
    setDraft(undefined)
    setError('')
  }
  const reset = () => {
    setInputs({})
    setSkipMemory(false)
    setSources([])
    back()
  }
  return (
    <div className="creator page">
      <div className="route-top">
        {outline || manual ? (
          <button className="text-button" onClick={back} disabled={working || !!job}>
            <ArrowLeft />
            Edit brief
          </button>
        ) : (
          <a className="text-button" href="#/library">
            <ArrowLeft />
            Library
          </a>
        )}
        {!working && !job && !outline && !manual && (
          <button className="text-button" onClick={reset}>
            Clear brief
          </button>
        )}
      </div>
      <header className="create-head">
        <div className="eyebrow">
          <span className="signal" /> {outline ? 'Course plan' : manual ? 'Chat handoff' : 'New course'}
        </div>
        <h1>
          {job
            ? 'Writing your lessons'
            : outline
              ? 'Shape your syllabus'
              : manual
                ? 'Bring your own teacher'
                : 'What do you want to learn?'}
        </h1>
        {outline && !job && (
          <p>
            Check the starting point and adjust any lesson.{' '}
            {settings.direct
              ? 'The director will propose shots for your approval.'
              : 'You’ll get a script with built-in visuals.'}
          </p>
        )}
      </header>
      {job ? (
        <JobStatus job={job} cancel={cancel} />
      ) : (
        <div className="stack create-fields">
          {manual ? (
            <>
              {teachingPlan ? (
                <div className="stack compact">
                  <h2>Teaching plan</h2>
                  <p>
                    Check how each lesson moves from your starting point to a new application. The next
                    prompt uses this plan to write the course.
                  </p>
                  {teachingPlan.lessons.map((lesson, i) => (
                    <section className="box stack compact" key={i}>
                      <h3>{lesson.title}</h3>
                      <p>
                        <strong>Goal:</strong> {lesson.objective}
                      </p>
                      <p>
                        <strong>Question:</strong> {lesson.question}
                      </p>
                      <p>
                        <strong>Starting point:</strong> {lesson.startingAssumption}
                      </p>
                      <p>
                        <strong>Experiment:</strong> {lesson.experiment}
                      </p>
                      <p>
                        <strong>Reasoning:</strong> {lesson.inferenceSteps.join(' → ')}
                      </p>
                      <p>
                        <strong>Apply it:</strong> {lesson.transfer}
                      </p>
                      {lesson.technicalAssumptions && (
                        <p>
                          <strong>Assumptions:</strong> {lesson.technicalAssumptions}
                        </p>
                      )}
                    </section>
                  ))}
                  <h2>Write the course</h2>
                </div>
              ) : (
                <p>
                  First, create a teaching plan so you can check the reasoning before the lessons are
                  written.
                </p>
              )}
              <Handoff
                key={teachingPlan ? 'course' : 'plan'}
                busy={working}
                prompt={manual}
                onSubmit={(v) => void plan(v)}
              />
            </>
          ) : outline ? (
            <Syllabus outline={outline} change={setOutline} />
          ) : (
            <>
              <label className="topic-label">
                <span>Topic or question</span>
                <textarea
                  className="topic"
                  placeholder="How does convex optimization actually work?"
                  rows={2}
                  value={brief.topic}
                  maxLength={600}
                  onChange={(e) => change({ topic: e.target.value })}
                />
              </label>
              {memory?.version && (
                <div className="memory-choice">
                  <span className="fine">
                    {skipMemory
                      ? 'Only your edits apply.'
                      : 'Saved preferences fill in unedited fields.'}
                  </span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setSkipMemory(!skipMemory)}
                  >
                    {skipMemory ? 'Use saved preferences' : 'Skip for this course'}
                  </button>
                </div>
              )}
              <ErrorLine error={memoryError} />
              <Level background={brief.background} rigor={brief.rigor} update={change} />
              <label>
                What should you be able to do afterwards?
                <textarea
                  rows={2}
                  value={brief.goal}
                  maxLength={1500}
                  placeholder="Recognize a convex problem and prove when I’ve found the best answer."
                  onChange={(e) => change({ goal: e.target.value })}
                />
              </label>
              <div className="pair">
                <label>
                  Lessons
                  <div className="range-box">
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={brief.lessonCount}
                      onChange={(e) => change({ lessonCount: Number(e.target.value) })}
                    />
                    <output>{brief.lessonCount}</output>
                  </div>
                </label>
                <label>
                  Minutes per lesson
                  <div className="range-box">
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={brief.minutes}
                      onChange={(e) => change({ minutes: Number(e.target.value) })}
                    />
                    <output>~{brief.minutes} min</output>
                  </div>
                </label>
              </div>
              <label>
                Teaching preferences <span className="optional">Optional</span>
                <textarea
                  rows={3}
                  maxLength={1800}
                  value={brief.preferences}
                  onChange={(e) => change({ preferences: e.target.value })}
                  placeholder="Use a running example, animate the geometry, then derive the equations. Avoid sports analogies."
                />
              </label>
              {memory && <RememberPreference course={brief} />}
              <details className="source-panel">
                <summary>
                  <NotebookPen />
                  Notes & references{(brief.notes || sources.length > 0) && <Check />}
                </summary>
                <div className="stack">
                  <p className="fine">
                    Your teacher can see your notes and reading titles. Links stay in the course. Paste
                    any passages the teacher should use.
                  </p>
                  <textarea
                    rows={6}
                    maxLength={24000}
                    value={brief.notes}
                    aria-label="Source notes"
                    placeholder="Paste a passage, a theorem or your own notes…"
                    onChange={(e) => change({ notes: e.target.value })}
                  />
                  <label className="upload text-button">
                    <FileUp />
                    Load text file
                    <input
                      type="file"
                      accept=".md,.txt,.tex"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        e.target.value = ''
                        if (file.size > 100000) {
                          setError('Choose a text file with up to 24,000 characters.')
                          return
                        }
                        try {
                          const text = await file.text()
                          if (text.length > 24000) throw new Error('Choose up to 24,000 characters.')
                          change({ notes: text })
                          setError('')
                        } catch (e) {
                          setError(message(e))
                        }
                      }}
                    />
                  </label>
                  {sources.map((s, i) => (
                    <div className="reference" key={i}>
                      <input
                        aria-label="Reading title"
                        placeholder="Reading title"
                        value={s.label}
                        onChange={(e) => source(i, { label: e.target.value })}
                        maxLength={160}
                      />
                      <input
                        type="url"
                        aria-label="Reference link"
                        placeholder="https://"
                        value={s.url}
                        onChange={(e) => source(i, { url: e.target.value })}
                        maxLength={1000}
                      />
                      <button
                        className="icon"
                        aria-label="Remove link"
                        onClick={() => setSources((o) => o.filter((_, j) => i !== j))}
                      >
                        <X />
                      </button>
                    </div>
                  ))}
                  <button
                    className="secondary"
                    onClick={() => setSources((o) => [...o, { label: '', url: '' }])}
                    disabled={sources.length >= 20}
                  >
                    <Link2 />
                    Add reading link
                  </button>
                </div>
              </details>
            </>
          )}
          {!manual && (
            <div className="stack">
              <details className="source-panel">
                <summary>
                  <Settings2 />
                  Animation & review
                </summary>
                <div className="stack">
                  <Renderer engine={engine} change={setEngine} />
                  <p className="fine">
                    ManimGL animates curves, polygons and custom drawings. Other scenes use the built-in
                    renderer.
                  </p>
                  {settings.model && (
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={review}
                        onChange={(e) => setReview(e.target.checked)}
                      />
                      Have the model critique each lesson
                      {(settings.model.vision ?? settings.model.provider !== 'compatible')
                        ? ' and sampled frames'
                        : ''}
                      . This uses additional model calls.
                    </label>
                  )}
                </div>
              </details>
              <div className="row create-submit">
                <TeacherChoice />
                {working ? (
                  <>
                    <Busy>Designing the course…</Busy>
                    <button className="text-button" onClick={() => controller.current?.abort()}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    onClick={() => (outline ? void write() : void plan())}
                    disabled={!brief.topic.trim() || (!memory && !memoryError)}
                  >
                    {outline ? 'Write lessons' : settings.model ? 'Plan course' : 'Get prompt'}
                    <ArrowRight />
                  </button>
                )}
              </div>
              <p className="fine">
                {settings.model
                  ? 'Your selected teacher receives this brief. Planning and writing use your provider’s allowance.'
                  : 'Use any chat subscription. First check a teaching plan, then use it to write the course.'}{' '}
                You’ll review the script before rendering.
              </p>
            </div>
          )}
        </div>
      )}
      <ErrorLine error={error} />
      {draft && (
        <Review
          initial={draft}
          close={() => setDraft(undefined)}
          saved={(id) => {
            reset()
            window.location.hash = coursePath(id)
          }}
        />
      )}
    </div>
  )
}
