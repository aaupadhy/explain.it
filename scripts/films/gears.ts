import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Course } from '../../shared/schema.ts'
import { digest } from '../../engine/files.ts'
import { ffmpeg } from '../../engine/ffmpeg.ts'
import { scene, type Cue } from './film.ts'

// Keep both white marks in view from the first prediction to the last test.
// The first and final stills come from the same linked Blender rig as the turn.
const opening: Cue[] = [
  [
    'I’ve marked one tooth on each gear. Both dots start at the top. If blue turns once, where will orange stop?',
    'Where will the orange dot stop?',
    2.6,
  ],
  [
    'Watch blue go clockwise, like the hands of a clock. Now check the dots. Blue’s back at the top. Orange is at the bottom.',
    'Follow both dots',
    0.9,
  ],
  [
    'Why only halfway? I’ll trace the gears where they stopped. Look right here, where the teeth meet.',
    'Where the teeth meet',
  ],
]
const contact: Cue[] = [
  [
    'I’ll rewind. Each blue tooth fits in an orange gap. When blue turns clockwise, which way does that gap move?',
    'Watch the gap',
    1.7,
  ],
  [
    'Down. Trace it with me. Down on the right of blue, down on the left of orange. That makes orange turn counterclockwise.',
    'Which way does the edge move?',
  ],
  [
    'Let’s zoom in. The white ring shows one tooth in its gap. Look at the next blue tooth.',
    'Follow one tooth',
  ],
  [
    'If orange stayed still, that tooth would hit metal. Watch what happens instead. The next orange gap comes down to meet it.',
    'The next tooth needs the next gap',
  ],
  [
    'Can orange skip a gap? No. The tooth in between blocks it. One gap per tooth. Let’s rewind.',
    'One tooth brings one gap',
    0.6,
  ],
]
const count: Cue[] = [
  [
    'Blue has twelve teeth. I’ll take six seconds to turn it once. Watch the marks light up along both rims.',
    'Count along both rims',
    1.1,
  ],
  [
    'Twelve went by on each gear. See those empty marks on orange? Twelve more. We’ve used only half of its twenty-four teeth.',
    'Twelve out of twenty-four',
  ],
  [
    'Let’s rewind. I’ll give blue just one turn again, but in half the time. Can orange make a whole turn now?',
    'Will orange catch up?',
    2.1,
  ],
  [
    'Watch the timer. One blue turn, in three seconds. Still twelve teeth. Still half a turn on orange.',
    'Twice as fast',
    0.9,
  ],
  [
    'Another blue turn sends twelve more past. Now orange is back. One turn for every two on blue. Half the speed.',
    'One more turn',
    1.3,
  ],
  [
    'Your turn. This orange gear has thirty-six teeth. How many turns of blue will bring orange around once?',
    'A different pair',
    3,
  ],
  ['Here comes one turn of blue. Twelve teeth have gone by.', 'One group of twelve', 0.55],
  ['Add a second turn. Twenty-four teeth. We’re still twelve short.', 'Two groups of twelve', 0.55],
  [
    'One last turn. Thirty-six teeth. The orange dot’s back at the top. That took three blue turns, because thirty-six is three groups of twelve.',
    'Three groups of twelve',
    1.6,
  ],
]

export async function applyGears(input: Course): Promise<Course> {
  const course = structuredClone(input)
  const lesson = course.lessons[0]
  const turn = lesson.sections
    .flatMap((s) => s.beats)
    .find((b) => b.spatial?.shot.scene === 'objects' && b.visual.kind === 'media')
  if (!turn || turn.visual.kind !== 'media' || !turn.spatial)
    throw new Error('The Blender gear turn is missing.')
  const full = join('examples/media', turn.visual.asset)
  const first = await scene('s1', 'Follow the dots', 'gears', {}, 0, opening)
  const middle = await scene('s2', 'At the point of contact', 'gears', {}, 3, contact)
  const last = await scene('s3', 'Does speed change the count?', 'gears', {}, 8, count)
  first.beats[1].visual = turn.visual
  first.beats[1].spatial = turn.spatial
  for (const index of [0, 2]) {
    const beat = first.beats[index]
    if (beat.visual.kind !== 'motion') throw new Error('Missing ink layer')
    const frame = await ffmpeg([
      ...(index ? ['-sseof', '-0.12'] : []),
      '-i',
      full,
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-c:v',
      'png',
      'pipe:1',
    ])
    const id = digest('media-1', frame)
    const path = join('examples/media', id)
    try {
      await writeFile(path, frame, { flag: 'wx' })
    } catch (e) {
      if (digest('media-1', await readFile(path)) !== id) throw e
    }
    beat.visual.plate = { asset: id }
    beat.spatial = {
      ...turn.spatial,
      why: 'Hold the same apparatus at the boundary of the experiment.',
      stillAt: index ? 1 : 0,
      overlay: true,
    }
  }
  lesson.sections = [first, middle, last]
  lesson.title = 'How far will the second gear turn?'
  course.title = 'How gears change speed'
  course.summary =
    'Follow two painted teeth through a turn. Use what happens at the contact point to predict the direction and speed of a different gear.'
  course.thread =
    'Make a prediction with the two marked gears. Trace them where they stop, zoom into the meshing teeth, then count the gaps that pass in six seconds and in three. Test the reasoning with a different pair.'
  return Course.parse(course)
}
