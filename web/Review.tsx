import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Copy,
  Download,
  Film,
  Images,
  MonitorPlay,
  Trash2,
  Upload,
} from 'lucide-react'
import { SpatialEditor } from './Spatial'
import { Shots, MediaDecision } from './Shots'
import { shotList, routeFor, dollars } from '../shared/tools'
import { catalog } from '../shared/catalog'
import {
  Course,
  Visual,
  MotionScript,
  describeError,
  recordingFor,
  type Beat,
  type Palette,
  type Section,
} from '../shared/schema'
import {
  api,
  Busy,
  CopyButton,
  ErrorLine,
  JobStatus,
  message,
  Modal,
  Select,
  useJob,
  useStudio,
  lessonStats,
  type Quality,
} from './studio'
import { Look, Renderer, VoiceControls } from './Settings'
import type { Revision } from './Tutor'

export function saveJSON(data: Course) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'course.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export interface EditBase {
  id: string
  base: string
  label: string
  revision: Revision
  original: Course
}
interface Props {
  initial: Course
  edit?: EditBase
  close: () => void
  saved: (id: string) => void | Promise<void>
}
type Pointer = { li: number; si: number; bi: number }
function selectedCue(course: Course, revision?: Revision): Pointer {
  if (!revision || revision.mode === 'course') return { li: 0, si: 0, bi: 0 }
  const { anchor, mode } = revision
  const li = Math.max(
    0,
    course.lessons.findIndex((l) => l.id === anchor.lesson),
  )
  const si =
    mode === 'lesson' || mode === 'remaining'
      ? 0
      : Math.max(
          0,
          course.lessons[li].sections.findIndex((s) => s.id === anchor.section),
        )
  const bi = mode === 'beat' ? anchor.beat : mode === 'insert' ? anchor.beat + 1 : 0
  return { li, si, bi: Math.min(bi, course.lessons[li].sections[si].beats.length - 1) }
}
function StoryImage({
  section,
  index,
  palette,
}: {
  section: Section
  index: number
  palette: Palette
}) {
  const [frame, setFrame] = useState('')
  const [error, setError] = useState('')
  const [time, setTime] = useState(0.85)
  const visual = section.beats[index].visual
  const body = JSON.stringify({
    visual,
    palette,
    say: section.beats[index].say,
    program: section.program,
    title: section.title,
    index,
    count: section.beats.length,
    progress: time,
  })
  useEffect(() => {
    const controller = new AbortController()
    const id = setTimeout(() => {
      void api<{ image: string }>('preview', JSON.parse(body), controller.signal)
        .then((r) => {
          setFrame(r.image)
          setError('')
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(message(e))
        })
    }, 160)
    return () => {
      clearTimeout(id)
      controller.abort()
    }
  }, [body])
  return (
    <div className="story-image">
      <div>
        {frame ? (
          <img src={frame} alt={visual.headline} />
        ) : error ? (
          <Film />
        ) : (
          <Busy>Preparing diagram</Busy>
        )}
      </div>
      <ErrorLine error={error} />
      <div className="row fine">
        <span>
          {visual.kind === 'media'
            ? 'Footage preview'
            : 'engine' in visual && visual.engine === 'manim'
              ? 'Built-in preview · ManimGL on render'
              : 'Frame preview'}
        </span>
        {
          <input
            type="range"
            min={0}
            max={1}
            step=".01"
            aria-label="Preview animation"
            value={time}
            onChange={(e) => setTime(Number(e.target.value))}
          />
        }
      </div>
    </div>
  )
}
function VisualEditor({ visual, change }: { visual: Visual; change: (v: Visual) => void }) {
  const [raw, setRaw] = useState(JSON.stringify(visual, null, 2))
  const [error, setError] = useState('')
  const apply = () => {
    try {
      change(Visual.parse(JSON.parse(raw)))
      setError('')
    } catch (e) {
      setError(describeError(e))
    }
  }
  useEffect(() => setRaw(JSON.stringify(visual, null, 2)), [JSON.stringify(visual)])
  return (
    <details className="advanced">
      <summary>
        <CodeXml />
        Edit visual data
      </summary>
      <div className="stack compact">
        <textarea
          rows={11}
          spellCheck={false}
          aria-label="Visual JSON"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />
        <ErrorLine error={error} />
        <button className="secondary" onClick={apply}>
          <Check />
          Apply visual
        </button>
      </div>
    </details>
  )
}
function AssetEditor({
  visual,
  change,
  setBusy,
  footage,
}: {
  visual: Visual
  change: (v: Visual) => void
  setBusy: (v: boolean) => void
  footage?: Beat['footage']
}) {
  const { status, settings } = useStudio()
  const options = status.tools.routes.filter((r) => r.available)
  const pick = routeFor(
    status.tools,
    settings.model?.provider ?? 'codex',
    footage?.kind ?? 'image',
    settings.choices,
  )
  const [routeId, setRoute] = useState<string>(footage?.route ?? pick?.id ?? options[0]?.id ?? '')
  const route = options.find((r) => r.id === routeId) ?? options[0]
  const kind = route?.kind
  const [prompt, setPrompt] = useState(footage?.prompt ?? '')
  const [authorized, authorize] = useState(false)
  const [working, setWork] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function submit(file?: File) {
    const op = new AbortController()
    controller.current = op
    try {
      setError('')
      setBusy(true)
      setWork(true)
      const asset = await api<{ id: string }>(
        file ? 'assets' : 'assets/create',
        file ?? {
          route: route.id,
          prompt,
          acceptCharge: authorized,
          limits: {
            images: kind === 'image' ? 1 : 0,
            videos: kind === 'video' ? 1 : 0,
            tregMicro: route.micro ?? 0,
          },
        },
        op.signal,
      )
      change({
        kind: 'media',
        headline: visual.headline,
        note: visual.note,
        asset: asset.id,
        fit: 'contain',
        playback: 'fit',
      })
      authorize(false)
    } catch (e) {
      if (!op.signal.aborted) setError(message(e))
    } finally {
      setWork(false)
      setBusy(false)
    }
  }
  return (
    <details className="assets">
      <summary>
        <Images />
        {footage ? 'Suggested ' + footage.kind + ' shot' : 'Use an image or video'}
      </summary>
      <div className="stack compact">
        {footage && (
          <>
            <p>{footage.why}</p>
            <p className="fine">{footage.prompt}</p>
            <CopyButton value={footage.prompt} label="Copy shot prompt" />
          </>
        )}
        <p className="fine">
          Replace the visual with your own PNG, JPEG, MP4 or WebM up to 100 MiB. Video fits the line’s
          duration and plays silently.
        </p>
        <label className="upload secondary">
          <Upload />
          Choose a file
          <input
            type="file"
            accept="image/png,image/jpeg,video/mp4,video/webm"
            disabled={working}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void submit(file)
              e.target.value = ''
            }}
          />
        </label>
        {visual.kind === 'media' && (
          <Select
            label="Media fit"
            options={[
              ['contain', 'Keep full frame'],
              ['cover', 'Crop to fill'],
            ]}
            value={visual.fit}
            onChange={(fit) => change({ ...visual, fit: fit as 'cover' | 'contain' })}
          />
        )}
        {visual.kind === 'media' && (
          <Select
            label="Composition"
            options={[
              ['native', 'Built-in'],
              ['remotion', 'Remotion · images only', !status.tools.remotion],
            ]}
            value={visual.compositor ?? 'native'}
            onChange={(compositor) =>
              change({ ...visual, compositor: compositor as 'native' | 'remotion' })
            }
          />
        )}
        {route ? (
          <div className="stack compact">
            <Select
              label="Generate media"
              value={route.id}
              options={options.map((r) => [r.id, r.kind + ' · ' + r.label])}
              onChange={(k) => {
                setRoute(k)
                authorize(false)
              }}
            />
            <textarea
              maxLength={2500}
              rows={3}
              aria-label="Media prompt"
              placeholder="Describe this shot…"
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value)
                authorize(false)
              }}
            />
            <label className="check-row">
              <input
                type="checkbox"
                checked={authorized}
                onChange={(e) => authorize(e.target.checked)}
              />
              Use my credits for this shot ·{' '}
              {route.micro ? dollars(route.micro) + ' limit' : route.label + ' rates'}
            </label>
            <button
              className="secondary"
              disabled={!authorized || working || prompt.trim().length < 3}
              onClick={() => void submit()}
            >
              Generate {kind}
            </button>
          </div>
        ) : (
          <p className="fine">
            Connect an image or video provider in Settings to generate a shot here.
          </p>
        )}
        {working && (
          <div className="row">
            <Busy>Preparing media</Busy>
            <button className="text-button" onClick={() => controller.current?.abort()}>
              Cancel
            </button>
          </div>
        )}
        <ErrorLine error={error} />
      </div>
    </details>
  )
}

