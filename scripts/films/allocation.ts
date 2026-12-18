import { scene, replaceLesson } from './film.ts'
import type { MotionScript } from '../../shared/schema.ts'

const f: MotionScript['formulas'] = {
  cost: ['C(x,y)=x^2+2y^2', 'ink'],
  order: ['x+y=4,\\qquad x,y\\geq 0', 'ink'],
  x: ['3^2=9', 'mint'],
  tickA: ['2\\tfrac{1}{3}', 'soft'],
  tickB: ['2\\tfrac{2}{3}', 'soft'],
  tickC: ['3\\tfrac{1}{3}', 'soft'],

  first: ['(x+h)^2-x^2=2xh+h^2', 'mint'],
  second: ['2(y-h)^2-2y^2=-4yh+2h^2', 'gold'],
  delta: ['\\Delta C=(2x-4y)h+3h^2', 'ink'],
  even: ['\\Delta C=-4h+3h^2', 'ink'],
  solve: ['2x=4y\\quad\\Longrightarrow\\quad x=2y', 'ink'],
  sub: ['2y+y=4', 'ink'],
  solution: ['x=\\tfrac{8}{3},\\quad y=\\tfrac{4}{3}', 'mint'],
  equal: ['2x=4y=\\tfrac{16}{3}', 'ink'],
  zero: ['\\Delta C=0\\cdot h+3h^2', 'ink'],
  proof: ['\\Delta C=3h^2\\geq 0', 'mint'],
  total: ['C=\\left(\\tfrac{8}{3}\\right)^2+2\\left(\\tfrac{4}{3}\\right)^2=\\tfrac{32}{3}', 'ink'],
  capped: ['x\\leq 2', 'blue'],
  signs: ['h\\leq 0\\quad\\Longrightarrow\\quad -4h+3h^2\\geq 0', 'ink'],
  value: ['12-C(2+h,2-h)=4h-3h^2', 'ink'],
  small: ['0<h<\\tfrac{4}{3}', 'mint'],
}
const sections = [
  await scene('build', 'A machine twice as expensive', 'allocation', f, 0, [
    [
      'Here’s your last order. Four litres by tonight. You can split the work between two machines. For the same output, the gold one costs twice as much as the green one. Should you just do everything on green?',
      'Should we switch on the expensive machine?',
    ],
    [
      'Forget the penalty for missing a target. This time you’re paying for electricity. Ask the green machine for three litres and you pay three times three. Nine dollars.',
      'Pay for a square of output',
    ],
    [
      'On the gold one, those same three litres cost eighteen. Two copies of the same square. You can set either machine to any nonnegative amount, including fractions of a litre.',
      'The second machine charges double',
    ],
    [
      'I want exactly four litres between them. Does it ever make sense to turn on the expensive machine? Try giving it one litre, and guess what happens to the bill.',
      'Would you turn it on?',
      2.9,
    ],
    [
      'Green goes from four litres to three. Watch what comes off the green square. I get a strip of four dollars back, and another strip of three. That’s seven dollars to spend.',
      'Peel off the last litre',
    ],
    [
      'And how much does the first litre on gold cost? Just two dollars. So the bill falls from sixteen to eleven. I’d been comparing the two machines at the same output. That’s the wrong comparison.',
      'The first litre versus the last',
    ],
    [
      'The question is what the next little bit costs on one machine, compared with what the last little bit cost on the other. I want you to find the point where the trade stops working.',
      'Where should we stop?',
    ],
  ]),
  await scene('exchange', 'A trade that keeps the order filled', 'allocation', f, 7, [
    [
      'Call these two amounts x and y. I’ll keep the order filled by sliding this dividing line. An extra amount on green always comes out of gold.',
      'Four litres stay four litres',
    ],
    [
      'Let’s start at an even split. Two and two. Push a third of a litre from gold to green. Can you see which machine’s bill changes more?',
      'Which change wins?',
      2,
    ],
    [
      'At two and two we started at twelve dollars. Green goes up by about a dollar forty-four. Gold comes down by about two dollars forty-four. The combined bill drops by one dollar, to eleven. That’s what we paid at three and one. Two different splits, same bill.',
      'Twice at eleven dollars',
    ],
    [
      'There’s a clue here. Between any two plans with the same bill, what does convexity tell you about the bill halfway between them?',
      'Try the chord test',
      2.4,
    ],
    [
      'At most eleven dollars. And the curve here actually dips below the chord. Let’s find out whether that midpoint is the bottom, or whether we can do even better.',
      'A candidate below eleven',
    ],
    [
      'I’ll call the amount we transfer h. Green grows by a thin strip along each of two edges of its square, and a little corner. Together those cost twice x times h, plus h squared.',
      'Two strips and a corner',
    ],
    [
      'On gold each of these squares shrinks. If I subtract two full strips, I’ve subtracted their shared corner twice. Put it back once. And remember, there are two gold squares.',
      'Do not count the corner twice',
    ],
    [
      'Add the changes. The strips give us twice x minus four y, times h. The three corners give us three h squared. This is exact. It even works going backwards, with a negative h.',
      'Account for every dollar',
    ],
  ]),
  await scene('verify', 'A receipt that rules out every rival', 'allocation', f, 15, [
    [
      'Suppose green has the smaller rate. On a small move to the right, the strips win. Why? At our even split the saving is four times h. To beat three h squared, divide both by h. We win whenever h is positive and less than four thirds.',
      'Strips versus corners',
    ],
    [
      'If gold has the smaller rate, slide to the left instead. So if we’re somewhere in the middle, what has to be true before I can stop improving the plan?',
      'No direction left to save money',
      2.5,
    ],
    [
      'The two rates have to match. Twice x equals four y. Green should be doing twice as much work as gold. And we need four litres in all.',
      'Match the marginal costs',
    ],
    [
      'So split the four litres into three equal shares. One goes to gold. Two go to green. That’s four thirds and eight thirds. And look where we landed. Exactly between our two eleven dollar plans.',
      'Three shares, two machines',
    ],
    [
      'Now imagine I’m skeptical. You matched some rates. How do I know a completely different split wouldn’t save me money? This is the part I’d put on the receipt.',
      'Convince a skeptic',
      1.8,
    ],
    [
      'Start with our split. Pick any other way of filling the order. The difference in green output is some h. Gold has to change by the opposite amount. So our formula compares us to every possible rival.',
      'One number reaches every rival',
    ],
    [
      'And the rates match. The whole first term vanishes. All that’s left is three times a square. Move a third of a litre in either direction, for instance, and you pay a third of a dollar more.',
      'The exact price of moving away',
    ],
    [
      'That proves two things. We’ve found the cheapest bill, ten dollars and two thirds. And there’s exactly one way to get it, because the only square that vanishes is zero.',
      'An optimum and a proof of uniqueness',
    ],
  ]),
  await scene('stop', 'When matching the rates fails', 'allocation', f, 23, [
    [
      'One last wrinkle. I put the old two litre stop on green. Your beautiful solution is illegal. Where would you put the divider now?',
      'Green can make at most two litres',
      2.7,
    ],
    [
      'Two and two. But hang on. There’s an eight dollar marginal rate on gold, and only four on green. Didn’t I tell you those rates should match?',
      'Why don’t the rates match?',
      2.3,
    ],
    [
      'Only if we can move both ways. Here every legal change from the stop sends h to the left. So minus four times h is already nonnegative. And then we add a square.',
      'Every feasible change costs money',
    ],
    [
      'What would an extra tenth of a litre on green be worth? The rate difference predicts a saving of forty cents. But this is a finite move. Three times the square of a tenth adds three cents back to our bill. So we save thirty-seven cents.',
      'A price for the stop',
    ],
    [
      'The useful habit is to ask somebody for a better plan. Let them choose any one they like. If you can show why even their choice can’t save a cent, you’ve done more than find a minimum. You can defend it.',
      'Can anyone beat your plan?',
    ],
  ]),
]
await replaceLesson('allocation', {
  title: 'Why run the expensive machine?',
  objective:
    'Find the least expensive way to make four litres and prove that no other split costs less, with and without a capacity limit.',
  sections,
  check: {
    question:
      'Gold gets an upgrade. Its bill is now just y². You still need four litres. What is the best split? How much would you pay to raise a 1.5 litre limit on green to 1.6?',
    hint: 'At equal rates both machines produce two litres. Starting at the stop, expand the bill for a transfer of h litres from gold to green.',
    answer:
      'With no limit, 2 and 2 cost $8. Any change h adds 2h². With the 1.5 litre limit, use 1.5 and 2.5. Changes from there cost −2h + 2h², nonnegative for every legal h ≤ 0. At the new limit use 1.6 and 2.4. The bill falls from $8.50 to $8.32. Break even at 18 cents.',
  },
})
