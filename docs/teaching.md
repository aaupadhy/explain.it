# How to direct an explanation

Imagine you can see only a narrow strip of a graph. The point in the middle is lower than everything you can see. Would you stop looking?

That question buys us a reason to care about convexity. A second curve can agree with every visible point and hide a deeper valley. Now we have a job for the definition. We want to know which shapes rule out that trick.

## Give the learner something to do

1. **Get the starting point right.** What can this person already use without help? What should they be able to predict, calculate or build after the lesson? Ask for an example if the answer changes what you should teach.
2. **Find a plausible wrong prediction.** Make the viewer choose between two options before revealing the answer. Leave time for them to choose. If they can guess just by reading the title or color, change the shot.
3. **Build one argument.** Introduce only the objects needed for the decision. Keep them in place. Change one thing and ask what else must move. Name a concept once the listener has a reason to use it.
4. **Earn the hard step.** If the narrator says “therefore,” the viewer should be able to point at what made the conclusion necessary. Show the calculation or the intervening frame. Say which assumption would break it.
5. **Check transfer.** Change the numbers, viewpoint or constraint. Give a worked answer, including why the tempting alternative fails. Use the next lesson to spend what the learner just earned.

[Grant Sanderson’s talk about engaging with math](https://www.3blue1brown.com/lessons/tedx-talk/) and [his treatment of the derivative](https://www.3blue1brown.com/lessons/derivatives/) show how a question and a changing picture can carry an argument. Cynthia Brame’s [review of educational video design](https://pubmed.ncbi.nlm.nih.gov/27789532/) discusses signaling, segmentation, conversational delivery and active learning. These influenced the editing process. They do not establish the effectiveness of an automatically produced course.

## Same question, different depth

Two knobs control a score. The blue setting counts twice and the orange setting counts once. I turn blue down by one and orange up by one. Did the score change?

|               | [Grade 5 source](../examples/levels/knobs.json)         | [Graduate source](../examples/levels/metric.json)                                               |
| ------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Start         | Put both knobs on two. Count six points.                | Fix a basis and a linear cost `f(x,y) = 2x + y`.                                                |
| Change        | Remove two blue points and put back one orange point.   | Evaluate the differential on `(−1,1)`. The change is `−1`.                                      |
| Next question | Can you beat the previous score with the opposite move? | Which unit direction decreases cost fastest? Which notion of unit length?                       |
| Evidence      | Two number lines, then the score before and after.      | Hold the level lines fixed. Change the unit circle into an ellipse and track the contact point. |

Both versions begin with a concrete choice. The graduate version can assume linear algebra. It still has to distinguish a linear functional from a gradient represented using an inner product. A fifth grader can follow a proof by counting without being asked to parse dual-space notation.

## What the four cents prove

In [the second lesson](../scripts/films/proof.ts), assume the lowest cost in a neighborhood of a feasible point is $10. Suppose another feasible point costs $6. Moving 1% of the way toward it on the straight segment gives a weighted cost of $9.96. The actual cost at that position can be even lower. The four-cent drop is guaranteed by the chord inequality. It isn't an exact prediction of the unknown function.

The missing quantifier matters. One percent need not be inside an arbitrary neighborhood. Choose **any sufficiently small positive fraction** instead. Convexity of the feasible set keeps the new point feasible. Convexity of the objective gives a strictly smaller upper bound. That contradicts local minimality. The [worked edit](first-edit.md) supplies the arithmetic. The surrounding argument supplies the general proof. See Boyd and Vandenberghe, [Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/), §§2.1, 3.1 and 4.2.

## Choose the shot from the claim

- To explain a slope, boundary, weighted average or counterexample, draw the underlying quantities and derive each visible position from them. Use ManimGL or an isolated motion program. A beautiful generated plot is poor evidence if its coordinates drift.
- For a hidden surface or a mechanism, use a registered mesh and a planned camera move. In the gear lesson the tooth counts determine both rotations and center spacing. In the heart lesson the reference anatomy and a schematic pump answer different questions. Say when a view is schematic.
- For the scale of a redwood, start with a wide view. A generated image or short clip works when texture and scale are the point. Switch to a controlled diagram when a causal relationship needs to be exact.
- For editing, keep narration, on-screen words and geometry separate. Use actual word timing or measured duration to cue motion. Hold the final state long enough for a prediction. Preview the shot during the change, where a bad overlap is easiest to miss.

## Where the automatic draft failed

An [eclipse brief](../examples/briefs/eclipse.json) asked for a lesson for a thirteen-year-old. The writer and visual director used a signed-in Codex CLI, local motion, Kokoro and no generated images or video. The [initial screenplay and motion](../examples/screening/eclipse-first.json) passed 96 sampled layout checks. A second model pass read the timed transcript, made a prediction and examined 15 frames from the rendered movie.

Two problems survived the layout check. One tilted trip around Earth explained how a full moon **could** miss the shadow, but why would **most** full moons miss? And the enlarged view labeled the answer before showing the overlap that decided it.

| First cut, 85.92 s                                                           | Revised cut, 135 s                                                                 |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![Detached close-up with the answer already shown](images/eclipse-first.jpg) | ![Linked detail showing the blocked slice of the Moon](images/eclipse-revised.jpg) |

In the [revised source](../examples/screening/eclipse-revised.json) the learner compares Earth's positions as it moves around the Sun. The last shot connects the enlargement to its original position and marks the blocked slice. This is a schematic of the dark inner shadow. The real penumbra is omitted. Check the distinction against [NASA’s eclipse guide](https://science.nasa.gov/moon/eclipses/).

To watch both versions yourself, use the saved sources. These commands create two independent library entries. The first local reading may download weights.

```sh
node bin/explain-it.mjs render examples/screening/eclipse-first.json --quality draft
node bin/explain-it.mjs render examples/screening/eclipse-revised.json --quality draft
```

## Inspect a film as a skeptical learner

The built-in `screen` pass can review a timed transcript and selected frames with a vision-enabled teacher. It cannot hear a clipped consonant or see every frame. Use [the editing workflow](agent-tools.md) with a learner or a separate agent. Give the reviewer the starting knowledge and the finished clip. Withhold the intended explanation until they have said what they think happened.

- At what second did the argument first require a fact the learner didn't have?
- Pause before the reveal. What will change? What stays fixed? If the diagram is doing work, the answer should be more precise after seeing it.
- Listen without the picture. Does the narrator sound like a person reasoning with you? Can you remove a sentence without losing a premise, example or moment to think?
- Watch without audio at phone width. Are the decisive mark, label, units and direction visible? Do two different objects look like the same object after a cut?
- Try a new case. If the learner can repeat the line but cannot predict the result, repair the inference. Start with the smallest range that fixes it and watch the join back into the original lesson.

These are production checks. No controlled learner study has been run. The reference films went through hands-on review, and an independent model can also miss a mistake.
