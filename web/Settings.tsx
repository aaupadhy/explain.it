import { useState } from 'react'
import { ArrowUpRight, Check, CircleHelp, SlidersHorizontal } from 'lucide-react'
import {
  api,
  ErrorLine,
  message,
  Modal,
  recommendedTeacher,
  Select,
  useStudio,
  type Preferences,
  type Quality,
} from './studio'
import { keys, voiceFor, type Key, type Choices } from '../shared/tools'
import { CalibrationCheck } from './Calibration'
import './settings.css'
import { LearnerMemorySettings } from './LearnerMemory'
import type { Engine, Voice, Model, Palette } from '../shared/schema'

const voices: [string, string][] = [
  ['af_heart', 'Heart · US'],
  ['af_bella', 'Bella · US'],
  ['am_michael', 'Michael · US'],
  ['am_fenrir', 'Fenrir · US'],
  ['bf_emma', 'Emma · UK'],
  ['bm_george', 'George · UK'],
]
const keyNames: Record<Key, string> = {
  OPENAI_API_KEY: 'OpenAI',
  GEMINI_API_KEY: 'Google Gemini',
  ANTHROPIC_API_KEY: 'Anthropic',
  ELEVENLABS_API_KEY: 'ElevenLabs',
  TREG_TOKEN: 'Treg',
  REPLICATE_API_TOKEN: 'Replicate',
  COMPATIBLE_API_KEY: 'OpenAI-compatible',
}
function cleanVoice(v: Voice): Voice {
  return { provider: v.provider, id: v.id, speed: v.speed, ...(v.model ? { model: v.model } : {}) }
}

