# explain.it

**explain.it turns one prompt into a personal video course you can interrupt.** Your agent makes the playlist. Pause at the first step that loses you, ask a question, then remake just that part of the lesson.

In the second lesson on convex optimization, a gold line drops by four cents. If that step feels too fast, pause and ask where the number came from. The tutor sees the sentence, the diagram and the surrounding argument. Ask it to put the arithmetic into the video. The new shot splits 400 cents into 100 equal piles, then returns to the proof.

![A question pinned to the four-cent gap in the proof, with the answer and a button to show it in the video](docs/images/pause.png)

[Try the pause locally](http://127.0.0.1:4317/#/watch/convex-optimization/proof?t=155) · [Reproduce the edit with no API keys](docs/first-edit.md) · [Agent instructions](SKILL.md) · [How lessons are made](docs/teaching.md) · [Making the launch film](scripts/launch/README.md)

## Give this to your agent

> Read SKILL.md in this checkout and set up explain.it. I know derivatives and matrix multiplication. Teach me why a local minimum is enough in convex optimization. Start with a picture I can argue with, then prove it. Use my existing tools. Check with me before spending anything.

The agent can write the course itself. It can also use a signed-in Codex CLI, a model API or an OpenAI-compatible endpoint. The [setup guide](docs/agent-tools.md) covers project skills, MCP and private provider links. No explain.it account is needed.

## Run it yourself

Use **Node.js 22.14+**, npm, **FFmpeg** with libx264 and AAC, and **ffprobe** on your PATH. From the unpacked checkout, run

```sh
node bin/explain-it.mjs setup --install
node bin/explain-it.mjs studio
```

Open [your library](http://127.0.0.1:4317/#/library). The initial seven courses include twelve playable lessons, transcripts, source notes and practice problems. Playback needs no key or model download. The install uses the npm lockfile. FFmpeg is a separate system dependency.

1. **Choose your starting point.** Open a course or create one. Tell the teacher what you know, what you want to do, the depth you want and how much time you have. Edit the outline before writing. You can paste notes and keep source links with the course.
2. **Check the lesson.** Read the script and inspect the drawings. Approve individual media requests and cloud narration separately. Render a draft or choose up to 1080p. First use of local speech and English timing downloads model weights.
3. **Steer while watching.** Pause, ask a question or select **I’m lost**. Inspect the answer, insert a detour, or replace a line, range, section, lesson or the remainder of the course. A new edition keeps a way back. Share a timestamp with another agent on this machine.
4. **Keep a copy.** Download MP4, captions, transcript or a course ZIP. The ZIP with separate voice tracks keeps the original readings editable on another machine. Use **Import course** to open it without synthesizing anything.

A model connection is optional. With no teacher connected, use the prompt and reply workflow with your own agent. A local voice can read the result. A prompt for new material **does** need an author.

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

These examples were deliberately written, directed, screened and revised. To see how an automatic run performs, [compare two cuts of an eclipse lesson](docs/teaching.md#where-the-automatic-draft-failed). The first passed the layout check but missed an important step. Watch each film, verify its sources and revise it before relying on it.

## Local data and trust

The studio listens on loopback. Keep it private. A user or app with access to this machine can operate it. Courses and local credentials live in `~/.local/share/explain-it` by default. Set `EXPLAIN_HOME` to separate libraries. Set `EXPLAIN_SAMPLE=0` for an empty studio. Model downloads are cached under `~/.cache/explain-it`.

Connected providers receive the relevant content, which can include notes, questions, text, pictures and reference frames. A source URL is a reading link. The harness doesn't silently retrieve or verify it. Check the evidence yourself or ask your agent to research it first. Course exports contain the learner brief and supplied source material. Review them before sharing.

The code is [MIT licensed](LICENSE). See [credits and media terms](NOTICE.md) and [contribution notes](CONTRIBUTING.md). This is an early, single-user release. The local API has no multi-user access controls.
