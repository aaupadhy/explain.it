import type { Beat, Course, Model, Lesson, Section, Advice, Mode } from './schema.ts'

export const cueLead = (beat: number) => (beat === 0 ? 0.18 : 0.08)
export interface CueTime {
  section: string
  beat: number
  start: number
  end: number
  spokenEnd: number
  words?: { text: string; start: number; end: number }[]
}
export interface Movie {
  id: string
  duration: number
  width: number
  height: number
  fps: number
  cues: CueTime[]
  /** Local index of earlier takes. Excluded from the portable timeline. */
  retained?: Record<string, NonNullable<Beat['recording']>>
}
export interface Edition {
  id: string
  created: string
  label: string
  course: Course
  media: Record<string, Movie>
}
export interface HistoryItem {
  id: string
  created: string
  label: string
}
export interface CourseView {
  id: string
  active: Edition
  history: HistoryItem[]
}
export interface Card {
  id: string
  title: string
  summary: string
  updated: string
  duration: number
  lessons: number
  poster: string
}
export type Health = {
  models: (Required<Model> & { label: string; available: boolean })[]
  tools: import('./tools.ts').Inventory
  credentials: import('./tools.ts').KeyStatus
  elevenlabs: boolean
  ffmpeg: boolean
  manim: boolean
  media: { image: boolean; video: boolean }
}
export type Scope = { lesson: string; section?: string }
export interface Anchor extends Scope {
  section: string
  seconds: number
  beat: number
}
export type Question = {
  id: string
  created: string
  edition: string
  movie?: string
  anchor: Anchor
  question: string
  answer: Advice
}
export interface DraftTarget {
  id: string
  base: string
  mode: Mode
  anchor: Anchor
  label: string
}
export interface DraftEntry {
  id: string
  created: string
  course: Course
  target?: DraftTarget
}
export interface DraftSummary {
  id: string
  created: string
  title: string
  lessons: number
  label?: string
}
export interface Screening {
  model?: string
  audioTranscribed?: boolean
  observations?: {
    cue: number
    visible: string
    fault: { question: string; evidence: string; instruction: string } | null
  }[]
  reconstruction?: string
  practice?: { question: string; answer: string; support: number[]; gap: string }
  coveredCues?: number
  totalCues?: number
  edition: string
  lesson: string
  movie: string
  frames: number
  learned: string
  test: { prediction: string; explanation: string }
  cuts: {
    source?: 'picture' | 'explanation' | 'speech'
    question: string
    evidence: string
    instruction: string
    anchor: Anchor
    through: number
    watch: number
  }[]
}
export interface Job {
  suggestions?: number
  screening?: Screening
  id: string
  state: 'queued' | 'running' | 'failed' | 'complete' | 'cancelled'
  stage: string
  done: number
  total: number
  error?: string
  courseId?: string
  draft?: Course
  target?: DraftTarget
}
export type Reporter = (stage: string, done: number, total: number) => void
export type Selection = { lesson: Lesson; section: Section; cue: CueTime }
export function locate(lesson: Lesson, movie: Movie, seconds: number): Selection {
  const millis = Math.round(seconds * 1000)
  const cue = movie.cues.find((c) => millis < Math.round(c.end * 1000)) ?? movie.cues.at(-1)!
  return { lesson, section: lesson.sections.find((s) => s.id === cue.section)!, cue }
}
export function clock(sec: number) {
  const n = Math.floor(Math.max(0, sec))
  return [Math.floor(n / 60), String(n % 60).padStart(2, '0')].join(':')
}
export function mediaUrl(
  id: string,
  kind: 'video.mp4' | 'captions.vtt' | 'poster.jpg' | 'transcript.md' = 'video.mp4',
) {
  return '/media/' + id + '/' + kind
}
