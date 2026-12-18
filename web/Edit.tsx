import { useState } from 'react'
import { ArrowRight, ChevronDown, PenLine, SlidersHorizontal } from 'lucide-react'
import { clock, type CourseView } from '../shared/contracts'
import type { Brief, Course, Mode, Steering } from '../shared/schema'
import {
  api,
  Busy,
  ErrorLine,
  Handoff,
  JobStatus,
  message,
  Modal,
  providerName,
  Select,
  useJob,
  useStudio,
} from './studio'
import { Renderer } from './Settings'
import type { Revision } from './Tutor'

const depths = [
  ['intuitive', 'Intuitive', 'Build a mental picture'],
  ['balanced', 'Applied', 'Work through examples'],
  ['technical', 'Technical', 'Show the derivations'],
] as const
export function Level({
  background,
  rigor,
  update,
}: {
  background: string
  rigor: Brief['rigor']
  update: (b: Pick<Brief, 'background' | 'rigor'>) => void
}) {
  return (
    <>
      <label>
        What do you already know?
        <textarea
          rows={2}
          placeholder="I know basic calculus and code in Python. Linear algebra is rusty."
          value={background}
          maxLength={1500}
          onChange={(e) => update({ background: e.target.value, rigor })}
        />
      </label>
      <div className="presets">
        <span>Try</span>
        <button
          onClick={() =>
            update({
              background:
                'I’m in fifth grade. I know whole numbers, fractions and simple pictures. Start from everyday examples and explain new words as we go.',
              rigor: 'intuitive',
            })
          }
        >
          Fifth grader
        </button>
        <button
          onClick={() =>
            update({
              background:
                'I’m a software engineer. I’m comfortable with Python and basic calculus. Connect new concepts to examples I can implement.',
              rigor: 'balanced',
            })
          }
        >
          Engineer
        </button>
        <button
          onClick={() =>
            update({
              background:
                'I have a PhD in mathematics. Assume graduate analysis, linear algebra and proof fluency. Motivate the topic briefly, then make the hypotheses and subtle cases precise.',
              rigor: 'technical',
            })
          }
        >
          Math PhD
        </button>
      </div>
      <fieldset className="depth">
        <legend>How deep should we go?</legend>
        <div>
          {depths.map(([id, title, hint]) => (
            <button
              type="button"
              key={id}
              aria-pressed={rigor === id}
              onClick={() => update({ background, rigor: id })}
            >
              <strong>{title}</strong>
              <span>{hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </>
  )
}

export function TeacherChoice() {
  const { status, settings, configure } = useStudio()
  return (
    <button className="model-choice" onClick={configure}>
      <SlidersHorizontal />
      {providerName(settings, status)}
      <ChevronDown />
    </button>
  )
}

export function Edit({
  view,
  revision,
  review,
  close,
}: {
  view: CourseView
  revision: Revision
  review: (draft: Course, revision: Revision) => void
  close: () => void
}) {
  const { settings } = useStudio()
  const {
    active: { course, id: base },
  } = view
  const { anchor } = revision
  const lesson = course.lessons.find((l) => l.id === anchor.lesson)!
  const section = lesson.sections.find((s) => s.id === anchor.section)!
  const beat = section.beats[anchor.beat]
  const learner = beat.learner ?? course.brief
  const timing = view.active.media[lesson.id].cues.filter((c) => c.section === section.id)
  const [edit, set] = useState<Steering>({
    ...revision,
    rigor: learner.rigor,
    background: learner.background,
    engine: 'engine' in beat.visual && beat.visual.engine === 'manim' ? 'manim' : settings.engine,
  })
  const [manual, setManual] = useState('')
  const [pending, setPending] = useState(false)
  const { job, error, setError, start, cancel } = useJob()
  const change = (s: Partial<Steering>) => {
    set((current) => ({ ...current, ...s }))
    setManual('')
  }
  const submit = async (raw?: string) => {
    const route = 'courses/' + view.id + '/revise'
    const model = settings.model ?? undefined
    const payload = {
      ...edit,
      instruction:
        edit.instruction.trim() ||
        'Adapt the selected explanation to my new background and depth. Keep the orientation, change the reasoning, examples and assumptions, then help me rejoin the lesson.',
    }
    const body = {
      base,
      edit: payload,
      model,
      manual: raw,
      direct: settings.direct && !!model,
      choices: settings.choices,
      review: settings.review,
      reviewer: settings.reviewer,
    }
    if (!model && !raw) {
      try {
        setPending(true)
        setError('')
        setManual((await api<{ prompt: string }>(route, { ...body, promptOnly: true })).prompt)
      } catch (e) {
        setError(message(e))
      } finally {
        setPending(false)
      }
    } else await start(route, body, (result) => review(result.draft!, payload))
  }
  const depthChanged = edit.background !== learner.background || edit.rigor !== learner.rigor
  const bulk = edit.mode === 'course' || edit.mode === 'remaining'
  return (
    <Modal title="Redo the explanation" close={close} block={!!job}>
      <div className="stack">
        <div className="quote">
          <div>
            <time>{clock(anchor.seconds)}</time> {section.title}
          </div>
          <p>“{beat.say}”</p>
        </div>
        {!job && (
          <>
            <label>
              What should change?
              <Select
                label="What should change?"
                value={edit.mode}
                onChange={(mode) => change({ mode: mode as Mode, through: undefined })}
                options={[
                  ['beat', 'Replace this moment'],
                  ['insert', 'Add an explanation after this moment'],
                  ['section', 'Redo this section'],
                  ['lesson', 'Redo this lesson'],
                  ['remaining', 'Redo this lesson and the rest'],
                  ['course', 'Redo the entire course'],
                ]}
              />
            </label>
            {edit.mode === 'beat' && anchor.beat < section.beats.length - 1 && (
              <label>
                Replace through
                <Select
                  label="Replace through"
                  value={String(edit.through ?? anchor.beat)}
                  onChange={(v) => change({ through: Number(v) })}
                  options={timing
                    .slice(anchor.beat)
                    .map((c) => [
                      String(c.beat),
                      c.beat === anchor.beat
                        ? 'Just this line · ' + clock(c.end)
                        : clock(c.end) + ' · ' + section.beats[c.beat].say,
                    ])}
                />
              </label>
            )}
            <label>
              How would you like it explained?
              <textarea
                rows={4}
                autoFocus
                placeholder="I lost you at the inequality. Use actual numbers, then build back up to the proof."
                value={edit.instruction}
                onChange={(e) => change({ instruction: e.target.value })}
                maxLength={2200}
              />
            </label>
            <div className="presets">
              {['Slow down', 'Use a diagram', 'Show every step'].map((v) => (
                <button
                  key={v}
                  onClick={() =>
                    change({
                      instruction: [edit.instruction, v + '.'].filter(Boolean).join(' ').slice(0, 2200),
                    })
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            <details className="teacher-editor" open={bulk || undefined}>
              <summary>
                <SlidersHorizontal />
                Background, depth & animation
              </summary>
              <div className="stack">
                <Level background={edit.background ?? ''} rigor={edit.rigor!} update={change} />
                <Renderer engine={edit.engine!} change={(engine) => change({ engine })} />
              </div>
            </details>
            {bulk && (
              <p className="fine">
                {settings.model
                  ? 'This changes the selected lessons and uses one or more model calls per lesson. Your earlier version will be kept.'
                  : 'Connect a teacher in Settings for multi-lesson revisions. Copy and paste supports up to one lesson at a time.'}
              </p>
            )}
            <TeacherChoice />
            {manual ? (
              <Handoff prompt={manual} onSubmit={(raw) => void submit(raw)} />
            ) : (
              <div className="actions">
                <button
                  className="text-button"
                  onClick={() =>
                    review(course, {
                      anchor,
                      mode: 'beat',
                      direct: true,
                      instruction: 'Manual edit at ' + clock(anchor.seconds),
                    })
                  }
                >
                  <PenLine />
                  Edit directly
                </button>
                <button
                  className="primary"
                  disabled={
                    (!edit.instruction.trim() && !depthChanged) || pending || (!settings.model && bulk)
                  }
                  onClick={() => void submit()}
                >
                  {pending ? <Busy /> : settings.model ? 'Preview changes' : 'Get prompt'}
                  <ArrowRight />
                </button>
              </div>
            )}
          </>
        )}
        {job && <JobStatus job={job} cancel={cancel} />}
        <ErrorLine error={error} />
      </div>
    </Modal>
  )
}
