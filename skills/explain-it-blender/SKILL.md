---
name: explain-it-blender
description: Author, preview, critique, and render educational 3D shots for explain.it. Use when a lecture needs a spatial comparison, moving mechanism, biological cutaway, exploded view, or a camera move with tracked labels. Routes to the local Blender renderer via the explain.it CLI or MCP.
license: MIT
---

# Direct an educational shot

State the one thing a learner should see change. Identify a plausible wrong prediction and what motion would settle it. Plan the camera from that viewpoint. Prefer a 2D diagram or a mathematical animation for a purely quantitative argument. Use real reference geometry for anatomy and check the planned view against the source. Use a diagram alongside the anatomy when a path through the mesh is unknown.

## Prepare

Run commands in the explain.it checkout. If working from an installed copy of this skill, locate the checkout with `package.json` named `explain-it-studio`. Inspect `shared/blender.ts` for exact field limits, supported anatomy parts and validation. With the explain.it MCP server, the input schema of `preview_blender` provides the same contract. Read `examples/shots/section.json` for a cutaway, `examples/shots/right.json` for an exploded assembly or `examples/shots/pump-fill.json` for moving hinges.

Use Node 22.14 or newer, FFmpeg and FFprobe. `npm ci` installs the core. `npm run setup:blender` creates an isolated Python 3.13 environment using uv and the pinned bpy wheel. Skip setup if already configured. `BLENDER_PYTHON` can point at an existing compatible interpreter. `BLENDER_DEVICE=cpu` uses Cycles without a graphics session. Leave paid providers off. Do not run external scene scripts or open a network listener.

## Block the shot

Write plain JSON to a new file. The root fields are `scene`, `camera` and any optional `objects`, `parts`, `cut`, `labels`, `context`, `lens`, `aperture`, `lighting`, `background`, `floor` and `duration`. Use unique lowercase, hyphenated IDs beginning with a letter. Example of a pivot with a physical pin and a moving beam:

```json
{
  "scene": "objects",
  "duration": 4,
  "camera": [{ "at": 0, "yaw": -12, "pitch": 12, "width": 7, "target": [0, 0, 0] }],
  "objects": [
    {
      "id": "beam-pivot",
      "kind": "group",
      "keys": [
        { "at": 0, "rotation": [0, -14, 0] },
        { "at": 0.8, "rotation": [0, 14, 0] }
      ]
    },
    {
      "id": "beam",
      "kind": "box",
      "parent": "beam-pivot",
      "size": [5, 0.4, 0.32],
      "finish": "wood",
      "color": "#cd8641",
      "bevel": 0.04
    },
    {
      "id": "pin",
      "kind": "cylinder",
      "size": [0.25, 0.25, 0.58],
      "rotation": [90, 0, 0],
      "finish": "brass",
      "color": "#e6b04a"
    }
  ],
  "labels": [{ "text": "Pivot", "part": "pin", "point": [0, 0, 0.29], "side": "left", "y": 0.23 }]
}
```

