import { scene, replaceLesson } from './film.ts'
import type { MotionScript } from '../../shared/schema.ts'

const prices: MotionScript['formulas'] = {
  x: ['x', 'coral'],
  y: ['y', 'blue'],
  z: ['z', 'mint'],
  floor: ['f(z)\\ge 10', 'mint'],
  ceiling: ['f(z)\\le 9.60', 'gold'],
  gap: ['10-4t', 'gold'],
  positive: ['t>0', 'ink'],
}
const segments = [
  await scene('local', 'Two curves you can’t tell apart', 'spotlight', prices, 0, [
    [
      'I’m going to hide most of a graph from you. You can see the cost of your plan, ten dollars, and you can try any change you like inside this little strip.',
      'How much can you learn inside the strip?',
    ],
    [
      'Try a little to the left. Now to the right. Here the price goes up either way. But all I need you to remember is this. Inside the strip you can’t beat ten. Ties are fine. Would you take the deal?',
      'Is ten the best price?',
      2.1,
    ],
    [
      'Well, if I finish drawing the graph like this, you should. You’ve found the best price there is.',
      'One possible world',
    ],
    [
      'But I could just as well finish it like this. Same little dip, same prices everywhere you were allowed to look. And over here, I can offer you the very same job for six dollars.',
      'Same measurements, different answer',
      0.8,
    ],
    [
      'So when somebody tells me, “I checked every nearby plan,” that’s what a local minimum means. I’d still like to know what’s hiding outside the strip.',
      'What a local minimum tells you',
    ],
    [
      'Suppose I claim this cost is convex. Test my claim. Stretch a string from ten dollars to six. A convex graph can touch that string, but it can’t rise above it.',
      'What does convexity rule out?',
    ],
    [
      'You can spot my cheat right away. This hill sticks up through the string. A convex graph has to fit underneath it.',
      'The hill breaks the promise',
    ],
    [
      'But hold on. All we’ve done is catch one bad drawing. Maybe I can sneak down to six some other way. Let me erase the entire curve and keep just those two prices.',
      'Can any curve fit?',
      1.2,
    ],
  ]),
  await scene('proof-step', 'Try to place the missing dot', 'spotlight', prices, 8, [
    [
      'Here’s what I love about this picture. A straight line can’t save all of its downhill travel for the end. The instant it leaves ten, it’s already below ten.',
      'A straight line can’t wait to descend',
    ],
    [
      'In this drawing, your strip reaches a fifth of the way across. I’ll stop halfway to that edge. That’s a tenth of the trip. How much of the four dollar discount has the string given me?',
      'What happens a tenth of the way across?',
      2.5,
    ],
    [
      'Forty cents. So the string is at nine dollars and sixty cents. What we don’t know is the actual price. I want you to try to put a dot where it could go.',
      'The string gives a ceiling',
      1.6,
    ],
    [
      'If I put it down here, under the string, I’ve broken your local test. You checked this whole strip. The dot has to be at least as high as ten.',
      'The local test gives a floor',
    ],
    [
      'All right, move it up to ten. Now it’s poking through the string. There’s literally nowhere to put it.',
      'There is nowhere to put the dot',
      1.2,
    ],
    [
      'Now, if you’re thinking, “Wait. Who said I could look a tenth of the way over?” That’s exactly the question. Let’s make your strip ten times narrower.',
      'What if the strip is smaller?',
    ],
    [
      'I’ll go one hundredth of the way. Let’s magnify both directions by ten so we can see the gap. This time it’s just four cents. But the price still has to be at least ten and at most nine ninety-six.',
      'A smaller discount is still a discount',
    ],
    [
      'Make the strip as narrow as you like. I’ll pick a positive fraction, t, small enough to land inside. The discount is four times t. It can be too small to see, but it can’t be zero.',
      'Any positive fraction works',
      0.9,
    ],
  ]),
  await scene(
    'segment',
    'The assumption hiding in the picture',
    'segment',
    {
      x: ['x', 'coral'],
      y: ['y', 'blue'],
      z: ['z', 'mint'],
      mix: ['z=(1-t)x+ty', 'mint'],
      xdef: ['f(x)', 'coral'],
      ydef: ['f(y)', 'blue'],
      zdef: ['f(z)', 'mint'],
      le: ['\\le', 'ink'],
      lt: ['<', 'gold'],
      ch: ['(1-t)f(x)+t f(y)', 'gold'],
      same: ['f(x)', 'coral'],
      short: ['f(x)-t\\big(f(x)-f(y)\\big)', 'gold'],
      rival: ['f(y)< f(x)', 'ink'],
      tiny: ['0<t<\\min\\!\\left(1,\\frac{r}{\\lVert y-x\\rVert}\\right)', 'gold'],
      along: ['\\lVert z-x\\rVert=t\\lVert y-x\\rVert', 'soft'],
    },
    0,
    [
      [
        'We did quietly assume one thing. I kept offering you a fraction of a trip. What if you have to book all the work with one supplier, or all of it with the other?',
        'Can you actually take that step?',
      ],
      [
        'Then this spot in between isn’t a plan you can buy. I can charge you ten, my rival can charge six, and there’s no nearby deal to expose me.',
        'A gap in the choices',
      ],
      [
        'Let’s see what splitting an order really means. Forget prices for a moment. Each dot now gives the hours on two machines. Either schedule fills the whole order. One takes two hours and one hour. The other takes eight and three. If we do half the job each way, we need half of each schedule. Add those halves and we get five hours and two.',
        'Mix both coordinates together',
      ],
      [
        'That midpoint is a real option if you can scale those schedules freely. When every pair of allowed plans comes with the whole segment between them, the set is convex. That’s the promise that our little step exists.',
        'The first promise is about choices',
      ],
      [
        'Call your plan x, the cheaper plan y, and our mix z. Choose t between zero and one to stay on the segment. The distance from x to z is t times the distance to y. To stay inside the local radius r, also take t smaller than r divided by that distance.',
        'A short enough step',
      ],
      [
        'Here are the two pictures together. A plan on the left, a price on the right. Start with your local test. The price at x can’t exceed the price at z. That was our ten dollar floor.',
        'Start with the local test',
      ],
      [
        'Now use the second promise, the one about prices. The cost at z can’t exceed the height of the string. And the string averages the two prices using exactly the fraction we walked. That was our nine sixty ceiling.',
        'The second promise is about cost',
      ],
      [
        'So how much do we save? Take the difference between the two prices, multiply by t, and subtract that discount from the starting price. That’s our forty cents, written for any pair of prices.',
        'Read off the discount',
      ],
      [
        'The discount is positive. So read this from one end to the other. Your starting price is strictly less than itself.',
        'The contradiction',
        1.3,
      ],
      [
        'The only thing I made up was the cheaper rival. It can’t exist. On a convex set with a convex cost, every local minimum is global. And we never had to take a derivative.',
        'A local minimum is global',
      ],
      [
        'Here’s something to try. Suppose two different plans tie for the best price. Stretch your string between them. Could the curve dip below it? Could it rise above it?',
        'What if the two best prices tie?',
        3,
      ],
      [
        'It can’t dip. You’d have found a better price. And it can’t rise. You’d break convexity. So every plan along that entire segment ties for the best price. A whole line of answers, all certified by the same string.',
        'Every point in between is also optimal',
      ],
    ],
  ),
]
await replaceLesson('proof', {
  title: 'Where could the dot go?',
  objective: 'Discover why a local minimum on a convex problem rules out every cheaper alternative.',
  sections: segments,
  check: {
    question:
      'A strictly convex cost lies strictly below any chord between distinct inputs. Can two different allowed plans both minimize it on a convex set?',
    hint: 'What would the midpoint cost if the endpoint costs tied for the minimum?',
    answer:
      'No. The midpoint is allowed by convexity of the feasible set. Its cost would be strictly less than the average of the two equal minimum costs. That contradicts minimality. Strict convexity guarantees at most one minimizer, but does not by itself guarantee existence.',
  },
})
