import { useState, useEffect } from 'react'
import { ArrowRight, ArrowLeft, Check, Clapperboard, Images } from 'lucide-react'
import type { Course, Beat } from '../shared/schema'
import {
  indexedBeats,
  applyAsset,
  quote,
  dollars,
  shotList,
  type Limits,
  type MediaRoute,
} from '../shared/tools'
import { api, message, ErrorLine, Busy, Select, useStudio } from './studio'
import './shots.css'

interface Props {
  course: Course
  update: (course: Course) => void
  produce: (ids: string[], limits: Limits, inspect: boolean) => void
  direct?: (brief: string) => void
  back: () => void
}
export function Shots({ course, update, produce, direct, back }: Props) {
  const { status, settings } = useStudio()
  const [brief, setBrief] = useState('')
  const [selected, setSelected] = useState<string[]>(() => shotList(course).map((s) => s.id))
  const [cache, setCache] = useState<string[] | null>(null)
  const [error, setError] = useState('')
  const [approved, approve] = useState(false)
  const vision = settings.model && (settings.model.vision ?? settings.model.provider !== 'compatible')
  const [inspect, setInspect] = useState(!!vision)
  const shots = shotList(course)
  const used = shots.filter((s) => selected.includes(s.id))
  const uncached = used.filter((s) => !cache?.includes(s.id))
  const routes = status.tools.routes
  const total = quote(uncached, status.tools)
  const external = uncached.filter((s) => !routes.find((r) => r.id === s.route)?.micro)
  const missing = uncached.some((s) => !routes.find((r) => r.id === s.route)?.available)
  useEffect(() => {
    const stop = new AbortController()
    const id = setTimeout(() => {
      void api<{ cached: string[] }>('quote', { course }, stop.signal)
        .then((r) => {
          setCache(r.cached)
          setError('')
        })
        .catch((e) => {
          if (!stop.signal.aborted) setError(message(e))
        })
    }, 250)
    return () => {
      clearTimeout(id)
      stop.abort()
    }
  }, [course])
  function change(targets: string[], patch: { route?: MediaRoute; prompt?: string }) {
    const c = structuredClone(course)
    const beats = indexedBeats(c)
    for (const id of targets) Object.assign(beats.get(id)!.footage!, patch)
    approve(false)
    setCache(null)
    update(c)
  }
  return (
    <div className="stack shots">
      <div>
        <h3>Choose what to produce</h3>
        <p className="fine">
          Each shot has a complete local alternative. Repeated uses of one shot share a single
          generation.
        </p>
      </div>
      {direct && (
        <details className="advanced">
          <summary>
            <Clapperboard />
            Change the visual direction
          </summary>
          <div className="stack compact">
            <textarea
              rows={3}
              maxLength={1800}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Keep one curve on screen. Zoom in as the secant becomes a tangent."
              aria-label="New visual direction"
            />
            <p className="fine">
              Revisit the storyboard using your selected model. This uses model calls and keeps existing
              imported or produced media.
            </p>
            <button className="secondary" disabled={!brief.trim()} onClick={() => direct(brief)}>
              Plan shots again
            </button>
          </div>
        </details>
      )}
      {shots.map((s) => {
        const chosen = selected.includes(s.id)
        const route = routes.find((r) => r.id === s.route)!
        return (
          <div key={s.id} className={'shot-item ' + (chosen ? 'chosen' : '')}>
            <label className="check-row">
              <input
                type="checkbox"
                checked={chosen}
                onChange={() => {
                  approve(false)
                  setSelected(chosen ? selected.filter((id) => id !== s.id) : [...selected, s.id])
                }}
              />
              <strong>{s.headlines[0]}</strong>
              <span className="fee">
                {cache?.includes(s.id)
                  ? 'Cached'
                  : route.micro
                    ? dollars(route.micro)
                    : 'Provider rate'}
              </span>
            </label>
            <div className="shot-content stack compact">
              <p>{s.why}</p>
              <div className="row">
                <span className="fine">
                  {s.targets.length} {s.targets.length === 1 ? 'clip' : 'clips'} · {s.kind}
                </span>
                <Select
                  label={'Provider for ' + s.headlines[0]}
                  value={s.route}
                  onChange={(value) => change(s.targets, { route: value as MediaRoute })}
                  options={routes
                    .filter((r) => r.kind === s.kind)
                    .map((r) => [r.id, r.label + (r.available ? '' : ' · setup needed'), !r.available])}
                />
              </div>
              <details>
                <summary>Edit prompt</summary>
                <textarea
                  rows={5}
                  maxLength={2500}
                  value={s.prompt}
                  onChange={(e) => change(s.targets, { prompt: e.target.value })}
                  aria-label={'Prompt for ' + s.headlines[0]}
                />
              </details>
            </div>
          </div>
        )
      })}
      {!shots.length && (
        <p>
          The current plan uses local scenes and existing media. You can also add media to a specific
          clip in the script.
        </p>
      )}
      {shots.length > 0 && (
        <div className="stack compact box">
          <strong>
            {used.length} selected · {total.images} new images · {total.videos} new videos
          </strong>
          {total.tregMicro > 0 && (
            <p>
              Treg limit for this batch <b>{dollars(total.tregMicro)}</b>
            </p>
          )}
          {external.length > 0 && (
            <p>
              Additional provider charges apply to {external.length}{' '}
              {external.length === 1 ? 'request' : 'requests'}. These providers bill directly at their
              own rates.
            </p>
          )}
          {cache === null && !error && <Busy>Checking local assets</Busy>}
          {missing && (
            <ErrorLine error="Connect the provider or choose another tool for the selected shots." />
          )}
          {vision && (
            <label className="check-row">
              <input type="checkbox" checked={inspect} onChange={(e) => setInspect(e.target.checked)} />
              Send returned frames to my model to check the explanation and choose a composition. This
              uses model calls.
            </label>
          )}
          {uncached.length > 0 && (
            <label className="check-row">
              <input type="checkbox" checked={approved} onChange={(e) => approve(e.target.checked)} />
              Use my credits for these shots. A rejected result or stopping a running job may still cost
              credits.
            </label>
          )}
        </div>
      )}
      <ErrorLine error={error} />
      <div className="actions">
        <button className="text-button" onClick={back}>
          <ArrowLeft />
          Back to script
        </button>
        {shots.length > 0 && (
          <button
            className="primary"
            disabled={
              !used.length ||
              !cache ||
              !!error ||
              missing ||
              used.some((s) => s.prompt.trim().length < 3) ||
              (!!uncached.length && !approved)
            }
            onClick={() =>
              produce(
                used.map((s) => s.id),
                total,
                inspect,
              )
            }
          >
            <Images />
            {uncached.length ? 'Produce selected shots' : 'Use saved shots'}
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  )
}

export function MediaDecision({
  beat,
  change,
}: {
  beat: Beat
  change: (patch: Partial<Beat>) => void
}) {
  const { status } = useStudio()
  const f = beat.footage,
    r = f?.result
  if (!f || !r) return null
  const route = status.tools.routes.find((route) => route.id === f.route)
  const src = '/api/assets/' + r.asset
  return (
    <details className="advanced">
      <summary>
        <Check />
        {r.applied ? 'Using ' + (route?.label ?? f.kind) : 'Review alternate ' + f.kind}
      </summary>
      <div className="stack compact">
        {f.kind === 'video' ? (
          <video controls muted playsInline src={src} />
        ) : (
          <img className="shot-media" src={src} alt={f.why} />
        )}
        <p className="fine">{r.review ?? 'No model review was requested.'}</p>
        <button
          className="secondary"
          onClick={() => {
            const next = structuredClone(beat)
            applyAsset(next, !r.applied)
            change(next)
          }}
        >
          {r.applied ? 'Use original diagram' : 'Use generated ' + f.kind}
        </button>
      </div>
    </details>
  )
}
