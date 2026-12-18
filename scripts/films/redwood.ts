import { json, save } from '../../engine/files.ts'
import { scene } from './film.ts'
import { Course, Brief, type Beat, type Section, defaultVoice } from '../../shared/schema.ts'
const opening = await json<Beat[]>('scripts/films/forest.json')
opening[0].hold = 0.55
opening[0].say = 'How would you get water all the way up there?'
opening[0].visual.headline = 'A hundred metres above the ground'
opening[1].say =
  'Now look at one of these little needles. On a sunny afternoon, it’s leaking water into the air. You might think the tree would be better off if we plugged that leak. I want to show you why the opposite happens to the flow.'
opening[1].visual.headline = 'What if we stopped the leak?'
if (opening[1].visual.kind === 'media') {
  opening[1].visual.compositor = 'remotion'
  opening[1].visual.focus = [0.405, 0.46]
  const result = opening[1].footage!.result!
  result.compositor = 'remotion'
  result.focus = opening[1].visual.focus
}
const sections: Section[] = [
  { id: 'canopy', title: 'Look up', beats: opening },
  await scene(
    'straw',
    'What a straw can do',
    'straw',
    { balance: ['h=\\frac{P_{\\rm atm}}{\\rho g}\\approx 10.3\\,\\mathrm m', 'gold'] },
    0,
    [
      [
        'My first instinct is to give the tree a very long straw. So let’s put one in a pool at sea level. I’ll take out some of the air at the top. What actually lifts the water?',
        'Who’s doing the pushing?',
        1.5,
      ],
      [
        'It’s the air pressing down on the pool. With less pressure inside the straw than outside, the water rises. And we can give the air every possible advantage. Take everything out of the top.',
        'A perfect vacuum above the water',
      ],
      [
        'Even then, the weight of about ten metres of water balances the entire atmosphere pressing down. Our tree needs to go ten times as high. So where does the rest of the lift come from?',
        'There’s a limit to the push',
      ],
    ],
  ),
  await scene('leaf', 'Inside a needle', 'leaf', {}, 0, [
    [
      'Come back to the leak. I’m cutting through a leaf. The green shapes are cells. In between are little pockets of air, with a way out through this opening. It’s called a stoma.',
      'An opening through the leaf',
    ],
    [
      'The inside walls facing those air pockets are wet. A few water molecules escape the liquid and become vapor. If the outside air is drier, more vapor drifts out than comes back in.',
      'A film on the wet wall',
    ],
    [
      'What’s left behind is the interesting part. Let’s get close enough to see just one tiny water-filled gap in the material of a cell wall.',
      'Look inside the wall',
    ],
  ]),
  await scene(
    'film',
    'How a curved surface pulls',
    'film',
    {
      column: ['\\rho g H', 'blue'],
      laplace: ['P_{\\rm air}-P_{\\rm water}=\\dfrac{2\\gamma}{R}', 'ink'],
    },
    0,
    [
      [
        'Here’s the water, and here’s the air. The edges stay stuck to the wet wall. Let a little water evaporate. The surface sags between those two edges. That curved surface is a meniscus.',
        'Watch the surface bend',
      ],
      [
        'Picture a nearly flat rope between two trees. Each tree pulls almost sideways on the rope. Now let the middle dip. See how each end is pulling upward as well?',
        'Where does the upward force come from?',
      ],
      [
        'The water surface acts like that line. Surface tension pulls along it. As the surface bows, those two upward components get bigger. Something has to balance them.',
        'Follow the surface tension',
      ],
      [
        'It’s the difference in pressure. The air above pushes down harder than the water below pushes up. We haven’t changed the air pressure. So which pressure has to fall?',
        'Keep the air pressure fixed',
        2.2,
      ],
      [
        'The water pressure. The tighter the curve, the bigger the drop. For a little spherical cap, the drop is twice the surface tension divided by the radius. Halve the radius and you double the drop.',
        'A smaller radius creates a larger drop',
      ],
      [
        'Is that enough? A hundred metres of water needs just under a thousand kilopascals of pressure difference to hold it up. A curve with a radius of a hundred nanometers could give us over fourteen hundred. There’s even some left to overcome resistance as the water flows.',
        'Enough for a hundred metres?',
      ],
    ],
  ),
  await scene('wood', 'From one leaf to the roots', 'wood', {}, 0, [
    [
      'But take that drop away from normal air pressure, and you get a negative number. How can you have less pressure than a vacuum? A gas can’t do that here. A liquid can. It’s under tension. You can pull on it.',
      'Can you pull on a liquid?',
    ],
    [
      'Water molecules attract their neighbors. That’s cohesion. As long as the liquid stays connected, the pull at a wet wall draws water from the leaf veins, and it reaches all the way down through the water-conducting wood. We call that wood xylem.',
      'A connected column under tension',
    ],
    [
      'There’s no hundred metre drinking straw inside a redwood. Water passes through a network of short, overlapping cells called tracheids. It can cross between neighbors through tiny porous regions in their walls.',
      'Many short cells make a path',
    ],
    [
      'And this is where the rope analogy breaks. A gas bubble can expand and cut the liquid connection in one of these cells. Can you trace a way around it?',
      'What if a bubble blocks one cell?',
      2.5,
    ],
    [
      'Through the neighbor, then back across above the block. That’s possible if the alternative path is still full of water. Lose enough paths, and the tree can’t keep up.',
      'A detour through the wood',
    ],
  ]),
  await scene('closer', 'Plug the leak', 'leaf', {}, 3, [
    [
      'So here’s our original experiment. Leave the roots in wet soil. Let the leaf close its pores. What happens to the water coming up the trunk, once things settle down?',
      'What if we stopped the leak?',
      2.8,
    ],
    [
      'Far less vapor escapes. The leaf needs far less replacement water. And the pull driving that flow weakens. The remarkable thing about a tree this tall is that losing water at the very top is how it brings more up.',
      'The leak drives the flow',
    ],
  ]),
]
const brief = Brief.parse(await json('examples/briefs/redwood.json'))
const course = Course.parse({
  format: 1,
  title: 'How water climbs a redwood',
  summary:
    'A hundred-metre tree, a ten-metre straw and the tiny curved surface that makes up the difference.',
  brief: { ...brief, minutes: 5 },
  voice: defaultVoice,
  palette: 'midnight',
  thread:
    'Follow liquid water in blue from a wet cell wall to connected tracheids, then revisit the leaf. Microscopic scenes are simplified and magnified.',
  teaching: {
    assumes: ['Water has weight.', 'Air exerts pressure.'],
    introduces: ['Atmospheric pressure', 'Stomata', 'Surface tension', 'Cohesion and tension', 'Xylem'],
    approach:
      'Test the longest possible straw, then inspect the pressure difference across a curved water surface.',
    destination: 'Explain how evaporation can drive flow and predict how closing a pore affects it.',
  },
  sources: [
    {
      label: 'OpenStax Biology 2e · Water transport and transpiration',
      url: 'https://openstax.org/books/biology-2e/pages/30-5-transport-of-water-and-solutes-in-plants',
    },
    {
      label: 'Venturas, Sperry and Hacke · Plant xylem hydraulics',
      url: 'https://sperry.biology.utah.edu/publications/Venturas_et_al_2017_JIPB.pdf',
    },
    {
      label: 'Lautrup · Hydrostatic shapes and the pressure jump',
      url: 'https://cns.gatech.edu/~predrag/courses/PHYS-4421-04/lautrup/7.6/shapes.pdf',
    },
  ],
  lessons: [
    {
      id: 'redwood',
      title: 'A leak in the canopy',
      objective: 'See how evaporation creates the pressure difference that draws water upward.',
      sections,
      check: {
        question:
          'Two identical leaves have equal access to water and equally open stomata. One sits in dry air, the other in very humid air at the same temperature. Which loses water faster, and why?',
        hint: 'Think about water vapor on either side of the opening.',
        answer:
          'The leaf in dry air loses water faster. The larger vapor gradient favors outward diffusion, so more liquid must evaporate to replace the vapor. Other things equal, that drives a stronger transpiration stream.',
      },
    },
  ],
})
await save('examples/redwood.json', course)
