import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  Captions,
  ChevronRight,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { clock, locate, mediaUrl, type Movie } from '../shared/contracts'
import type { Lesson } from '../shared/schema'
import { progress, ratio, read, store, useStudio, type Position } from './studio'

export function remap(position: Position | undefined, movie: Movie) {
  if (!position || position.done) return 0
  if (position.movie === movie.id) return Math.min(movie.duration, position.seconds)
  const cue = movie.cues.find((c) => c.section === position.section && c.beat === position.beat)
  return cue ? cue.start + (cue.end - cue.start) * (position.fraction ?? 0) : 0
}
const speeds = [0.6, 0.75, 1, 1.25, 1.5, 1.75, 2]
type Props = {
  video: RefObject<HTMLVideoElement | null>
  id: string
  lesson: Lesson
  movie: Movie
  start: number
  playOnLoad: boolean
  preview: boolean
  onTime: (seconds: number) => void
  onSave: (position: Position) => void
  next?: () => void
}
export function Player({
  video,
  id,
  lesson,
  movie,
  start,
  playOnLoad,
  preview,
  onTime,
  onSave,
  next,
}: Props) {
  const { notify } = useStudio()
  const shell = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(start)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [idle, setIdle] = useState(false)
  const [error, setError] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [cc, setCC] = useState(read('cc', false))
  const [caption, setCaption] = useState('')
  const [speed, setSpeed] = useState(read('speed', 1))
  const [volume, setVolume] = useState(read('volume', 1))
  const [muted, setMuted] = useState(false)
  const [autoplay, setAutoplay] = useState(read('autoplay', false))
  const [ready, setReady] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const timer = useRef<number>(0)
  const lastSave = useRef<number>(0)
  const loaded = useRef(false)
  const initial = useRef({ start, playOnLoad })
  const lastVolume = useRef(volume || 1)
  const save = useCallback(
    (seconds: number, done = false) => {
      if (preview || !loaded.current) return
      const { cue } = locate(lesson, movie, seconds)
      const info = progress(id)
      const position: Position = {
        seconds,
        done: done || !!info.positions[lesson.id]?.done,
        section: cue.section,
        beat: cue.beat,
        fraction: ratio(seconds - cue.start, cue.end - cue.start),
        movie: movie.id,
      }
      info.last = lesson.id
      info.positions[lesson.id] = position
      store('progress:' + id, info)
      lastSave.current = Date.now()
      onSave(position)
    },
    [id, lesson, movie, onSave, preview],
  )
  const wake = useCallback(() => {
    clearTimeout(timer.current)
    setIdle(false)
    timer.current = window.setTimeout(() => setIdle(true), 2700)
  }, [])
  useEffect(() => {
    const el = video.current!
    const flush = () => save(el.currentTime, el.ended)
    const fs = () => setFullscreen(document.fullscreenElement === shell.current)
    window.addEventListener('pagehide', flush)
    document.addEventListener('fullscreenchange', fs)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('fullscreenchange', fs)
      flush()
    }
  }, [video, save])
  useEffect(() => {
    const el = video.current!
    el.playbackRate = speed
    el.volume = volume
    el.muted = muted
    const track = el.textTracks[0]
    if (!track) return
    track.mode = 'hidden'
    const update = () =>
      setCaption(
        Array.from(track.activeCues ?? [])
          .map((cue) => (cue as VTTCue).text)
          .join(' '),
      )
    update()
    track.addEventListener('cuechange', update)
    return () => track.removeEventListener('cuechange', update)
  }, [cc, muted, ready, speed, video, volume])
  const seek = (time: number) => {
    const el = video.current!
    el.currentTime = Math.max(0, Math.min(movie.duration, time))
    setNow(el.currentTime)
    onTime(el.currentTime)
    setEnded(false)
    wake()
  }
  const toggle = () => {
    const el = video.current!
    if (el.paused) {
      if (el.ended) seek(0)
      void el.play().catch(() => notify('Could not play the video. Try opening the MP4 directly.'))
      wake()
    } else el.pause()
  }
  const toggleMute = () => {
    if (volume === 0) {
      setVolume(lastVolume.current)
      store('volume', lastVolume.current)
      setMuted(false)
    } else setMuted(!muted)
  }
  const toggleCC = () => {
    setCC(!cc)
    store('cc', !cc)
  }
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (shell.current?.requestFullscreen) await shell.current.requestFullscreen()
      else
        (
          video.current as HTMLVideoElement & { webkitEnterFullscreen: () => void }
        ).webkitEnterFullscreen()
    } catch {
      notify('Full screen is unavailable in this browser.')
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest('button,a,input,textarea,select,[contenteditable],summary')
      )
        return
      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          toggle()
          break
        case 'arrowleft':
        case 'j':
          seek(video.current!.currentTime - 5)
          break
        case 'arrowright':
        case 'l':
          seek(video.current!.currentTime + 5)
          break
        case 'm':
          toggleMute()
          break
        case 'c':
          toggleCC()
          break
        case 'f':
          void expand()
          break
        default:
          return
      }
      e.preventDefault()
      wake()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  const active = locate(lesson, movie, now)
  const showControls = !fullscreen || !playing || !idle
  const time = clock(now) + ' / ' + clock(movie.duration)
  const ticks = movie.cues.filter((c) => c.beat === 0 && c.start > 0)
  function load() {
    const el = video.current!
    if (loaded.current) return
    loaded.current = true
    if (initial.current.start > 0) seek(initial.current.start)
    setReady(true)
    if (initial.current.playOnLoad)
      void el.play().catch(() => notify('Press play to start the next lesson.'))
  }
  return (
    <div
      className={'player' + (showControls ? '' : ' idle')}
      ref={shell}
      onPointerMove={wake}
      onPointerLeave={() => {
        if (playing) setIdle(true)
      }}
      onFocus={wake}
    >
      <video
        playsInline
        aria-label={lesson.title}
        ref={video}
        poster={mediaUrl(movie.id, 'poster.jpg')}
        src={mediaUrl(movie.id)}
        preload="metadata"
        onClick={toggle}
        onDoubleClick={expand}
        onLoadedMetadata={load}
        onError={() => setError(true)}
        onPlay={() => {
          setPlaying(true)
          setEnded(false)
          wake()
        }}
        onPause={(e) => {
          setPlaying(false)
          save(e.currentTarget.currentTime, e.currentTarget.ended)
        }}
        onSeeked={(e) => {
          const t = e.currentTarget.currentTime
          setNow(t)
          onTime(t)
          setEnded(false)
          save(t)
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime
          setNow(t)
          onTime(t)
          if (Date.now() - lastSave.current > 4000 && t > 0) save(t)
        }}
        onEnded={() => {
          setEnded(true)
          save(movie.duration, true)
          if (autoplay) next?.()
        }}
      >
        <track label="English" srcLang="en" kind="captions" src={mediaUrl(movie.id, 'captions.vtt')} />
      </video>
      {error && (
        <div className="player-message">
          The video could not load.{' '}
          <a href={mediaUrl(movie.id)} target="_blank" rel="noreferrer">
            Open MP4
          </a>
        </div>
      )}
      {cc && (
        <div className="caption" aria-hidden>
          <span>{ended ? '' : caption}</span>
        </div>
      )}
      {ended && next && (
        <div className="end-card">
          <button className="primary" onClick={next}>
            Next lesson <ChevronRight />
          </button>
          <button onClick={toggle}>
            <RotateCcw />
            Watch again
          </button>
        </div>
      )}
      <div className="control-strip">
        <div
          className="seek"
          onPointerLeave={() => setHover(null)}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            setHover(movie.duration * ratio(e.clientX - box.left, box.width))
          }}
        >
          <div className="seek-fill">
            <div style={{ width: ratio(now, movie.duration) * 100 + '%' }} />
            <i style={{ left: ratio(now, movie.duration) * 100 + '%' }} />
            {ticks.map((c) => (
              <b key={c.section} style={{ left: (100 * c.start) / movie.duration + '%' }} />
            ))}
          </div>
          <input
            type="range"
            min="0"
            max={movie.duration}
            step=".05"
            value={now}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Seek"
            aria-valuetext={time}
          />
          {hover !== null && (
            <span
              className="seek-hint"
              style={{ left: 'clamp(18%, ' + 100 * ratio(hover, movie.duration) + '%, 82%)' }}
            >
              {clock(hover)} · {locate(lesson, movie, hover).section.title}
            </span>
          )}
        </div>
        <div className="controls">
          <button
            title={playing ? 'Pause (K)' : 'Play (K)'}
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={toggle}
          >
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          {next && (
            <button className="skip" title="Next lesson" aria-label="Next lesson" onClick={next}>
              <SkipForward fill="currentColor" />
            </button>
          )}
          <div className="sound">
            <button
              title="Mute (M)"
              aria-label={muted || !volume ? 'Unmute' : 'Mute'}
              onClick={toggleMute}
            >
              {muted || !volume ? <VolumeX /> : volume < 0.5 ? <Volume1 /> : <Volume2 />}
            </button>
            <input
              aria-label="Volume"
              type="range"
              min="0"
              max="1"
              step=".05"
              value={muted ? 0 : volume}
              onChange={(e) => {
                const n = Number(e.target.value)
                setVolume(n)
                if (n > 0) lastVolume.current = n
                setMuted(false)
                store('volume', n)
              }}
            />
          </div>
          <span className="time">{time}</span>
          <span className="playing-title">{active.section.title}</span>
          <span className="spacer" />
          {next && (
            <button
              className="autoplay"
              title={'Autoplay next lesson · ' + (autoplay ? 'On' : 'Off')}
              aria-label="Autoplay next lesson"
              aria-pressed={autoplay}
              onClick={() => {
                setAutoplay(!autoplay)
                store('autoplay', !autoplay)
              }}
            >
              <span>
                <Play fill="currentColor" />
              </span>
            </button>
          )}
          <label className="speed" title="Playback speed">
            {speed}×
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => {
                const s = Number(e.target.value)
                setSpeed(s)
                store('speed', s)
              }}
            >
              {speeds.map((n) => (
                <option value={n} key={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
          <button
            className="captions"
            title="Captions (C)"
            aria-label="Captions"
            aria-pressed={cc}
            onClick={toggleCC}
          >
            <Captions />
          </button>
          <button title="Full screen (F)" aria-label="Full screen" onClick={expand}>
            {fullscreen ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </div>
  )
}
