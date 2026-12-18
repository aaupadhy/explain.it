import { z } from 'zod'
import { coupleWheels } from './gears.ts'

export const MeshId = z.string().regex(/^[a-f0-9]{64}$/)
export type RegisteredMesh = {
  id: string
  title: string
  credit: string
  dimensions: [number, number, number]
  triangles: number
}
const unit = z.number().min(0).max(1)
const coord = z.number().min(-32).max(32)
const vector = z.tuple([coord, coord, coord])
const positive = z.number().min(0.003).max(32)
const size = z.tuple([positive, positive, positive])
const degrees = z.number().min(-3600).max(3600)
const rotation = z.tuple([degrees, degrees, degrees])
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const name = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)
const finish = z.enum(['matte', 'ceramic', 'wood', 'brass', 'steel', 'tissue', 'glass', 'light'])
const easing = z.enum(['linear', 'smooth', 'accelerate', 'decelerate'])
const pose = {
  position: vector.optional(),
  rotation: rotation.optional(),
  scale: size.optional(),
}
const key = z.strictObject({ at: unit, ...pose, ease: easing.optional() })
const keys = z.array(key).min(1).max(24).optional()
const camera = z.strictObject({
  at: unit,
  yaw: degrees,
  pitch: z.number().min(-89).max(89),
  width: z.number().min(0.15).max(60),
  target: vector,
  ease: easing.optional(),
})
const element = z.strictObject({
  id: name,
  parent: name.optional(),
  kind: z.enum([
    'group',
    'box',
    'sphere',
    'cylinder',
    'cone',
    'torus',
    'tube',
    'gear',
    'lathe',
    'model',
  ]),
  mesh: MeshId.optional(),
  color: hex.optional(),
  finish: finish.optional(),
  size: size.optional(),
  radius: positive.optional(),
  bevel: z.number().min(0).max(0.5).optional(),
  teeth: z.number().int().min(12).max(96).optional(),
  module: z.number().min(0.005).max(2).optional(),
  thickness: positive.optional(),
  meshWith: name.optional(),
  meshAngle: degrees.optional(),
  mark: z.strictObject({ tooth: z.number().int().min(0).max(95), color: hex.optional() }).optional(),
  points: z.array(vector).min(2).max(180).optional(),
  profile: z
    .array(z.tuple([positive, coord]))
    .min(2)
    .max(40)
    .optional(),
  ...pose,
  keys,
})
export type Element3D = z.infer<typeof element>
const callout = z.strictObject({
  text: z.string().trim().min(1).max(36),
  part: name.optional(),
  point: vector.optional(),
  side: z.enum(['left', 'right']),
  y: z.number().min(0.1).max(0.87),
  color: hex.optional(),
  start: unit.optional(),
  end: unit.optional(),
})
const part = z.strictObject({ id: name, color: hex.optional(), ...pose, keys })
const slice = z.strictObject({
  axis: z.enum(['x', 'y', 'z']),
  keep: z.enum(['above', 'below']),
  from: coord,
  to: coord,
  start: unit.optional(),
  end: unit.optional(),
  parts: z.array(name).max(24).optional(),
})
export const cardiacParts = [
  'wall',
  'aorta',
  'vena-cava',
  'pulmonary-arteries',
  'pulmonary-veins',
  'coronary-arteries',
  'cardiac-veins',
  'tricuspid',
  'mitral',
  'pulmonary-valve',
  'papillary-muscles',
]
export const chamberParts = [
  'right-atrium',
  'left-atrium',
  'right-ventricle',
  'left-ventricle',
  'septum',
  'tricuspid',
  'mitral',
  'pulmonary',
  'aortic',
  'papillary',
]

export const BlenderShot = z
  .strictObject({
    scene: z.enum(['cardiac', 'thorax', 'chambers', 'objects']),
    camera: z.array(camera).min(1).max(12),
    lens: z.number().min(24).max(135).optional(),
    lighting: z.enum(['studio', 'daylight', 'micro']).optional(),
    aperture: z.number().min(0.08).max(24).optional(),
    background: z.enum(['slate', 'black', 'ivory', 'forest', 'plasma']).optional(),
    parts: z.array(part).max(24).optional(),
    context: z.enum(['natural', 'dim', 'isolate']).optional(),
    cut: slice.optional(),
    objects: z.array(element).max(90).optional(),
    labels: z.array(callout).max(12).optional(),
    floor: coord.optional(),
    duration: z.number().min(1).max(18).optional(),
  })
  .superRefine((shot, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    function ordered(frames: { at: number }[], source: string) {
      if (frames.some((f, i) => i > 0 && frames[i - 1].at >= f.at))
        issue('Order ' + source + ' keyframes by distinct, increasing times.')
    }
    ordered(shot.camera, 'camera')
    const ids = new Set(
      shot.scene === 'cardiac' ? cardiacParts : shot.scene === 'chambers' ? chamberParts : [],
    )
    if (shot.scene === 'thorax')
      for (const part of [...cardiacParts, 'right-lung', 'left-lung', 'airways']) ids.add(part)
    const selected = new Set<string>()
    for (const p of shot.parts ?? []) {
      if (!ids.has(p.id) || selected.has(p.id)) issue('Unknown or repeated atlas part ' + p.id)
      selected.add(p.id)
      if (p.keys) ordered(p.keys, p.id)
    }
    if (shot.scene === 'objects' && !shot.objects?.some((o) => o.kind !== 'group'))
      issue('Add at least one solid object.')
    if (shot.context === 'isolate' && !selected.size) issue('Choose the parts to isolate.')
    if (shot.context === 'isolate') for (const id of ids) if (!selected.has(id)) ids.delete(id)
    try {
      coupleWheels(shot.objects ?? [])
    } catch (e) {
      issue((e as Error).message)
    }
    if (shot.objects?.filter((o) => o.mesh).length && shot.objects.filter((o) => o.mesh).length > 8)
      issue('Use up to eight imported objects.')
    const elements = new Set<string>()
    for (const o of shot.objects ?? []) {
      if (ids.has(o.id)) issue('Repeated object ' + o.id)
      if (o.parent && !elements.has(o.parent)) issue('List parent ' + o.parent + ' before ' + o.id)
      ids.add(o.id)
      elements.add(o.id)
      if ((o.kind === 'model') !== !!o.mesh)
        issue('Use mesh with a registered model id on model objects only.')
      if (o.kind === 'model' && o.size) issue('A model spans two units on its longest axis. Use scale.')
      if (o.kind === 'tube' && !o.points) issue('Tube ' + o.id + ' needs control points.')
      if (o.kind === 'lathe' && !o.profile)
        issue('Lathe ' + o.id + ' needs a radius and height profile.')
      if (o.keys) ordered(o.keys, o.id)
    }
    const interval = (v: { start?: number; end?: number }) => {
      if ((v.start ?? 0) >= (v.end ?? 1)) issue('The start time must precede the end time.')
    }
    if (shot.cut) {
      interval(shot.cut)
      for (const id of shot.cut.parts ?? []) if (!ids.has(id)) issue('Unknown section target ' + id)
    }
    for (const label of shot.labels ?? []) {
      if (!label.part && !label.point) issue('A callout needs a part or a point.')
      if (label.part && !ids.has(label.part)) issue('Unknown label target ' + label.part)
      interval(label)
    }
  })
