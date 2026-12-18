# Connect the tools you already use

Start with `node bin/explain-it.mjs setup --install --json`. It lists installed renderers, model options, local login status and missing dependencies. You can open all bundled films without any of these connections. To make a new course, choose who writes it and then decide which shots need extra tools.

## Who writes the course?

| Writer                     | Set up                                                                              | What it receives                                                            |
| -------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Your current agent         | Give it [SKILL.md](../SKILL.md), or use the [MCP tools](agent-tools.md)             | The information you choose to share with that agent                         |
| Signed-in Claude Code      | Sign in to Claude Code with your Claude plan. Use `--provider claude`               | Writing and review prompts, plus selected JPEG frames for visual review     |
| Signed-in Codex            | Sign in to the Codex CLI with ChatGPT. Use `--provider codex`                       | A writing or review prompt and, for visual review, selected stills          |
| OpenAI, Gemini, Anthropic  | Connect `openai`, `gemini` or `anthropic` in the studio                             | The prompt, attached context and relevant frames for a vision-enabled model |
| Local or compatible server | Set `COMPATIBLE_BASE_URL`, `COMPATIBLE_MODEL` and any required `COMPATIBLE_API_KEY` | Chat Completions requests to your own endpoint. Images are off by default   |

A local example is `COMPATIBLE_BASE_URL=http://127.0.0.1:11434/v1`. Use an installed model that can follow a JSON contract. Use HTTPS for remote endpoints. Do not send a key to a server you do not control or trust.

The [Claude Code CLI](https://code.claude.com/docs/en/headless) runs in a new temporary directory. The adapter checks for a Claude plan login, omits API credentials from the child environment, requests an empty tool list and uses no MCP servers. It sends text and selected frames through standard input. Use `claude auth status` to check your login. `DISABLE_CLAUDE=1` disables this option. Set `CLAUDE_CODE_MODEL` or pass `--model` for another supported model. The default is `claude-opus-5-5`. [Plan limits](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) apply. Check your account’s extra usage settings before a long run. The Anthropic API key option is a separate connection. The CLI must report first-party Claude sign-in and support the login setting and `--system-prompt-file`. Use a native executable on Windows. A managed device can enforce its own policies. An account sign-in check cannot guarantee free usage or disable an account’s overage settings.

The [Codex CLI path](https://developers.openai.com/codex/noninteractive/) runs each prompt from a temporary folder with read-only sandboxing, no approval prompts, an ephemeral session and user configuration ignored. The adapter asks the CLI to disable shell, web search, image-viewer tools, plugins, apps, memories, subagents and hooks. It can pass selected lesson images as input. Run a current compatible CLI. Check `codex login status` if the subscription route is absent. `DISABLE_CODEX=1` hides that route. A CLI login does not supply an OpenAI API key for other services.

[`.env.example`](../.env.example) lists model overrides. You can pass `--model` to select the teacher per job. Leave `CODEX_MODEL` blank to use the CLI default. The API adapters default to 16,384 output tokens per response and a four-minute timeout per model request. The signed-in CLI adapters allow ten minutes per request. A timed-out CLI shot selection gets one automatic retry. Cancelling the job stops the retry. Set `MODEL_TIMEOUT_MS` to override either default. When you repeat a failed job with the same inputs, the harness revalidates saved steps, including tool choices, before reusing them. A course can make many requests. The model provider's usage limits and billing still apply.

## Who makes each shot?

The writer creates a script and a fallback visual. A separate director can inspect the storyboard, choose a drawing or a spatial shot, or propose generated assets. `--direct` plans. `produce` executes approved media requests. `render` creates speech and assembles the movie. No image or video API is needed for a proof you can build from geometry.

| Connection              | Available jobs in this release                                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini                  | Teacher, [images](https://aistudio.google.com/docs/image-generation), [video](https://aistudio.google.com/docs/omni) and [speech](https://aistudio.google.com/docs/speech-generation) with one key if the account has access |
| OpenAI                  | Teacher, [GPT Image 2](https://developers.openai.com/api/docs/models/gpt-image-2) and [speech](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini). Choose a separate video route when footage is needed    |
| Anthropic or compatible | Teacher. Pair with local graphics and speech or connect media providers                                                                                                                                                      |
| Treg                    | `treg-image` for GPT Image 2, `treg-veo` for a silent four-second Veo 3.1 Fast clip, `treg-seedance` for Seedance 1 Lite                                                                                                     |
| Replicate               | `replicate-image` for FLUX Schnell, `replicate-video` for Wan 2.2                                                                                                                                                            |
| ElevenLabs              | [Continuous voiceovers and timings](speech.md)                                                                                                                                                                               |
| Local files             | `asset` for an image or clip, `register-model` for a static GLB, `import-voice` for a recorded English passage                                                                                                               |

`setup --connect elevenlabs --json` returns a private, local form for that connection. Use another listed ID to connect a different provider. Start the studio if necessary. The user enters their key directly. Stored credentials are plain text in `$EXPLAIN_HOME/credentials.json` with owner-only file permissions. Environment settings take precedence. Never paste keys into course notes or agent messages.

Treg can also use an existing `treg` CLI login. `DISABLE_TREG_CLI=1` disables CLI discovery. A listed CLI or key only indicates local configuration. Verify account permissions and prices before approving requests. A Treg job requires enough room in both the request count and the Treg dollar allowance. Direct providers and Replicate use counts. Their bills depend on model, settings and account. [Check all allowances](agent-tools.md#allowances).

## Optional local renderers

Run only the setup commands you need, from the checkout. [uv](https://docs.astral.sh/uv/) manages the two isolated Python environments.

| Command                  | What it adds                                                                                                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run setup:manim`    | Grant Sanderson’s [ManimGL](https://github.com/3b1b/manim), pinned in `engine/manim/requirements.txt`. Plots, regions and drawings can use this backend. It needs a working OpenGL environment and the native dependencies for your platform. Set `MANIMGL_BIN` for an existing install |
| `npm run setup:blender`  | Headless [Blender as a Python module](https://docs.blender.org/api/current/info_advanced_blender_as_bpy.html). Use the [3D skill](../skills/explain-it-blender/SKILL.md) to preview motion or export `.blend`. Set `BLENDER_PYTHON` for an existing compatible interpreter              |
| `npm run setup:remotion` | The optional [Remotion](https://www.remotion.dev/docs/license) still compositor under `plugins/remotion`. Review its separate terms. A Chromium runtime may be needed on first use                                                                                                      |

The built-in renderer works without those three packages. A baked 3D shot already contains footage. A planned shot needs Blender. When ManimGL isn't available, use `render ... --native` to switch supported geometry to the built-in renderer. Inspect the new frames since composition can differ. The Python setup commands target macOS and Linux. The reference builds were tested on macOS.

## A small first run

With permission to use the logged-in teacher, generate a one-lesson draft without any generated media. The writer and reviewer still use the selected model.

```sh
mkdir -p .local/first
node bin/explain-it.mjs write examples/briefs/gear-ratio.json .local/first/gears.json \
  --provider codex --direct --review --image off --video off --max-images 0 --max-videos 0
node bin/explain-it.mjs frames .local/first/gears.json .local/first/frames
node bin/explain-it.mjs quote .local/first/gears.json
```

Inspect the pictures and script before rendering. For a completely keyless exercise with saved responses, [insert an explanation in the proof](first-edit.md).
