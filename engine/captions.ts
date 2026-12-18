import type { CueTime } from '../shared/contracts.ts'
import type { Speech } from './speech.ts'
import type { Lesson } from '../shared/schema.ts'

export type Subtitle = { start: number; end: number; text: string }
function stamp(seconds: number) {
  const n = Math.round(seconds * 1000)
  return (
    [Math.floor(n / 3600000), Math.floor(n / 60000) % 60, Math.floor(n / 1000) % 60]
      .map((s) => String(s).padStart(2, '0'))
      .join(':') +
    '.' +
    String(n % 1000).padStart(3, '0')
  )
}
export function captions(
  text: string,
  start: number,
  end: number,
  timing?: Speech['words'],
): Subtitle[] {
  const tokens = text.split(/\s+/u)
  const exact =
    timing?.length === tokens.length &&
    timing.every(
      (word, i) =>
        word.start >= 0 && word.start < end - start && (!i || timing[i - 1].start < word.start),
    )
  const units = tokens.map((t) => Math.max(3, Array.from(t).length))
  const total = units.reduce((n, k) => n + k, 0)
  const times: number[] = []
  let n = 0
  for (let i = 0; i < tokens.length; i++) {
    times.push(start + (exact ? timing![i].start : ((end - start) * n) / total))
    n += units[i]
  }
  const parts: Subtitle[] = []
  let first = 0
  for (let i = 1; i <= tokens.length; i++) {
    const chunk = tokens.slice(first, i).join(' ')
    const duration = (times[i] ?? end) - times[first]
    if (
      i === tokens.length ||
      chunk.length + tokens[i].length > 68 ||
      duration > 4.6 ||
      (duration > 1.7 && /[!?.;,:]$/u.test(tokens[i - 1]) && tokens.length - i > 2)
    ) {
      parts.push({ start: times[first], end: times[i] ?? end, text: chunk })
      first = i
    }
  }
  return parts
}
export function vtt(subtitles: Subtitle[]) {
  return (
    'WEBVTT\n\n' +
    subtitles
      .map(
        (s) =>
          stamp(s.start) +
          ' --> ' +
          stamp(s.end) +
          '\n' +
          s.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
          '\n',
      )
      .join('\n')
  )
}
export function transcript(lesson: Lesson, times: CueTime[]) {
  const paragraphs = ['# ' + lesson.title, lesson.objective]
  let i = 0
  for (const section of lesson.sections) {
    paragraphs.push('## ' + section.title)
    for (const beat of section.beats) paragraphs.push('[' + stamp(times[i++].start) + '] ' + beat.say)
  }
  paragraphs.push('## Try it', lesson.check.question, lesson.check.answer)
  return paragraphs.join('\n\n') + '\n'
}
