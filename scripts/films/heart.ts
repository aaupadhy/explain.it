import { json, save } from '../../engine/files.ts'
import { Course, type Section } from '../../shared/schema.ts'
import { plates, sketch } from './plates.ts'
import { scene, type Cue } from './film.ts'

const opening: Cue[] = [
  [
    'See that red disc turning over? I’d like to follow just that one cell. Let’s give it a little gold ring so we don’t lose it.',
    'One red blood cell',
  ],
  [
    'It’s just delivered oxygen to a muscle in your big toe. Before it can get back to that toe with a fresh supply, how many times will it pass through your heart?',
    'How many trips?',
    2.6,
  ],
  [
    'My first guess would be once. Look. Up from the toe, into the heart, and off to the lungs. Pick up oxygen there, and come straight back down. Can you see anything wrong with that picture?',
    'An appealing guess',
    2.1,
  ],
  [
    'Let’s check the plumbing. Here’s the heart between the lungs. If I peel back the surface of the lungs, you can see these wonderful branching trees. Some vessels take blood out to the lungs. But where do the ones coming back actually go?',
    'Where the branches lead',
  ],
  [
    'They go right back to the heart. So I have to bend my return line in here. And all of a sudden we’re visiting the very same organ twice. Once on the way to the lungs. And once on the way back.',
    'A second visit',
  ],
  [
    'Why give it two pushes? Watch the pressure along our route. A gentle push is enough for the lungs. As blood flows through those tiny vessels, resistance makes the pressure fall. Now it’s back at the heart, ready for a much stronger push around the body.',
    'A fresh push',
  ],
]
const journey: Cue[] = [
  [
    'Here are the two pumps, side by side. These muscular chambers are called ventricles. The blue one is the person’s right ventricle. Since we’re facing them, that puts it on your left.',
    'Two ventricles',
  ],
  [
    'I’ll separate the pieces on the right side. Follow the ring on our map. Veins bring our cell into a little receiving room, the right atrium. It slips through the valve I’ve colored gold, the tricuspid valve, into the right ventricle.',
    'Through the right side',
  ],
  [
    'Let me cut into a second heart model. There’s an exit at the top of this chamber. A squeeze sends our cell up through the pulmonary valve. Those white cords lower down help keep the inlet valve from turning inside out.',
    'One entrance, one exit',
  ],
  [
    'The pulmonary artery carries it out to the lungs. See that thin wall? On one side there’s air you’ve just breathed in. On the other, there’s our cell. Oxygen crosses the wall, enters the blood and binds to a protein inside the cell.',
    'From air to blood',
  ],
  [
    'I’ve been using blue for blood carrying less oxygen, and orange for blood carrying more. Our red blood cell stays red. It’s the oxygen it carries that changes.',
    'What the colors mean',
  ],
  [
    'Now follow the orange path. The pulmonary veins bring our cell into the left atrium. It passes through this second gold valve, the mitral valve, and lands in the left ventricle.',
    'Through the left side',
  ],
  [
    'The left ventricle squeezes. Through the aortic valve, up around this great arch, the aorta, and out through smaller and smaller arteries. And there’s our toe. Two visits. One round trip.',
    'The last push',
  ],
  [
    'Just a second. Do you think the left pump had to sit there waiting while our cell went through the lungs?',
    'Does one pump wait?',
    2.8,
  ],
  [
    'Watch both sides at once. The two ventricles squeeze together. It’s just that the cell leaving for the lungs and the one leaving for the body are two different cells.',
    'Two cells at once',
  ],
]
const valves: Cue[] = [
  [
    'There’s one thing I’ve been quietly taking for granted. If all I do is squeeze a chamber with two openings, why doesn’t the blood just squirt out of both of them?',
    'What sets the direction?',
    1.9,
  ],
  [
    'Let me build a see-through model of that left pump. On the left is the atrium. The chamber in the middle plays the ventricle. On the right is the aorta. Our valves are two swinging doors. Those little stops only let them swing to the right.',
    'A model with two doors',
  ],
  [
    'I’ll pull up on the handle. The pressure inside drops, and the fluid on the left pushes the first door open. The chamber fills. Meanwhile the high pressure on the far right holds the exit shut against its stop.',
    'Filling',
  ],
  [
    'Now I start to press down. As soon as the pressure inside beats the pressure on the left, the inlet swings shut. Freeze it right there. The pressure in the middle is rising. Is any fluid coming out yet?',
    'Just after the inlet closes',
    3,
  ],
  [
    'No. Both doors are shut. Watch the handle. I can push harder, but the liquid has nowhere to go. Inside your heart, there’s a moment when pressure rises in the ventricle while the volume of blood inside stays the same.',
    'Both doors closed',
  ],
  [
    'A little more force. Now the pressure inside beats the pressure in the aorta. The exit opens, and out goes the fluid. Watch that door as I ease off. The pressure in the aorta wins again, and the door swings shut.',
    'Ejection',
    1.9,
  ],
  [
    'Let’s take the ring off and try one last thing. Somewhere between your lungs and your toe I caught this cell just after it passed through the aortic valve. Which pump did it just leave? And where did it get its oxygen?',
    'An unfamiliar starting point',
    3.1,
  ],
  [
    'It just left the left ventricle. But the oxygen was already on board when it arrived there. It picked that up in the lungs, in between those two visits to the heart.',
    'One trip, two visits',
  ],
]
const entries: Record<number, [name: string, reason: string, x?: number, width?: number]> = {
  0: ['cell', 'Watch a biconcave cell turn to establish its shape and identity.'],
  1: ['approach', 'Turn around the entire heart before tracing a route.'],
  3: ['thorax', 'Remove the surface of both lungs to reveal their branching vessels.'],
  6: [
    'ventricles',
    'Separate the two ventricular walls in the atlas to keep the patient’s right and left clear.',
  ],
  7: [
    'right',
    'Separate the right atrium, tricuspid valve, right ventricle and pulmonary valve next to the route.',
    -360,
  ],
  8: ['section', 'Cut an anterior window to reveal the tendinous cords and pulmonary valve.'],
  10: ['cell', 'Compare the cell with the oxygen key on the map.', -350],
  11: [
    'left',
    'Separate the left atrium, mitral valve, left ventricle and aortic valve next to the route.',
    -360,
  ],
  12: ['aorta', 'Isolate the aorta and trace the body circuit beside it.', -375],
  16: ['pump-look', 'Point out the two hinges and stops in a transparent teaching apparatus.'],
  17: ['pump-fill', 'The low chamber pressure lets the inlet open while the outlet stays shut.'],
  18: ['pump-seal', 'Close the inlet before the outlet opens. The sealed volume stays constant.'],
  19: ['sealed', 'Hold the chamber at a fixed volume for a prediction.'],
  20: ['pump-empty', 'The outlet swings outward. Fluid exits as the plunger descends.'],
  21: ['cell', 'Remove the mark and test the route in a new place.'],
}

