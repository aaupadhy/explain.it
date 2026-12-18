import { scene, replaceLesson } from './film.ts'
import { json, save } from '../../engine/files.ts'
import { Course } from '../../shared/schema.ts'

const costs = await scene(
  'valley',
  'Two ways to average',
  'batches',
  { cost: ['f(x)=(x-3)^2', 'mint'] },
  0,
  [
    [
      'You and I each run a little machine. Over six days, we both deliver eighteen litres. And somehow I’ve paid a penalty every single day, while you haven’t paid a cent.',
      'Same amount. Different bill.',
    ],
    [
      'Here’s the deal. We’re supposed to deliver three litres a day. My machine has two favorite settings. One litre, or five.',
      'A target of three litres',
    ],
    [
      'On a one litre day, I’m short by two. For the penalty, take that distance and make a square out of it. Two by two. Each little square costs me a dollar.',
      'Pay for the square of the miss',
    ],
    [
      'What about the day I make five? This time there’s too much. But look at the square. Same four dollars.',
      'Over or under?',
    ],
    [
      'So I alternate. One, five, one, five. Three litres a day, on average. What would you have to do to get that same average, and pay nothing?',
      'What would you set it to?',
      2.3,
    ],
    ['Of course. Set the machine to three and just leave it there.', 'Change the setting first'],
    [
      'We’ve got two different meanings of average here. I ran both settings and averaged the bills. You averaged the settings, and then you got one bill.',
      'Which comes first?',
    ],
    [
      'With this rule for charging us, those two operations give different answers. The question is, were you lucky? After all, I did pick two settings that land you exactly on target.',
      'Was the target a lucky accident?',
    ],
  ],
)
const graph: Parameters<typeof scene>[3] = {
  formula: ['f(x)=(x-3)^2', 'mint'],
  setting: ['x=(1-t)a+tb', 'ink'],
  test: ['f\\big((1-t)a+tb\\big)\\ \\leq\\ (1-t)f(a)+tf(b)', 'ink'],
  label: ['0\\leq t\\leq 1', 'soft'],
}
const shots = await scene('chord', 'What the line is measuring', 'bills', graph, 0, [
  [
    'I’m going to take that row of settings and put the price of each one right above it. Four dollars here, one dollar here, nothing in the middle. This curve is our entire price list.',
    'Stand the bills up',
  ],
  [
    'Your machine lives on the green curve. Mine jumps between these two dots. Now connect them with a straight line. What on earth does that line have to do with my bill?',
    'What does the straight line cost?',
    1.4,
  ],
  [
    'It’s hard to see when both prices are the same. So let me slide this setting from five to four. Now, my two bills are four dollars and one dollar.',
    'Tilt the line',
  ],
  [
    'If I use each setting half the time, I average two dollars fifty. And there it is. Halfway across a straight line means halfway between the heights, too.',
    'Halfway across, halfway down',
  ],
  [
    'Keep your eye on the very same vertical slice. What’s your setting now? It’s halfway from one to four. Two and a half. So you’re missing by half a litre. That little square costs you just a quarter.',
    'Compare at the same output',
  ],
  [
    'You still win. In fact the length of this little vertical segment is exactly how much you save each day, on average.',
    'Where the savings live',
  ],
  [
    'Instead of fifty fifty, spend a third of the time at the right setting. I’ll call that fraction t. I’m a third of the way along the line. You’re directly below me. That puts you at two litres.',
    'Let the mix change',
  ],
  [
    'Give me any two settings, a and b, and any fraction you like. If your bill down on the curve never comes out higher than my average bill on the straight line, we call the cost function convex.',
    'A visual definition of convexity',
  ],
  [
    'That straight segment is called a chord. The whole inequality on the screen just compares the heights of those two dots. Same horizontal position, two orders of doing things.',
    'Read the two sides of the inequality',
  ],
])
const why = await scene(
  'counterexample',
  'Could the two dots trade places?',
  'gap',
  {
    q: ['g(x)=\\text{line height}-(x-3)^2', 'ink'],
    quad: ['g(x)=-x^2+\\cdots', 'ink'],
    left: ['g(a)=0', 'soft'],
    right: ['g(b)=0', 'soft'],
    product: ['g(x)=(x-a)(b-x)', 'gold'],
    negative: ['g(x)=-(x-a)(x-b)', 'gold'],
  },
  0,
  [
    [
      'We’ve only tried a few pairs of settings. So how could you know you always come out ahead, or at least tie? I want to do a bit of algebra, but on the gap itself.',
      'Graph the savings',
    ],
    [
      'Let’s lift each saving out of the picture, and stand it up on its own. Where can you say for sure that the saving is zero?',
      'Where must this curve touch zero?',
      1.9,
    ],
    [
      'At the two ends. If I spend all my time on one setting, you and I are doing exactly the same thing. Let’s call those two settings a and b.',
      'The two zeros are free',
    ],
    [
      'The saving is a line minus our squared error. A straight line has no squared term, so the highest power that survives is negative x squared.',
      'What kind of curve can this be?',
    ],
    [
      'That tells us the entire formula. A quadratic with those two zeros has to have these two factors. And the minus sign out front gives us the negative x squared.',
      'Rebuild the quadratic from its zeros',
    ],
    [
      'Tuck that minus into the second factor. Look what’s happened. One factor is the distance from the left end. The other is the distance to the right end. Multiply two distances and what do you get?',
      'The gap is a product of lengths',
      1.7,
    ],
    [
      'Something that can’t be negative. It even tells us the saving halfway across. One and a half times one and a half. There’s our two dollars and twenty-five cents.',
      'The saving cannot go below zero',
    ],
  ],
)
const sets = await scene('sets', 'What if you can’t use the middle?', 'switches', {}, 0, [
  [
    'There’s one way I could spoil your trick without changing a single price. What if I bolt a cover over the control, with holes only at one and five?',
    'Can you still use the average?',
    1.5,
  ],
  [
    'You can still calculate an average of three. You just can’t set the machine to it. That’s a separate question about what we’re allowed to do.',
    'An average can be unavailable',
  ],
  [
    'Take the cover off. If I can use any setting between a pair of allowed settings, and that works for every pair, we call the set of choices convex.',
    'Every intermediate setting is allowed',
  ],
  [
    'Minimize a convex cost over a convex set of choices, and you have a convex optimization problem. Here’s why I care about those two promises.',
    'Two promises, one problem',
  ],
  [
    'Say I offer you a price. You try every little adjustment you can make and can’t find a better one. How sure are you that I’m giving you the best deal anywhere?',
    'Can a local test settle the whole question?',
    1.5,
  ],
])
await replaceLesson('convexity', {
  title: 'The price of averaging',
  objective:
    'Tell the difference between averaging the bills and averaging the settings. Use it to recognize a convex problem.',
  sections: [costs, shots, why, sets],
  check: {
    question:
      'A supplier offers a volume discount. Orders of 1, 2 and 3 litres cost $5, $9 and $11. Every quantity from 1 to 3 is allowed. Could this price function be convex?',
    hint: 'Compare two litres every day with alternating one and three litres.',
    answer:
      'No. The average bill at the two ends is ($5 + $11) / 2 = $8. Buying the average quantity costs $9. A single point above the chord is enough to break convexity, even though all intermediate quantities are allowed.',
  },
})
const file = 'examples/convex-optimization.json'
const course = Course.parse(await json(file))
course.brief.minutes = 4
await save(file, course)
