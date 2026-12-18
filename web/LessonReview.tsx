import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardCheck, Play, RefreshCcw } from 'lucide-react'
import { clock, type CourseView, type Screening } from '../shared/contracts'
import { api, ErrorLine, JobStatus, message, providerName, useJob, useStudio } from './studio'
import type { Revision } from './Tutor'

export function LessonReview({
  view,
  lesson,
  jump,
  revise,
}: {
  view: CourseView
  lesson: string
  jump: (seconds: number) => void
  revise: (request: Revision) => void
}) {
  const { settings, configure, status } = useStudio()
  const { job, start, error, setError, cancel } = useJob()
  const [review, show] = useState<Screening | null>()
  const [working, setWorking] = useState(false)
  const base = view.active.id
  const url = 'courses/' + view.id + '/screen'
  useEffect(() => {
    const controller = new AbortController()
    api<Screening | null>(url + '/' + lesson, undefined, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) show(result?.edition === base ? result : null)
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          show(null)
          setError(message(e))
        }
      })
    return () => controller.abort()
  }, [url, lesson, base, setError])
  const run = async () => {
    if (!settings.model) {
      configure()
      return
    }
    setWorking(true)
    try {
      await start(url, { lesson, base, model: settings.model }, (result) => {
        if (result.screening?.edition === base) show(result.screening)
      })
    } finally {
      setWorking(false)
    }
  }
  const vision = settings.model && (settings.model.vision ?? settings.model.provider !== 'compatible')
  return (
    <details className="film-review">
      <summary>
        <ClipboardCheck size={16} />
        Review this lesson
        {review && (
          <span>
            {review.cuts.length} suggested {review.cuts.length === 1 ? 'edit' : 'edits'}
          </span>
        )}
      </summary>
      <div className="stack compact">
        {review && (
          <>
            <p>{review.learned}</p>
            <p className="fine">
              Based on the timed transcript
              {review.frames ? ' and ' + review.frames + ' frames from this version' : ''}.
            </p>
            {review.cuts.map((c) => (
              <section key={c.watch}>
                <button className="text-button" onClick={() => jump(c.watch)}>
                  <Play size={15} />
                  {clock(c.watch)} · {c.question}
                </button>
                <p>{c.evidence}</p>
                <button
                  className="secondary"
                  onClick={() =>
                    revise({
                      mode: 'beat',
                      anchor: c.anchor,
                      through: c.through,
                      instruction: c.instruction,
                    })
                  }
                >
                  <RefreshCcw />
                  Review this change
                </button>
              </section>
            ))}
            <details>
              <summary>Try a new question</summary>
              <p>{review.test.prediction}</p>
              <details>
                <summary>Reveal the reasoning</summary>
                <p>{review.test.explanation}</p>
              </details>
            </details>
          </>
        )}
        <p className="fine">
          {settings.model
            ? 'Send the timed transcript, learner profile and lesson goal' +
              (vision ? ' with selected frames' : '') +
              ' to ' +
              providerName(settings, status) +
              ' for a two-pass review. You choose which suggestions to edit.'
            : 'Connect a model to find skipped steps in this explanation and get suggested changes.'}
        </p>
        {job ? (
          <JobStatus job={job} cancel={cancel} />
        ) : (
          <div>
            <button className="text-button" disabled={working || review === undefined} onClick={run}>
              {settings.model ? (review ? 'Review again' : 'Start review') : 'Choose a model'}{' '}
              <ArrowRight size={15} />
            </button>
          </div>
        )}
        <ErrorLine error={error} />
      </div>
    </details>
  )
}
