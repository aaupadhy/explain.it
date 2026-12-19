# explain.it

Build an open-source, local-first video course studio for one learner. The test is a person who knows calculus, wants the real math of convex optimization in manageable pieces, stops at a confusing proof and asks for a different explanation. They should keep the course, the precise location of the question, and the original cut.

## Decisions

- Keep a standalone repository, an MIT-licensed core and documented local data format. No account, telemetry, hosted backend or paid call on startup. Treat teacher notes and provider output as data. Never execute generated code in the host runtime. Run optional custom motion within capped WebAssembly instances. Only validated drawing primitives can leave the sandbox.
- Compose a course brief, an editable syllabus with dependencies and a shared example, then lesson scripts with individually addressable scenes and timed cues. Collect the learner's starting point, goal, pace, examples, source notes and constraints. Allow manual authoring, a local or remote model, and subscription-friendly handoff. Validate and give the model bounded repair feedback.
- Render precise illustrations and equations from a constrained scene language. Time each visual change from measured narration. Provide a route for custom graphics, motion and externally rendered footage. Cache by actual inputs. Keep native player, captions, transcript and exported video on one clock.
- Store revisions immutably. Preview a proposed change, publish it atomically after successful rendering, allow restore. Ask at a timestamp, edit just that scene or a whole lesson. Preserve unaffected media and progress. Keep the learner in control of billable steps.
- Make the first open useful with an original, voiced, worked course, a clean player and a searchable library. Build for laptops and narrow screens. Show what is happening when jobs run or fail.
- Verify output by watching and sampling frames, checking audio and timings, exercising playback, creation, follow-up, revision, restoration, persistence, export, malformed inputs and a second topic. Document what was verified and where human review remains necessary.

## Steering

A pause should be enough context for a learner to say “I'm lost.” Keep the current transcript line, exact timestamp, diagram, surrounding explanation and earlier questions with the tutor. Let the learner turn the answer into an inserted explanation or replace a beat, section, lesson, remaining playlist or entire course. Keep an introductory path even for experts, adjusting what can be assumed, the examples, vocabulary and proof obligations for that learner. Exercise both a fifth grader's and a math PhD's version of the same proof. Include the original 3Blue1Brown ManimGL renderer for mathematical geometry.

## Lecture quality

The quality target is a conversation with one learner. Start from a decision, make the learner predict a consequence, then let them see why. Critique unsupported jumps, jargon, time spent on empty language and the match between the narration and the current frame. Use a real mesh with labeled structures for spatial anatomy, precise geometry for reasoning, and offer a separate, optional footage brief when observed motion or physical context would help. Review the actual output at several times and compare an uncurated model run with a revision. Keep credits with the distributed media.

## A director with tools

Give the frontier model a separate visual pass over real storyboard frames, with callable tools for images, generated video, Manim geometry, 3D assets, native illustration and optional Remotion composition. Resolve each role from the learner's selected provider or from the primary key where supported. Speak through an independently chosen voice. Expose the same contract to other agents via MCP and the studio CLI. Keep paid requests behind bounded human approval and reuse identical outputs. Return generated frames to the director for inspection and provide manual selection before publication. Verify a capped Treg run against its provider receipts, then rebuild offline. Test the common one-key and provider-mix paths without billable calls to unapproved services.

## Proof of lecture quality

The first proof showed its conclusion in display equations and switched from one unrelated layout to another. Rebuild this as an argument a viewer could discover. Plan narration independently from drawing, test the crux against a skeptical reader and design a visual experiment before choosing the renderer. Keep a fixed reference, use the existing geometry to motivate the algebra, and revisit a failure case. Support persistent on-screen objects and phrase-timed changes throughout the toolchain. Compare original and revised clips, then run the same harness on a new subject without hand-editing and report remaining limitations.

## Milestones

- [x] Research existing tools, learning methods, licensing, provider boundaries and sources for the example
- [x] Define the portable storyboard, model workflow, local jobs, revisions and rendering contract
- [x] Implement speech, graphics, video, captions, source and asset handling with a repeatable quality check
- [x] Author and render the example course and test adaptation with different levels and topics
- [x] Build the library, course creator, player, transcript, question and revision workflows
- [x] Test from a fresh checkout, review the interface at multiple sizes, inspect exports and harden failure paths
- [x] Ship source, license, reproducible setup, research notes, sample media, contributor guidance and verification evidence

