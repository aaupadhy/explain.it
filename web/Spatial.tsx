import transmission from '../examples/shots/transmission.json'
import { useEffect, useRef, useState } from 'react'
import { Box, RotateCcw } from 'lucide-react'
import { BlenderShot, type Spatial } from '../shared/blender'
import { describeError, type Beat } from '../shared/schema'
import { api, Busy, Select, ErrorLine, useStudio } from './studio'

const samples: [BlenderShot['scene'], string][] = [
  ['cardiac', 'Heart and vessels'],
  ['thorax', 'Heart and lungs'],
  ['chambers', 'Chambers and valves'],
  ['objects', 'Meshing gears'],
]
function example(scene: BlenderShot['scene']): BlenderShot {
  const target: [number, number, number] = scene === 'thorax' ? [-0.45, 0.5, 0.1] : [0, 0, 0]
  const width = { cardiac: 7.8, thorax: 12.8, chambers: 6.3, objects: 5.4 }[scene]
  const camera = [
    { at: 0, yaw: -17, pitch: 9, width, target },
    { at: 1, yaw: 22, pitch: 13, width, target },
  ]
  if (scene === 'objects') return BlenderShot.parse(transmission)
  return { scene, camera }
}

function Frames({ shot }: { shot: BlenderShot }) {
  const [images, set] = useState<string[]>()
  const [error, fail] = useState('')
  const [index, select] = useState(1)
  const [retry, again] = useState(0)
  useEffect(() => {
    const ctrl = new AbortController()
    set(undefined)
    fail('')
    const timer = window.setTimeout(() => {
      void api<{ images: string[] }>('blender/preview', shot, ctrl.signal)
        .then((r) => {
          if (!ctrl.signal.aborted) set(r.images)
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) fail(describeError(e))
        })
    }, 350)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [shot, retry])
  return (
    <div className="space-frames">
      {images ? (
        <>
          <img src={images[index]} alt={'3D preview at ' + index * 50 + ' percent'} />
          <div className="row">
            {['Start', 'Middle', 'End'].map((s, i) => (
              <button
                className="text-button"
                key={s}
                aria-pressed={i === index}
                onClick={() => select(i)}
              >
                {s}
              </button>
            ))}
          </div>
        </>
      ) : error ? (
        <>
          <ErrorLine error={error} />
          <button className="text-button" onClick={() => again((n) => n + 1)}>
            Try again
          </button>
        </>
      ) : (
        <Busy>Rendering three views in Blender</Busy>
      )}
    </div>
  )
}