export function Review({ initial, edit, close, saved }: Props) {
  const { settings, status, notify } = useStudio()
  const [course, setCourse] = useState(initial)
  const [cursor, select] = useState(() => selectedCue(initial, edit?.revision))
  const [quality, setQuality] = useState<Quality>(settings.quality)
  const [force, setForce] = useState(false)
  const [credit, confirm] = useState(false)
  const [screen, setScreen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'story' | 'finish' | 'shots'>('story')
  const { start, job, cancel, error, setError } = useJob()
  const { li, si, bi } = cursor
  const lesson = course.lessons[li],
    section = lesson.sections[si],
    beat = section.beats[bi]
  const { visual } = beat
  const stats = lessonStats(course)
  const cues = course.lessons.flatMap((l, li) =>
    l.sections.flatMap((s, si) => s.beats.map((_, bi) => ({ li, si, bi }))),
  )
  const index = cues.findIndex((c) => c.li === li && c.si === si && c.bi === bi)
  const update = (patch: Partial<Course>) => {
    setCourse((c) => ({ ...c, ...patch }))
    confirm(false)
  }
  const beats = (next: Beat[]) =>
    update({
      lessons: course.lessons.map((l, i) =>
        i !== li
          ? l
          : { ...l, sections: l.sections.map((s, j) => (j !== si ? s : { ...s, beats: next })) },
      ),
    })
  const change = (patch: Partial<Beat>) =>
    beats(section.beats.map((b, k) => (k === bi ? { ...b, ...patch } : b)))
  const changeVisual = (visual: Visual) => change({ visual })
  const recorded = course.lessons
    .flatMap((l) => l.sections.flatMap((s) => s.beats))
    .filter(recordingFor).length
  function clearRecordings() {
    const copy = structuredClone(course)
    for (const l of copy.lessons)
      for (const s of l.sections) for (const b of s.beats) delete b.recording
    update(copy)
  }
  const targetEdit = edit ? { id: edit.id, base: edit.base, label: edit.label, force } : undefined
  type Quote = {
    recoveredLines: number
    cloudCharacters: number
    uncachedCharacters: number
    changed: string[]
    reviewLessons: string[]
  }
  const [estimate, setEstimate] = useState<{ course: Course; force: boolean; result: Quote }>()
  const quote = estimate?.course === course && estimate.force === force ? estimate.result : undefined
  useEffect(() => {
    if (tab !== 'finish') return
    const controller = new AbortController()
    setEstimate(undefined)
    confirm(false)
    const timer = setTimeout(() => {
      void api<Quote>('narration-quote', { course, edit: targetEdit }, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) {
            setError('')
            setEstimate({ course, force, result })
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(message(e))
        })
    }, 180)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [course, force, tab, edit?.id, edit?.base])
  const touched = course.lessons.filter((l) => quote?.changed.includes(l.id))
  const toReview = course.lessons.filter((l) => quote?.reviewLessons.includes(l.id))
  const chars = quote?.cloudCharacters ?? 0
  const needsManim =
    !status.manim &&
    touched.some((l) =>
      l.sections.some((s) => s.beats.some((b) => 'engine' in b.visual && b.visual.engine === 'manim')),
    )
  const useNative = () => {
    const copy = structuredClone(course)
    for (const l of touched) {
      const lesson = copy.lessons.find((item) => item.id === l.id)!
      for (const s of lesson.sections)
        for (const { visual } of s.beats) if ('engine' in visual) delete visual.engine
    }
    update(copy)
  }
  const paid = chars > 0
  const narrator = status.tools.voices.find((v) => v.provider === course.voice.provider)
  const shots = shotList(course)
  const target = edit
    ? {
        id: edit.id,
        base: edit.base,
        label: edit.label,
        anchor: edit.revision.anchor,
        mode: edit.revision.mode,
      }
    : undefined
  const planned = touched
    .flatMap((l) => l.sections.flatMap((s) => s.beats))
    .filter((b) => b.spatial?.state === 'planned')
  const needsBlender = planned.length > 0 && !status.tools.blender
  const needsRemotion =
    !status.tools.remotion &&
    touched.some((l) =>
      l.sections.some((s) =>
        s.beats.some((b) => b.visual.kind === 'media' && b.visual.compositor === 'remotion'),
      ),
    )
  const reviewResults = (data: Course) => {
    update(data)
    const first = cues.find((c) => data.lessons[c.li].sections[c.si].beats[c.bi].footage?.result)
    select(first ?? cursor)
    setTab('story')
  }
  const check = () => {
    const result = Course.safeParse(course)
    if (!result.success) {
      setError(describeError(result.error))
      return
    }
    setError('')
    return result.data
  }
  const keep = async () => {
    const data = check()
    if (!data) return
    try {
      setBusy(true)
      await api('drafts', { course: data, target })
      notify('Draft saved in your library.')
      close()
      window.location.hash = '#/library'
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const render = () => {
    const data = check()
    if (!data) return
    if (!quote) return
    void start(
      'render',
      {
        course: data,
        quality,
        acceptVoiceCharge: credit,
        maxCharacters: chars,
        edit: targetEdit,
        ...(screen && (settings.reviewer ?? settings.model)
          ? { screen: settings.reviewer ?? settings.model }
          : {}),
      },
      (item) => {
        void Promise.resolve(saved(item.courseId!)).catch((e) => setError(message(e)))
      },
    )
  }
  return (
    <Modal
      large
      title={
        job
          ? 'Making your course'
          : tab === 'shots'
            ? 'Shot plan'
            : tab === 'finish'
              ? 'Voice & video'
              : edit
                ? 'Review changes'
                : 'Review your course'
      }
      close={close}
      block={!!job || busy}
    >
      {job ? (
        <JobStatus job={job} cancel={cancel} />
      ) : (
        <>
          {tab === 'shots' ? (
            <Shots
              course={course}
              update={update}
              back={() => setTab('story')}
              direct={
                !edit && settings.model
                  ? (instruction) =>
                      void start(
                        'direct',
                        {
                          course,
                          target,
                          model: settings.model,
                          reviewer: settings.reviewer,
                          settings: {
                            choices: settings.choices,
                            review: settings.review,
                            engine: settings.engine,
                            instruction,
                          },
                        },
                        (r) => reviewResults(r.draft!),
                      )
                  : undefined
              }
              produce={(ids, limits, inspect) =>
                void start(
                  'produce',
                  {
                    course,
                    target,
                    limits,
                    ids,
                    acceptCharge: true,
                    compose: settings.choices.compose,
                    model: inspect ? settings.model : undefined,
                  },
                  (r) => reviewResults(r.draft!),
                )
              }
            />
          ) : tab === 'story' ? (
            <div className="storyboard">
              <div className="stack story-left">
                <Select
                  label="Lesson"
                  value={String(li)}
                  options={course.lessons.map((l, i) => [String(i), i + 1 + '. ' + l.title])}
                  onChange={(v) => !busy && select({ li: Number(v), si: 0, bi: 0 })}
                />
                <StoryImage section={section} index={bi} palette={course.palette} />
                <div className="row cue-pagination">
                  <button
                    className="icon bordered"
                    disabled={index === 0 || busy}
                    onClick={() => select(cues[index - 1])}
                    aria-label="Previous cue"
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    Clip {index + 1} of {stats.beats}
                  </span>
                  <button
                    className="icon bordered"
                    disabled={index === stats.beats - 1 || busy}
                    onClick={() => select(cues[index + 1])}
                    aria-label="Next cue"
                  >
                    <ChevronRight />
                  </button>
                </div>
                <Select
                  label="Section"
                  value={String(si)}
                  options={lesson.sections.map((s, i) => [String(i), s.title])}
                  onChange={(v) => !busy && select({ li, si: Number(v), bi: 0 })}
                />
                {(!!shots.length || (settings.model && !edit)) && (
                  <div className="shot-entry">
                    <div>
                      <strong>
                        {shots.length
                          ? shots.length + ' proposed ' + (shots.length === 1 ? 'shot' : 'shots')
                          : 'Visual direction'}
                      </strong>
                      <p className="fine">
                        {shots.length
                          ? 'Review prompts and cost before generating.'
                          : 'Choose how to show this lesson.'}
                      </p>
                    </div>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => {
                        if (check()) setTab('shots')
                      }}
                    >
                      {shots.length ? 'Review shots' : 'Direct'}
                      <ArrowRight />
                    </button>
                  </div>
                )}
                <div className="cue-chips">
                  {section.beats.map((_, i) => (
                    <button
                      key={i}
                      aria-pressed={bi === i}
                      disabled={busy}
                      onClick={() => select({ ...cursor, bi: i })}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="stack compact story-right" key={li + '-' + si + '-' + bi}>
                <label>
                  Spoken line
                  <textarea
                    value={beat.say}
                    rows={4}
                    maxLength={360}
                    onChange={(e) => change({ say: e.target.value, recording: undefined })}
                  />
                </label>
                {recordingFor(beat) && (
                  <div className="box stack compact">
                    <strong>Recording · {beat.recording!.label}</strong>
                    <p className="fine">
                      Editing this line replaces its recording with the course voice.
                    </p>
                    <button className="secondary" onClick={() => change({ recording: undefined })}>
                      Use course voice for this line
                    </button>
                  </div>
                )}
                <label>
                  {visual.kind === 'motion' ? 'Clip name' : 'On-screen title'}
                  <input
                    value={visual.headline}
                    maxLength={62}
                    onChange={(e) => changeVisual({ ...visual, headline: e.target.value })}
                  />
                </label>
                {visual.kind !== 'motion' && (
                  <label>
                    Supporting line
                    <input
                      value={visual.note ?? ''}
                      maxLength={115}
                      onChange={(e) => changeVisual({ ...visual, note: e.target.value || undefined })}
                    />
                  </label>
                )}
                <div className="pair">
                  <label>
                    Pause after (s)
                    <input
                      type="number"
                      min="0"
                      max="15"
                      step=".1"
                      placeholder="Auto"
                      value={beat.hold ?? ''}
                      onChange={(e) =>
                        change({ hold: e.target.value === '' ? undefined : Number(e.target.value) })
                      }
                    />
                  </label>
                  {(visual.kind === 'plot' ||
                    visual.kind === 'drawing' ||
                    visual.kind === 'region') && (
                    <Renderer
                      automatic={false}
                      engine={visual.engine ?? 'native'}
                      change={(engine) =>
                        changeVisual({ ...visual, engine: engine === 'manim' ? 'manim' : undefined })
                      }
                    />
                  )}
                </div>
                {visual.kind === 'model' && <Camera visual={visual} change={changeVisual} />}
                <SpatialEditor beat={beat} change={change} />
                {beat.productionNote && <p className="fine">{beat.productionNote}</p>}
                <MediaDecision beat={beat} change={change} />
                {visual.kind === 'motion' && (visual.program || section.program) && (
                  <ScriptEditor
                    program={(visual.program ?? section.program)!}
                    change={(program) => {
                      if (visual.program) changeVisual({ ...visual, program })
                      else {
                        const copy = structuredClone(course)
                        copy.lessons[li].sections[si].program = program
                        update(copy)
                      }
                    }}
                  />
                )}
                <VisualEditor visual={visual} change={changeVisual} />
                {!beat.spatial || beat.spatial.state !== 'planned' ? (
                  <AssetEditor
                    footage={visual.kind === 'media' ? undefined : beat.footage}
                    visual={visual}
                    setBusy={setBusy}
                    change={(visual) => change({ visual, spatial: undefined, footage: undefined })}
                  />
                ) : null}
                <div className="row tiny-actions">
                  <button
                    disabled={section.beats.length >= 14 || busy}
                    onClick={() => {
                      const next = section.beats.slice()
                      next.splice(bi + 1, 0, structuredClone(beat))
                      beats(next)
                      select({ ...cursor, bi: bi + 1 })
                    }}
                  >
                    <Copy />
                    Duplicate
                  </button>
                  <button
                    disabled={section.beats.length <= 1 || busy}
                    onClick={() => {
                      beats(section.beats.filter((_, i) => i !== bi))
                      select({ ...cursor, bi: Math.max(0, bi - 1) })
                    }}
                  >
                    <Trash2 />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="stack finish">
              <label>
                Course title
                <input
                  maxLength={96}
                  value={course.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              {recorded > 0 && (
                <div className="box stack compact">
                  <p>
                    {recorded} recorded {recorded === 1 ? 'line keeps its' : 'lines keep their'} audio.
                    New or edited lines use the voice below.
                  </p>
                  <button className="secondary" onClick={clearRecordings}>
                    Use the course voice for every line
                  </button>
                </div>
              )}
              <VoiceControls voice={course.voice} change={(voice) => update({ voice })} />
              <Look
                quality={quality}
                palette={course.palette}
                change={(s) => {
                  if (s.quality) setQuality(s.quality)
                  if (s.palette) update({ palette: s.palette })
                }}
              />
              {edit && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={force}
                    onChange={(e) => {
                      setForce(e.target.checked)
                      confirm(false)
                    }}
                  />
                  Render all lessons at this resolution, including unchanged ones
                </label>
              )}
              <div className="box stack compact">
                {quote ? (
                  <strong>
                    {touched.length} of {course.lessons.length} lessons to render
                  </strong>
                ) : (
                  !error && <Busy>Checking saved audio</Busy>
                )}
                <p className="fine">
                  {edit
                    ? 'Unchanged lessons keep their existing video. Changing the voice or palette affects every lesson. Your previous version will be kept.'
                    : 'The course will appear in your library once all lessons are ready.'}
                </p>
                {(settings.reviewer ?? settings.model) && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={screen}
                      onChange={(e) => setScreen(e.target.checked)}
                    />
                    Review {toReview.length} {toReview.length === 1 ? 'lesson' : 'lessons'} after
                    rendering with{' '}
                    {(settings.reviewer ?? settings.model)?.model ||
                      (settings.reviewer ?? settings.model)?.provider}
                    . This includes lessons affected by changes to earlier explanations. It sends the
                    script, learner profile, optional local speech transcript and sampled stills if
                    vision is enabled. Allow three calls per lesson, one extra per lesson with local
                    speech recognition, and approximately{' '}
                    {toReview.reduce(
                      (n, l) => n + Math.ceil(l.sections.reduce((m, s) => m + s.beats.length, 0) / 6),
                      0,
                    )}{' '}
                    vision batches when enabled. Retries may add calls. Issues will be flagged for
                    repair on this saved version. Provider charges may apply.
                  </label>
                )}
                {!!quote?.recoveredLines && (
                  <p className="fine">
                    Reusing {quote.recoveredLines} {quote.recoveredLines === 1 ? 'line' : 'lines'} from
                    the previous video.
                  </p>
                )}
                {paid ? (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={credit}
                      onChange={(e) => confirm(e.target.checked)}
                    />
                    Use {narrator?.label} credits for up to {chars.toLocaleString()} script characters.
                    Cached lines are reused.
                  </label>
                ) : (
                  quote && (
                    <p className="fine">
                      {quote.uncachedCharacters
                        ? 'Kokoro runs locally. The first render downloads the English voice model.'
                        : 'All necessary audio is saved locally. No speech credits needed.'}
                    </p>
                  )
                )}
                {needsManim && (
                  <>
                    <p className="fine">
                      This draft uses ManimGL. Run npm run setup:manim and restart, or draw the same
                      geometry with the built-in renderer.
                    </p>
                    <button className="secondary" onClick={useNative}>
                      Use built-in animation
                    </button>
                  </>
                )}
                {!status.ffmpeg && (
                  <ErrorLine error="Install FFmpeg and ffprobe, then restart the studio." />
                )}
                {!!planned.length && (
                  <p className="fine">
                    {planned.length} local Blender {planned.length === 1 ? 'shot' : 'shots'} will render
                    before assembly. Detailed 3D can take several minutes per clip.
                  </p>
                )}
                {needsBlender && (
                  <ErrorLine error="Run npm run setup:blender, or revert pending 3D shots on the storyboard." />
                )}
                {needsRemotion && (
                  <ErrorLine error="Install the Remotion plugin or switch those clips to built-in composition." />
                )}
                {paid && !narrator?.available && (
                  <ErrorLine error="Connect this voice provider or choose Kokoro." />
                )}
              </div>
            </div>
          )}
          <ErrorLine error={error} />
          {tab !== 'shots' && (
            <div className="actions review-actions">
              {tab === 'story' ? (
                <>
                  <button
                    className="text-button"
                    onClick={() => {
                      const data = check()
                      if (data) saveJSON(data)
                    }}
                  >
                    <Download />
                    Save source
                  </button>
                  <button className="secondary keep" disabled={busy} onClick={() => void keep()}>
                    <Bookmark />
                    Save for later
                  </button>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      if (check()) setTab('finish')
                    }}
                  >
                    Voice & video
                    <ArrowRight />
                  </button>
                </>
              ) : (
                <>
                  <button className="text-button" onClick={() => setTab('story')}>
                    <ArrowLeft />
                    Back to script
                  </button>
                  <button
                    className="primary"
                    disabled={
                      !quote ||
                      needsManim ||
                      needsRemotion ||
                      needsBlender ||
                      !status.ffmpeg ||
                      (paid && (!credit || !narrator?.available)) ||
                      !!job
                    }
                    onClick={render}
                  >
                    <MonitorPlay />
                    {edit ? 'Save new version' : 'Render course'}
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

function Camera({
  visual: v,
  change,
}: {
  visual: Extract<Visual, { kind: 'model' }>
  change: (v: Visual) => void
}) {
  const model = catalog[v.model]
  const focus = v.focus ?? []
  return (
    <details className="assets">
      <summary>{model.name} · 3D view</summary>
      <div className="stack compact">
        <div className="pair">
          {v.orbit.map((angle, i) => (
            <label key={i}>
              {i ? 'End' : 'Start'} angle · {angle}°
              <input
                type="range"
                min={-360}
                max={360}
                step={1}
                value={angle}
                onChange={(e) => {
                  const orbit: [number, number] = [...v.orbit]
                  orbit[i] = +e.target.value
                  change({ ...v, orbit })
                }}
              />
            </label>
          ))}
        </div>
        <label>
          Camera tilt · {v.tilt ?? 0}°
          <input
            type="range"
            min={-90}
            max={90}
            value={v.tilt ?? 0}
            onChange={(e) => change({ ...v, tilt: +e.target.value })}
          />
        </label>
        <p>Highlight up to four parts in order</p>
        <div className="cue-chips">
          {Object.entries(model.parts).map(([id, p]) => {
            const on = focus.includes(id)
            return (
              <button
                key={id}
                disabled={!on && focus.length >= 4}
                aria-pressed={on}
                onClick={() => {
                  const next = on ? focus.filter((f) => f !== id) : [...focus, id]
                  change({
                    ...v,
                    focus: next.length ? next : undefined,
                    isolate: next.length ? v.isolate : undefined,
                  })
                }}
              >
                {on ? focus.indexOf(id) + 1 + ' · ' : ''}
                {p.label}
              </button>
            )
          })}
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={!!v.isolate}
            disabled={!focus.length}
            onChange={(e) => change({ ...v, isolate: e.target.checked })}
          />
          Hide unselected parts
        </label>
        <div className="pair">
          <label>
            Separate parts by the end
            <input
              type="range"
              min="0"
              max="1"
              step=".01"
              value={v.spread?.[1] ?? 0}
              onChange={(e) => change({ ...v, spread: [v.spread?.[0] ?? 0, +e.target.value] })}
            />
          </label>
          <label>
            Cut away by the end
            <input
              type="range"
              min="0"
              max=".8"
              step=".01"
              value={v.cut?.[1] ?? 0}
              onChange={(e) => change({ ...v, cut: [v.cut?.[0] ?? 0, +e.target.value] })}
            />
          </label>
        </div>
        <p className="fine">{model.attribution}</p>
      </div>
    </details>
  )
}

function ScriptEditor({
  program,
  change,
}: {
  program: MotionScript
  change: (program: MotionScript) => void
}) {
  const [source, setSource] = useState(program.source)
  const [math, setMath] = useState(JSON.stringify(program.formulas, null, 2))
  const [error, setError] = useState('')
  return (
    <details className="advanced">
      <summary>
        <CodeXml />
        Animation program
      </summary>
      <div className="stack compact">
        <p className="fine">This program can span multiple clips. Check the preview after an edit.</p>
        <textarea
          rows={12}
          spellCheck={false}
          value={source}
          aria-label="Motion source"
          onChange={(e) => setSource(e.target.value)}
        />
        <textarea
          rows={4}
          spellCheck={false}
          value={math}
          aria-label="Formula library"
          onChange={(e) => setMath(e.target.value)}
        />
        <ErrorLine error={error} />
        <button
          className="secondary"
          onClick={() => {
            try {
              change(MotionScript.parse({ source, formulas: JSON.parse(math) }))
              setError('')
            } catch (e) {
              setError(describeError(e))
            }
          }}
        >
          Update animation
        </button>
      </div>
    </details>
  )
}
