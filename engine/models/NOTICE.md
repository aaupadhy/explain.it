# Human heart

[3D Reference Organ for Heart, Female v1.2](https://doi.org/10.48539/HBM384.VWVH.465) by Kristen Browne and Heidi Schlehlein (2022), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Atlas metadata and citation](https://cdn.humanatlas.io/hra-releases/v1.2/docs/ref-organs/heart-female.html).

The [original GLB](https://ccf-ontology.hubmapconsortium.org/objects/v1.2/VH_F_Heart.glb) is distributed unchanged as `human-heart.glb`. SHA-256 `9afdfb2ccf926869813582cfe150dce8cb28377417a968a4f29a5b8dc060428b`. The renderer reorients, recolors, separates and labels parts for teaching. The anatomy is a reference specimen. The visual colors and separated views are illustrative. No endorsement is implied.

Library credit to Kristen Browne, Heidi Schlehlein, Bruce W. Herr II, Ellen Quardokus, Andreas Bueckle and Katy Börner (2022), HuBMAP CCF 3D Reference Object Library.

## BodyParts3D

**BodyParts3D, © The Database Center for Life Science**. The [Life Science Database Archive](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html) distributes these data under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Its [license notice of November 26, 2026](https://dbarchive.biosciencedbc.jp/update_histories/180) explains the legacy license comments in some source files.

The `cardiac.glb` and `lungs.glb` assets adapt a selection of meshes from the [BodyParts3D 3.0 OBJ archive](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/BodyParts3D_3.0_obj_95.zip). Each manifest in `scripts/atlas` lists the FMA identifiers, source names, input hashes, and geometry edits. The preparation step shifts origin and scale, joins coincident vertices, crops vessels, removes selected isolated fragments, smooths selected surfaces and converts the result to glTF. Blender recolors, sections, separates and labels structures for the lesson. The colors, cut planes, circulation schematic and working pump are educational illustrations. They do not represent measured blood flow or a diagnostic model. No endorsement is implied.

| Shipped file  | SHA-256                                                            |
| ------------- | ------------------------------------------------------------------ |
| `cardiac.glb` | `b1acbb58ce47773729fafae0380bd6009494ef780ee9c942265ba4592b0d992a` |
| `lungs.glb`   | `252ed711cd258f6532fd2bee1738de1425f8b03b5e17a25a2643c7fd21f5764b` |

To rebuild, download the source ZIP separately and run the following after `npm run setup:blender`. The two files share an origin. Blender builds can change the bytes of the GLB container even when its geometry is identical.

```sh
.local/blender/bin/python -I scripts/atlas/build.py BodyParts3D_3.0_obj_95.zip engine/models/cardiac.glb
.local/blender/bin/python -I scripts/atlas/build.py BodyParts3D_3.0_obj_95.zip engine/models/lungs.glb --lungs
```

If distributing a model or a render separately, include the appropriate credit, source, license and description of changes. The project’s MIT license covers its original code and lesson sources. These reference meshes retain their own licenses.
