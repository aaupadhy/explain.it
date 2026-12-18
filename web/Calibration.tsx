import { useEffect, useRef, useState } from 'react'
import type { Model } from '../shared/schema.ts'
import type { Calibration } from '../server/calibration.ts'
import { api, message } from './studio.tsx'

export function CalibrationCheck({ model }: { model: Model }) {
  const [result, setResult] = useState<Calibration | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  const reading = useRef<AbortController | null>(null)
  const key = JSON.stringify(model)
  useEffect(() => {
    const abort = new AbortController()
    reading.current = abort
    controller.current?.abort()
    setResult(null)
    setError('')
    setBusy(false)
    api<Calibration | null>('calibration/read', { model: JSON.parse(key) }, abort.signal)
      .then(setResult)
      .catch((e) => {
        if (!abort.signal.aborted) setError(message(e))
      })
    return () => abort.abort()
  }, [key])
  useEffect(() => () => controller.current?.abort(), [])
  async function run() {
    reading.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    setBusy(true)
    setError('')
    try {
      const next = await api<Calibration>(
        'calibration/run',
        { model, acceptCharge: true },
        abort.signal,
      )
      if (!abort.signal.aborted) setResult(next)
    } catch (e) {
      if (!abort.signal.aborted) setError(message(e))
    } finally {
      if (!abort.signal.aborted) setBusy(false)
    }
  }
  return (
    <section>
      <h3>Reviewer calibration</h3>
      <p>
        Test whether this reviewer catches missing steps, changes to your question and mismatched
        pictures. A run uses up to 17 text requests and one more if vision is enabled. A separate call
        checks which mistake the reviewer identified. Retries can increase API fees. These examples
        don’t measure how well a person will learn.
      </p>
      {result && (
        <div>
          <p>
            Transcript checks {result.readiness.transcript}. Picture checks {result.readiness.vision}.
            Last run {new Date(result.runAt).toLocaleString()}.
          </p>
          <p>{result.recommendation}</p>
          <details>
            <summary>See examples and findings</summary>
            <pre>{JSON.stringify(result.probes, null, 2)}</pre>
          </details>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <button
          type="button"
          onClick={() => {
            controller.current?.abort()
            setBusy(false)
          }}
        >
          Cancel
        </button>
      ) : (
        <button type="button" onClick={run}>
          Run calibration
        </button>
      )}
    </section>
  )
}
