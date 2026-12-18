import { cueLead, type CueTime, type Movie } from '../shared/contracts.ts'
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
  const paragraphs = ['# ' + lesson.title]
  let i = 0
  for (const section of lesson.sections) {
    paragraphs.push('## Section: ' + section.title)
    for (const beat of section.beats) paragraphs.push('[' + stamp(times[i++].start) + '] ' + beat.say)
  }
  return paragraphs.join('\n\n') + '\n'
}

// Checks the supplied timeline and captions against the authored narration. This
// does not inspect the movie's audio track.
export function checkCaptionEvidence(
  lesson: Lesson,
  track: Pick<Movie, 'cues' | 'duration'>,
  content: string,
) {
  const bad = () => new Error('The timeline or captions do not match the lesson. Export a fresh copy.')
  const blocks = content.replaceAll('\r\n', '\n').trim().split(/\n\n+/u)
  if (blocks.shift() !== 'WEBVTT') throw bad()
  const parseTime = (value: string) => {
    const m = /^(\d{2,}):(\d{2}):(\d{2})\.(\d{3})$/u.exec(value)
    if (!m || Number(m[2]) >= 60 || Number(m[3]) >= 60) throw bad()
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
  }
  const parts = blocks.map((block) => {
    const lines = block.split('\n')
    const timing = /^(\S+) --> (\S+)$/u.exec(lines.shift() ?? '')
    if (!timing || !lines.length) throw bad()
    return {
      start: parseTime(timing[1]),
      end: parseTime(timing[2]),
      text: lines.join('\n').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'),
    }
  })
  const normalize = (s: string) => s.trim().split(/\s+/u).join(' ')
  let index = 0,
    part = 0,
    end = 0
  for (const section of lesson.sections)
    for (const [i, beat] of section.beats.entries()) {
      const c = track.cues[index++]
      if (
        !c ||
        c.section !== section.id ||
        c.beat !== i ||
        Math.abs(c.start - end) > 0.0001 ||
        c.spokenEnd <= c.start + cueLead(i) ||
        c.spokenEnd > c.end + 0.0001
      )
        throw bad()
      if (
        c.words &&
        (c.words.map((w) => w.text).join(' ') !== normalize(beat.say) ||
          c.words.some(
            (w, n, all) =>
              w.start < 0 ||
              w.start > w.end ||
              w.end > c.spokenEnd - c.start + 0.05 ||
              (n > 0 && w.start < all[n - 1].start),
          ))
      )
        throw bad()
      const start = c.start + cueLead(i)
      const firstPart = part
      let text = '',
        last = start
      while (part < parts.length && parts[part].start < c.spokenEnd - 0.0005) {
        const p = parts[part++]
        if (
          (part === firstPart + 1 ? p.start < start - 0.0011 : Math.abs(p.start - last) > 0.0011) ||
          p.end <= p.start ||
          p.end > c.spokenEnd + 0.0011
        )
          throw bad()
        text += (text ? ' ' : '') + p.text
        last = p.end
      }
      if (Math.abs(last - c.spokenEnd) > 0.0011 || normalize(text) !== normalize(beat.say)) throw bad()
      if (c.words) {
        const expected = captions(beat.say, start, c.spokenEnd, c.words)
        const actual = parts.slice(firstPart, part)
        if (
          expected.length !== actual.length ||
          expected.some(
            (p, n) =>
              Math.abs(p.start - actual[n].start) > 0.0011 ||
              Math.abs(p.end - actual[n].end) > 0.0011 ||
              normalize(p.text) !== normalize(actual[n].text),
          )
        )
          throw bad()
      }
      end = c.end
    }
  if (index !== track.cues.length || part !== parts.length || Math.abs(end - track.duration) > 0.0001)
    throw bad()
}