- The camera at yaw 0 looks from negative Y. X points right, Z up, positive pitch down. Width is horizontal span at target. The visible height there is width × 9/16. Check the closest corners. Use a fixed camera when the mechanism already moves. A reveal needs parallax or a changing section.
- Time is 0 to 1. Give each camera key `at`, `target`, `width`, `yaw` and `pitch`. For transforms add `keys` with increasing `at` and changes to `rotation` (XYZ degrees), `position` or `scale`. `ease` belongs on the destination. Use `linear` for constant speed, `smooth` to ease both ends. The default pose applies until changed by interpolation.
- Use `group` for a joint, place its origin at the pivot, then define its children in local coordinates. Attach markers to the moving body they track. For a hinge verify the free end traces a circular arc while the pivot stays put. Check clearances through the whole sweep. Model contact, supports and stops. Be explicit about which parts are analogies. This is a kinematic renderer, not a dynamics solver.
- `box`, `cylinder`, `sphere`, `cone`, `torus` and `gear` have full XYZ `size` before transforms. Use a `lathe` with a radius-height `profile` revolved about Z, a `tube` with `points` and `radius` for a curved pipe. Gears illustrate ratios. Check tooth phase and engagement before using them. Finishes include `brass`, `steel`, `wood`, `matte`, `ceramic`, `tissue`, `glass` and `light`. Subtle bevels separate edges. Color should convey a relationship.
- Anatomy scenes include `cardiac` for exterior vessels, `thorax` for heart and lungs, and `chambers` for interior parts. Start at widths 8, 12.5 and 7 respectively. An atlas part's position is an offset from its original center. `context` can dim or isolate the named parts. The two heart atlases are different specimens. Preserve orientation and name a change of viewpoint. Never invent a flow path or simulate a heartbeat by scaling an entire organ.
- For labels, set `part` for a projected bounding-box center, `point` for a world coordinate, both for a local anchor, plus `side` and `y` as a fraction of screen height. Choose a visible surface. Verify the target, occlusion and elbow at more than one moment. One or two short labels suffice. Reserve attention for the evidence.

## Geometry you can verify

- Match gears with `meshWith`. In `examples/shots/transmission.json` only the driver's Z rotation is animated. Set `module` on the driver, give the follower its `teeth` and the driver ID, then let the engine place both sets of 25° involute teeth. The outside diameter is `module × (teeth + 2)`. The output rotates by the negative input angle times the tooth-count ratio. Check a permanent index at the start, after one pitch and after one revolution. A directly meshed pair turns in opposite directions.
- See `examples/shots/balance-lift.json` for a rigid lever with a parent pivot and attached hardware. Compute the net torque and initial angular acceleration before authoring a release. A balancing force is insufficient to demonstrate lift. Keep supports and load in contact.
- For an owner-supplied static GLB, use `npm run --silent studio -- register-model sculpture.glb --label "Sample" --credit "Creator, license, source"`. Record the returned ID, or inspect `list-models`. Use `kind: "model"` and the ID as `mesh`. The longest span is two units at scale one, centered and Z-up. Preserve original materials by omitting color and finish. Do not upload the source mesh. A connected director may see its title and rendered previews.
- To edit the real scene later, run `npm run --silent studio -- blender shot.json shot.blend --quality hd`. Open the output in Blender. Compare transforms, framing and credits with the JSON. Final 2D annotations are composed by the harness. Distribute source meshes only if permitted.

## Review before committing to a render

1. Use `preview_blender` with `shot` and `times` such as `[0,0.25,0.5,0.75,1]`. Or run `npm run --silent studio -- blender shot.json first.jpg --at 0 --quality draft` and repeat with distinct file names and fractions around contact or occlusion. The CLI protects existing outputs.
2. Actually inspect the frames. At player size, name the object that draws your eye first. Confirm the silhouette reads, the comparison is fair and the important change survives at small size. Look for penetration, floating parts, reversed motion, misleading labels, illegible shadows, crop and discontinuities. Correct the JSON and repeat. Reject a shot when the physical inference remains unclear.
3. For a clip use `render_blender` or `npm run --silent studio -- blender shot.json lesson.mp4 --quality hd`. `draft` is 960 × 540 at 24 fps, `hd` is 1280 × 720 at 30 fps, `full` is 1920 × 1080 at 30 fps. Review motion at normal speed. Clips are silent. Include the JSON with the result and preserve atlas credits from `engine/models/NOTICE.md`.
4. To keep a cue editable, set its `spatial` field to `{"state":"planned","why":"the visible inference","shot":...}` while retaining the fallback visual. Omit duration to time the move to speech. For a still use `stillAt` between 0 and 1. For a motion cue set `overlay:true` only if the program deliberately annotates this footage. Inspect the narration and overlays in the actual lesson. Reuse the final pose as the next shot's opening pose when appropriate.
