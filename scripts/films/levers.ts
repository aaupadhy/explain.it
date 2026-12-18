import { json, save } from '../../engine/files.ts'
import { Course, type Section } from '../../shared/schema.ts'
import { plates, sketch } from './plates.ts'
import { scene, type Cue } from './film.ts'

const opening: Cue[] = [
  [
    'I’ve got three blue weights, and you get one orange one. Each little block weighs exactly the same. I’ll let you slide yours anywhere along this end of the beam. Do you think you can lift all three of mine?',
    'Can one lift three?',
    2.9,
  ],
  [
    'I’m holding the beam still. Here’s the pin it turns around. We call that the pivot. Let’s start with your weight one space away. The middle of my three weights is also one space away.',
    'Equal distances',
  ],
  [
    'Ready? I’ll let go. No surprise there. Three against one, and down goes my side.',
    'An even start?',
  ],
  [
    'I’ve leveled it again. I’ll slide yours out. Watch it pass the second mark. Now I’ll stop at the third. What do you think will happen when I let go?',
    'Try the third mark',
    3,
  ],
  [
    'It stays level. You’ve managed to balance my three blocks. You haven’t lifted them yet. What exactly is that extra distance buying you?',
    'A balance',
  ],
]
const measure: Cue[] = [
  [
    'Let’s zoom in. I’ll give your end a gentle push. See the dotted line where the screws started? Look at how far the orange screw drops below it. Now compare that with the rise of the middle blue screw.',
    'A small turn',
  ],
  [
    'I can take the height my side rose, make three copies of it, and stack them over here. Look at that. An exact fit. Your weight fell three times as far.',
    'Three copies',
  ],
  [
    'Why three? Both ends turn through the very same angle. If I draw these two triangles, one is a blown up copy of the other. The long arm is three times as long. So the vertical side has to be three times as tall.',
    'Two similar triangles',
  ],
  [
    'Picture carrying those blue weights upstairs. I can take all three up one step together. Or I can take just one of them up three steps. Which costs more energy against gravity?',
    'The cost of lifting',
    2.5,
  ],
  [
    'It’s a tie. Each time you lift one block by one step, that costs the same little bit of energy. Either way I pay for three of those.',
    'The same cost',
  ],
  [
    'The bare beam balances on its own. Let’s ignore friction. Orange gives back exactly the energy we need to lift the blue blocks. That three to one trade holds all the way through the turn. I can turn the beam with a push, but if I let go from rest, it stays put.',
    'Where the energy goes',
  ],
]
const payoff: Cue[] = [
  [
    'Look at the three blue screws. The far one rises a bit more than the middle one. The near one rises just as much less. The blocks weigh the same, so those differences cancel. Three blocks at one space balance one block at three spaces.',
    'Compare the two sides',
  ],
  [
    'Just one more space. Still the very same little block. When I let go, who goes up?',
    'One more space',
    2.9,
  ],
  [
    'Keep your eye on the blue ones. I’ll let go. What do you see happening to those three little screws? There. You lifted all three of mine.',
    'One lifts three',
  ],
  [
    'You didn’t make your block any heavier. All you changed was where it pulled on the beam. That gave it a bigger turning effect. Physicists call that turning effect torque.',
    'A name for the turning effect',
  ],
  [
    'Now I slip a bar under a heavy crate. You get to choose where the support goes. Would you put it close to your hand, or close to the crate?',
    'Try it with a box',
    2.5,
  ],
  [
    'Close to the crate. Watch your hand. It has to move much farther than the crate rises. That extra distance lets a smaller push supply the same energy.',
    'The price of a longer arm',
  ],
]
const setup: Record<number, [string, string, number?]> = {
  0: ['approach', 'Establish one continuous view of all four equal masses and the bearing.'],
  1: ['approach', 'Hold level for a comparison of the arm lengths.', 1],
  2: [
    'release',
    'Release with one space on each side. The heavier group descends until the rail meets the stop.',
  ],
  3: ['equilibrium', 'Hold the rail level while the orange collar slides out to the third mark.'],
  4: ['equilibrium', 'Equal moments hold the beam level.', 1],
  5: ['measure', 'Impose the same small turn on both arms and track the screw centers.'],
  6: ['measure', 'Measure the vertical travel for both arms at the same angle.', 1],
  7: ['measure', 'Construct similar triangles from the motion of the screw centers.', 1],
  10: ['measure', 'Compare energy changes from the same small rotation.', 1],
  11: ['equilibrium', 'Compare both sides with the shaft horizontal.', 1],
  12: ['extend', 'Hold the beam still and slide the orange collar to four.'],
  13: ['lift', 'Release it from rest. The orange weight now descends, raising the blue ones.'],
  14: ['lift', 'Keep the final pose while naming the turning effect.', 1],
}
const path = 'examples/levers.json'
const course = Course.parse(await json(path))
const place = plates(course)
async function chapter(id: string, title: string, start: number, cues: Cue[]): Promise<Section> {
  const section = await scene(id, title, 'beam', {}, start, cues)
  for (const [i, beat] of section.beats.entries()) {
    const entry = setup[start + i]
    const close = entry?.[0] === 'measure' ? { left: -850, top: -304, width: 2800 } : {}
    if (entry) await place(beat, 'balance-' + entry[0], entry[1], { ...close, stillAt: entry[2] })
  }
  return section
}
course.title = 'How a lever makes lifting easier'
course.summary = 'One weight against three. Before you release the beam, decide where to put yours.'
course.thread =
  'The blue and orange collars all have the same mass. The beam is symmetric and the bearing is ideal. Time is slowed during each release. The travel comparison is an imposed tilt.'
course.brief.minutes = 3
course.teaching = {
  assumes: ['You can count spaces on a ruler and multiply whole numbers.'],
  introduces: ['Pivot and lever arm', 'Energy needed to lift a weight', 'Turning effect, or torque'],
  approach:
    'Make a prediction, test two positions, explain the observed balance through the height each side travels, then predict a third release.',
  destination:
    'Use force and distance together to predict the direction of rotation. Explain what a person gives up by gaining leverage.',
}
course.voice = { provider: 'kokoro', id: 'af_heart', speed: 0.98 }
course.sources = [
  {
    label: 'OpenStax · Simple machines',
    url: 'https://openstax.org/books/college-physics-2e/pages/9-5-simple-machines',
  },
  {
    label: 'OpenStax · Newton’s second law for rotation',
    url: 'https://openstax.org/books/university-physics-volume-1/pages/10-7-newtons-second-law-for-rotation',
  },
]
course.lessons = [
  {
    id: 'l1',
    title: 'Can one weight lift three?',
    objective:
      'Predict which end tips. Use the distance each side travels to explain how a smaller force can lift a heavier load.',
    sections: [
      await chapter('game', 'Where would you put yours?', 0, opening),
      await chapter('travel', 'Watch the two screws', 5, measure),
      await chapter('trade', 'Who goes up?', 11, payoff),
    ],
    check: {
      question:
        'Your friend puts two blocks two spaces from the pivot. You have one identical block and only four spaces on your side. Can you lift your friend’s blocks just by moving yours? The beam starts level and balances on its own.',
      hint: 'Multiply your one block by its distance at the last mark. Compare that with two times two.',
      answer:
        'No. Two blocks at two spaces give four. Even at your last mark, one times four is only four. You can balance the beam. To start lifting your friend’s side, you need a longer arm, extra weight or a push.',
    },
  },
]
await save(sketch ? '.local/levers-sketch.json' : path, Course.parse(course))
