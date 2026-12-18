# Where did the four cents come from?

The proof assumes every nearby plan costs at least $10. Suppose a distant feasible plan costs $6. A point one hundredth of the way along the segment is still close enough in this picture. Its cost is at most 0.99 × $10 + 0.01 × $6 = $9.96 by convexity. The four cents is a guaranteed drop. The actual cost might fall further.

The numbers explain the drawing. The proof needs one more step. However narrow the neighborhood, take a positive fraction small enough to stay inside it. A strictly cheaper plan makes the straight line strictly cheaper at every such fraction. That leaves no possible cost for the nearby point.

## Reproduce the edit

These are saved example replies. Use them to test a real edit without an API key. The only network use needed after installing dependencies is the first local speech and timing model download. This walkthrough uses a fresh library and a new output file. Run from the checkout in a POSIX shell, after setup.

```sh
work=$(mktemp -d)
export EXPLAIN_HOME="$work/library"
node bin/explain-it.mjs demo
node bin/explain-it.mjs timeline convex-optimization --lesson proof
node bin/explain-it.mjs inspect convex-optimization --lesson proof --at 155 --frame "$work/pause.jpg"
node bin/explain-it.mjs ask convex-optimization "Where did the four cents come from?" \
  --lesson proof --at 155 --reply examples/edits/four-cents-answer.json
node bin/explain-it.mjs revise convex-optimization "$work/recut.json" \
  --lesson proof --at 155 --scope insert \
  --change "Split the four dollars into 100 equal groups." \
  --reply examples/edits/four-cents.json > "$work/edit.json"
base=$(node -p 'require(process.argv[1]).base' "$work/edit.json")
node bin/explain-it.mjs quote "$work/recut.json" --update convex-optimization --base "$base"
node bin/explain-it.mjs render "$work/recut.json" --update convex-optimization \
  --base "$base" --label "Where the four cents came from" --quality hd --max-characters 0
EXPLAIN_PORT=4318 node bin/explain-it.mjs studio
```

[Play the edited proof](http://127.0.0.1:4318/#/watch/convex-optimization/proof?t=155). The extra shot starts after the line that mentions the four cents. Use **Versions** to inspect the previous edition. The other five movies keep their original IDs. On a fresh library the quote should report `recoveredLines: 28`, `uncachedCharacters: 129`, `requestsAtMost: 1` and zero cloud characters. Only the new sentence needs speech. On the reference run, the local voice added 9.6 seconds. Different voices and speeds will change that timing.

Stop this temporary server with Ctrl+C. Run `unset EXPLAIN_HOME` in this shell before returning to your usual library. Your test library remains at `$work/library` until you remove it.

## Make a different cut

Skip `--reply` on `ask` to get the exact prompt. On `revise` omit both the output filename and `--reply` to get its editing contract. Your agent can write new replies, or you can choose a connected teacher using `--provider` in place of `--reply`. Use a fresh output path each time. Times refer to the edition you inspected. A recording with different delivery will have different timestamps.

`--scope beat` replaces the current line. Use `--through` with the end time for an inclusive range within the section. `--scope insert` leaves the original cue in place. `--scope section` and `--scope lesson` widen the edit. A connected teacher can also use `remaining` and `course`. With a teacher, `--direct --review` requests a visual pass on the edited cues.
