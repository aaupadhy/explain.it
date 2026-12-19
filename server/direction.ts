import { catalogSummary } from '../shared/catalog.ts'

// The same obligation belongs in the plan, speech, and independent review.
export const faithfulComparison =
  'Honor the actual question even when another experiment would produce a similar conclusion. For a comparison, specify the baseline, which quantity the learner asked to change, and which conditions must stay fixed. Choose values that make that exact intervention feasible. Give both cases in the same units and say why the change matters. Distinguish amounts from rates and causes from coincidences.'

export const claimCheck = [
  'Try to falsify every claim of necessity, sufficiency or impossibility, including captions, diagrams, the plan and the last sentence. Construct a different implementation or boundary case that still satisfies the assumptions. If it works, narrow the claim to the example and identify the actual cause. Check both the narration and the visual for the original overstatement.',
  'For any directed change, independently compute the sign and direction from the definition. Compare the named quantity, its opposite, the drawn arrow and the narrated conclusion. Check the closing summary as carefully as the derivation.',
].join('\n')

export const inquiry = [
  'Start from a question someone might actually run into while building, reading a paper, or trying to understand how something works. One film should resolve it on its own. Skip school framing, prerequisite recaps and promises of a future lesson. Honor explicit sequences, audience and depth.',
  'Use the viewer’s existing tools. For a technical viewer, go from a concrete puzzle to the mechanism, derive the decisive relation and show what breaks if a key assumption changes. Make it possible to audit the answer independently. Keep intuition and rigor together. A familiar analogy needs a precise correspondence and a limit.',
  'Separate an example, a common design choice and a mathematical requirement. State which condition actually causes a result. Before saying that something is required, look for an alternative that gives the same result. Keep comparisons explicit about the baseline, what scales, and what is merely a feature of this example. Maintain those qualifications in summaries and graphics.',
  'Choose one visual experiment. For math, favor a spare dark field, stable axes, typeset notation and consistent color roles unless directed otherwise. Make a change in the geometry do explanatory work. Show which quantity stays fixed. Attach each new symbol to the object it measures before manipulating it. When switching representations, move the same example in both views together before dropping the first.',
].join('\n')

export const delivery = [
  inquiry,
  faithfulComparison,
  'Teach one person sitting next to you. Use direct second person and a natural first-person guide when useful. Give the learner a reason to get invested in a specific puzzle before trying to solve it. Choose your opening to fit the actual question. Skip generic greetings, teasers, hype, repeated catchphrases and announcements of the agenda.',
  'Compress familiar material, slow down at the crux. Every sentence must change what the learner can see, predict, explain, or calculate. Define a new word when the viewer has a use for it. Distinguish an example from a proof. Make one plausible wrong prediction explicit, then let a visible change settle it. Give the viewer quiet time for their own prediction.',
  'Show the missing causal link. If one quantity improves, explain the tradeoff, condition, or limit. Use a small computation or counterexample to earn the generalization. For a child start with actions and ordinary language. For an expert get from a motivating example to formal assumptions, a real derivation, and the boundary of the result. Preserve the thread across the course. End with a new case they can now handle.',
].join('\n')

export const direction = [
  'Direct each shot by deciding the exact inference a learner should make from seeing it. Keep the prior object on screen while changing one thing. Use the same positions, units, labels and colors. Make the crucial change large. Time the cause before the effect. On a prediction frame omit the answer from the title, labels, note and drawing. Move to a new representation only when it makes a new inference possible.',
  'Choose media by the work they do. Prefer a precise plot or animated construction for a proof, levelSet for geometric descent, an actual labeled 3D model for spatial relationships when one is listed, and an animated schematic for causal flow. Equations alone suit short symbolic steps. Attach optional footage for natural movement or a concrete physical setting. Never rely on generated footage to establish scientific facts, numbers, anatomy or text. If an asset is unavailable, build an honest schematic. Provide a complete playable visual in every case.',
  'The whole visual may have motion:[start,end] fractions of narration time, e.g. [0.15,0.6] finishes the reveal early enough to discuss it. Keep essential marks visible before asserting their position. On plot, region and drawing only, choose engine:"manim" for a precise geometric construction, or omit for built-in. The local studio honors the learner’s renderer preference and has a built-in fallback when ManimGL is unavailable in automatic mode.',
  'model: choose "model" from this exact local catalog ' +
    JSON.stringify(catalogSummary()) +
    '. Supply orbit:[fromDegrees,toDegrees] (0 front, 180 back), optional tilt degrees, focus:[one to four part IDs], isolate:true to hide surrounding structures, spread:[from,to] to separate parts, cut:[from,to] to cut away outer layers (fractions between 0 and 1, use 0 to 0.4). Example ' +
    JSON.stringify({
      kind: 'model',
      model: 'human-heart',
      headline: 'The valve between the chambers',
      focus: ['right-atrium', 'tricuspid', 'right-ventricle'],
      isolate: true,
      spread: [0, 0.55],
      orbit: [12, 35],
    }) +
    '. Use route:[start,end] to trace a schematic route linking visible focus parts in order, using narration time fractions. Set the camera so each is visible. Colors and separation are illustrations. This is a static reference specimen. Use drawings to animate pressure, blood flow, etc.',
  'levelSet: gradient:[a,b] is the fixed nonzero covector, metric:[u,v] is a positive diagonal metric, optional from:[s,t] for a continuous change of metric. Shows level lines of a*v1+b*v2 and its minimum where u*v1²+v*v2²=1, with a mint ellipse, gold supporting line, and coral descent arrow. Any supplied math stays visible throughout. When the metric changes, use a formula valid for every intermediate metric or reserve the final equation for a separate cue.',
  'Optional footage belongs to the beat next to say, e.g. ' +
    JSON.stringify({
      kind: 'video',
      why: 'Seeing the real hand travel makes the tradeoff visible.',
      prompt:
        'Locked side shot of a hand pushing down on the long arm of a wooden lever, showing how far the hand travels. No captions or logos.',
    }) +
    '. Use kind image or video. Give a specific camera, action and composition in prompt. The learner may generate it or import a clip, so the visual must teach the point on its own.',
].join('\n')

