# Credits and media

The original explain.it code and authored lesson sources use the [MIT license](LICENSE). Keep that license with copies. Dependencies, reference meshes, model weights, generated outputs and user-provided files have their own provenance. A package manager install retrieves components under their respective licenses.

## Included examples

- The bundled 720p reference movies use the local Kokoro voice. The [Kokoro ONNX files](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) and [English timing model](https://huggingface.co/Xenova/wav2vec2-base-960h) are downloaded separately when needed. No model weights, provider accounts or ElevenLabs voice files ship with this checkout.
- The heart and lung meshes and the pictures made from them use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). **BodyParts3D, © The Database Center for Life Science**, [dataset](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html). Kristen Browne and Heidi Schlehlein (2022), [3D Reference Organ for Heart, Female v1.2](https://doi.org/10.48539/HBM384.VWVH.465). The [anatomy notice](engine/models/NOTICE.md) lists originals, hashes, modifications and credits. Surfaces were selected, repositioned, recolored, separated, sectioned and animated. These are teaching models. No endorsement is implied.
- The redwood lesson includes three illustrations generated with GPT Image 2 and a silent four-second clip generated with Veo 3.1 Fast via Treg. The [source](examples/redwood.json) records the shot descriptions. They illustrate a subject and do not document a real specimen or observation. Review the applicable provider terms before reusing this media.
- The math course links to its references in [the course source](examples/convex-optimization.json). The explanations, drawings and examples are original. No lecture recordings from the cited authors are included.
- The [launch film scripts](scripts/launch/README.md) contain original music synthesis, animation and edit instructions. The separately produced voice performances, raw recordings and assembled film stay outside this repository. Keep credits with the final film when sharing it.

## Optional tools

- [ManimGL](https://github.com/3b1b/manim) is Grant Sanderson’s original math animation library. The adapter invokes it in a separate local environment. No 3Blue1Brown footage or characters are used.
- [Blender](https://www.blender.org/about/license/) runs separately through the Python module. The checkout includes Python scene-building code and declarative shot descriptions.
- [Remotion](https://www.remotion.dev/docs/license) is a separately installed compositor with its own licensing conditions. The core studio runs without it. Review the current terms before enabling it.
- Font packages include their license files. The studio uses DM Sans, Newsreader, IBM Plex Mono, Noto, DejaVu and mathematical fonts from MathJax and KaTeX. The film uses Unbounded, Archivo, Geist and Geist Mono.

Review each lesson’s source list and any third-party assets before publishing an export. Keep the model credits with stills and videos when a publishing service strips metadata. Add attribution when registering new geometry. Use recordings only with appropriate permission.
