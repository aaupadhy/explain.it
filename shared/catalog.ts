export type Part = {
  label: string
  meshes: string[]
  color: string
}
export interface ModelSpec {
  name: string
  file: string
  attribution: string
  credit: string
  url: string
  license: string
  parts: Record<string, Part>
}
const heartPart = (label: string, mesh: string, color: string): Part => ({
  label,
  meshes: ['VH_F_' + mesh],
  color,
})
export const catalog: Record<string, ModelSpec> = {
  'human-heart': {
    name: 'Human heart',
    file: 'human-heart.glb',
    attribution:
      'Kristen Browne & Heidi Schlehlein, 3D Reference Organ for Heart, Female v1.2 (2022). HuBMAP CCF 3D Reference Object Library. Rendered with new colors, isolation, camera and labels. Explanatory illustration, not a simulation of circulation.',
    credit: 'Heart · Browne & Schlehlein, 2022 · CC BY 4.0 · recolored',
    url: 'https://doi.org/10.48539/HBM384.VWVH.465',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    parts: {
      'right-atrium': heartPart('Right atrium', 'right_cardiac_atrium', '#7ed7ff'),
      'right-ventricle': heartPart('Right ventricle', 'right_ventricle', '#548de9'),
      'left-atrium': heartPart('Left atrium', 'left_cardiac_atrium', '#ffa490'),
      'left-ventricle': heartPart('Left ventricle', 'left_ventricle', '#fa675a'),
      septum: heartPart('Ventricular septum', 'interventricular_septum', '#deb7ad'),
      tricuspid: heartPart('Tricuspid valve', 'tricuspid_valve', '#fae193'),
      pulmonary: heartPart('Pulmonary valve', 'pulmonary_valve', '#72e7ba'),
      mitral: heartPart('Mitral valve', 'mitral_valve', '#fae193'),
      aortic: heartPart('Aortic valve', 'aortic_valve', '#72e7ba'),
      papillary: {
        label: 'Papillary muscles',
        meshes: ['ant', 'antlat', 'med', 'pos', 'posmed'].map(
          (name) => 'VH_F_papillary_muscle_of_heart_' + name,
        ),
        color: '#c596b8',
      },
    },
  },
}
export const catalogSummary = () =>
  Object.entries(catalog).map(([id, s]) => ({ id, name: s.name, parts: Object.keys(s.parts) }))

export const cardiacAtlas: ModelSpec = {
  name: 'BodyParts3D · heart and vessels',
  file: 'cardiac.glb',
  attribution:
    'BodyParts3D, © The Database Center for Life Science. Heart, vessels and lungs from version 3.0. Cropped vessels, joined cut surfaces, smoothed meshes, new materials, camera, section views and labels for education.',
  credit: 'BodyParts3D, © The Database Center for Life Science · CC BY 4.0 · adapted',
  url: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
  license: 'https://creativecommons.org/licenses/by/4.0/',
  parts: {},
}
export function courseModels(course: Pick<import('./schema.ts').Course, 'lessons'>) {
  const used = new Set<string>()
  for (const l of course.lessons)
    for (const s of l.sections)
      for (const b of s.beats) {
        if (b.visual.kind === 'model') used.add(b.visual.model)
        if (b.spatial?.shot.scene === 'cardiac' || b.spatial?.shot.scene === 'thorax')
          used.add('cardiac')
        if (b.spatial?.shot.scene === 'chambers') used.add('human-heart')
      }
  return [...used].map((id) => (id === 'cardiac' ? cardiacAtlas : catalog[id]))
}
export const credits = (model: ModelSpec) => [model.attribution, model.url, model.license].join(' ')

type Lessons = Pick<import('./schema.ts').Course, 'lessons'>
export function registeredCredits(course: Lessons) {
  return [
    ...new Set(
      course.lessons.flatMap((l) =>
        l.sections.flatMap((s) => s.beats.flatMap((b) => b.spatial?.modelCredits ?? [])),
      ),
    ),
  ]
}
export function courseCredits(course: Lessons) {
  return [...courseModels(course).map(credits), ...registeredCredits(course)]
}
