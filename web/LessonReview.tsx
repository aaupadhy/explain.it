import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardCheck, Play, RefreshCcw } from 'lucide-react'
import { clock, type CourseView, type Screening } from '../shared/contracts'
import { api, ErrorLine, JobStatus, message, useJob, useStudio } from './studio'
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
  const { settings, configure } = useStudio()
  const { job, start, error, setError, cancel } = useJob()
  const [review, show] = useState<Screening | null>()
  const [working, setWorking] = useState(false)
  const base = view.active.id
  const url = 'courses/' + view.id + '/screen'
  useEffect(() => {
    const controller = new AbortController()
    api<Screening | null>(
      url + '/' + lesson + '?revision=' + encodeURIComponent(base),
      undefined,
      controller.signal,
    )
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
  const model = settings.reviewer ?? settings.model
  const run = async () => {
    if (!model) {
      configure()
      return
    }
    setWorking(true)
    try {
      await start(url, { lesson, base, model }, (result) => {
        if (result.screening?.edition === base) show(result.screening)
      })
    } finally {
      setWorking(false)
    }
  }
  const vision = model && (model.vision ?? model.provider !== 'compatible')
  return (
    <details className="film-review">
      <summary>
        <ClipboardCheck size={16} />
        Review this lesson
        {review === null && !error && <span>Not reviewed for this version</span>}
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
              Based on the timed script
              {review.frames
                ? ' and ' + review.frames + ' sampled stills from this version'
                : ' only (text-only review)'}
              {review.audioTranscribed
                ? ' and an independent local transcription of the recording.'
                : '. The audio track was not transcribed.'}
            </p>
            {review.model && <p className="fine">Reviewed by {review.model}.</p>}
            {review.reconstruction && (
              <details>
                <summary>What a new listener understood</summary>
                <p>{review.reconstruction}</p>
              </details>
            )}
            {review.practice && (
              <details>
                <summary>How the reviewer tried the practice problem</summary>
                <p>{review.practice.question}</p>
                <p>{review.practice.answer}</p>
                {review.practice.support.length > 0 && (
                  <p className="fine">Used cues {review.practice.support.join(', ')}.</p>
                )}
                {review.practice.gap && <p>Missing step — {review.practice.gap}</p>}
                <p className="fine">
                  The reviewer received the transcript and question without the solution. Check its
                  reasoning yourself.
                </p>
              </details>
            )}
            {review.totalCues != null && (
              <p className="fine">
                {review.frames
                  ? 'Checked pictures for ' + review.coveredCues + ' of ' + review.totalCues + ' cues.'
                  : 'Reviewed the text of all ' +
                    review.totalCues +
                    ' cues. Pictures were not checked.'}
              </p>
            )}
            {!!review.observations?.length && (
              <details>
                <summary>What the reviewer saw</summary>
                {review.observations.map((row) => (
                  <p key={row.cue}>
                    {row.cue}. {row.visible}
                    {row.fault && <strong> {row.fault.evidence}</strong>}
                  </p>
                ))}
              </details>
            )}
            {review.cuts.map((c) => (
              <section key={String(c.source) + '-' + c.watch}>
                <button className="text-button" onClick={() => jump(c.watch)}>
                  <Play size={15} />
                  {clock(c.watch)} ·{' '}
                  {c.source === 'picture' ? 'Picture · ' : c.source === 'speech' ? 'Listen · ' : ''}
                  {c.question}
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
          {model
            ? 'Send the learner profile, lesson, and local speech transcript if enabled' +
              (vision ? ' with six samples per cue' : ' (text only)') +
              ' to ' +
              (model.model || model.provider) +
              ' for review. This uses three model calls, one more with local transcription' +
              (vision ? ' plus one for every six cues' : '') +
              ' before retries. You choose which suggestions to edit.'
            : 'Connect a model to find skipped steps in this explanation and get suggested changes.'}
        </p>
        {job ? (
          <JobStatus job={job} cancel={cancel} />
        ) : (
          <div>
            <button className="text-button" disabled={working || review === undefined} onClick={run}>
              {model ? (review ? 'Review again' : 'Start review') : 'Choose a model'}{' '}
              <ArrowRight size={15} />
            </button>
          </div>
        )}
        <ErrorLine error={error} />
      </div>
    </details>
  )
}