## Checks during implementation

- Produced the six-lesson course in 1080p with actual speech. Audited a storyboard sheet, listened to the voice and inspected selected frames. Verified stream durations, captions, byte ranges and the ZIP.
- Generated a bicycle gearing lesson and two versions of the same proof step with a signed-in CLI. Repeated the comparison with two complete lessons about a finite-dimensional search space. The grade-five lesson uses number lines. The graduate lesson works out two unit descent directions. Both use original ManimGL geometry. Refined scripts and illustration labels by hand.
- In a separate browser library, paused on the proof at 47.233 seconds and asked for help. Fixed a sub-millisecond rounding error at the clip boundary and changed transitions to keep single frames legible. Turned the answer into an extra 51.4 seconds of video. The other five movie identifiers stayed identical. Opened the original and checked its question history.
- Checked the interface at laptop and phone widths. Gave the controls their own space, adjusted the playlist height, moved the tutor action up and added a line-range selector.
- Isolated encoding and synthesis from HTTP requests after observing blocked polls. Over 321 local requests during a fresh 1080p render, the 95th percentile fell below four milliseconds. An unchanged six-lesson rebuild completed in 0.32 seconds on this machine. These are local measurements.
- Tested clean installation, import, cancellation, recovery, provider contracts and editable example distribution. The release checks below record where the tests used fixtures.

## 3D production and editorial review

The first anatomy rendering made it hard to follow the circulation. The original mesh and its real-time preview remain useful for orientation, but the film needs a high-detail anatomy source, separate structures and intentional camera movement. Add a headless Blender pipeline with declarative directions, reusable registered asset sets, physically based materials, light and camera controls, preview frames, an offline bake, and the same shot review as other media. Check the intended view against anatomical references and an independent viewer. Include a skill for agents using these tools, the asset notices, reproducible preparation and a before/after sample. No user-provided Blender scripts, executable content in courses, networked Blender listener or global plugin installation.

On the editorial side, test two uninterrupted spoken drafts and challenge the argument before production. Allow the staging reviewer to reopen an unearned inference and coordinate it with an actual visible change. Use a single camera and program for adjacent sections of one explanation. Preserve validated progress after interruptions. Review missing glyphs, intermediate animation frames, the actual labels at a pause, the scoped repair and the cross-version link.
The Blender skill passed its format validator. A separate agent used it locally to build a moving weight and identified two failures. Anchor-dependent word wrapping distracted from the change, and a held beam failed to demonstrate a turning effect. Use a fixed label lane and demonstrate alternate outcomes on the same apparatus, releasing from rest at one, three and four divisions. Recheck both positions at normal speed. Lock silent question holds to the end of the visible action in all composited footage.

Continue from the loaded film, turn a genuine doubt into an inserted explanation, return to an old timestamp, restore and export each version. Author the rest of the example as connected arguments, including the transition from the chord condition to gradient descent. Separate evidence about deliberately authored content from results of the automatic writer and director. Verify local playback and editing with optional renderers missing.

### From one film to a reusable tool

Keep the geometry under local control. A twelve-tooth versus twenty-four-tooth trial exposed tooth shapes and independent motion that a reviewer could not verify. Build a shared, constrained involute transmission, check numerical engagement over a complete tooth pitch, rerun the affected cue through the model, and preserve the adjoining cues. Let artists leave the harness with an ordinary editable Blender project. Support bringing a local mesh into a shot without trusting model-generated files or paths. Make the available choices discoverable to agents and humans.

Carry the beginner review back into the lever film. Separate the applied push from the balanced release, focus on screw height and the combined center, and show a supported load. Compare the repaired script against the fully automatic trial and preserve both results. Check each remaining worked lecture for an unearned jump, repetition, correctness and the chance to make a prediction.

## Self-service release and short film

- [x] Study Monid and other agent-facing quickstarts. Build a portable entry skill, a clean-checkout command, a structured capability and connection check, and a local route to finish each missing credential. Support a user bringing only the agent that is reading the skill. Exercise a clean checkout with no personal state. Keep secrets out of prompts, agent results, archives and screenshots.
- [x] Test ElevenLabs through the restricted speech integration. Synthesize in-context readings, audition the phrasing against the motion, honor word boundaries and rerender the selected films. Preserve a no-key voice route and document usage.
- [x] Finish the split-budget lesson, the automatic gear repair and the independent screening workflow. Recheck restoration, packaged courses, agent tools, shot generation, fresh browser state and the source archive.
- [x] Study open-source launches and motion references. Direct an original sub-minute film using the best actual lectures and a real intervention in one of them. Build an original heavy score around the edit. Review color, legibility, motion, timings, speech, peaks, source credits and playback at small sizes before delivery.

