import { useState } from 'react'
import { ArrowUpRight, Check, LockKeyhole } from 'lucide-react'
import { connection } from '../shared/connections'
import { voiceFor } from '../shared/tools'
import { api, ErrorLine, message, recommendedTeacher, useStudio } from './studio'

export function Connect({ id }: { id: string }) {
  const { status, settings, update, refreshStatus } = useStudio()
  const service = connection(id)
  const [value, type] = useState('')
  const [busy, wait] = useState(false)
  const [done, finish] = useState(false)
  const [error, setError] = useState('')
  const [replace, allow] = useState(false)
  if (!service)
    return (
      <section className="connect stack">
        <h1>Unknown provider</h1>
        <a href="#/library">Return to the library</a>
      </section>
    )
  const { name, key, help, url, roles } = service
  const saved = status.credentials[key]
  const configured = saved !== 'empty'
  const persist = async () => {
    if (busy || done || !value.trim() || (configured && !replace)) return
    wait(true)
    setError('')
    try {
      await api('credentials', { key, value: value.trim() })
      type('')
      const health = await refreshStatus()
      const teacher = settings.teacherAuto ? recommendedTeacher(health) : settings.model
      const model = teacher
        ? { provider: teacher.provider, model: teacher.model || undefined, vision: teacher.vision }
        : null
      const choice = voiceFor(health.tools, model?.provider ?? 'codex')
      const voice = {
        provider: choice.provider,
        id: choice.id,
        speed: choice.speed,
        ...(choice.model ? { model: choice.model } : {}),
      }
      update({ ...(settings.teacherAuto ? { model } : {}), ...(settings.voiceAuto ? { voice } : {}) })
      finish(true)
    } catch (e) {
      setError(message(e))
    } finally {
      wait(false)
    }
  }
  return (
    <section className="connect stack">
      <div className="connect-label">
        <LockKeyhole /> Local setup <span> / </span> {roles.join(' · ')}
      </div>
      <h1>
        {done
          ? name + ' key saved'
          : configured && !replace
            ? name + ' is configured'
            : 'Connect ' + name}
      </h1>
      {done || (configured && !replace) ? (
        <>
          <p role="status">
            {saved === 'environment'
              ? 'An environment variable supplies this key.'
              : 'This computer has a saved key.'}{' '}
            You can return to your agent. It can see the connection status. Your key stays out of the
            conversation.
          </p>
          <p className="fine">
            No test request was sent. You’ll confirm generation costs before production.
          </p>
          <div className="actions">
            {saved === 'local' && !done && (
              <button className="secondary" onClick={() => allow(true)}>
                Replace key
              </button>
            )}
            <a className="primary" href="#/new">
              Create a course
            </a>
          </div>
        </>
      ) : (
        <>
          <p>{help}</p>
          {url && (
            <a className="connect-link" href={url} target="_blank" rel="noreferrer">
              Open {name}
              <ArrowUpRight />
            </a>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void persist()
            }}
            autoComplete="off"
          >
            <label>
              {name} {id === 'treg' || id === 'replicate' ? 'token' : 'API key'}
              <input
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="off"
                type="password"
                required
                placeholder="Paste here, outside the chat"
                value={value}
                disabled={busy}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <p className="fine">
              Saved unencrypted in an owner-only file on this computer. Only the server reads it. Saving
              a key sends no request to {name}.
            </p>
            <ErrorLine error={error} />
            <div className="actions">
              <a className="secondary" href="#/library">
                Skip for now
              </a>
              <button type="submit" className="primary" disabled={busy || !value.trim()}>
                <Check />
                {busy ? 'Saving…' : replace ? 'Replace saved key' : 'Save locally'}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  )
}
