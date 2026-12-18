import type { Edition, Screening } from '../shared/contracts.ts'
import type { Calibration } from './calibration.ts'
import { escapeHtml as e, reviewHeading, seq, type ReviewStatus } from './export.ts'
import type { TransferEvidence } from './transfer.ts'

type Run = {
  status: ReviewStatus
  reviewLimits: string[]
  reviewer: { provider: string; model: string | null }
  author: { provider: string; model: string | null }
  limits: string
  productionNotes: { lesson: string; section: string; cue: number; note: string }[]
  corrections: { lesson: string; keep: string; reason: string }[]
  partialHistory: { lesson: string; missing: { lesson: string; cues: number }[] }[]
  layoutFindings: number
  unseenTest: { unconfirmed: string[] }
}
const at = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const list = (rows: string[]) =>
  rows.length ? '<ul>' + rows.map((s) => '<li>' + s + '</li>').join('') + '</ul>' : ''

// Local, static HTML. All model output is text. Links are generated from
// our own file names and time offsets, never taken from reviewer prose.
export function teachingReport(
  { course }: Edition,
  run: Run,
  reports: Screening[],
  trials: TransferEvidence[],
  calibration: Calibration | null,
) {
  const failed = calibration?.probes.filter((p) => p.status === 'failed').map((p) => p.id) ?? []
  const calibrationNote = calibration
    ? '<a href="calibration.json">Reviewer checks</a> · ' +
      (failed.length
        ? 'Failed ' + e(failed.join(', '))
        : calibration.readiness.vision === 'skipped'
          ? 'Text passed. Pictures were skipped.'
          : 'All controls passed.')
    : ''
  const heading = reviewHeading[run.status]
  const items = reports
    .map((r, i) => {
      const id = r.lesson
      const name = seq(i)
      const change = run.corrections.find((c) => c.lesson === id)
      const issues = r.cuts.map(
        (c) =>
          '<a href="' +
          name +
          '.mp4#t=' +
          Number(c.watch).toFixed(2) +
          '">' +
          at(c.watch) +
          '</a> · <b>' +
          e(c.question) +
          '</b><br>' +
          e(c.evidence) +
          '<br>' +
          e(c.instruction),
      )
      if (r.practice?.gap) issues.push('<b>Practice gap</b> · ' + e(r.practice.gap))
      for (const note of run.productionNotes.filter((n) => n.lesson === id))
        issues.push(e(note.section) + ' · cue ' + note.cue + ' · ' + e(note.note))
      const history = run.partialHistory.find((h) => h.lesson === id)
      if (history)
        issues.push(
          'The reviewer saw partial earlier lessons. The omitted cues are recorded in the manifest.',
        )
      const applied = trials.filter((t) => t.lesson === id)
      const rows = applied.map((t) => 'Problem ' + t.item + ' · ' + e(t.why))
      return (
        '<section><h2><a href="index.html#' +
        name +
        '">' +
        (i + 1) +
        '. ' +
        e(course.lessons[i].title) +
        '</a></h2>' +
        '<p>' +
        r.frames +
        ' sampled frames · ' +
        (r.coveredCues ?? 0) +
        ' of ' +
        (r.totalCues ?? 0) +
        ' cues inspected visually · ' +
        (r.audioTranscribed ? 'Soundtrack transcribed' : 'Soundtrack not independently transcribed') +
        '</p>' +
        (change
          ? '<p><b>Kept the ' +
            (change.keep === 'revision' ? 'revision' : 'original') +
            '</b> · ' +
            e(change.reason) +
            '</p>'
          : '') +
        (issues.length
          ? '<h3>Check these moments</h3>' + list(issues)
          : '<p>No open edits from the final screening.</p>') +
        '<h3>What the reader could explain</h3><p>' +
        e(r.reconstruction || r.learned) +
        '</p>' +
        (run.unseenTest.unconfirmed.includes(id)
          ? '<p><b>Neither new problem established that the explanation helped.</b></p>'
          : '') +
        list(rows) +
        '<a href="' +
        name +
        '-review.json">Full screening</a></section>'
      )
    })
    .join('')
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    e(heading) +
    ' · ' +
    e(course.title) +
    '</title>' +
    '<style>body{font:1.1rem/1.55 system-ui;color:#162529;background:#f9f8f2;max-width:48rem;margin:auto;padding:5% 6%;overflow-wrap:anywhere}h1,h2{font-family:Georgia,serif;line-height:1.15}h1{font-size:clamp(2rem,6vw,3.7rem);margin:.4em 0}h3{font-size:1em}a{color:#115951;text-underline-offset:.18em}section{border-top:1px solid #b4bfb9;padding:1rem 0 2rem}ul{padding-left:1.2em}li{margin:.6em 0}footer{font-size:1rem}</style>' +
    '<body><a href="index.html">← Watch the course</a><h1>' +
    e(heading) +
    '</h1><p>' +
    e(course.title) +
    '</p>' +
    '<p>Written by ' +
    e(run.author.model || run.author.provider) +
    ' · Reviewed by ' +
    e(run.reviewer.model || run.reviewer.provider) +
    '</p>' +
    (calibrationNote ? '<p>' + calibrationNote + '</p>' : '') +
    list(run.reviewLimits.map(e)) +
    (run.layoutFindings
      ? '<p><a href="layout.json">Inspect layout warnings in ' +
        run.layoutFindings +
        ' section(s)</a>.</p>'
      : '') +
    '<p>' +
    e(run.limits) +
    '</p>' +
    items +
    '<footer><a href="unseen-results.json">Application results</a> · <a href="manifest.json">Run manifest</a> · <a href="plan.json">Teaching plan</a></footer></body></html>'
  )
}