### Follow-up on the launch and the first edit

- The first trailer left a viewer unsure what explain.it does. Recut it around a single prompt, the resulting six lessons, a question in lesson two and the seven seconds it adds. State the product in the first spoken line and on screen. Keep the lecture footage, match both levels to the same scoring rule, and set the edit in modern type against an original 150 BPM dubstep track. Verify it with and without dialogue.
- A replay in an empty library synthesized every line in the changed lesson. Match unchanged cues by lesson, section, exact script and narrator. Recover missing takes from the prior movie without populating a provider's cache, preserve those takes across edits, and make the quote and actual call limits agree. Do not lock an implicit recovery to a future voice change. Test the empty library case again.

### Whole-lesson revisions

Use the same alternative spoken drafts, skeptical review and shot planning as a new lesson when an author chooses direction and review on a full-lesson or playlist edit. Scope the prompts to the new audience, prior lesson, actual point of confusion, learner questions and later dependency. Keep manual, fast and short-range edits independent. Exercise the directed rewrite from a saved edition without calling a paid service.

## Release verification

- On macOS with Node.js 22.23.1, `npm run check` passed all 46 tests with the optional Blender integration enabled, including real frames and an editable project. A separate install from a source ZIP with an empty home and no connected accounts passed 45 and skipped the Blender integration. Both built the web app. The main package, the Remotion plugin and the film tools each returned a clean npm audit at the time of testing.
- Installed the skills in an independent project, opened the seven bundled courses, exported a course with separate voice tracks and imported it into another empty library. Reviewed 12 movies and 256 timed cues. Checked 26 referenced assets against their expected content. Validated the three skill files and links to local documentation.
- Reproduced the [first edit](docs/first-edit.md) in the clean install. Kokoro read one new line. The render recovered 28 existing lines, extended the lesson by 9.6 seconds and kept the other five movie IDs. Checked the inserted frames and captions in the browser. A separate audio regression check reduced the measured level difference at a recovered cut from 3.98 dB to 0.11 dB.
- Tested the signed-in Codex CLI, Treg images and footage, ElevenLabs speech and local rendering with real inputs. Direct OpenAI, Anthropic, Gemini and Replicate contract tests used fixtures. See [the teaching review](docs/teaching.md) for the difference between the worked examples and the automatic first draft.
- Decoded both 1,776-frame copies of the [launch film](scripts/launch/README.md) and checked their English captions. The 59.2-second final mix measured −13 LUFS integrated and −1.3 dBTP. Verified the production kit separately by unpacking it, checking hashes, extracting all thirteen shots and rendering a short sequence. The kit contains separate voice recordings and is distributed separately from the MIT source.

## Public repository and first run

- Give a learner one GitHub link. Put the agent handoff first, offer an example prompt and make the same instructions discoverable from the checkout. Keep account setup optional.
- Start the studio from a clean clone with a single command. Report an actual playback link and the local rendering requirements to the agent. Test a first run, repeat use, missing render tools and port conflicts. Keep the server on loopback.
- Check all objects being published for credentials, personal data, size and media provenance. Publish the MIT project and its credited examples. Verify anonymous access and repeat the quickstart from the public clone with an empty library.

## Comprehension and synchronization

- Reproduce the complaint from the watched edition. Compare the audible narration, time-coded transcript, captions and actual frames. Ask cold viewers to explain the lesson before showing them its objective, and distinguish individual observations from proof that a student learned it.
- Rework the gears demonstration around one question, one apparatus, one visible count and a prediction. Keep names, direction, start marks and framing consistent. Use the actual reading to time the changes. Keep the old edition recoverable. Review the equal-time comparison in the fresh-install trial too.
- Give every authoring path an explicit planning step and a way to challenge the spoken explanation as a learner. Blind the first read to the intended answer. Separate model capabilities from assumed learner knowledge. Keep connection choice, review coverage and any additional provider calls visible.
- Check the material that actually plays. Pair words with rendered frames across the whole lesson, include holds and transitions, and pinpoint mismatches. Separate spoken transcripts from teaching notes and exercises. Preserve a no-key path for a host agent, with an evidence bundle it can inspect and a way to act on review findings.
- Retest a real lesson from a clean library and a deliberate mismatch, review corrected footage with a fresh student, and verify rendering, revisions, import, export, captions, local playback and release artifacts.

