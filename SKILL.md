---
name: explain-it
description: Set up explain.it for a learner or agent, discover connected tools, and turn a question into a personal, editable video course.
license: MIT
---

# Set up explain.it

If reading this file remotely, use the repository that supplied it. Obtain a local checkout of that revision under the user's normal project location. Never run a shell script piped from a network response. If the source is an archive, unpack it and use its root. If you already have the checkout, keep it.

1. From the checkout, read `skills/explain-it/SKILL.md`. Run `node bin/explain-it.mjs setup --install --json`. This installs locked dependencies only if absent. The check reports local tools, missing requirements, and the available paths for teaching and production. It does not perform generation.
2. You can write the first course yourself. Ask about the learner's background and what they want to be able to do. Use answers they already gave. Offer optional connections only when they add something to this course. Never ask for a credential in conversation or read secret files.
3. If the user wants ongoing access from an agent project, use `setup --client codex|claude|cursor|agents --project <existing directory> --json` with the same launcher. Choose a single client. This installs the two project skills without replacing existing files. Alternatively, connect the reported `agent.mcpServers` entry to the user's client. Keep allowances at zero until explicitly approved.
4. Follow the installed teaching skill through a first watchable result. Give the user the local link and show them how to ask about a timestamp. Do not publish anything externally without their instruction.
