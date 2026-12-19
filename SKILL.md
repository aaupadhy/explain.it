---
name: explain-it
description: Set up explain.it from its GitHub link and make a personal technical explainer or series. Start here when someone wants to learn a subject, watch a worked example or change a lesson.
license: MIT
---

# Start with a video

Use this guide for setup or learning. If the user asked only for a review, summary or code change, stick to that request. You need a terminal on the learner's machine to run the local studio. A chat-only agent can hand off the prompt in the [README](README.md) to an agent with local access.

## Follow the question

Default to a single self-contained film for the question at hand. Use the requested length, saved preferences and explicit series requests. Start from what this person already knows. Someone debugging a solver may need a proof, someone reading a paper may want one missing step animated. Ask about background only if it would change the explanation. Keep depth independent of credentials.

For technical questions, show a real puzzle, vary one thing, derive the result and try to break it. Tie each symbol to what it measures. When a proof depends on geometry, make that geometry move. Favor a dark field, stable axes, restrained color and typeset math. Use `guide motion` for custom word-timed constructions. Keep a new problem available on the side. Let the film end on the insight.

## 1. Open the studio

Reuse an existing checkout if available. Otherwise, work in a normal project directory and clone the public source. Keep existing files intact. No GitHub login is needed.

```sh
git clone --depth 1 https://github.com/aaupadhy/explain.it.git
cd explain.it
```

Use Node.js 22.14 or newer and npm. If a compatible Node is already installed, select it. Run the following **in a background terminal that can keep running**. The launcher installs locked dependencies on a fresh clone, builds the player and starts a loopback server.

```sh
node bin/explain-it.mjs studio --json
```

Wait for a line with `status: "ready"`. Keep that process alive. If `reused` is true the matching server is already running and the second command exits. Use the returned URLs. A busy port belonging to another project needs a different `EXPLAIN_PORT` for **every** command. If the terminal is remote, use the client's private port forwarding or deliver a course export. A remote loopback URL won't work on the learner's machine.

## 2. Give the learner something to watch

- **Just the link, or no subject yet.** Send `studio.example` if present and `studio.library`. Suggest “When the optimizer stops, ask why the downhill arrow is still there.” Ask one question, “What would you like to learn, and what do you already know about it?” Do not make them pick providers or configure MCP to try the lesson.
- **A topic and enough background.** Start on their actual topic. Use the goal, pace and assumptions they already gave. Ask only for missing information that would change the teaching. If they only asked for setup, stop at a verified working link.
- **A question about a moment.** Use the lesson and timestamp to inspect the exact edition and answer before proposing a change. Preserve the rest of the course.

## 3. Teach

Read [the teaching skill](skills/explain-it/SKILL.md) from this checkout. You can write the script and direct the shots yourself. Use `node bin/explain-it.mjs setup --json` to discover tools. When `canRender` is false the examples still play. For new renders, install FFmpeg with libx264, AAC and ffprobe using the platform's normal package manager and recheck setup. The first local reading may download voice and timing models.

Leave unspecified learning preferences out of the brief. The studio and agent tools can fill them from [local memory](docs/agent-tools.md#learning-memory). The current request wins. For another learner or a one-off course, use `--no-memory` at each brief step. Save a lasting preference only if the user asks to keep it. Explain that applied details go to the chosen teacher and travel with exports.

Start with the current agent, local narration and built-in animation unless the learner's request suggests other tools. Never ask for credentials in chat or read secret files. Use the private connection links from setup only for requested services. Get approval before billable calls. For persistent project skills, MCP and provider choices see [agent tools](docs/agent-tools.md).

For an unattended course using an approved connected teacher, write a learner brief and run `node bin/explain-it.mjs teach brief.json my-course --provider PROVIDER --json`. Choose an available provider from setup. Expect one planning request and two requests per lesson, plus any retries. A separate reviewer can be chosen with `--review-provider` and `--review-model`. Read `manifest.json`, `review.html` and the lesson critiques. Have a fresh agent inspect the actual movies first, then try a new problem without the key. Add `--packet` for playback evidence. Use `--direct` only for the much longer directed workflow. Deliver the playlist and a studio link when the matching studio is running. Report unresolved findings, missing picture or audio coverage and inconclusive evidence. See [the workflow](docs/teaching.md#generate-and-check-a-course).

When you are the author, start with `lesson-plan`. Carry the validated plan through `prompt`, `assemble`, `check` and `render` with `--plan`. Follow [the keyless review](docs/teaching.md#review-with-your-own-agent) for each final lesson. Give a fresh reader only the output of `cold-read`, then record a separate verdict. Fix missing reasoning before rendering. Inspect the finished video with `screen --packet` or an approved reviewer. If the learner is stuck at a timestamp, fix that join and check the lines on both sides.

Finish with a working, tested lesson link or an exported video and a concrete moment to question. Keep the original cut available when revising a lesson.
