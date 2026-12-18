# Connect an agent

Give a local coding agent `https://github.com/aaupadhy/explain.it`. [SKILL.md](../SKILL.md) is the entry point. The agent that opens the checkout can be the teacher and director. This path needs no second model login.

From a fresh clone, start `node bin/explain-it.mjs studio --json` in a persistent terminal. The first run installs the locked dependencies and builds the player. The JSON line reports the actual library and sample URLs when the HTTP server is listening. A repeat run reuses the matching checkout and library. Keep `EXPLAIN_PORT` and `EXPLAIN_HOME` consistent between commands. Only send local URLs to a user on the studio machine.

For a setup report without starting a server, run

```sh
node bin/explain-it.mjs setup --install --json
```

Run in the checkout. The launcher bootstraps a missing `node_modules` with `npm ci` and keeps JSON on stdout. If the machine has a partial install, inspect it and rerun `npm ci`. Use `status`, `next`, `teachers`, `media`, `narration` and `optional` to choose a route. `ready` means the local requirements are present. Account permissions are checked by the provider when you make a real request.

For repeat use, select one integration.

- **Project skills.** Run `node bin/explain-it.mjs setup --client codex --project /path/to/existing/project --json`. Choose `claude`, `cursor` or `agents` as appropriate. It installs two project-local skills with a reference to the checkout. Existing different files and symlinks are refused. Keep the checkout in place. Remove only the two installed skill files to uninstall.
- **MCP.** Copy `agent.mcpServers` from the JSON into a trusted client's stdio configuration, or use its equivalent TOML settings. The server uses the reported absolute Node executable and launcher path, with `mcp` as the first argument. In a terminal `node bin/explain-it.mjs mcp` waits for a client on stdin. Keep log output on stderr. Use a new process after changing its environment or budgets.
- **CLI.** A local agent with shell access can call the launcher directly by absolute path. Learner files are resolved from its current directory. The studio reads the checkout's configuration. An unrelated project's `.env` is ignored.

## Learning memory

Save a preference when the learner asks to keep it for future courses. Let them review the wording. A paused question or a correction on one diagram does not grant permission to create a profile. A tutor answer can include an optional `preference` suggestion of up to 220 characters. It stays in that course’s conversation. A learner can approve and save an edited copy as a default.

The studio, CLI and MCP use the same `learner-memory.json` in the current library. Set `EXPLAIN_HOME` separately for different learners. The profile starts empty. These are the only supported fields.

| Field                       | Value                                                  |
| --------------------------- | ------------------------------------------------------ |
| `background`                | What the learner already knows, up to 1,500 characters |
| `preferences`               | Teaching instructions, up to 1,800 characters          |
| `rigor`                     | `intuitive`, `balanced` or `technical`                 |
| `lessonCount` and `minutes` | Each is an integer from 1 to 12                        |

For an approved update, put just the changed fields in a private JSON file, for example `{"preferences":"Work through a small example before the proof.","minutes":4}`. Keep personal files out of the checkout's tracked paths. The CLI merges the patch. The patch file remains yours to remove.

```sh
node bin/explain-it.mjs memory set .local/preferences.json
node bin/explain-it.mjs memory show
node bin/explain-it.mjs memory unset minutes
node bin/explain-it.mjs memory forget
```

Run only the requested operation. `show` prints personal details. `forget` deletes the profile, even if it is damaged. With MCP, use `read_learner_memory`, then `update_learner_memory` with the returned `version` and the **complete** updated `defaults` object. A new profile has a null version. Empty defaults clear it. On a conflict, check the latest values before retrying.

On `lesson-plan`, `prompt`, `assemble`, `write` and `teach`, explicit fields win, including a blank string. Omit a field to inherit it. Pass `--no-memory` throughout a run to skip all defaults, or `useMemory: false` for MCP `lesson_plan`, `course_prompt` and `assemble_course`. Applied values enter the brief, provider requests and exports. A changed brief needs a new plan. Forgetting a profile does not rewrite an existing course, draft, question history or export.

## Connect one service

Try `node bin/explain-it.mjs setup --connect elevenlabs --json`. If needed, start `node bin/explain-it.mjs studio` in a separate terminal. Send the user the returned connection link. They enter the secret locally. Recheck with `setup_status` or the setup command. Use the listed provider IDs to connect other services. Only request the role the learner wants. The user can remove a local key in settings. Environment settings take precedence.

Never ask for a secret in chat. Never read the credential file or screenshot a populated key form. A loopback link works on the studio machine. Do not expose this unauthenticated server publicly.

## A complete MCP session

