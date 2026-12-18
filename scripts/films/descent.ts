import { scene, replaceLesson } from './film.ts'
import type { MotionScript } from '../../shared/schema.ts'

const rules: MotionScript['formulas'] = {
  cost: ['f(x)=(x-3)^2', 'mint'],
  slope: ["f'(x)=2(x-3)", 'gold'],
  step: ["x_{\\rm new}=x-\\eta f'(x)", 'ink'],
  first: ['0-\\tfrac{1}{4}(-6)=1.5', 'gold'],
  quarter: ['\\eta=\\tfrac14', 'gold'],
  half: ['\\eta=\\tfrac12', 'gold'],
  overshoot: ['\\eta=\\tfrac34', 'gold'],
  one: ['\\eta=1', 'gold'],
  distance: ['e=x-3', 'blue'],
  shift: ['x_{\\rm new}=x-\\eta\\,2(x-3)', 'ink'],
  gradient: ["f'(x)=2(x-3)=2e", 'gold'],
  sub: ['x_{\\rm new}-3=(x-3)-2\\eta(x-3)', 'ink'],
  error: ['e_{\\rm new}=e-2\\eta e', 'blue'],
  factor: ['e_{\\rm new}=(1-2\\eta)\\,e', 'ink'],
  test: ['-1<1-2\\eta<1\\quad\\Rightarrow\\quad -2<-2\\eta<0', 'ink'],
  window: ['1>\\eta>0\\quad\\Leftrightarrow\\quad 0<\\eta<1', 'mint'],
}
const sections = [
  await scene('direction', 'A dial, a bill and a slope', 'descent', rules, 0, [
    [
      'Can you find the cheapest setting on a machine if I hide the entire price curve? This dial sets how many litres we make. You get to see the current setting, the bill, and one extra reading.',
      'Can you tune it blind?',
    ],
    [
      'Right now we’re making nothing. The bill is nine dollars. That last number, minus six, is the slope of the price curve, right where we’re sitting.',
      'Three readings',
    ],
    [
      'What does that buy you? Suppose I nudge the dial to the right by a tenth of a litre. By about how much should the bill change?',
      'Try a tiny nudge',
      2.7,
    ],
    [
      'Well, six dollars less per litre, times a tenth of a litre. I’d expect to save sixty cents. Let’s check. Eight dollars forty one. We saved fifty nine cents.',
      'One cent off',
    ],
    [
      'Now I want to try something a little reckless. Start over, and trust that same slope for a whole litre. It promises a saving of six dollars. How much do we actually save?',
      'Trust the slope for longer?',
      2.2,
    ],
    [
      'Five. Let me pull back the curtain. The gold line is what we expected. The curve is what we paid. On this curve, the further we go from zero, the more expensive the surprise.',
      'Meet the tangent',
    ],
  ]),
  await scene('sequence', 'How far should we trust it?', 'descent', rules, 6, [
    [
      'You recognize this curve. We pay the square of our miss from three litres. Take its derivative and you’ll find that minus six again. Let’s use this familiar machine to test a rule we could use on an unfamiliar one.',
      'A test bench',
    ],
    [
      'The rule is to subtract a little of the slope from the setting. A negative slope moves us right. Over here, a positive slope sends us left. It even suggests shorter moves near the bottom.',
      'Opposite the slope',
    ],
    [
      'How much is a little? I’ve given you a second dial, called eta, to control that. Set it to a quarter. Starting at zero, we subtract a quarter of negative six. That puts us at one and a half.',
      'A quarter of the slope',
    ],
    [
      'This is the bit I like. Leave your hand off that second dial. The machine measures the slope again. Now it’s minus three. So how far does it move this time?',
      'One setting, a different step',
      2.1,
    ],
    [
      'Three quarters of a litre. Run it again. And again. Each step takes us exactly halfway across the gap that’s left. We call this way of repeatedly stepping against the slope gradient descent.',
      'The step adjusts itself',
    ],
    [
      'Watch what happens to the bill. When you halve the distance, each side of this square gets cut in half. What fraction of the old bill do we pay?',
      'Why the bill falls so fast',
      2.5,
    ],
    [
      'One quarter. So we’re closing in on the answer rather quickly. But if a quarter on the dial gets us halfway there, what would a half do?',
      'Can we get there in one go?',
      2.2,
    ],
    [
      'Straight to three. Every time. You’d have to be quite lucky for this trick to work on another curve. In a minute we’ll see exactly why it works on this one.',
      'A one-step solution',
    ],
  ]),
  await scene('rate', 'Going too far', 'descent', rules, 14, [
    [
      'Here’s a bet. I’ll turn the dial up again, to three quarters. I guarantee that we’ll shoot straight past the answer. Have I ruined the method?',
      'Is an overshoot fatal?',
      2.6,
    ],
    [
      'We go all the way to four and a half. But hang on. We’re only one and a half away from three. That’s the very same gap we had with the quarter setting. It’s just on the other side.',
      'Same distance, opposite side',
    ],
    [
      'Repeat that step. We switch sides and the error shrinks. Now start over at zero and set the step size to one. We jump to six. Then right back to zero. What’s different about the size of the error?',
      'Shrinking or circling?',
      1.7,
    ],
    [
      'Let’s put a sign on the gap. I’ll call it the error. To the left of three it’s negative. To the right it’s positive. Now our little step rule has a lovely feature.',
      'Give the gap a sign',
    ],
    [
      'The slope of this particular curve is exactly twice that error. So every step takes the old error, and subtracts twice the dial setting times that same error.',
      'Subtract three on both sides',
    ],
    [
      'In other words we’re just multiplying, over and over, by one number. Here’s the quarter setting. We multiply by a half. Here’s three quarters. We multiply by negative a half. That minus sign is the overshoot.',
      'A single multiplier',
    ],
    [
      'Right in the middle, the multiplier is zero. That’s our lucky one-step solution. At the far end it’s negative one. That’s why we kept bouncing back and forth.',
      'The two special settings',
    ],
    [
      'Halve the error and it shrinks. At a factor of one, we stay put. At minus one, we bounce. Beyond those ends it grows. So the factor must lie strictly between minus one and one to shrink a nonzero error. For this curve, the step size is strictly between zero and one. The formula can try negative settings. A real machine can’t.',
      'Every stable step size',
    ],
    [
      'Let me put one last wrinkle in this. Our machine can only make two litres. If it gets there and the slope is still telling it to move right, how can it possibly know it’s done?',
      'The dial hits a stop',
      2.2,
    ],
  ]),
]
await replaceLesson('descent', {
  title: 'How big a step?',
  check: {
    question:
      'Let the mathematical setting x be any real number. Choose η = 1.1 and start at x = 0. Predict the first two settings and whether the run converges.',
    answer:
      'The first setting is 6.6. The next is −1.32. The absolute error grows by a factor of 1.2, so the iteration diverges even though the objective is convex. A real machine would need a rule for keeping settings feasible.',
    hint: 'Multiply the signed error by −1.2 at each step.',
  },
  sections,
  objective:
    'Turn a slope into an update. Work out exactly when the steps reach, overshoot or diverge from the minimum of a quadratic.',
})