const path = 'examples/heart.json'
const course = Course.parse(await json(path))
const place = plates(course)
async function chapter(
  id: string,
  title: string,
  source: string,
  start: number,
  cues: Cue[],
): Promise<Section> {
  const section = await scene(id, title, source, {}, start, cues)
  for (const [i, beat] of section.beats.entries()) {
    const entry = entries[start + i]
    if (!entry || beat.visual.kind !== 'motion') continue
    const [file, why, left, width] = entry
    await place(beat, file, why, {
      left,
      width,
      top: file.startsWith('pump-') || file === 'sealed' ? -65 : undefined,
      stillAt: file === 'sealed' || file === 'aorta' ? 1 : undefined,
    })
  }
  return section
}
course.title = 'How the heart works'
course.summary =
  'Mark one red blood cell. Trace both visits to the heart. Then test why a contracting chamber can have both doors shut.'
course.thread =
  'The gold ring identifies one red blood cell. Blue means less oxygen. Orange means more. The route is a schematic, the anatomy comes from reference atlases, and the hinged pump is a mechanical analogy.'
course.brief.minutes = 5
course.voice = { provider: 'kokoro', id: 'af_heart', speed: 0.98 }
course.teaching = {
  assumes: ['Blood carries oxygen.', 'A push can move a liquid.'],
  introduces: [
    'The lung and body circuits',
    'Atria, ventricles and valves',
    'Pressure differences across a valve',
    'The brief period when both valves are closed',
  ],
  approach:
    'Follow one cell, correct a plausible route, then test a small hinged pump. Reconstruct the circulation from a new starting point.',
  destination:
    'Explain why the heart receives the same cell twice and predict the next valve movement from pressure on either side.',
}
course.sources = [
  {
    label: 'NHLBI · How blood flows through the heart',
    url: 'https://www.nhlbi.nih.gov/health/heart/blood-flow',
  },
  {
    label: 'NHLBI · What makes your heart beat',
    url: 'https://www.nhlbi.nih.gov/health/heart/heart-beats',
  },
  {
    label: 'NCBI Bookshelf · Physiology of the cardiac cycle',
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK459327/',
  },
  {
    label: 'NCBI Bookshelf · Blood and the cells it contains',
    url: 'https://www.ncbi.nlm.nih.gov/sites/books/NBK2263/',
  },
  {
    label: 'Cleveland Clinic · Heart valves',
    url: 'https://my.clevelandclinic.org/health/body/17067-heart-valves',
  },
]
course.lessons = [
  {
    id: 'two-pumps',
    title: 'Why does one heart need two pumps?',
    objective:
      'Trace one red blood cell from a toe to the lungs and back. Predict what the valves do during a squeeze.',
    sections: [
      await chapter('pumps', 'One visit or two?', 'circulation', 0, opening),
      await chapter('journey', 'Where the cell travels', 'circulation', 6, journey),
      await chapter('valves', 'Which door can open?', 'pressure', 15, valves),
    ],
    check: {
      question:
        'The pressure in the left ventricle has just risen above the pressure in the left atrium, but it is still below the pressure in the aorta. Which valves are open? Where can the blood go?',
      hint: 'Test each door separately. Which side is pushing harder, and which way can the door swing?',
      answer:
        'Both valves are closed. The pressure inside the ventricle closes the mitral valve. The aorta still pushes harder on the aortic valve, so that stays closed too. The muscle can build pressure without ejecting blood yet.',
    },
  },
]
await save(sketch ? '.local/heart-sketch.json' : path, Course.parse(course))
