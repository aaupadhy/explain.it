import { scene, replaceLesson } from './film.ts'
import type { MotionScript } from '../../shared/schema.ts'
const math: MotionScript['formulas'] = {
  initial: ['f(x)=(x-3)^2', 'mint'],
  lock: ['0\\leq x\\leq 2', 'blue'],
  slope: ["f'(2)=-2", 'gold'],
  exact: ['1-2(x-2)', 'gold'],
  mix: ['z=2+t(x-2)', 'blue'],
  compare: ['f(z)\\leq 1+t\\big(f(x)-1\\big)', 'blue'],
  difference: ['f(z)-1\\leq t\\big(f(x)-1\\big)', 'ink'],
  stretch: ['\\frac{f(z)-1}{t}\\leq f(x)-1', 'gold'],
  proposalA: ['0-\\tfrac14(-6)=1.5', 'ink'],
  proposalB: ['1.5-\\tfrac14(-3)=2.25', 'ink'],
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
      'Our only legal settings are zero through two litres. The slope wants to send us to the right. But from two, every move we can actually make goes left.',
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
      'Suppose we keep going along this new gold line, all the way to zero. Don’t extend it just yet. Will it land above nine dollars or below?',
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
      'Let me bring the green point closer to the pin. A quarter of the way out. The line has to rise four times as far to reach the rival. A tenth of the way? Stretch the rise ten times. Both times, we still land below nine dollars. Is that guaranteed?',
      'Smaller steps, longer extensions',
    ],
    [
      'Call the fraction t, and the new setting z. Convexity says the bill at z is at most a fraction t of the way from our one dollar bill to the rival’s bill. Subtract one dollar. Now divide by t. It’s positive, so the inequality keeps its direction. Add the dollar back. That’s our extended line, still below the rival’s bill.',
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
      'With several dials, a plan is a list of settings. Point from your candidate to a rival. For each dial, multiply its slope by the change in that dial. Add those products. That’s the dot product of the gradient with the arrow. It tells us how fast the bill starts changing as the fraction of the trip increases.',
      'Take the slope along one trip',
    ],
    [
      'If that number is never negative, our lower bound rules out every cheaper rival. Now move this wall. We’ve let in a rival with a negative slope along the trip. Even the first tiny step towards it saves money. A convex set makes that step legal.',
      'One test in both directions',
    ],
  ]),
  await scene('projection', 'Catching an illegal step', 'constraints', math, 17, [
    [
      'Let’s see how a machine could find that answer. Our step size is a quarter. At zero the slope is minus six. Subtract a quarter of minus six and we get one and a half litres. The slope there is minus three. Subtract a quarter of that and we get two and a quarter. That’s a proposal. We can’t actually set the dial there.',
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