### Unseen-course test

- Freeze a new learner request about recovering a damaged binary message, with three short lessons. Use a clean library, the connected writer and reviewer, local speech and the ordinary production CLI. Run from the original brief through final playback without changing generated files or seeding a solution.
- Ask a fresh adversarial reader to reconstruct the argument, try a different case and compare the words, sound and picture across the actual cuts. Keep scores and errors separate from the writer's opinion.
- Reproduce any failures, change the general pipeline, and repeat from the same brief in an empty library. Preserve evidence of unsuccessful runs. Do not turn the test into a topic-specific template.
- Make the same run available to a new agent in one command. Keep a private, auditable record of the plan, the actual media and the independent checks. Carry forward what the learner actually heard. When a reviewer locates a specific gap, make bounded repairs and recheck the changed material. Report unresolved problems, unavailable checks and the selected model faithfully.
- Keep a long internal assessment from discarding a course while continuing to enforce the published cue and exercise limits. Test repeated model loads, long recordings with silence, a shared recognition segment and a deliberately misread number.
- Check how these findings travel through the rest of the studio. An unrelated edit or a restore should keep reviews that still apply. A changed example, audience or prerequisite should invalidate dependent judgments. A missing visual, audio or independent check must remain visible to the next person or agent.
- On a later run, a correction shortened separate passages and dropped an important condition. Restrict script changes to the judge’s cited words and any explicitly linked lines. Preserve evidence and assumptions, recheck the entire reading, give a newly exposed issue its own repair opportunity, and block an unresolved explanation. Reproduce this on the same brief from scratch.
- A second, independently chosen prompt exposed an optional take that exceeded the pacing limit and discarded the valid first take. Preserve a valid explanation, report the missing comparison and retain the full review. Keep time limits, cancellation, provider errors and unresolved teaching issues visible. Re-run both frozen briefs unchanged.
- In a fresh run both alternatives missed the pacing range after rewriting the whole script. Keep word limits and the cold review. If there is a structurally valid draft, ask for measured edits to just the passages that need them. Save the exact pre-render transcript and findings for rejected as well as accepted hearings, so a reviewer can inspect what stopped a job.

**Result of the first nine development runs.** None produced a complete unattended playlist. A fresh reader solved the three new binary examples but found a false statement about two flipped bits. The drying script moved from a concentration gradient to a rate without the proportionality factor. Keep unattended generation experimental until an untouched playlist passes the independent check, including playback. These runs used successive code revisions and do not estimate a success rate for the current build.

### Local learner memory

- Keep a single, optional learner profile per local library. Let the learner approve a durable teaching preference from a question, set their background and usual depth or length, inspect the stored values, and clear them. Never ingest an entire question, transcript, viewing history or credentials automatically.
- Reuse approved preferences when beginning a fresh brief in the studio, command line and agent tools. Explicit inputs win, including blank values. Support a one-course bypass. Protect work in progress and existing course editions. Show what information can accompany an applied brief to a selected provider and to course exports.
- Verified isolated saving, explicit overrides, one-course bypass, stale edits, damaged-file recovery and deletion. Exercised the CLI, MCP and the browser at a paused question with a simulated tutor reply. These checks cover the settings passed to the teacher. They do not establish better instruction.

### One complete course in thirty minutes

