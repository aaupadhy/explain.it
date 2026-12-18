import { scene, replaceLesson } from './film.ts'
import type { MotionScript } from '../../shared/schema.ts'
const math: MotionScript['formulas'] = {
  initial: ['f(x)=(x-3)^2', 'mint'],
  lock: ['0\\leq x\\leq 2', 'blue'],
  slope: ["f'(2)=-2", 'gold'],
  exact: ['1-2(x-2)', 'gold'],
  mix: ['z=2+t(x-2)', 'blue'],
  extended: ['1+\\frac{f(z)-1}{t}\\leq f(x)', 'ink'],
  limit: ["1+f'(2)\\,(x-2)\\leq f(x)", 'ink'],
  any: ["f(a)+f'(a)\\,(x-a)\\leq f(x)", 'ink'],
  product: ["f'(2)\\,(x-2)\\geq 0", 'gold'],
  vector: ['\\nabla f(a)\\cdot(x-a)\\geq 0', 'ink'],
  project: ["x_{\\rm new}=\\Pi_{[0,2]}\\Big(x-\\tfrac14 f'(x)\\Big)", 'ink'],
}
const sections = [
  await scene('cap', 'A minimum with a slope', 'constraints', math, 0, [
    [
      'There’s our machine, stuck at two litres. The bill is one dollar. And the slope is minus two. If I handed you that slope as evidence that we’d found the minimum, would you believe me?',
      'Does the answer need a flat tangent?',
      2.1,
    ],
    [
      'The slope wants to send us to the right. Lovely idea. There’s just one small problem. Every single move we can actually make is to the left.',
      'Which moves are legal?',
    ],
    [
      'Look what the gold tangent line does when we go left. It climbs. If I could prove that the green curve never ducks underneath that line, we’d be done. Even the line costs at least a dollar.',
      'A line under every price',
    ],
    [
      'But hang on. What have we actually proved about convex curves? Stretch a string between two points and it sits above the curve. I’ve just asked you for a line that sits below it.',
      'The inequality seems backwards',
    ],
  ]),
  await scene('first-order', 'Make the chord work backwards', 'constraints', math, 4, [
    [
      'Pick a rival setting. I’ll use zero. Keep one end of the string pinned at two. Now mark the setting halfway to our rival. One litre. How high is the string there?',
      'The price halfway across',
      1.9,
    ],
    [
      'Halfway between one dollar and nine dollars. Five. But the actual bill is four. I want to draw a second line, through that cheaper point and our pin.',
      'The point below the string',
    ],
    [
      'Here’s the trick. Keep going along this second line, all the way out to zero. Does it end above nine dollars or below?',
      'Extend the shorter line',
      2.4,
    ],
    [
      'Below. Starting from the pin, the first half of the trip takes us up three dollars. A straight line has to rise another three on the second half. One plus six gives seven.',
      'The same rise twice',
    ],
    [
      'It helps to run that thought backwards. Suppose I’d hidden the nine. Knowing the halfway bill is four would already tell you that the final bill must be at least seven.',
      'What if we hid the answer?',
    ],
    [
      'Now I’ll slide the green point closer to the pin. A quarter of the way out. I have to stretch this little rise four times. A tenth of the way? Stretch it ten times. The new line still lands below the rival bill.',
      'Smaller steps, longer extensions',
    ],
    [
      'Call the fraction of the trip we take, t. The little rise is the price at this new setting, z, minus one. To stretch that rise over the whole trip, divide it by t.',
      'A rise for the whole trip',
    ],
    [
      'Here comes the payoff. As I bring the moving point right up to the pin, this line turns into the tangent. And every one of those extended lines gave a lower bound. Their limit has to be a lower bound too.',
      'The limiting line',
    ],
    [
      'At zero, the tangent says at least five dollars. Our rival could have been any setting. Start at one dollar, multiply the slope by the change in setting, and add it on. That’s the height of the tangent.',
      'Any rival on the curve',
    ],
  ]),
  await scene('criterion', 'Which way can you go?', 'constraints', math, 13, [
    [
      'Try to make that extra term negative. The slope is negative, so you’d have to pick a setting above two. You can’t. The one dollar bill is unbeatable.',
      'Two negatives',
    ],
    [
      'Nothing here depends on a parabola. For any differentiable convex cost on an interval, put your pin at a, and the very same argument puts this line under every price.',
      'Move the pin',
    ],
    [
      'With several dials, point from your candidate to a rival. The slope along that trip is the dot product of the gradient with that arrow. It adds up the effects of changing each dial.',
      'Take the slope along one trip',
    ],
    [
      'If that number is never negative, our lower bound rules out every cheaper rival. Now move this wall. We’ve let in a rival with a negative slope along the trip. Even the first tiny step towards it saves money. A convex set makes that step legal.',
      'One test in both directions',
    ],
  ]),
  await scene('projection', 'Catching an illegal step', 'constraints', math, 17, [
    [
      'So how would a machine get to that answer? Let’s run our quarter step rule from zero. One and a half litres. So far, so good. The next proposal is two and a quarter.',
      'An impossible proposal',
    ],
    [
      'Which allowed number is nearest to that proposal? Two. We’ve just projected onto the allowed interval. The machine never needs to produce that extra quarter of a litre.',
      'The closest allowed point',
      1.5,
    ],
    [
      'Try it once more. From two the slope proposes two and a half. Projection brings us straight back to two. That’s how the setting can stop changing while the slope is still begging us to move.',
      'A step that goes nowhere',
    ],
    [
      'Now suppose I offer to move this stop a little to the right. How much is a little extra capacity worth to you? There’s a clue sitting right here on the screen.',
      'What is the limit worth?',
      1.9,
    ],
  ]),
]
await replaceLesson('constraints', {
  sections,
  objective:
    'Use a short chord to prove the tangent bound. Test a minimum at a boundary, then get there with a projected step.',
})