1. Call `setup_status` and `capabilities`. Inspect the actual tool schemas. A useful brief distinguishes what someone knows, what they want to do and how deep they want to go. Supply source links alongside `brief` as `sources:[{label,url}]`. Include vetted evidence in `brief.notes`.
2. Call `lesson_plan` for design instructions. Repeat it with the same inputs and your JSON string as `reply`. Pass the resulting plan to both `course_prompt` and `assemble_course`. Supply the same learner fields on each call and your script JSON string as `reply` to the latter. A validated plan is tied to the brief and sources. If you already have an editable course, `save_draft` accepts it with local narration. Both paths return a draft ID. The following two review steps use the latest planned draft.
3. Call `read_storyboard` with that draft ID. Supply a lesson and section ID to get its words and pictures. Decide what each change needs to show. `production_guide` with topic `motion`, `blender` or `media` shows how to direct it.
4. Work the visuals below. Pass the draft and JSON-encoded patch to `stage_visuals`. Each call returns a **new** ID and layout findings. Reuse the latest ID. The process keeps the script, edit target and old draft. Watch for a shot that gives away the answer or changes the wrong quantity.
5. For each lesson call `cold_read` with the final `draft` and `lesson`. Hand only its prompt to a fresh listener. Repeat with `plan` and the student JSON string in `reply`. Ask a separate critic to answer those instructions. Send the same inputs again with the critic's JSON string in `verdict`. Repair any `needs-revision` and repeat. Call `quote_narration` and `render_course` with the same draft and voice selection. Include `plan` on `render_course` to require an accepted verdict per lesson before using speech credits. Choose `draft` for a first pass. The first local speech request may download weights. Render time can exceed a client's default tool timeout. Allow several minutes for long or 3D sequences. Trial runs belong in a separate `EXPLAIN_HOME`.
6. Call `read_timeline` with the course and lesson ID. For every one-based cue, `cue_panel` takes `course`, `edition`, `lesson` and `cue`. Its six stills come from the rendered movie. Compare the cue’s words with visible values, directions, timing and the preceding shot. Listen to the voice track separately. At a precise second, `inspect_course` returns the edition, anchor, context and actual JPEG. Revise any discrepancy before handing over the studio URL plus the watch fragment. `list_courses` rediscovers saved lessons.
7. Answer from the picture, preceding inference and learner's assumptions. `save_answer` records your structured answer at exactly that edition and anchor. Ask whether they want a detour or replacement if that choice is unclear.
8. Send `revise_lesson` the course ID, edition and edit. Omit `reply` to obtain its instructions. Repeat with your JSON reply to create a draft. Stage, preview and requote it. Send the returned `base` with `render_course`. A changed edition is a conflict. Reinspect before making another cut. An agent can edit a beat, insert, section or lesson this way. Connected teachers can also rewrite the remaining syllabus through the CLI or studio.

## Direct one sequence

`validate_visual` checks a visual and reports motion layout findings. `preview_visual` returns a JPEG at a specified progress fraction. Supply `say`, `palette` and the associated `program` for motion. Preview the beginning, the change and the outcome. Check the final timed video separately.

- Use `production_guide` with `motion` to get the drawing API for the isolated QuickJS runtime. A section can use one program across cues with successive time ranges. Use an actual quantity to drive all dependent marks and numbers. Check what happens between endpoints.
- `render_3d` renders a registered model visual. `preview_blender` and `render_blender` work with structured, local scenes. See the [Blender skill](../skills/explain-it-blender/SKILL.md). You can also defer the shot in `stage_visuals` so the final camera move can follow the reading.
- `animate_manim` turns a plot, region or drawing into an asset. `compose_remotion` combines existing stills. Both require their corresponding optional install.
- `generate_image` and `generate_video` use a specific available route. Inspect the output using its asset ID. Keep generated labels and invented geometry out of proofs. Check that the visual explains something the prior shot couldn't.
- `preview_speech` runs local Kokoro. Cloud synthesis is reserved for an approved render.

The same editing pass is available from the CLI. `guide motion` prints an example patch. Set its IDs to the ones in the actual storyboard. Cue numbers start at 1 in the patch. Use anchors from the tools verbatim.

```sh
node bin/explain-it.mjs storyboard course.json
node bin/explain-it.mjs storyboard course.json --lesson l1 --section s1
node bin/explain-it.mjs guide motion
node bin/explain-it.mjs stage course.json directed.json --reply patch.json
node bin/explain-it.mjs frames directed.json new-frame-directory
```

## Allowances

Default MCP startup authorizes **zero** cloud narration characters, generated images and generated videos. MCP authors use their own host model. A trusted operator sets optional process allowances on the command line.

| Operator option                         | Effect                                                                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--voice elevenlabs --max-characters N` | Sets the configured cloud voice and script character ceiling. Select `voice:"configured"` for both quote and render. Use `voice:"local"` to switch to Kokoro. |
| `--max-images N --max-videos N`         | Caps new media requests of each kind across all routes.                                                                                                       |
| `--treg-budget DOLLARS`                 | Also caps cumulative Treg reservations. Treg routes require both a count and enough Treg allowance.                                                           |

The tools cannot increase these limits. Costs on direct APIs and Replicate depend on the account. A count or character ceiling is not a dollar cap. Cancelled or failed calls can consume credits. A new server process starts with fresh allowances. Check the library and the provider's activity before retrying. Don't run multiple processes against one shared paid allowance.

This onboarding takes its single entry point from [Monid's agent quickstart](https://docs.monid.ai/guide/quickstart-skill.html) and uses the [Agent Skills format](https://agentskills.io/specification). It keeps the checklist, teaching instructions and 3D guidance separate so clients load the parts they need.
