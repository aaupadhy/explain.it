# explain.it

Build an open-source, local-first video course studio for one learner. The test is a person who knows calculus, wants the real math of convex optimization in manageable pieces, stops at a confusing proof and asks for a different explanation. They should keep the course, the precise location of the question, and the original cut.

## Decisions

- Keep a standalone repository, an MIT-licensed core and documented local data format. No account, telemetry, hosted backend or paid call on startup. Treat teacher notes and provider output as data. Never execute generated scripts.
- Compose a course brief, an editable syllabus with dependencies and a shared example, then lesson scripts with individually addressable scenes and timed cues. Collect the learner's starting point, goal, pace, examples, source notes and constraints. Allow manual authoring, a local or remote model, and subscription-friendly handoff. Validate and give the model bounded repair feedback.
- Render precise illustrations and equations from a constrained scene language. Time each visual change from measured narration. Provide a route for custom graphics, motion and externally rendered footage. Cache by actual inputs. Keep native player, captions, transcript and exported video on one clock.
- Store revisions immutably. Preview a proposed change, publish it atomically after successful rendering, allow restore. Ask at a timestamp, edit just that scene or a whole lesson. Preserve unaffected media and progress. Keep the learner in control of billable steps.
- Make the first open useful with an original, voiced, worked course, a clean player and a searchable library. Build for laptops and narrow screens. Show what is happening when jobs run or fail.
- Verify output by watching and sampling frames, checking audio and timings, exercising playback, creation, follow-up, revision, restoration, persistence, export, malformed inputs and a second topic. Document what was verified and where human review remains necessary.

## Milestones

- [ ] Research existing tools, learning methods, licensing, provider boundaries and sources for the example
- [ ] Define the portable storyboard, model workflow, local jobs, revisions and rendering contract
- [ ] Implement speech, graphics, video, captions, source and asset handling with a repeatable quality check
- [ ] Author and render the example course and test adaptation with different levels and topics
- [ ] Build the library, course creator, player, transcript, question and revision workflows
- [ ] Test from a fresh checkout, review the interface at multiple sizes, inspect exports and harden failure paths
- [ ] Ship source, license, reproducible setup, research notes, sample media, contributor guidance and verification evidence
