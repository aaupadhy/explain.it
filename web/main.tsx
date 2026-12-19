import { Component, type ReactNode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Check, ChevronRight, Plus, Settings2, X } from 'lucide-react'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource-variable/newsreader/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles.css'
import './watch.css'
import './studio.css'
import mark from './mark.svg'
import { defaultVoice } from '../shared/schema'
import { defaults as toolDefaults, voiceFor } from '../shared/tools'
import type { Card, Health } from '../shared/contracts'
import {
  api,
  Busy,
  coursePath,
  ErrorLine,
  message,
  read,
  recommendedTeacher,
  store,
  Studio,
  type Preferences,
} from './studio'
import { Settings } from './Settings'
import { Watch } from './Watch'
import { Library } from './Library'
import { Create } from './Create'
import { Connect } from './Connect'

function defaults(status: Health): Preferences {
  const saved = read<Preferences | null>('settings', null)
  const autoModel = recommendedTeacher(status)
  const teacherAuto = saved?.teacherAuto ?? !saved
  const model = teacherAuto ? autoModel : saved?.model
  const selected = model
    ? {
        provider: model.provider,
        model: model.model || undefined,
        vision: model.vision ?? model.provider !== 'compatible',
      }
    : null
  const choice = voiceFor(status.tools, selected?.provider ?? 'codex')
  const autoVoice = choice
    ? {
        provider: choice.provider,
        id: choice.id,
        speed: choice.speed,
        ...(choice.model ? { model: choice.model } : {}),
      }
    : defaultVoice
  return {
    palette: 'midnight',
    quality: 'hd',
    voice: defaultVoice,
    engine: 'auto',
    review: true,
    ...saved,
    model: selected,
    choices: { ...toolDefaults, ...saved?.choices },
    direct: saved?.direct ?? true,
    teacherAuto,
    voiceAuto: saved?.voiceAuto ?? !saved?.voice,
    ...((saved?.voiceAuto ?? !saved?.voice) ? { voice: autoVoice } : {}),
  }
}
function StudioApp() {
  const [status, setStatus] = useState<Health>()
  const [settings, setSettings] = useState<Preferences>()
  const [route, setRoute] = useState(location.hash)
  const [config, configure] = useState(false)
  const [toast, setToast] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const timer = useRef<number>(0)
  useEffect(() => {
    const go = () => {
      setRoute(location.hash || '#/library')
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', go)
    const open = async () => {
      const [health, cards] = await Promise.all([api<Health>('status'), api<Card[]>('courses')])
      setSettings(defaults(health))
      setStatus(health)
      if (!location.hash) {
        const current = read('current', 'convex-optimization')
        const url = cards.some((c) => c.id === current) ? coursePath(current) : '#/library'
        history.replaceState(null, '', url)
        setRoute(url)
      }
    }
    void open().catch((e) => setError(message(e)))
    return () => window.removeEventListener('hashchange', go)
  }, [])
  const [path, query = ''] = route.split('?')
  const parameters = new URLSearchParams(query)
  const [, page, id, requested] = path.split('/')
  const initialTime = Number(parameters.get('t'))
  const at =
    parameters.has('t') && Number.isFinite(initialTime) && initialTime >= 0 ? initialTime : undefined
  const version = parameters.get('v') ?? undefined
  const initialVersion = version && /^[a-f0-9-]{36}$/.test(version) ? version : undefined
  const watching = page === 'watch' && !!id
  useEffect(() => {
    document.title =
      (watching
        ? title
        : page === 'new'
          ? 'New explanation'
          : page === 'connect'
            ? 'Provider setup'
            : 'Library') + ' · explain.it'
  }, [page, title, watching])
  const update = (patch: Partial<Preferences>) => {
    const next = { ...settings!, ...patch }
    setSettings(next)
    store('settings', next)
  }
  const refreshStatus = async () => {
    const health = await api<Health>('status')
    setStatus(health)
    return health
  }
  const notify = (msg: string) => {
    setToast(msg)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 4500)
  }
  if (error)
    return (
      <main className="page stack">
        <ErrorLine error={error} />
        <button className="primary" onClick={() => location.reload()}>
          Reconnect
        </button>
      </main>
    )
  if (!status || !settings)
    return (
      <main className="splash">
        <Busy>Opening explain.it…</Busy>
      </main>
    )
  return (
    <Studio.Provider
      value={{ status, settings, update, refreshStatus, configure: () => configure(true), notify }}
    >
      <header className="site-header">
        <div className="header-inner">
          <a className="wordmark" href="#/library">
            <img src={mark} alt="" />
            <span>
              explain<span>.</span>it
            </span>
          </a>
          <nav>
            <a href="#/library" aria-label="Library">
              <BookOpen />
              Library
            </a>
            {(watching || page === 'new') && (
              <>
                <ChevronRight />
                <span>{watching ? title : 'New explanation'}</span>
              </>
            )}
          </nav>
          <div className="utility">
            <button
              className="icon"
              title="Studio settings"
              aria-label="Studio settings"
              onClick={() => configure(true)}
            >
              <Settings2 />
            </button>
            {page !== 'new' && (
              <a className="primary new-course" href="#/new">
                <Plus />
                New explanation
              </a>
            )}
          </div>
        </div>
      </header>
      <main>
        {watching ? (
          <Watch
            key={id}
            id={id}
            requested={requested}
            at={at}
            initialVersion={initialVersion}
            onTitle={setTitle}
          />
        ) : page === 'new' ? (
          <Create />
        ) : page === 'connect' ? (
          <Connect key={id} id={id} />
        ) : (
          <Library />
        )}
      </main>
      {config && <Settings close={() => configure(false)} />}
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
          <button aria-label="Dismiss" onClick={() => setToast('')}>
            <X />
          </button>
        </div>
      )}
    </Studio.Provider>
  )
}
class Recovery extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {}
  static getDerivedStateFromError(e: unknown) {
    return { error: message(e) }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="page stack">
        <h1>The studio stopped responding</h1>
        <ErrorLine error={this.state.error} />
        <p>Your saved editions are in the library. Jobs may still be running.</p>
        <div className="row">
          <button className="primary" onClick={() => location.reload()}>
            Try again
          </button>
          <button
            className="secondary"
            onClick={() => {
              location.hash = '#/library'
              location.reload()
            }}
          >
            Open library
          </button>
        </div>
      </main>
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <Recovery>
    <StudioApp />
  </Recovery>,
)
