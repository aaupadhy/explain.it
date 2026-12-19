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

## Before the first frame

Treat the learner’s goal as a test. “I want to understand gears” can become “If the small gear makes six turns, can I predict how far the larger gear turns and explain why?” A good answer names the invariant. A tooth entering a gap advances the second wheel by exactly one tooth spacing. A ratio alone leaves that inference to the viewer.

In the studio, edit the course outline before writing. With review enabled, the regular writer plans a lesson’s question, assumed knowledge, experiment, reasoning and transfer case. The directed path develops three candidate approaches, compares two spoken takes, then stages the winner. In both paths a fresh model context gets the transcript and learner background without the answer key. A separate judge compares the resulting explanation and prediction with the goal. A blocking finding gets a bounded rewrite and another check. A repeated failure stops the draft. Reviewed local edits face the same test with the surrounding transcript and a focus on the changed lines.

The CLI uses review by default for `write`. Choose `--direct` for the full visual production path, `--fast` to skip the additional checks or `--review` to check `revise`. For work by your current agent, follow the [plan and cold read](../skills/explain-it/SKILL.md#make-a-first-lesson). An author who already knows the intended answer can easily supply a missing step without noticing.

## Generate and check a course

```sh
node bin/explain-it.mjs teach brief.json new-course \
  --provider claude --review-provider codex --quality hd --packet --json
```

Give the teacher [a brief](../examples/brief.json) with your background, goal, preferred depth, number of lessons and approximate duration. Choose a fresh folder. The example uses two connected logins. Omit `--review-provider` to use the teacher in a separate context. Optional `--model` and `--review-model` select model versions. This command uses the accounts' allowances. Speech defaults to local Kokoro. Cloud voices require `--accept-voice-charge --max-characters N` and a configured account. No images or video are purchased by this command.

### Default workflow

1. **Plan the explanation.** One call sets the shared example, notation and the inference each film will teach. You can inspect it in `plan.json`.
2. **Write speech and pictures together.** Each spoken cue has its own visible state. The writer must spell out numbers and identifiers as they should sound. The picture can still use compact numerals and symbols. This avoids leaving pronunciation up to the voice engine. For a continuous construction the writer can supply one sandboxed motion program per section, with a short `shot` name on each animated cue. The compiler gives successive cues the ranges [0,1), [1,2) and so on. The same coordinate system can carry a derivation through multiple lines, with changes timed to words in the narration. The program runs on sampled frames before speech synthesis. Tables, charts, flows, equations and plots remain available for simpler comparisons. `lesson-01-draft.json` records that first version. Up to three lessons are written at once.
3. **Check the example once.** An editor works through the example and practice answer, comparing each line to the simultaneous visual instructions. It tries to disprove claims of necessity, checks directions and asks which objects should stay fixed. For continuous animations, it also gets layout warnings and visible labels sampled early in each cue and at quarter intervals. If a motion edit makes labels overlap in a previously clear cue, the editor gets the collision details within its existing retry budget. An unresolved collision is flagged for inspection. This can reveal a number that breaks the equation halfway through a move. Timing is approximate until the voice is recorded. It can replace a cue, fix the practice problem or patch a shared animation in one pass. A motion edit must quote a unique source fragment in the target section. The revised drawing goes through the same sandbox and sampled preflight checks as the draft. See `lesson-01-critique.json` and `lesson-01-script.json`. A missing review or unresolved error stays visible. A single film takes three model requests and a three-film series takes seven before any retries for invalid output or new layout collisions.
4. **Save each film.** Pictures render to the measured narration. Each finished MP4, poster, transcript and caption file lands in the chosen folder immediately. Local speech begins as soon as a lesson is ready. For a cloud voice, the harness checks the whole revised script against the approved character allowance before recording anything. Once the whole series finishes, open `index.html` or `playlist.m3u`. The studio adds a single edition with all the lessons in order. A failed run leaves completed films available. Retry in a fresh output folder with the same library and settings to reuse valid checkpoints. Local word alignment retries a failed inference once using the same recording.
5. **Test the actual movies.** Hand a fresh reviewer just the MP4s and the learner's starting point. Ask them to reconstruct the method with timestamps, identify any mismatched audio and pictures and try a new problem before seeing its solution. `--packet` adds evidence files for each film. Check any disputed moment against the movie itself.

Read `manifest.json` for hashes, provider choices, edits and review limits. The default run reports `limited-review` after a clean script check or `needs-review` for open issues. Its `review.html` links to the critics' findings. Neither a clean layout check nor a matching caption track proves a learner can follow the film.

### Directed production and screening

Use `--direct` to request auditions, custom art direction, unseen tests and a post-render comparison. This path can take over an hour and can stop at an unresolved teaching gap. Explicit `--calibrate`, `--review`, `--manim`, `--no-custom` or a direction instruction also select this workflow. The following details apply to this longer mode.

```sh
node bin/explain-it.mjs teach brief.json directed-course \
  --provider claude --model claude-opus-5-5 \
  --direct --quality full --calibrate --packet --json
```

Use [a brief](../examples/brief.json) with the learner’s goal, background, desired depth, lesson count and minutes per lesson. Duration is a target. Choose a connected provider and a new folder. The example uses fresh calls to the same model for review. To use a second connected model, add `--review-provider` and `--review-model` with its provider and model name. The manifest records that choice. Allow for a long run. A multi-lesson course can take over an hour and make dozens of calls. The reviewer and teacher receive the relevant course material, including sampled frames if vision is enabled.

- **Plan.** Read `outline.json` and `plan.json`. The second spells out the experiment, missing inference, technical assumptions and application for each lesson. A separate call sets aside two new problems per lesson before scripting. The author, animator and repair calls never see those test items.
- **Write.** The writer tries two explanations. If one fails validation, the other still gets an independent editorial reading and the report flags the missing comparison. If both miss the pacing range, an editor can shorten or expand individual paragraphs of the closest well-formed draft. That draft must pass the original limits and an independent review. With no valid script the job stops. A listener then reconstructs what they heard. Each `lesson-01-reading-1.json` and subsequent reading preserves the exact pre-render speech, learner reconstruction and cited gaps. These records survive in the working folder even when a later check blocks the job. The listener receives the learner background and up to 48,000 characters of actual earlier speech. Section titles, teacher notes and exercise solutions stay hidden. The judge identifies where the gap starts and any other lines that must change with it. The editor can revise those lines and their staging. It can change the exercise only if the judge flagged it. A fresh listener hears the entire revised script. A newly discovered gap gets its own chance to be fixed, with at most two attempts per passage and four repair rounds per lesson. An unresolved essential gap stops the run before rendering.
- **Screen.** The reviewer tries the on-screen practice problem before seeing its solution. A vision reviewer compares six decoded frames per cue against the timed words. For a separate check of the soundtrack, [configure local speech recognition](speech.md#check-the-finished-recording). A matching caption track alone says nothing about pronunciation.
- **Repair.** One automatic revision per flagged lesson can patch the animation program, narration, pause or exercise. Locked footage and recordings are protected. The harness renders and screens the new cut, then compares the alternatives in both orders before adopting a change. If it cannot verify an improvement, the original findings stay open. The next lesson is reviewed against the version actually selected.
- **Test the result.** Read `unseen-test.json` and `unseen-results.json` after delivery. Fresh model calls try the same multiple-choice problems before and after seeing the script. Answers cite exact lines. For each newly correct answer, another reading removes just the lines that answer cited. A judge with no answer key checks whether the method is supported and whether the problem was already worked through in the lecture or its practice. The examiner gets the objective and reasoning steps. It does not see the planned exercise. A correct pretest, or an answer that survives removal, offers little evidence of what the script taught. A disputed key deserves inspection. The report flags lessons without a single supported result on a new case. One model trial cannot establish human learning. For long courses, earlier context is limited to 48,000 characters of whole spoken cues spread across previous lessons. The manifest records which earlier lessons were shortened.

Open `index.html` to play the films and `review.html` to see the reviewer’s reasoning, any unresolved moments linked to the video, and what the practice tests established. `manifest.json` records the course ID, actual model settings, video and source hashes, coverage, decisions and open findings. Inspect `lesson-01-review.json` and equivalent files for other lessons. The `--packet` option additionally exports each lesson’s blind reading, exercise and frame panels for another agent. The working folder ends in `.partial-…` until the run completes. A stopped job leaves evidence there. Run again with the same brief in a new destination to reuse available checkpoints. Check any billable provider usage before retrying.

`--calibrate` runs the [reviewer controls](#calibrate-a-reviewer) first. Otherwise the manifest uses a saved matching result or reports no calibration. Use a vision-capable reviewer to check images. Local Kokoro speech is the default. For cloud speech, select a voice provider and explicitly supply `--accept-voice-charge --max-characters N`. This single character allowance covers the initial reading and any automatic revision in this run. For image or video generation, use the separately quoted [production workflow](models.md#who-makes-each-shot).

Read the status before sharing a course. `needs-review` means an open issue, a failed reviewer control or insufficient evidence on a new problem. `text-only` means the reviewer could not inspect all the pictures. `limited-review` means the writer and reviewer used the same model, calibration or a soundtrack check was missing, or earlier material was shortened. `screened` means the automated checks finished without those limitations. None of these states measures a human learner's understanding. The manifest's `reviewLimits` lists every applicable limitation, even when another issue takes priority.

When editing an existing course, a saved review travels with a lesson only while its movie, learner, practice, preceding lessons and next objective still match. Restoring a version restores the reviews recorded on that version. A missing review means you should screen the delivered movie. For an agent working without a provider, use the evidence packet below.

## Review with your own agent

One agent can run this sequence without a provider key. Start a fresh conversation for the student and give it only the output of the first `cold-read`. A second reader should try to disprove the explanation from the student's account. Save their replies in `student.json` and `editor.json`. Both prompts describe the JSON to return.

```sh
node bin/explain-it.mjs lesson-plan brief.json
node bin/explain-it.mjs lesson-plan brief.json plan.json --reply design.json
node bin/explain-it.mjs prompt brief.json --plan plan.json
node bin/explain-it.mjs assemble brief.json course.json --plan plan.json --reply script.json
node bin/explain-it.mjs cold-read course.json --lesson l1
node bin/explain-it.mjs cold-read course.json --lesson l1 --plan plan.json --reply student.json
node bin/explain-it.mjs cold-read course.json --lesson l1 --plan plan.json --reply student.json --verdict editor.json
```

Repeat the last three commands for each lesson. Use the final staged course. For each inference, the editor must quote the exact spoken line that teaches it. The editor also attempts the practice problem without its answer. A missing step returns `needs-revision` and exit code 2. Repair the lesson, then get a new reading and verdict. Use the same `EXPLAIN_HOME` throughout.

```sh
node bin/explain-it.mjs check course.json --plan plan.json
node bin/explain-it.mjs render course.json --plan plan.json --quality draft
```

With `--plan`, both commands require a recorded acceptance for every current lesson before synthesis. Changing a lesson invalidates its previous acceptance. The harness verifies the input version, cue numbers, and quotations. The host supplies the judgment and must tell the learner who reviewed it. Bare `render` remains available for existing courses and unreviewed experiments. This review addresses the script. Check the resulting pictures and audio separately.

## Calibrate a reviewer

Select the reviewer in Studio settings. It can be the teacher in a fresh context or a different provider and model. With permission to use the model, run the settings check or use a new output path and a supported model ID.

```sh
node bin/explain-it.mjs calibrate .local/check.json --provider codex --model MODEL_ID
```

Eight transcript examples test missing reasoning, prerequisites for two audiences, whether the demonstration answers the question asked, and whether an explanation uses the same reference point as the preceding lesson. Two pictured readings test whether the same reviewer catches a mismatch without reporting one on the matching dial. A separate call sees just the reviewer’s notes, classifies each diagnosis, and quotes the words that support it. Flagging an unrelated issue fails the probe. Inspect those quotes, since the same model makes this judgment. A run uses up to 17 text requests and, with vision enabled, one image request. Validation retries may increase usage. The CLI exits with status 2 for a failed check. Use `--no-images` for text-only models. A skipped picture check gives no evidence about vision.

Look at the missed cases and false alarms. Try a different reviewer if needed. Results are saved locally by resolved model, provider, vision setting and protocol. A compatible endpoint also contributes to the cache key. Pin a Codex model ID to retain its result. The checks use small synthetic inputs. They do not establish factual accuracy, guarantee quality, or silently substitute another model. On connected writes, `--review-provider NAME --review-model ID` chooses the independent reviewer. `--review-text-only` disables images for it.

## Inspect a film as a skeptical learner

Check the last frame of a pause as carefully as the middle of a sentence. An early version of the renderer let the next cue start during a prediction pause. A scanner example showed the answer, 9%, then returned to the unanswered question. A cue now owns its entire pause. The local progress `p` reaches 1 while the story clock `t` stays inside the current range until the next cue begins.

The renderer checks the timed caption text against the authored lines. Markdown transcripts include section headings, timestamps and spoken lines. Exercises and teaching notes stay separate. A matching transcript can still accompany a wrong diagram, a rushed leap or a mispronounced word.

To inspect a saved lesson with your own agent, run this inside the checkout after starting the studio. Pick a new folder each time.

```sh
node bin/explain-it.mjs screen gears .local/gears-check --lesson gears --packet
```

Give the fresh reader just `1-listener.txt`. Ask them to attempt `1b-practice.txt` without the key and cite where they learned the method. After their teach-back and answer, open `2-evidence.json` with the cue panels. Six stills per cue include the start, intermediate states and final hold. The samples come from the actual MP4. Use the word timing when available. Spot-check the motion between samples at normal speed. A local [Whisper pass](speech.md#check-the-finished-recording) can supply independent evidence from the soundtrack.

With an approved model, use `screen ID report.json --lesson LESSON --provider codex` or opt into review when rendering. A vision review uses three text requests and one image request per group of up to six cues, before retries. Enabling local speech recognition adds a separate text request per screened lesson. Each group sees the end of the previous one. A text-only reviewer sees no stills. Review can run on every changed lesson with `render course.json --screen --provider codex`. Additional calls may cost money. If the reviewer fails or you cancel before publishing, the active edition stays in place. A finished film with unresolved suggestions is marked **Needs review**. Open the review in the player to inspect and revise it.

- At what second did the argument first require a fact the learner didn't have?
- Pause before the reveal. What will change? What stays fixed? If the diagram is doing work, the answer should be more precise after seeing it.
- Listen without the picture. Does the narrator sound like a person reasoning with you? Can you remove a sentence without losing a premise, example or moment to think?
- Watch without audio at phone width. Are the decisive mark, label, units and direction visible? Do two different objects look like the same object after a cut?
- Try a new case. If the learner can repeat the line but cannot predict the result, repair the inference. Start with the smallest range that fixes it and watch the join back into the original lesson.

These are production checks. No controlled learner study has been run. The reference films went through hands-on review, and an independent model can also miss a mistake.
