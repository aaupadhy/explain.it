import { scene, replaceLesson } from './film.ts'
import type { MotionScript } from '../../shared/schema.ts'

const formulas: MotionScript['formulas'] = {
  f: ['f(x)=(x-3)^2', 'mint'],
  fee: ['\\lambda(x-2)', 'gold'],
  l: ['L(x,\\lambda)=(x-3)^2+\\lambda(x-2)', 'gold'],
  g: ['g(\\lambda)=\\min_{x\\,\\geq\\,0} L(x,\\lambda)', 'gold'],
  cmp: ['g(\\lambda)\\leq L(x,\\lambda)\\leq f(x)', 'ink'],
  ok: ['0\\leq x\\leq2', 'blue'],
  slope: ['2(x-3)+\\lambda', 'gold'],
  min: ['x^*=\\max(0,3-\\lambda/2)', 'gold'],
  expand: ['x^2-4x+5', 'gold'],
  match: ['L(x,2)=(x-2)^2+1', 'gold'],
  left: ['g(2)=1', 'gold'],
  right: ['f(2)=1', 'mint'],
  bound: ['g(\\lambda)\\leq p^*\\leq f(2)', 'ink'],
  capacity: ['V(c)=(3-c)^2,\\quad 0\\leq c\\leq3', 'mint'],
  value: ["V'(2)=-2", 'gold'],
  est: ['1-(1-h)^2=2h-h^2', 'ink'],
  slack: ['\\lambda\\,(c-x)=0', 'ink'],
}
const sections = [
  await scene('lower-bound', 'Sell me your unused capacity', 'duality', formulas, 0, [
    [
      'What’s an extra litre of capacity worth? Our machine still has a two litre limit. Let’s try a deal on paper. I’ll let you go over the limit if you pay a dollar for each extra litre.',
      'Would you take this deal?',
    ],
    [
      'And just to be fair, if you make less than two, I’ll buy back whatever capacity you didn’t use. Same price. Make one and a half and I owe you fifty cents.',
      'The deal cuts both ways',
    ],
    [
      'Run the machine at two and a half. The usual bill is a quarter. Pay me fifty cents for the extra half litre. You walk away paying seventy five cents in all.',
      'A cheaper bill',
    ],
    [
      'Now I take away my offer. We’re back to the hard limit. You may be wondering what good that seventy five cents does us. We can’t even use the setting that gave it to us.',
      'A forbidden setting',
    ],
    [
      'Here’s the funny part. Give me any setting that’s legal on the original machine. Would taking my deal ever make that setting more expensive?',
      'Can the deal hurt a legal plan?',
      2.8,
    ],
    [
      'It couldn’t. You get a refund or you break even. Here’s the trick. On paper, lift the two litre limit and try every nonnegative setting. Call the lowest bill under this deal g. It can’t exceed the deal bill at any legal setting. And we just saw that bill can’t exceed the original one. So g is a floor under every legal bill.',
      'A floor for the old problem',
    ],
    [
      'That word cheapest matters. Trying a single setting doesn’t establish a floor. Let’s actually find the lowest point on the gold curve.',
      'Earn the lower bound',
    ],
  ]),
  await scene('choose-price', 'Move the floor', 'duality', formulas, 7, [
    [
      'I’ll write the price per litre as lambda. The new bill is the old one plus lambda times the amount over the limit. When the amount is negative, that’s our refund. This new bill is called the Lagrangian.',
      'Name the new bill',
    ],
    [
      'Take the derivative with respect to the setting. The extra term just adds lambda to the slope. So at a price of one, the slope is zero right here, at two and a half. The curve is convex. That settles it.',
      'The cheapest deal at one dollar',
    ],
    [
      'The least we could pay under the deal was seventy five cents. Call that lower bound g of one. And we know a legal plan that costs one dollar. We’ve trapped the answer in a twenty five cent gap.',
      'Trap the answer',
    ],
    [
      'But who said I had to charge a dollar? Any nonnegative price gives a refund on the legal side. Every one of these gold curves offers a lower bound. Which price gives the highest floor?',
      'Choose the price',
      2.4,
    ],
    [
      'Look at the pin. The gold curve always passes through the one dollar bill at two litres. I want its lowest point to be right at that pin. What price makes its slope there zero?',
      'A price that flattens the curve',
      2.7,
    ],
    [
      'Two dollars per litre. The original slope is minus two. The deal adds two. Those cancel, and the gold curve bottoms out at exactly one dollar.',
      'Close the gap',
    ],
    [
      'Here’s a proof you can check. At two litres the original bill is one dollar. Now set the price to two. Expand the deal bill and collect terms. You get x squared minus four x plus five. Four of that five completes a square. So we have the square of x minus two, plus one. A square can’t be negative. Our floor is exactly one dollar.',
      'A tiny certificate',
    ],
    [
      'Choosing the best setting is the original problem. Choosing the price that makes the strongest lower bound is its dual. In our case the bounds met. This happens for a whole class of convex problems, under the right conditions. Here we can check it just by expanding a square.',
      'Two optimization problems',
    ],
  ]),
  await scene('sensitivity', 'Would you pay twenty cents?', 'duality', formulas, 15, [
    [
      'Now I really can move the stop. I’ll give you another tenth of a litre of capacity. Our special price was two dollars per litre. So should you pay me twenty cents for the upgrade?',
      'Make an offer',
      2.8,
    ],
    [
      'Try the new setting. Two point one litres. We miss the target by nine tenths, so the new bill is eighty one cents. You only saved nineteen. Pay me twenty and you’d be a penny worse off.',
      'Where did the cent go?',
    ],
    [
      'Think back to our first tiny step. The straight line predicts the saving, and the curve peels away from it. Call the extra capacity h. That missing penny is h squared.',
      'The price is a rate',
    ],
    [
      'So the price tells us what the next sliver of capacity is worth. The smaller the sliver, the better the estimate. At a cap of two, our best bill is dropping at two dollars per extra litre.',
      'A marginal value',
    ],
    [
      'Slide the cap past three. Would you pay me anything now? You’re already making exactly what you want. Extra capacity goes unused, and the right price drops to zero.',
      'A limit that no longer binds',
      1.3,
    ],
    [
      'Call the capacity c. In this example, whenever there’s space to spare, the price is zero. Whenever the price is positive, we’ve used all the space. The price times the unused capacity is always zero at our solution. This is called complementary slackness. Let’s test it with two machines.',
      'A clue for the next problem',
    ],
  ]),
]
await replaceLesson('duality', {
  sections,
  check: {
    question:
      'Raise the original cap to 2.5 litres. Find a price that gives an exact lower bound. Would you pay twelve cents to move it to 2.6?',
    hint: 'Pin the new bill at the new cap. What slope must the price cancel there?',
    answer:
      'At 2.5 litres the slope is −1, so charge $1 per litre. The new bill is (x − 2.5)² + 0.25. Its minimum matches the feasible bill of $0.25. At 2.6 the bill falls to $0.16, a saving of nine cents. The twelve-cent upgrade costs more than it saves.',
  },
})
