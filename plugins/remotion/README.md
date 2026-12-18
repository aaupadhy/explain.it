# Optional Remotion renderer

This optional plugin turns local PNG illustrations into a silent H.264 MP4. It uses a fixed, trusted composition; scene files contain data only, never JavaScript. Install separately with Node 22:

```sh
cd plugins/remotion
npm ci
cd ../..
node plugins/remotion/render.mjs /absolute/path/scene.json /absolute/path/output.mp4
```

Remotion may download its local headless browser on first use. The scene format is:

```json
{
  "width": 1280, "height": 720, "fps": 30, "frames": 180,
  "headline": "How it works", "note": "A short explanation",
  "palette": "midnight",
  "slides": [{"file": "/absolute/path/illustration.png", "label": "A detail", "focus": [0.7, 0.5]}]
}
```

Use 1–4 slides, each displayed for an equal share of the frames. `note`, `label`, and `focus` are optional. Focus coordinates are normalized to the original image, from its top-left corner. Images are fitted to the frame; a subtle camera move can trim a small amount at the edges. A lower gradient supports captions. Different aspect ratios may leave space around the image. Slides crossfade, and focus coordinates drive a fine ring and pointer. Dimensions must be even integers from 320 to 3840, fps an integer from 1 to 60, and frames an integer from the slide count to 36000. Keep text concise; text length limits do not guarantee it fits every aspect ratio. No audio is produced. Rendering uses at most four concurrent workers, and Remotion reuses its downloaded browser.

Remotion is source-available, not OSI open source. Its license is separate from this project: individuals, eligible nonprofits, and teams of up to three people qualify for free use; other organizations may need a paid license, including for automated rendering. Check the current [license terms](https://www.remotion.dev/docs/license/pricing) before use.
