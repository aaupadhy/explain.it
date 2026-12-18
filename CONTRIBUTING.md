# Contributing to explain.it

A useful change helps a learner see a step they would otherwise have missed. For a teaching change, include the question, the learner's starting point and the moment where the old version fell short. For a bug, include the action, observed result, expected result and a small anonymized input if possible.

## Local development

Use Node.js 22.14 or later, npm and FFmpeg with ffprobe, libx264 and AAC. The reference build uses Node 22. Work in a separate library so sample edits stay out of your real courses.

```sh
node bin/explain-it.mjs setup --install --json
export EXPLAIN_HOME="$PWD/.local/development"
export EXPLAIN_PORT=4319
export DISABLE_CODEX=1 DISABLE_TREG_CLI=1
npm run dev
```

Open [the development library](http://127.0.0.1:4319/#/library). A new library gets the samples by default. Use `EXPLAIN_SAMPLE=0` for an empty one. The two disable flags hide CLI logins. Explicit environment keys and a checkout's `.env` still apply. Omit provider keys in tests. Use Ctrl+C to stop the server.

## Map of the project

- [SKILL.md](SKILL.md) starts an agent. [The teaching skill](skills/explain-it/SKILL.md) and [Blender skill](skills/explain-it-blender/SKILL.md) explain the authoring workflow. `bin/explain-it.mjs` launches setup, studio, CLI and MCP.
- `shared/schema.ts` defines editable sources and the learner brief. `shared/contracts.ts` defines movies, positions, editions and questions.
- `server/streamlined.ts` runs the default CLI course builder. `lesson-script.ts` pairs speech with visual instructions and applies a single critic’s edits. `board.ts` turns rows of data into sandboxed animations. `teach.ts` retains the directed workflow and common delivery functions.
- `server/teacher.ts` handles planning, orientation and scoped rewrites. `narrative.ts` and `spoken.ts` develop the argument and the voice. `director.ts` offers a bounded set of tools. `storyboard.ts` lets an external agent work on the same material. `screening.ts` evaluates a delivered cut.
- `engine/` contains speech, imported recordings, timing, graphics and assembly. The renderer keeps scene and audio caches separate. `server/library.ts` commits an edition after every changed lesson has rendered. `server/import.ts` and `export.ts` handle travel between libraries.
- `web/` contains the library, player, tutor, course creator and review screens. `examples/` holds the course sources, media, sample shots and compact films. `scripts/films/` contains the working scripts for selected sequences. Some modify the checked-in sources. Work on a copy before running them.
- `plugins/remotion/` and `scripts/launch/` have separate dependency locks. Neither is needed for ordinary playback or the core test suite.

## Test an edit

```sh
npm run check
node --import tsx --test test/steering.test.ts test/passage.test.ts
```

The first command runs TypeScript, the Node tests and the production web build. Use the second for a narrower pass while editing. Tests use temporary libraries and simulated providers. For the real headless Blender check run `npm run setup:blender` followed by `TEST_BLENDER=1 node --import tsx --test test/blender.test.ts`. See [optional installs](docs/models.md#optional-local-renderers) for ManimGL, Blender and Remotion.

For the learner-facing check, [replay the four-cent edit](docs/first-edit.md) on an empty library. Verify the quote, listen through the splice, inspect the exact paused frame and restore the prior version. Check a narrow screen and a laptop. Run `npm run format` and inspect the resulting diff before submitting.

## Adding an adapter or a lesson

- Keep model replies and imported course files untrusted. Validate parameters, media types, lengths and local IDs. Keep generated motion inside the isolated drawing runtime. Do not run arbitrary Python, JavaScript, shell commands or browser processes from a course.
- Make a new provider optional. Report configuration without disclosing secrets. Quote any billable operation, enforce allowances at the request boundary and cover missing keys, failed requests, retries, cancellation and cache reuse. Test with mock responses by default.
- Keep the source, license and any required credit with each asset. [The notices](NOTICE.md) explain the existing materials. Do not submit private course briefs, provider receipts, browser profiles, credentials, voice recordings or raw production kits.
- For a film, attach a still or short before-and-after excerpt you may share. Verify the argument against [the teaching checklist](docs/teaching.md), including a new example the learner could solve. Check text size, timings and the final audio mix. A clean layout audit alone cannot establish that the explanation works.

In a pull request, say what changed for the learner, how you checked it and which providers or platforms still need verification. Report any sensitive issue privately to the maintainer without posting keys or personal course content.
