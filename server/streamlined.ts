import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { audit } from '../engine/audit.ts'
import { speechQuote } from '../engine/passage.ts'
import { ready } from '../engine/ffmpeg.ts'
import { atomic, save } from '../engine/files.ts'
import { Course, type Lesson } from '../shared/schema.ts'
import type { Edition } from '../shared/contracts.ts'
import { productionRun } from './checkpoints.ts'
import { page, escapeHtml, seq, reviewHeading, type ReviewStatus } from './export.ts'
import { finishRevision, prepareRevision } from './library.ts'
import { outlineCourse, writeScript, critiqueScript, applyCritique, toLesson } from './lesson-script.ts'
import { exportEvidence } from './screening-evidence.ts'
import { studioAddress } from './studio-address.ts'
import { deliverLesson, hash, modelInfo, type Options } from './teach.ts'
import type { Production, Writer } from './teacher.ts'

// Render a completed lesson while the remaining writers are working. Keep the
// library transaction atomic, even if only part of the series finishes.
export async function teachSimple(prod: Production, writer: Writer, opt: Options) {
  const { render, direction } = opt
  if (!direction.review || direction.maxImages || direction.maxVideos)
    throw Error('Teach requires review and local visuals.')
  if (!(await ready())) throw Error('Install FFmpeg with libx264, AAC and ffprobe before teaching.')
  const folder = resolve(opt.folder)
  await mkdir(folder, { mode: 0o700 })
  const started = new Date().toISOString()
  const allowance = render.speech?.remaining ?? 0
  await save(join(folder, 'brief.json'), { ...prod.brief, sources: prod.sources })
  return productionRun(
    writer,
    { command: 'teach-simple', prod, quality: render.quality },
    async (w) => {
      const { brief, voice, palette, sources } = prod
      w.report?.('Planning the shared example and lesson sequence', 0, 1)
      const plan = await outlineCourse(w, brief, sources)
      await save(join(folder, 'plan.json'), plan)
      const courseFor = (lessons: Lesson[]) =>
        Course.parse({
          format: 1,
          title: plan.title,
          summary: plan.summary,
          thread: plan.thread,
          brief: { ...brief, lessonCount: lessons.length },
          voice,
          palette,
          sources,
          lessons,
        })
      let tail = Promise.resolve()
      const write = async (index: number) => {
        const stem = seq(index)
        const file = (suffix: string) => join(folder, stem + '-' + suffix + '.json')
        w.report?.('Writing ' + stem, index, plan.lessons.length)
        const draft = await writeScript(w, brief, plan, index)
        await save(file('draft'), draft)
        w.report?.('Checking the reasoning and pictures in ' + stem, index, plan.lessons.length)
        let script = draft
        let review: Awaited<ReturnType<typeof critiqueScript>> | undefined
        try {
          review = await critiqueScript(w, brief, plan, index, draft)
          script = applyCritique(draft, review)
        } catch {
          w.signal?.throwIfAborted()
          w.report?.(stem + ' critic unavailable. Saving a flagged draft.', index, plan.lessons.length)
        }
        const unresolved = review?.unresolved ?? [
          'No valid critique. Inspect the full lesson before using it.',
        ]
        await save(file('critique'), review ?? { unresolved })
        await save(file('script'), script)
        return {
          lesson: toLesson(plan, index, script),
          unresolved,
          edits: review ? review.edits.length + review.motionEdits.length : 0,
        }
      }
      type Reviewed = Awaited<ReturnType<typeof write>>
      const enqueue = (checked: Reviewed, index: number) => {
        const task = tail.then(async () => {
          w.signal?.throwIfAborted()
          const { candidate } = await prepareRevision(courseFor([checked.lesson]), render)
          const item = await deliverLesson(candidate, 0, folder, false, w.signal, index)
          w.report?.('Saved ' + seq(index) + '.mp4', index + 1, plan.lessons.length)
          return {
            ...checked,
            lesson: candidate.course.lessons[0],
            media: candidate.media[checked.lesson.id],
            item,
          }
        })
        // A failed render must not cancel another completed lesson.
        tail = task.then(
          () => {},
          () => {},
        )
        return task
      }
      const scripts: Reviewed[] = []
      const films: Awaited<ReturnType<typeof enqueue>>[] = []
      for (let i = 0; i < plan.lessons.length; i += 3) {
        const batch = await Promise.allSettled(
          plan.lessons.slice(i, i + 3).map(async (_, j) => {
            const index = i + j
            const checked = await write(index)
            scripts[index] = checked
            if (voice.provider === 'kokoro') films[index] = await enqueue(checked, index)
          }),
        )
        for (const entry of batch) if (entry.status === 'rejected') throw entry.reason
      }
      // Paid voices must fit the total approved allowance before the first
      // request. The speech adapter also enforces the limit on each call.
      if (voice.provider !== 'kokoro') {
        const quote = speechQuote(courseFor(scripts.map((s) => s.lesson)))
        await save(join(folder, 'speech-quote.json'), quote)
        if (quote.cloudCharacters > allowance)
          throw Error(
            'The script exceeds the approved speech allowance. Review speech-quote.json. No narration was purchased.',
          )
        for (const [i, checked] of scripts.entries()) films[i] = await enqueue(checked, i)
      }
      const course = courseFor(films.map((f) => f.lesson))
      const candidate: Edition = {
        id: randomUUID(),
        created: new Date().toISOString(),
        label: 'Original',
        course,
        media: Object.fromEntries(films.map((f) => [f.lesson.id, f.media])),
      }
      const playlist = films.map((f) => f.item)
      await save(join(folder, 'course.json'), course)
      await atomic(
        join(folder, 'playlist.m3u'),
        playlist.map((_, i) => seq(i) + '.mp4').join('\n') + '\n',
      )
      const layout = await audit(course, w.signal)
      await save(join(folder, 'layout.json'), layout)
      if (opt.packet)
        for (const [i, l] of course.lessons.entries())
          await exportEvidence(candidate, l.id, join(folder, seq(i) + '-evidence'), w.signal)
      const reviewLimits = [
        'A script review cannot verify rendered audio, frames or learning. Inspect the movies before sharing.',
      ]
      const problems = films.flatMap((f) =>
        f.unresolved.map((reason) => f.lesson.title + ' — ' + reason),
      )
      if (layout.findings.length) problems.push('Inspect layout.json for possible overlaps.')
      reviewLimits.push(...problems)
      const status: ReviewStatus = problems.length ? 'needs-review' : 'limited-review'
      await atomic(
        join(folder, 'review.html'),
        '<!doctype html><meta charset="utf-8"><title>Script review</title><h1>' +
          escapeHtml(course.title) +
          '</h1>' +
          reviewLimits.map((s) => '<p>' + escapeHtml(s) + '</p>').join('') +
          films
            .map(
              (f, i) =>
                '<p><a href="' +
                seq(i) +
                '-critique.json">' +
                escapeHtml(f.lesson.title) +
                '</a> · ' +
                f.edits +
                ' edits</p>',
            )
            .join(''),
      )
      await atomic(join(folder, 'index.html'), page(candidate, status))
      const sourceSha256 = await hash(join(folder, 'course.json'))
      const watchBase = studioAddress().url + '#/watch/'
      candidate.label = reviewHeading[status]
      w.signal?.throwIfAborted()
      const result = await finishRevision({ candidate, changed: course.lessons.map((l) => l.id) })
      const receipt = {
        status,
        reviewLimits,
        courseId: result.id,
        edition: result.active.id,
        watch: watchBase + result.id,
        started,
        completed: new Date().toISOString(),
        author: modelInfo(writer.model),
        reviewer: modelInfo(writer.reviewer ?? writer.model),
        quality: render.quality,
        voice,
        cloudCharactersReserved: allowance - (render.speech?.remaining ?? 0),
        sourceSha256,
        playlist,
        layoutFindings: layout.findings.length,
        corrections: films.map((f) => ({
          lesson: f.lesson.id,
          edits: f.edits,
          unresolved: f.unresolved,
        })),
      }
      try {
        await save(join(folder, 'manifest.json'), receipt)
      } catch (cause) {
        throw new Error(
          'Course saved at ' +
            receipt.watch +
            '. Could not write manifest.json. Open the saved course instead of running it again.',
          { cause },
        )
      }
      return receipt
    },
  )
}
