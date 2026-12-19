# A course you can interrupt

The 59.2-second launch film follows a single edit in lesson two of the convex optimization course. Its first sentence is the premise. The next twenty-eight seconds show the learner using it.

| Time        | Cut                                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| 0–4 s       | What explain.it makes, on screen and in the voiceover                                                |
| 4–14.4 s    | A prompt with a prerequisite and a goal becomes six lessons                                          |
| 14.4–25.6 s | The learner catches a skipped step, asks about it and presses **Show this in the video**             |
| 25.6–33.6 s | The actual seven-second insertion explains the four cents                                            |
| 33.6–38.4 s | First bass drop and the change of level                                                              |
| 38.4–45.2 s | One score, two lessons. Count with the fifth grader, then see the linear cost in the graduate lesson |
| 45.2–51.8 s | A second drop over anatomy, gears, levers and redwood footage                                        |
| 51.8–59.2 s | Choice of providers, open source and the instruction to give an agent `SKILL.md`                     |

The cut condenses waiting time. The playlist, question and response are studio captures. The animated insertion timeline, provider switches, type and framing are editorial graphics. Excerpts pair narration with selected frames of each lesson. The app does not generate a launch film when someone renders a course.

## Rebuild the edit

Run these commands from the top of the **production kit**, with Node 22.14+, npm, Python 3, and FFmpeg with H.264, AAC and subtitles. The archive includes the source readings, UI plates, lesson excerpts, rendered Blender sequence, master audio, and WebVTT. Its `.local` directory may be hidden in a file manager. The public code checkout omits those production assets. To work from that checkout, first supply the inputs below or unpack the production kit separately.

```sh
npm ci --prefix scripts/launch
python3 scripts/launch/pull.py
node scripts/launch/cut.mjs --width 960 --stills 1.6,8,22,55,66,81,100,109,122,145
node scripts/launch/cut.mjs
```

Inspect `.local/launch/stills`. Still arguments and `--start` and `--end` are **beats**, with 12 frames to a beat. For a range, set `--out` to a new file. Full cuts include optional English subtitles. The output is `.local/release/explain-it-recut.mp4`. The included script creates a smaller upload file, WebVTT and a cover, and checks both exports.

```sh
python3 scripts/launch/deliver.py
```

## Change the sound

```sh
uv venv --python 3.13 .local/audio
uv pip install --python .local/audio/bin/python -r scripts/launch/requirements.txt
.local/audio/bin/python scripts/launch/score.py
.local/audio/bin/python scripts/launch/mix.py
node scripts/launch/cut.mjs
python3 scripts/launch/deliver.py
.local/audio/bin/python scripts/launch/contrast.py .local/release/explain-it-launch.mp4
```

`score.py` synthesizes the drums, sub, distorted bass voices, textures and effects for **Just That Part**. At 150 BPM, 37 bars fill exactly 1,776 frames. `mix.py` cuts the two speakers, rides music levels, writes separate 24-bit WAVs (`score`, `dialogue` and `master`) and the transcript. After a timing change, check the resulting captions, small-speaker mix, true peak and all speech edits. The temporal contrast check is an editorial aid, not a safety certification.

## Change the lens

The `specimen.blend` file in `.local/launch/shell` has 145 keyed frames of a procedural silica shell. To regenerate the artwork from code, use `uv` and work in a fresh output folder. The renderer skips existing frames. Move the replacement PNG sequence to `.local/launch/shell` after reviewing it.

```sh
uv venv --python 3.13 .local/blender
uv pip install --python .local/blender/bin/python -r engine/blender/requirements.txt
.local/blender/bin/python -I scripts/launch/specimen.py --width 2112 --samples 12 --project --output .local/new-shell
.local/blender/bin/python -I scripts/launch/specimen.py --width 2112 --samples 12 --first 0 --last 144 --output .local/new-shell
```

## Inputs for a different edit

- `.local/launch` holds `playlist.png`, `pinned.png`, `type0.png` through `type6.png`, `type-send.png`, `answer.png`, `library-full.png` and `shell/0000.png` through `0144.png`. Adjust the normalized camera coordinates in `cut.mjs` for different captures.
- `.local/launch/spoken` contains clean WAVs and the original reads for `start`, `intro`, `click`, `depth` and `outro`. The question is `.local/launch/river.mp3`. Edit the in-points in `mix.py` to suit new readings.
- `.local/release/four-cents.mp4` and `.local/release/elevenlabs/{knobs,metric,heart,gears,levers,redwood}.mp4` are the lecture sources. Change the shot list in `pull.py` and the spoken selections in `mix.py` together. Rendering the kit never calls a speech or media API.
- The type system uses [Unbounded](https://fonts.google.com/specimen/Unbounded), [Archivo](https://fonts.google.com/specimen/Archivo), [Geist](https://fonts.google.com/specimen/Geist) and [Geist Mono](https://fonts.google.com/specimen/Geist+Mono). Fontsource provides the pinned variable font files and their OFL licenses.

## Credits and references

The kit uses synthetic River and Chris readings from ElevenLabs. Keep the provider terms and the media credits with the edit. The code license only covers the original source. The bundled anatomy notice details the models, modifications and CC BY 4.0 credits. The redwood lesson uses generated images and footage via Treg.

The launch studies included [Suhas Motwani](https://x.com/MotwaniSuhas/status/2133548215140294693), [Gautam](https://x.com/_ganimate_/status/2126774415220429065), [OpenDesign](https://x.com/OpenDesignHQ/status/2111023212129829086) and [Hyperframes](https://x.com/HeyGen/status/2044827454460871072). Visual references included [microscopic shells](https://www.cosmos.so/e/2133533248), [radiography](https://www.cosmos.so/e/1026877899), [chrome spines](https://www.cosmos.so/e/1391208717), [interference](https://www.cosmos.so/e/1601384818) and [fluid typography](https://in.pinterest.com/pin/3940718413826224/). None of the reference media is included in the edit.

## Alternate male voice and radial halftone cut

The remix keeps all 148 beats and the lesson recordings. The lead is a single Brian reading from ElevenLabs. The four-cent coin flips into a moving speaker on the first drop. Concentric dots follow the shell, inspired by [Radial Halftone Effect on Cosmos](https://www.cosmos.so/ratrar/radial-halftone-effect). The extra distortion acts on the bass during the two breaks. No reference artwork or third-party music appears in the cut.

Use the production inputs above plus the alternate performance at `.local/launch/remix/brian.mp3`. The timecodes in `mix.py` depend on that performance. Adjust the cuts for a different recording. The following commands leave the original masters in place.

```sh
.local/audio/bin/python scripts/launch/score.py --remix
.local/audio/bin/python scripts/launch/mix.py --remix
node scripts/launch/cut.mjs --remix
.local/audio/bin/python scripts/launch/contrast.py .local/launch/remix/explain-it.mp4
```
