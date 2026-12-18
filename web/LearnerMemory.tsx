import { useEffect, useState } from 'react'
import { BookmarkPlus, NotebookPen } from 'lucide-react'
import type { LearnerDefaults, LearnerMemory } from '../shared/memory'
import type { Brief } from '../shared/schema'
import { api, Busy, ErrorLine, message, Modal, Select, useStudio } from './studio'

type EditorProps = {
  course?: Brief
  suggestion?: string
  close?: () => void
}

function startingValues(saved: LearnerDefaults, { course, suggestion }: EditorProps) {
  if (course) {
    const { background, preferences, rigor, lessonCount, minutes } = course
    return { background, preferences, rigor, lessonCount, minutes }
  }
  const current = saved.preferences ?? ''
  if (!suggestion || current.split('\n').includes(suggestion)) return saved
  return { ...saved, preferences: [current, suggestion].filter(Boolean).join('\n') }
}

function Editor(props: EditorProps) {
  const { notify } = useStudio()
  const { close, course } = props
  const teachingOnly = !!close && !course
  const [memory, setMemory] = useState<LearnerMemory>()
  const [draft, setDraft] = useState<LearnerDefaults>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setMemory(undefined)
    void api<LearnerMemory>('memory', undefined, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return
        setMemory(result)
        setDraft(startingValues(result.defaults, props))
      },
      (e) => {
        if (!controller.signal.aborted) setError(message(e))
      },
    )
    return () => controller.abort()
  }, [reload])

  async function save(defaults: LearnerDefaults) {
    if (!memory || busy) return
    setBusy(true)
    try {
      const result = await api<LearnerMemory>('memory', { version: memory.version, defaults })
      setMemory(result)
      setDraft(result.defaults)
      setError('')
      window.dispatchEvent(new Event('explain:memory'))
      notify(
        result.version
          ? 'Learning preferences saved on this device.'
          : 'Learning preferences forgotten.',
      )
      close?.()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const length = draft.preferences?.length ?? 0
  const unchanged =
    teachingOnly &&
    (!draft.preferences?.trim() || draft.preferences.trim() === memory?.defaults.preferences)
  return (
    <div className="stack compact">
      {course && (
        <p>
          Review what to remember. This replaces your saved defaults. The topic, goal and sources stay
          with this course.
        </p>
      )}
      {teachingOnly && (
        <p>Keep only the teaching instructions you want to reuse. Your other defaults stay the same.</p>
      )}
      <p className="fine">
        Saved on this device. Your teacher receives applied preferences, and course exports include
        them. Forgetting them leaves existing courses and drafts intact.
      </p>
      {!memory && !error && <Busy>Loading preferences…</Busy>}
      {memory && (
        <>
          {!teachingOnly && (
            <label>
              Background
              <textarea
                rows={2}
                maxLength={1500}
                placeholder="I know calculus and basic Python."
                value={draft.background ?? ''}
                onChange={(e) => setDraft({ ...draft, background: e.target.value })}
              />
            </label>
          )}
          <label>
            Teaching preferences
            <textarea
              rows={teachingOnly ? 5 : 3}
              maxLength={1800}
              placeholder="Show me a worked example before the formula."
              value={draft.preferences ?? ''}
              onChange={(e) => setDraft({ ...draft, preferences: e.target.value })}
            />
          </label>
          {length > 1800 && (
            <ErrorLine error={'Shorten your preferences by ' + (length - 1800) + ' characters.'} />
          )}
          {!teachingOnly && (
            <>
              <label>
                Depth
                <Select
                  label="Default depth"
                  options={[
                    ['', 'No default'],
                    ['intuitive', 'Intuitive'],
                    ['balanced', 'Applied'],
                    ['technical', 'Technical'],
                  ]}
                  value={draft.rigor ?? ''}
                  onChange={(value) =>
                    setDraft({ ...draft, rigor: (value || undefined) as LearnerDefaults['rigor'] })
                  }
                />
              </label>
              <div className="pair">
                {(['lessonCount', 'minutes'] as const).map((key) => (
                  <label key={key}>
                    {key === 'lessonCount' ? 'Lessons' : 'Minutes per lesson'}
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={draft[key] ?? ''}
                      placeholder="No default"
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          [key]: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </>
          )}
          <div className="actions">
            {close ? (
              <button type="button" className="secondary" disabled={busy} onClick={close}>
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className="text-button"
                disabled={busy || !memory.version}
                onClick={() => void save({})}
              >
                Forget all
              </button>
            )}
            <button
              type="button"
              className="primary"
              disabled={busy || length > 1800 || unchanged}
              onClick={() => void save(draft)}
            >
              {busy ? 'Saving…' : 'Save preferences'}
            </button>
          </div>
        </>
      )}
      <ErrorLine error={error} />
      {error && (
        <button type="button" className="text-button" onClick={() => setReload((n) => n + 1)}>
          Reload preferences
        </button>
      )}
    </div>
  )
}

export function LearnerMemorySettings() {
  return (
    <details className="source-panel">
      <summary>
        <NotebookPen />
        Learning memory
      </summary>
      <Editor />
    </details>
  )
}

export function RememberPreference({ course, suggestion }: Pick<EditorProps, 'course' | 'suggestion'>) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="text-button" onClick={() => setOpen(true)}>
        <BookmarkPlus />
        {course ? 'Remember these settings' : suggestion ? 'Review preference' : 'Add a preference'}
      </button>
      {open && (
        <Modal title="Remember for future courses" close={() => setOpen(false)}>
          <Editor course={course} suggestion={suggestion} close={() => setOpen(false)} />
        </Modal>
      )}
    </>
  )
}