export function SpatialEditor({
  beat,
  change,
}: {
  beat: Beat
  change: (patch: Partial<Beat>) => void
}) {
  const { status } = useStudio()
  const { spatial } = beat
  const initial = useRef({ spatial, footage: beat.footage })
  const [draft, edit] = useState<BlenderShot>(() => spatial?.shot ?? example('cardiac'))
  const [raw, setRaw] = useState('')
  const [inspecting, inspect] = useState(spatial?.state === 'planned')
  const [error, fail] = useState('')
  const [key, pick] = useState(0)
  const [overlay, layer] = useState(beat.visual.kind === 'motion' && !!beat.visual.plate)
  const pose = draft.camera[key] ?? draft.camera[0]
  const revise = (value: BlenderShot) => {
    edit(value)
    setRaw('')
    fail('')
  }
  function update(prop: 'yaw' | 'width' | 'pitch', value: number) {
    revise({
      ...draft,
      camera: draft.camera.map((frame, i) => (i === key ? { ...frame, [prop]: value } : frame)),
    })
  }
  const apply = () => {
    try {
      const shot = BlenderShot.parse(raw.trim() ? JSON.parse(raw) : draft)
      const staged: Spatial = {
        shot,
        why: spatial?.why ?? 'Camera directed in the storyboard.',
        state: 'planned',
        overlay,
        stillAt: spatial?.stillAt,
      }
      change({ spatial: staged, footage: undefined })
      revise(shot)
      inspect(true)
    } catch (e) {
      fail(describeError(e))
    }
  }
  const reset = () => {
    const prior = initial.current.spatial?.state === 'baked' ? initial.current.spatial : undefined
    change({ spatial: prior, footage: initial.current.footage })
    revise(prior?.shot ?? example('cardiac'))
    pick(0)
    inspect(false)
  }
  const available = status.tools.blender
  const meshes = status.tools.meshes ?? []
  const custom = draft.objects?.find((o) => o.mesh)?.mesh
  const sceneOptions: [string, string][] = [
    ...samples,
    ...meshes.map((m) => [m.id, m.title] as [string, string]),
  ]
  const switchScene = (id: string) => {
    const model = meshes.find((m) => m.id === id)
    const next: BlenderShot = model
      ? {
          scene: 'objects',
          objects: [{ id: 'subject', kind: 'model', mesh: model.id }],
          camera: [
            { at: 0, pitch: 10, yaw: -22, width: 4.9, target: [0, 0, 0] },
            { at: 1, pitch: 18, yaw: 25, width: 4.9, target: [0, 0, 0] },
          ],
        }
      : example(id as BlenderShot['scene'])
    pick(0)
    revise(next)
    inspect(false)
  }
  return (
    <details className="spatial-editor" open={spatial?.state === 'planned' || undefined}>
      <summary>
        <Box />{' '}
        {spatial?.state === 'baked'
          ? 'Blender source'
          : spatial
            ? 'Blender shot planned'
            : 'Direct a 3D shot'}
      </summary>
      <div className="stack compact">
        {spatial && <p className="fine">{spatial.why}</p>}
        {!available && (
          <p className="fine">
            Existing footage plays without Blender. To change the scene, run{' '}
            <code>npm run setup:blender</code> and restart the studio.
          </p>
        )}
        {available && (
          <>
            <Select
              label="3D scene"
              value={custom ?? draft.scene}
              options={sceneOptions}
              onChange={switchScene}
            />
            {custom && (
              <p className="fine">
                {meshes.find((m) => m.id === custom)?.credit ??
                  'Register this GLB locally to preview it again.'}
              </p>
            )}
            {inspecting && <Frames shot={draft} />}
            <Select
              label="Camera position"
              value={String(key)}
              onChange={(v) => pick(Number(v))}
              options={draft.camera.map((p, i) => [
                String(i),
                'Camera at ' + Math.round(p.at * 100) + '%',
              ])}
            />
            {(['yaw', 'pitch', 'width'] as const).map((k) => (
              <label className="space-axis" key={k}>
                <span>{{ yaw: 'Orbit', pitch: 'Tilt', width: 'View width' }[k]}</span>
                <input
                  type="range"
                  min={k === 'yaw' ? -180 : k === 'pitch' ? -85 : 0.2}
                  max={k === 'yaw' ? 180 : k === 'pitch' ? 85 : Math.max(18, pose.width)}
                  value={pose[k]}
                  step={k === 'width' ? 0.05 : 1}
                  onChange={(e) => update(k, Number(e.target.value))}
                />
                <output>
                  {+pose[k].toFixed(2)}
                  {k !== 'width' ? '°' : ''}
                </output>
              </label>
            ))}
          </>
        )}
        <details>
          <summary>Shot source</summary>
          <textarea
            aria-label="Blender shot source"
            spellCheck={false}
            rows={10}
            readOnly={!available}
            value={raw || JSON.stringify(draft, null, 2)}
            onChange={(e) => setRaw(e.target.value)}
          />
        </details>
        {beat.visual.kind === 'motion' && available && (
          <label className="check-row">
            <input type="checkbox" checked={overlay} onChange={(e) => layer(e.target.checked)} />
            Keep the current animation over the 3D footage
          </label>
        )}
        <ErrorLine error={error} />
        {available && (
          <div className="row">
            <button
              className="secondary"
              onClick={() => {
                try {
                  if (raw) {
                    revise(BlenderShot.parse(JSON.parse(raw)))
                    pick(0)
                  }
                  inspect(true)
                } catch (e) {
                  fail(describeError(e))
                }
              }}
            >
              Preview
            </button>
            <button className="primary" onClick={apply}>
              Use this shot
            </button>
          </div>
        )}
        {spatial?.state === 'planned' && (
          <button className="text-button" onClick={reset}>
            <RotateCcw size={15} />
            Revert to previous visual
          </button>
        )}
        <p className="fine">
          Camera previews use local processing. “Use this shot” schedules the full clip for the next
          render. It replaces the clip’s current visual and any media request.
        </p>
      </div>
    </details>
  )
}