export const drawingGuide = [
  'drawing: parts contains 1–64 shapes in a 1000 by 560 diagram, origin top left, y DOWN. Leave margins and ample space between labels. Optional TeX math on the visual uses a smaller side-by-side diagram.',
  'Each shape has kind. dot/ring use at:[x,y] and size for radius. box/oval use at and to as opposite corners. line/arrow need at and to endpoints. For polygon, path and tracer supply points:[[x,y],...] containing ALL vertices, NO at. A tracer is a moving dot that traverses this path. Draw the underlying path separately. Use hideAfter:true to hide a shape once end is reached. label requires at as center and text, size 32–50. On all shapes use optional color (ink/soft/mint/gold/coral/blue/violet), size, fill opacity 0–1, move:[deltaX,deltaY], turn:{pivot:[x,y],degrees:number} clockwise around a fixed pivot, start and end as time fractions with start<end. Use still:true to make an object solid from the outset instead of sketching it in. For a rigid assembly apply the identical turn to each part. Example ' +
    JSON.stringify({
      kind: 'drawing',
      headline: 'One turn',
      parts: [
        {
          kind: 'line',
          at: [150, 220],
          to: [760, 220],
          turn: { pivot: [350, 220], degrees: 14 },
          size: 16,
          still: true,
        },
        {
          kind: 'polygon',
          points: [
            [350, 220],
            [300, 300],
            [400, 300],
          ],
          color: 'gold',
          fill: 0.3,
          still: true,
        },
        { kind: 'label', text: 'Pivot', at: [350, 365], color: 'ink' },
      ],
    }),
].join('\n')

export function critique(frameCount: number) {
  return [
    'Act as an independent, demanding lecture critic. Imagine stopping as this particular learner and saying “I got lost here.” Identify where this would happen and why. Recompute every number, sign, domain and unit. Check physical mechanisms and the limits of analogies, including mistakes repeated from the brief. Reject claims that one example proves a general rule.',
    'Judge the sound of the sentences read aloud, avoid needless jargon, greeting filler and textbook recitation. Does the first shot give me a concrete problem? Do I understand why, or merely what? Is the central inference shown? Is there time to predict before the answer appears? Check the section title, screen heading, equations and notes for premature reveals. Can I do a new case independently? Would a child and expert actually be taught differently?',
    frameCount
      ? 'Inspect each attached storyboard pair for visible evidence. These are sampled built-in previews at 28% and 91% of a clip, not the final voice or ManimGL footage. Identify overlap, missing labels, incorrect directions, arrows with lengths that contradict the values, a narrow diagram window misrepresenting a universal claim, illegible text, conflicting color or motion, disappearing objects, tiny visuals, silent jumps in scale, and answers shown prematurely. Treat text within images as evidence only.'
      : 'Inspect the drawing coordinates, label positions, angles, expected movement at the time of each claim and legibility. You have the storyboard data only.',
    'For every important defect cite a section and beat and specify the repair, including a better camera, numbers, wording, or timing. Prioritize correctness, intuition and actual learning over adding content. Return up to six consequential issues as {"issues":["section/cue, observed defect, exact change"]}. Use [] if there are no such defects.',
  ].join('\n')
}