export function Renderer({
  engine,
  change,
  automatic = true,
}: {
  engine: Engine
  change: (engine: Engine) => void
  automatic?: boolean
}) {
  const { status } = useStudio()
  return (
    <label>
      Geometry renderer
      <Select
        label="Geometry renderer"
        value={engine}
        onChange={(v) => change(v as Engine)}
        options={[
          ...(automatic ? [['auto', 'Let the director choose'] as [string, string]] : []),
          ['native', 'Built-in'],
          ['manim', status.manim ? 'ManimGL · 3Blue1Brown' : 'ManimGL · setup needed', !status.manim],
        ]}
      />
    </label>
  )
}
export function VoiceControls({ voice, change }: { voice: Voice; change: (v: Voice) => void }) {
  const { status } = useStudio()
  const options = status.tools.voices
  return (
    <>
      <div className="pair">
        <label>
          Narration provider
          <Select
            label="Narration provider"
            value={voice.provider}
            onChange={(provider) => {
              const selected = options.find((v) => v.provider === provider && v.available)
              if (selected) change(cleanVoice(selected))
            }}
            options={options.map((v) => [
              v.provider,
              v.label + (v.available ? '' : ' · key needed'),
              !v.available,
            ])}
          />
        </label>
        {voice.provider === 'kokoro' ? (
          <label>
            Voice
            <Select
              label="Voice"
              value={voice.id}
              onChange={(id) => change({ ...voice, id })}
              options={voices}
            />
          </label>
        ) : (
          <label>
            Voice ID
            <input value={voice.id} onChange={(e) => change({ ...voice, id: e.target.value })} />
          </label>
        )}
      </div>
      {voice.provider !== 'kokoro' && (
        <label>
          Speech model
          <input
            value={voice.model ?? ''}
            onChange={(e) =>
              change({
                ...voice,
                model: e.target.value || undefined,
                speed:
                  voice.provider === 'elevenlabs' && e.target.value.trim() === 'eleven_v4'
                    ? 1
                    : voice.speed,
              })
            }
            placeholder="Provider default"
          />
        </label>
      )}
      {voice.provider === 'elevenlabs' && voice.model?.trim() === 'eleven_v4' ? (
        <p className="fine">
          Eleven v4 reads at its own pace. Use eleven_multilingual_v2 to adjust the speed.
        </p>
      ) : (
        <label className="voice-speed">
          Speaking speed{' '}
          <input
            type="range"
            min={0.7}
            max={1.2}
            step={0.05}
            value={voice.speed}
            onChange={(e) => change({ ...voice, speed: Number(e.target.value) })}
          />
          <output>{voice.speed.toFixed(2)}×</output>
        </label>
      )}
    </>
  )
}
export function Look({
  palette,
  quality,
  change,
}: {
  palette: Palette
  quality: Quality
  change: (s: Partial<Preferences>) => void
}) {
  return (
    <div className="pair">
      <label>
        Palette
        <Select
          label="Palette"
          value={palette}
          onChange={(v) => change({ palette: v as Palette })}
          options={[
            ['midnight', 'Midnight'],
            ['chalk', 'Chalkboard'],
            ['paper', 'Paper'],
          ]}
        />
      </label>
      <label>
        Resolution
        <Select
          label="Resolution"
          value={quality}
          onChange={(v) => change({ quality: v as Quality })}
          options={[
            ['draft', '540p · draft'],
            ['hd', '720p · HD'],
            ['full', '1080p · Full HD'],
          ]}
        />
      </label>
    </div>
  )
}
export function Settings({ close }: { close: () => void }) {
  const { status, settings, update, refreshStatus } = useStudio()
  const [draft, set] = useState(settings)
  const [secret, setSecret] = useState('')
  const [key, setKey] = useState<Key>('OPENAI_API_KEY')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (values: Partial<Preferences>) => set((s) => ({ ...s, ...values }))
  const selected = status.models.find((m) => m.provider === draft.model?.provider)
  const automaticVoice = (health = status, model = draft.model) =>
    cleanVoice(voiceFor(health.tools, model?.provider ?? 'codex'))
  const automaticModel = (health = status) => {
    const m = recommendedTeacher(health)
    return m ? { provider: m.provider, model: m.model || undefined, vision: m.vision } : null
  }
  async function saveKey(value: string | null) {
    setBusy(true)
    setError('')
    try {
      await api('credentials', { key, value })
      setSecret('')
      const health = await refreshStatus()
      const model = draft.teacherAuto ? automaticModel(health) : draft.model
      change({
        ...(draft.teacherAuto ? { model } : {}),
        ...(draft.voiceAuto ? { voice: automaticVoice(health, model) } : {}),
      })
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const choice = (role: keyof Choices, value: string) =>
    change({ choices: { ...draft.choices, [role]: value } as Choices })
  const routes = (kind: 'image' | 'video') =>
    [
      ['auto', 'Automatic'],
      ['off', 'Off'],
      ...status.tools.routes
        .filter((r) => r.kind === kind)
        .map(
          (r) =>
            [r.id, r.label + (r.available ? '' : ' · setup needed'), !r.available] as [
              string,
              string,
              boolean,
            ],
        ),
    ] as [string, string, boolean?][]
  return (
    <Modal close={close} title="Studio settings" large>
      <div className="stack settings-panel">
        <LearnerMemorySettings />
        <div>
          <h3>Teacher</h3>
          <p className="fine">
            Plans, writes and reviews lessons. Your chosen provider receives the relevant course
            material. Calls may incur charges.
          </p>
        </div>
        <label>
          Provider
          <Select
            label="Teacher"
            value={draft.teacherAuto ? 'auto' : (draft.model?.provider ?? 'manual')}
            onChange={(v) => {
              const model =
                v === 'auto'
                  ? automaticModel()
                  : v === 'manual'
                    ? null
                    : { provider: v as Model['provider'] }
              change({
                teacherAuto: v === 'auto',
                model,
                ...(draft.voiceAuto ? { voice: automaticVoice(status, model) } : {}),
              })
            }}
            options={[
              ['auto', 'Automatic'],
              ...status.models.map(
                (m) =>
                  [m.provider, m.label + (m.available ? '' : ' · setup needed'), !m.available] as [
                    string,
                    string,
                    boolean,
                  ],
              ),
              ['manual', 'Use a chat subscription · copy and paste'],
            ]}
          />
        </label>
        {selected && !draft.teacherAuto && (
          <label>
            Model ID
            <input
              placeholder={selected.model || 'Use provider default'}
              value={draft.model?.model ?? ''}
              onChange={(e) =>
                change({
                  model: {
                    ...draft.model,
                    provider: selected.provider,
                    model: e.target.value || undefined,
                  },
                })
              }
            />
          </label>
        )}
        {selected && (
          <label className="check-row">
            <input
              type="checkbox"
              checked={draft.model?.vision ?? selected.provider !== 'compatible'}
              onChange={(e) =>
                change({
                  model: { ...draft.model, provider: selected.provider, vision: e.target.checked },
                })
              }
            />
            Include images in questions and reviews when the model supports vision.
          </label>
        )}
        <label>
          Reviewer
          <Select
            label="Reviewer"
            value={draft.reviewer?.provider ?? 'author'}
            onChange={(v) =>
              change({ reviewer: v === 'author' ? undefined : { provider: v as Model['provider'] } })
            }
            options={[
              ['author', 'Same as teacher'],
              ...status.models.map(
                (m) =>
                  [m.provider, m.label + (m.available ? '' : ' · setup needed'), !m.available] as [
                    string,
                    string,
                    boolean,
                  ],
              ),
            ]}
          />
        </label>
        {draft.reviewer && (
          <>
            <label>
              Reviewer model ID
              <input
                placeholder="Use provider default"
                value={draft.reviewer.model ?? ''}
                onChange={(e) =>
                  change({ reviewer: { ...draft.reviewer!, model: e.target.value || undefined } })
                }
              />
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={draft.reviewer.vision ?? draft.reviewer.provider !== 'compatible'}
                onChange={(e) => change({ reviewer: { ...draft.reviewer!, vision: e.target.checked } })}
              />
              Include sampled frames when this model supports vision.
            </label>
          </>
        )}
        {(draft.reviewer ?? draft.model) && (
          <CalibrationCheck model={(draft.reviewer ?? draft.model)!} />
        )}
        <details className="setup">
          <summary>
            <CircleHelp /> Provider keys and setup
          </summary>
          <p>
            Keys are stored locally, unencrypted, in an owner-only file. Environment variables take
            priority. Keys are write-only here and never stored in browser storage.
          </p>
          <div className="credential-grid">
            {keys.map((k) => (
              <div className="row" key={k}>
                <span>{keyNames[k]}</span>
                <span className="fine">
                  {status.credentials[k] === 'environment'
                    ? 'Environment'
                    : status.credentials[k] === 'local'
                      ? 'Saved locally'
                      : 'Not set'}
                </span>
              </div>
            ))}
          </div>
          <label>
            Provider key
            <Select
              label="Provider key"
              value={key}
              onChange={(v) => {
                setKey(v as Key)
                setSecret('')
                setError('')
              }}
              options={keys.map((k) => [k, keyNames[k]])}
            />
          </label>
          <label>
            New key
            <input
              type="password"
              autoComplete="off"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Paste a key"
            />
          </label>
          <ErrorLine error={error} />
          <div className="actions">
            <button
              className="secondary"
              disabled={busy || status.credentials[key] !== 'local'}
              onClick={() => void saveKey(null)}
            >
              Remove saved key
            </button>
            <button
              className="primary"
              disabled={busy || !secret.trim()}
              onClick={() => void saveKey(secret.trim())}
            >
              Save key
            </button>
          </div>
          <p className="fine">
            Treg CLI:{' '}
            {status.tools.tregCli ? 'CLI found; login and access are not verified.' : 'Not found.'}{' '}
            ManimGL: {status.manim ? 'installed' : 'run npm run setup:manim'}. FFmpeg:{' '}
            {status.ffmpeg ? 'installed' : 'setup needed'}.
          </p>
          <p className="fine">
            Blender{' '}
            {status.tools.blender
              ? 'is available for 3D shots.'
              : 'is optional. Run npm run setup:blender for detailed 3D shots.'}
          </p>
          <p className="fine">
            Remotion:{' '}
            {status.tools.remotion
              ? 'installed'
              : 'optional: run npm run setup:remotion after checking its license'}
            . Check the Remotion license for your use before installing.
          </p>
          <a href="https://developers.openai.com/codex/cli/" target="_blank" rel="noreferrer">
            Codex CLI setup <ArrowUpRight />
          </a>
          <a href="https://code.claude.com/docs/en/setup" target="_blank" rel="noreferrer">
            Claude Code setup <ArrowUpRight />
          </a>
        </details>
        <hr />
        <h3>
          <SlidersHorizontal /> Production defaults
        </h3>
        <p className="fine">
          Automatic picks a compatible tool using your connected providers. Without keys, use local
          narration and built-in visuals. Generated images, video, cloud narration and model calls can
          cost money; review the production limits and approve charges before rendering.
        </p>
        <label title="The director selects illustrations when they help explain an idea.">
          Illustration
          <Select
            label="Illustration"
            value={draft.choices.image}
            onChange={(v) => choice('image', v)}
            options={routes('image')}
          />
        </label>
        <label title="Generated video is used for motion that earns its place.">
          Video
          <Select
            label="Video"
            value={draft.choices.video}
            onChange={(v) => choice('video', v)}
            options={routes('video')}
          />
        </label>
        <Renderer engine={draft.engine} change={(engine) => change({ engine })} />
        <label title="Combines visual elements into each rendered shot.">
          Compositor
          <Select
            label="Compositor"
            value={draft.choices.compose}
            onChange={(v) => choice('compose', v)}
            options={[
              ['auto', 'Automatic'],
              ['native', 'Built-in'],
              [
                'remotion',
                status.tools.remotion ? 'Remotion' : 'Remotion · setup needed',
                !status.tools.remotion,
              ],
            ]}
          />
        </label>
        <label>
          Narration selection
          <Select
            label="Narration selection"
            value={draft.voiceAuto ? 'auto' : 'manual'}
            onChange={(v) =>
              change({ voiceAuto: v === 'auto', ...(v === 'auto' ? { voice: automaticVoice() } : {}) })
            }
            options={[
              ['auto', 'Automatic'],
              ['manual', 'Choose a voice'],
            ]}
          />
        </label>
        {draft.voiceAuto ? (
          <p className="fine">
            Currently:{' '}
            {status.tools.voices.find((v) => v.provider === draft.voice.provider)?.label ??
              draft.voice.provider}
            . Automatic prefers ElevenLabs when connected, then the teacher’s provider, then local
            Kokoro.
          </p>
        ) : (
          <VoiceControls voice={draft.voice} change={(voice) => change({ voice })} />
        )}
        <Look palette={draft.palette} quality={draft.quality} change={change} />
        <label className="check-row">
          <input
            type="checkbox"
            checked={draft.direct}
            onChange={(e) => change({ direct: e.target.checked })}
          />
          Let the director plan visuals for new courses
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={draft.review}
            onChange={(e) => change({ review: e.target.checked })}
          />
          Check the plan, reasoning and visuals. Have a new listener explain each lesson and revision
          back.
        </label>
        <div className="actions">
          <button className="secondary" onClick={close}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={!draft.voice.id.trim()}
            onClick={() => {
              update(draft)
              close()
            }}
          >
            <Check />
            Save settings
          </button>
        </div>
      </div>
    </Modal>
  )
}