- Keep the original binary question, learner, goal and three lessons. Use the approved four-minute target. Freeze a clean input, program and library. No hand edits or topic-specific templates. Measure the entire session including an adversarial review of the real films.
- Replace the repeated auditions on the ordinary path with one connected plan, one writer per lesson, one independent critique and at most one targeted revision. Prioritize a worked demonstration and transfer. Treat approximate duration and style as guidance. Keep material errors visible and preserve finished movies if another lesson fails.
- Use a compact visual description for synchronized diagrams, local narration and per-lesson rendering. Let independent reviewers inspect the actual MP4s, recover the reasoning and answer held-out questions without receiving the answers. Verify timing, playable exports, the final verdict and any limits.
- The first clean run produced three movies in 9m02s. Direct listening caught digit strings spoken as decimal quantities, which a transcription normalized back to digits. Require the author and critic to spell out narration while retaining written notation on screen. Keep the whole-course cloud speech budget check before any purchase and preserve a recovery link when the final receipt fails.
- The repeat from the identical brief and a fresh library produced 13m01s of video in 8m49s. The independent learner reconstructed the method and solved three held-out problems. A separate reviewer checked the rendered frames against locally transcribed audio. Direct listening covered all three soundtracks. These results test one course with model reviewers. A general inference in the third lesson could use more explanation, and small notes may be hard to read on phones.
- The reviewer caught an automatic highlight lagging behind the narration in a summary. Disable guessed emphasis in unstaged flows. A renderer replay of the unchanged generated source preserved all audio and two complete films byte for byte. The independent reviewer confirmed the lag disappeared. Type checking, all 120 tests and the web build passed.

### Technical explainers for curious practitioners

- Lead with a single question and a watchable film. Respect the viewer's existing knowledge and explicit overrides. Use a series only when the question needs it. Align the public README, agent instructions, studio and generation paths.
- Let the math drive the picture. Keep variables, shapes and colors stable, animate the inference in time with speech, state assumptions, show a failure case and check the result on an unfamiliar example. Preserve existing editing and playback.
- Produce a new convex optimization film through the harness. Verify with independent source material, render checks and a blind adversarial review of the actual audio and frames. Repair substantive issues and retest.
- The default writer can now carry a custom animated construction across spoken cues. Both the draft and the critic’s edits pass through visual preflight. The agent guide, README and studio open on a single technical question. Saved preferences and explicit series requests still apply.
- Authored and rendered “When can your optimizer stop?” through the agent workflow. The first independent MP4 review caught a reversal of the gradient and downhill direction missed at script review. Added direction checks to the harness, corrected the narration and labeled both arrows. The revised film links the allocation to its loss, rotates the tangent plane into a contour and puts both loss bounds on a shared scale.
- The 6m50s master has 31 animated cues and 372 clean layout samples. A fresh reviewer sampled frames every five seconds, checked subtitles against a full offline transcription, and solved a new budget problem. The tangent-plane transition remains dense. Direct listening covered excerpts. This was agent-directed with local speech and a revision, so it does not measure unattended success.
- Type checking, all 122 tests including headless Blender, and the production build passed. A disposable first run served the new 720p sample without FFmpeg or keys. Rechecked type safety, first run and build after simplifying the blank form.

### Release trial across three subjects

- Freeze three briefs and run the public teach command concurrently in isolated libraries, using local speech. No manual script, illustration or timeline edits. Keep each output and separate any reruns.
- Give independent reviewers the exported MP4s and new problems. Require at least 8/10 per film, a correct transfer and no material errors. Inspect synchronization and visuals. Fix general defects in the harness and repeat affected runs unchanged.
- Check the release tree, publish the reviewed changes to main, verify a clean clone and report actual outcomes and limitations.
- Keep the 59.2-second launch edit and dialogue, replace the lead with a male read, intensify the bass drops with an original radial halftone treatment, and preserve the old cut. Verify sync, levels, legibility, captions and decoding. Keep the new film local for the user.
- The concurrent first batch passed only Fourier. FlashAttention resumed through a speech alignment failure and failed on a claim about kernel fusion. The gearbox transition broke its own speed constraint. Added a local retry, counterexample checks, sampled label evidence, targeted motion corrections, reference-frame checks and bounded retries for newly obscured labels.
- Rendered the male ElevenLabs launch remix, checked the full audio and decoded 1,776 frames with embedded captions. Preserved the original film. The code includes the optional remix path. Production recordings and renders remain outside the public checkout.
- Type checking, the production build and all 125 tests including headless Blender passed. Added the three original input briefs and held-out exercises for independent reruns.
- A fresh FlashAttention draft passed independent review at 8.5/10 after storage recovery. A final prompt-only pronunciation adjustment passed type checking and the 12 streamlined workflow tests. The differential replay corrected the speed law and reference switch. At 4:55.5 a sliding-torque label still disagreed with a live reading. Exclude it from the showcase and present automatic generation as an early preview.
