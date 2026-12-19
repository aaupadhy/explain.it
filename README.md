# explain.it

**What if 3Blue1Brown made a video just for you?**

Ask the question you got stuck on while reading a paper, debugging an algorithm or following a hunch. Tell your coding agent which parts you already know. explain.it helps it make a narrated video that builds the intuition, works through the math and shows where the argument breaks.

Pause on the exact line that lost you. Ask _“Why is that a lower bound? Draw the tangent and let me see it.”_ Your agent can remake just that passage. The original cut stays in your local library.

[![A gold tangent beneath a convex loss curve, with the first-order bound derived beside it](docs/images/optimizer.jpg)](examples/preview/optimizer/l1.mp4)

**[When can your optimizer stop?](examples/preview/optimizer/l1.mp4) · 6 min 50 sec**

The gradient still points downhill. Why does the solver say it’s done? Follow one power allocation from a moving point to a proof of optimality. At 4:30, predict what happens if you take the entire suggested step.

[Editable source](examples/optimizer.json) · [The math behind it](https://proceedings.mlr.press/v28/jaggi13.pdf)

**Early preview.** We directed and revised the optimizer film with an agent. In our [three automatic trials](examples/trials/README.md), a correct spoken equation sometimes came with an impossible animation. Check the moving picture as carefully as the proof.

## Give your agent this link

```text
https://github.com/aaupadhy/explain.it
```

Use a coding agent with terminal access on your computer. Give it the link alone for a sample, or go straight to the question.

```text
Use https://github.com/aaupadhy/explain.it to make me a video.
My optimizer stopped with a nonzero gradient. How can I tell if it's done?
I know calculus and dot products. Animate a constrained example, derive
the bound, and show me what goes wrong without convexity.
```

**For agents** · [Start here → SKILL.md](SKILL.md). If the learner sent the repo to get started, open the local studio, return a working video link and ask what they want to learn. You can write the course yourself. No API key or separate account is required.

## One question or a whole series

Start with one video. For a longer investigation, ask for a playlist. Each part can build on the same example, with its own editable timeline. A few other starting points for engineers, researchers and curious people:

- _I know attention. Show me what changes in the memory traffic when FlashAttention tiles the computation. Derive the running softmax update._
- _Take me inside a differential. Keep one wheel still, trace the teeth in 3D and derive the relationship between the three shaft speeds._
- _I’ve pasted the proof. Animate the step between equations six and seven. Which assumption would I have to break to get a different result?_

## Generate from the terminal

The default `teach` command makes one shared plan, writes each lesson with its pictures and gives a second model call one chance to fix concrete mistakes. You can watch each MP4 as it finishes. If another lesson fails, the completed movies stay in your folder.

If you already have a signed-in coding CLI, start with a [short learner brief](examples/brief.json). Run the following from the checkout with Node 22.14 or newer and FFmpeg installed.

```sh
node bin/explain-it.mjs setup --install --json
node bin/explain-it.mjs teach examples/brief.json my-course --provider claude
```

Use `--provider codex` for a ChatGPT login. One video normally uses three model requests. Each additional video adds two. Invalid responses can trigger retries. These requests use the selected account’s allowance. Narration is local by default. The command never buys images or footage.

In your output folder, open `index.html` to watch. Each video has an optional problem for testing the argument on a new case. Read `review.html` for the script edits and outstanding issues. Each MP4 comes with captions and a transcript. **Check the movies before sharing.** Give a fresh agent the MP4s, then ask it to solve a new problem and cite what it saw and heard. `manifest.json` records the limits of the automated checks. See [the workflow](docs/teaching.md#generate-and-check-a-course) for review options.

## Try asking “Where did the four cents come from?”

In the bundled convex optimization series, a gold line in the second video drops by four cents. Pause there and ask why. The tutor sees the diagram and the exact line you heard. Ask it to put the arithmetic into the lesson. The new shot splits 400 cents into 100 equal groups, then returns to the proof. The original cut stays available.

![A question pinned to the four-cent gap in the proof, with the answer and a button to show it in the video](docs/images/pause.png)

[Reproduce the edit with no API keys](docs/first-edit.md) · [Connect an agent](docs/agent-tools.md) · [How lessons are made](docs/teaching.md) · [Making the launch film](scripts/launch/README.md)

## Run it yourself

With Git, **Node.js 22.14+** and npm, run

```sh
git clone --depth 1 https://github.com/aaupadhy/explain.it.git
cd explain.it
npm start
```

Open the printed link to [your library](http://127.0.0.1:4317/#/library) or [watch the optimizer example](http://127.0.0.1:4317/#/watch/optimizer/l1). The first start installs the locked dependencies and builds the player. The repo includes thirteen playable videos. Stop the server with Ctrl+C. Run `npm start` in the same directory to come back.

Playback needs no provider keys, FFmpeg or model downloads. For **new video renders**, install FFmpeg with libx264, AAC and ffprobe. Run `node bin/explain-it.mjs setup` to check which tools are available. A coding agent can write lessons and respond to questions, or you can [connect a teacher in the studio](docs/models.md).

1. **Choose your starting point.** Open a course or create one. Tell the teacher what you know, what you want to do, the depth you want and how much time you have. Edit the outline before writing. You can paste notes and keep source links with the course.
2. **Check the lesson.** Read the script and inspect the drawings. Approve individual media requests and cloud narration separately. Render a draft or choose up to 1080p. First use of local speech and English timing downloads model weights.
3. **Steer while watching.** Pause, ask a question or select **I’m lost**. Inspect the answer, insert a detour, or replace a line, range, section, lesson or the remainder of the course. A new edition keeps a way back. Share a timestamp with another agent on this machine.
4. **Keep a copy.** Download MP4, captions, transcript or a course ZIP. The ZIP with separate voice tracks keeps the original readings editable on another machine. Use **Import course** to open it without synthesizing anything.

A model connection is optional. With no teacher connected, use the prompt and reply workflow with your own agent. A local voice can read the result. A prompt for new material **does** need an author.

## Will the lesson make sense?

Before writing, decide what the learner should be able to explain. Your own agent can [review a draft without a key](docs/teaching.md#review-with-your-own-agent) and require evidence for each step before rendering. In reviewed mode, a fresh listener gets the words and the learner’s background without the answer key. A judge compares that account with the goal. If the crucial step is missing, the writer has to revise it and try again.

After rendering, you can [screen the actual film](docs/teaching.md#inspect-a-film-as-a-skeptical-learner). The reviewer attempts the practice problem without the solution and checks the pictures against the timed narration. A finding links back to the relevant part of the movie. A local [audio check](docs/speech.md#check-the-finished-recording) can help distinguish a missing word from a misleading picture. To inspect the bundled gears example with your own agent, run this after starting the studio.

```sh
node bin/explain-it.mjs screen gears .local/gears-check --lesson gears --packet
```

Give the agent the listener file first, then the practice question, then the evidence and stills. This path makes no model calls. Connected reviewers are optional. You can [check a reviewer’s strengths and mistakes](docs/teaching.md#calibrate-a-reviewer) in settings.

## Let the director choose

| What the learner needs                          | Tools                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| See why one quantity changes with another       | Word-timed motion programs, MathJax, plots, shapes and original [ManimGL](https://github.com/3b1b/manim)     |
| Look inside a real object or follow a mechanism | [Blender](skills/explain-it-blender/SKILL.md), registered GLBs, heart and lung meshes, linked involute gears |
| See fine structure or a process in context      | Local images and footage, GPT Image 2, Gemini, Treg or Replicate. Optional Remotion composition              |
| Hear a continuous reading                       | Local Kokoro, ElevenLabs, OpenAI, Gemini or a recorded take                                                  |

The director sees the connected tools and can combine them in a lesson. With a compatible Gemini account one key can cover writing, speech, images and video. You can mix a subscription-backed writer, local rendering, Treg imagery and ElevenLabs speech. Access and billing depend on the account. The studio does not buy credits.

[Providers and optional installs](docs/models.md) · [Speech and recording](docs/speech.md) · [Editing from an agent](docs/agent-tools.md)

## Compare the teaching

| Open after starting the studio                                                                                                                    | What to look for                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [Two knobs and a score](http://127.0.0.1:4317/#/watch/two-knobs)                                                                                  | Which single move lowers the score more? Start with a game and count.                               |
| [Why the metric changes steepest descent](http://127.0.0.1:4317/#/watch/two-metrics)                                                              | The same two controls and the same cost. Change the unit ball while holding the differential fixed. |
| [Convex optimization](http://127.0.0.1:4317/#/watch/convex-optimization)                                                                          | Six lessons from a chord through a proof, descent, constraints, duality and resource allocation.    |
| [How the heart works](http://127.0.0.1:4317/#/watch/heart)                                                                                        | Follow one cell through two visits to the heart. Test the pump against a closed valve.              |
| [Gears](http://127.0.0.1:4317/#/watch/gears) · [Levers](http://127.0.0.1:4317/#/watch/levers) · [Redwoods](http://127.0.0.1:4317/#/watch/redwood) | Compare a constrained mechanism, a physical model and an illustrated explanation.                   |

These examples were deliberately written, directed, screened and revised. To test automatic generation, [run the Fourier, FlashAttention and differential gearbox briefs](examples/trials/README.md) and check the resulting movies against the transfer problems. You can also [compare two cuts of an eclipse lesson](docs/teaching.md#where-the-automatic-draft-failed). The first passed the layout check but missed an important step. Watch each film, verify its sources and revise it before relying on it.

## Remember how I learn

Open **Studio settings → Learning memory** or choose **Remember these settings** on a new brief. Save the background, depth, pace and teaching style you want to reuse. For example, “Let me predict the result before showing the derivation.” After a tutor reply, you can review a suggested preference or add your own. Nothing from the conversation becomes a default on its own.

Your edits win, even a blank field. **Skip for this course** ignores defaults and preserves your edits. **Forget all** deletes the local profile. Applied details become part of the brief and can reach your chosen teacher and course exports. Existing drafts, courses and exports keep their contents. The [CLI and agent tools](docs/agent-tools.md#learning-memory) use the same profile.

## Local data and trust

The studio listens on loopback. Keep it private. A user or app with access to this machine can operate it. Courses and local credentials live in `~/.local/share/explain-it` by default. Set `EXPLAIN_HOME` to separate libraries. Set `EXPLAIN_SAMPLE=0` for an empty studio. Model downloads are cached under `~/.cache/explain-it`.

Connected providers receive the relevant content, which can include notes, questions, text, pictures and reference frames. A source URL is a reading link. The harness doesn't silently retrieve or verify it. Check the evidence yourself or ask your agent to research it first. Course exports contain the learner brief and supplied source material. Review them before sharing.

The code is [MIT licensed](LICENSE). See [credits and media terms](NOTICE.md) and [contribution notes](CONTRIBUTING.md). This is an early, single-user release. The local API has no multi-user access controls.