export type BlenderShot = z.infer<typeof BlenderShot>

export const Spatial = z.strictObject({
  shot: BlenderShot,
  modelCredits: z.array(z.string().max(800)).max(8).optional(),
  overlay: z.boolean().optional(),
  stillAt: unit.optional(),
  why: z.string().trim().min(2).max(600),
  state: z.enum(['planned', 'baked']),
})
export type Spatial = z.infer<typeof Spatial>

export const blenderGuide = [
  'Use Blender for a change in viewpoint, a section, an exploded assembly, linked motion or a mechanism. Every shot is a 16:9 continuous take. A full human heart is centered at the origin. Coordinates are x right, y away from viewer, z up. Facing the patient puts their right on screen left.',
  'cardiac shows detailed exterior anatomy with the surface vessels. Use camera width 7.7 to 8.5 for a whole heart. Parts: ' +
    cardiacParts.join(', ') +
    '. thorax adds left-lung, right-lung, airways and both pulmonary vessel trees. Camera width 12.5 at target [-0.45,0.5,0] for the whole chest. chambers is a second specimen with separated valves and chambers. Width 6 to 7. Parts: ' +
    chamberParts.join(', ') +
    '. Use the latter to isolate chambers or valves. The atlases have different coordinates. Never animate a fake heartbeat or guess a flow path through a valve.',
  'The camera looks toward target from yaw 0 in front, +90 to the right, 180 behind. Positive pitch looks down. Width is the visible horizontal span at target. Use at 0 and 1 for start and end. Ease on a destination controls its incoming motion. Plan one deliberate camera movement. More than one angle requires real parallax. Choose a generous width so the object fits vertically.',
  'Use context dim or isolate to emphasize the named parts. A cut keeps positions above or below a chosen world coordinate as a section plane moves. Labels follow a part centroid, or point in world coordinates, or point in part-local coordinates if you supply both. Place text at y fraction of screen height on an empty side. Use one or two short labels and keep the bottom fifth free.',
  'For objects, define named groups and solids in parent order. Size is full dimensions before transforms. Cylinders, gears, lathes and toruses turn about Z. A lathe profile is a list of radius, height pairs. Tubes follow points, radius is tube thickness. Group children move together. Use world positions for roots, local for children. Rotation is XYZ in degrees. Keys use increasing fractions of the shot, changing only listed properties. Choose mechanics that follow the real constraints, including pivot position, contact and proportions.',
  'For a registered local GLB, set kind to model and mesh to the exact registered id. Centered, Z-up, maximum dimension 2. Use scale, position and rotation. Leave finish and color unset to preserve source materials. Do not invent a model id.',
  'For engaged spur gears, the engine provides 25 degree involute teeth and constrained motion. Use meshWith instead of manually phasing, sizing and positioning a pair. In a shared group rotated [90,0,0] the XY plane faces the audience. On the driver specify teeth (12–96), module (pitch diameter / tooth count), thickness, position, keys for local Z rotation. On the follower specify teeth, meshWith (driver id) and optional meshAngle (direction in degrees from local +X, default 0), no pose, module, size or keys. The driven axle, phase and all motion are computed. Outside diameter equals module times (teeth+2). Place a bright permanent index on either gear with mark:{tooth:0,color:"#ffffff"} where tooth zero points along local +X. Anchor extra guides to the wheel or to its parent. Keep leader lines off moving gear faces.',
  'The shot duration is in seconds and the video is fit to one spoken cue. Use a still camera when the object itself moves. Optional aperture is an f-stop for lens depth of field at target distance. Omit it for a fully sharp scene. The micro lighting preset and plasma background are warm for biological close-ups. Prefer clear silhouettes and restrained highlights. Do not add captions or slide headings.',
].join(' ')
