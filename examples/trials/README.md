# Can an agent make a useful technical film on its own?

These are the three original briefs from the release trial. Each asks for a five-minute film. They contain a background, a question and a goal. The writer chooses the worked example, the derivation and the visuals. The scripts and films from these trials are separate from the agent-directed optimizer example in the README.

With dependencies installed, FFmpeg available and Claude Code signed in, run one or more from the repository root. Each run uses your subscription allowance. The first local narration can download model weights. Use a new output folder to keep earlier results.

```sh
run=$(mktemp -d)
echo "$run"
for topic in fourier flash differential; do
  EXPLAIN_HOME="$run/$topic-home" DISABLE_TREG_CLI=1 \
    node bin/explain-it.mjs teach "examples/trials/$topic.json" "$run/$topic" \
    --provider claude --no-memory --quality hd --json >"$run/$topic.log" 2>&1 &
done
wait
```

Look for a completed `manifest.json` and `lesson-01.mp4` under each topic. Inspect the log for any missing output. Run this exercise on a machine with room for three concurrent renders. Output will vary between runs.

## Check the delivered films

Give a fresh reviewer just the MP4, the intended audience and one of the following problems. Have them work it out without a key. Ask which steps they could justify from the film, with timestamps. Compare spoken numbers to what moves and where it lands. If audio playback is unavailable, transcribe the audio track separately and disclose the limitation. Captions alone cannot reveal mispronunciations.

- **Fourier.** Using the unnormalized forward DFT with a negative sign, find the nonzero bins and coefficients for twelve samples of \(3\cos(2\pi\,3n/12)+2\exp(-2\pi i\,2n/12)\). What happens for a complex tone at 2.3 cycles?
- **FlashAttention.** Stream scores \([0,\ln 2\mid\ln 4]\) and scalar values \([3,0\mid9]\). Show the old state, rescaling and final answer. What goes wrong if you just concatenate local softmax weights? Which memory transfers are still necessary?
- **Differential.** The carrier of an ideal, symmetric open differential turns at +180 rpm. The left axle turns at −30 rpm relative to the ground. Predict the other speed and both speeds in the carrier frame. In steady state, if one wheel can sustain at most 18 N·m, what is the torque limit on the other?

Score accuracy and completeness out of four, intuition and pacing out of two, graphics and animation out of two, and audiovisual agreement and legibility out of two. A pass requires at least eight, a supported solution and no material error. Treat a model review as a diagnostic. It cannot tell you whether a human audience learned.

## What happened in the release trial

Only Fourier cleared the rubric on the initial batch (8.5/10). The reviewer solved the new problem but wanted a clearer label for distance around the frequency circle. A local alignment failure interrupted FlashAttention. Its first finished cut scored 8/10 and failed on accuracy. It implied that using multiple kernels necessarily materializes the full attention matrix. The differential scored 7/10. Two animated wheel speeds violated their own sum rule between correct endpoints.

The runs used Claude Code, local Kokoro speech and separate libraries. Independent agents inspected sampled frames from the exported MP4s and a separate local transcription of each audio track. They checked selected frames more closely. These scores describe individual cuts. They do not measure the experience of a human viewer or predict how often your next run will work.

After the harness changes, a new FlashAttention run with the same brief passed at 8.5/10. It resumed from its saved draft after a disk interruption. The local voice stumbled on a possessive letter around 3:20. The writing guidance now discourages that phrasing. We did not regenerate the film to test the pronunciation change.

For the differential, we replayed review and rendering from saved generated material with a different critic. The revised film kept the wheel speeds consistent and distinguished the road and carrier frames. It still failed our check. At 4:55.5 the road condition said 20 N·m while the animated wheel readout showed 59 N·m. The final values agree, but the transition teaches the wrong thing. We left this film out of the showcase. No one edited any trial script or timeline by hand.
