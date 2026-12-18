# Direct the voice

Write one thought per cue. Spell out numbers and equations as you want them heard. Punctuate for the ear. Use a silent `hold` when the learner should make a prediction or calculate an answer. Keeping a variable on screen during a pause often helps more than another sentence.

Sections have 1–14 cues. Each cue has 1–360 script characters. A lesson can contain 1–14 sections. A course can have up to 720 cues. The speaker, model and speed travel with the script. Video duration follows the actual recording, so a rewrite or new voice can move a later timestamp.

## Choose a reader

- **Kokoro** runs the [q8 ONNX model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) locally on CPU. Start with `af_heart` at speed 1. English timing uses [wav2vec2](https://huggingface.co/Xenova/wav2vec2-base-960h) to align the known script. First use downloads the weights under `~/.cache/explain-it`. A failed alignment model load stops the render before the scene can enter the cache. Retry when the model is available. Set `EXPLAIN_ALIGNMENT=off` to explicitly skip automatic timing for local synthesis. Without precise timings the renderer distributes words across the recorded duration. Some pronunciations, numbers and symbols also require this fallback. A running Kokoro inference may finish before cancellation takes effect.
- **ElevenLabs** uses [speech with timestamps](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps). A new connection selects `eleven_v4` at speed 1 unless configured otherwise. For adjustable speed choose `eleven_multilingual_v2` or `eleven_flash_v2_5`. The [model guide](https://elevenlabs.io/docs/eleven-api/guides/how-to/text-to-speech/migrate-from-openai) covers differences. An older course specifying no ElevenLabs model uses Multilingual v2. Supply your own voice ID through the studio, `--voice-id` or `ELEVENLABS_VOICE_ID`.
- **OpenAI and Gemini** use the Realtime and Google speech adapters in `engine/cloud-speech.ts`. The project defaults are listed in [the environment template](../.env.example). They return audio one line at a time. Always listen for a reading that paraphrases the script. Captions follow the written words.
- **Your own take** can cover one line or an uninterrupted series of lines in a lesson. Record only material you have permission to use. This workflow imports a performance and does not train a voice.

## Check the finished recording

The video player, caption file and Markdown transcript derive their words from the same spoken cues. Agreement among them checks timing and authorship. A voice model can still drop a word or pronounce a number incorrectly.

For an independent check, install [whisper.cpp](https://github.com/ggml-org/whisper.cpp) with `whisper-cli` available on your path. Choose a local model for the language being taught. English-only weights suit English recordings. Use a multilingual model for other languages.

```sh
export EXPLAIN_WHISPER_MODEL=/absolute/path/to/ggml-small.en.bin
node bin/explain-it.mjs screen gears .local/gear-evidence --lesson gears --packet
```

Restart the studio with the variable set to enable this check there. During screening, FFmpeg decodes the delivered audio and Whisper transcribes it locally. If a disputed phrase comes from a segment crossing a cut, the harness transcribes the isolated cue again before attributing that phrase to it. The evidence file includes timed segments. Without this setting, reports explicitly say audio was not transcribed. An invalid path or failed transcription stops the requested check. Language models reviewing the film receive the transcript and recognition evidence, not the raw audio.

An additional reviewer request checks time-matched excerpts from the script and the local transcription. The reviewer must quote both before flagging a suspected misreading, or show that an entire spoken cue lacked an overlapping segment. These findings link to the original sound. Listen to the original when the texts differ. Speech recognition can render a spoken amount as digits or miss a technical word. Use the audio to judge pauses, delivery and pronunciation. For a private review, use `--packet` and keep the folder local. It may contain course notes, learner details and frames.

## Preview and approve

`narrate` accepts a single line of text and a new WAV filename. `quote` reads the local cache and storyboard without synthesizing speech. Quote with the exact voice and revision options you will render.

```sh
node bin/explain-it.mjs quote course.json --voice elevenlabs --voice-id "$VOICE_ID"
```

Check `narration.cloudCharacters` and `requestsAtMost`. Only run the following after approving that amount for this job. Set `APPROVED_LIMIT` to your explicit script character ceiling.

```sh
node bin/explain-it.mjs render course.json --quality full \
  --voice elevenlabs --voice-id "$VOICE_ID" \
  --accept-voice-charge --max-characters "$APPROVED_LIMIT"
```

For an edit, pass `--update ID --base EDITION` to both commands. Character counts are upper bounds on the submitted script, not currency or account credits. Credits, request minimums, context and rate limits depend on the service. A provider can bill a request even when the render is cancelled. The studio checks the quote again at render time and guards the outbound calls.

## What survives a cut?

ElevenLabs reads adjacent uncached lines together, up to 2,100 characters per passage including newlines. The renderer saves the take and looks for quiet boundaries near the word timings, then stores each line separately. Some models also accept surrounding text. If timing cannot be reconciled across a multi-line passage, the take stays on disk and the job stops instead of guessing a split.

A revision retains entire movies for unchanged lessons. It reuses cached speech in changed lessons. On a new machine a bundled video may be the only surviving copy. With the same narrator, the same text and the same lesson and section IDs, the studio can recover that cue directly from the previous movie. `recoveredLines` counts these readings. A recovered take stays local to the edition and its descendants. It never seeds a provider's voice cache. When the edit mixes mastered audio with dry speech, the engine measures the two sources with EBU R128 and balances them before the final mix.

Explicit recordings stay attached when the course voice changes. Changing the matching words disables that take. Remove attached recordings before replacing the whole performance. Use `export ID course.zip --with-audio` to attach all readings for travel. Normal exports contain the movies and any explicitly attached takes. Import with `node bin/explain-it.mjs import course.zip`.

## Record an English passage

```sh
node bin/explain-it.mjs script examples/convex-optimization.json \
  --lesson proof --section proof-step --cue 1 --cue 2
node bin/explain-it.mjs import-voice examples/convex-optimization.json my-version.json \
  --lesson proof --section proof-step --cue 1 --cue 2 --audio take.wav --label "My reading"
```

Read the printed script in order with a short pause between cues. Use a regular audio file no larger than 100 MiB, between 0.2 seconds and 13 minutes, with no music or extra introduction. Use consecutive, one-based cue numbers. The English aligner uses the supplied script and checks timing. Listen to each boundary before accepting the result. The new JSON refers to the recording in this library. Export with audio to move it elsewhere.
