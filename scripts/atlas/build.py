"""Build a registered teaching model from the BodyParts3D 3.0 polygon archive.

Run in the isolated bpy environment. The input directory contains only
identified, hash-checked Wavefront geometry files. Ignore any OBJ directives
except for the vertex and triangle coordinate records.
"""
import hashlib
import json
import sys
import tempfile
import zipfile
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
ORIGIN = Vector((21, -119, 1260))
SCALE = 50


def read_geometry(path):
    vertices, faces = [], []
    with path.open() as handle:
        for row in handle:
            if row.startswith("v "):
                vertices.append((Vector(tuple(map(float, row.split()[1:]))) - ORIGIN) / SCALE)
            elif row.startswith("f "):
                faces.append(tuple(int(v.split("/")[0]) - 1 for v in row.split()[1:]))
    return vertices, faces


def crop(bm, axis, limit, direction):
    n = [0, 0, 0]
    n[axis] = direction
    center = [0, 0, 0]
    center[axis] = (limit - ORIGIN[axis]) / SCALE
    bmesh.ops.bisect_plane(
        bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
        dist=0.00001, plane_co=center, plane_no=n, clear_outer=True,
    )


def shape(path, identity):
    name = identity["id"]
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(*geometry_args(path))
    geo.validate()
    geo.update()
    bm = bmesh.new()
    bm.from_mesh(geo)
    # The atlas contains split vertices along shared triangle boundaries.
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
    for axis, limit, direction in identity.get('clip', []):
        crop(bm, axis, limit, direction)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    if threshold := identity.get('minIsland'):
        pending = set(bm.verts)
        discard = []
        while pending:
            component = [pending.pop()]
            for vertex in component:
                for edge in vertex.link_edges:
                    other = edge.other_vert(vertex)
                    if other in pending:
                        component.append(other)
                        pending.remove(other)
            if len(component) < threshold:
                discard.extend(component)
        bmesh.ops.delete(bm, geom=discard, context='VERTS')
    for face in bm.faces:
        face.smooth = True
    bm.to_mesh(geo)
    bm.free()
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    if identity.get('soften'):
        mod = obj.modifiers.new(name="Smooth segmentation artifacts", type='SMOOTH')
        mod.factor = .51
        mod.iterations = identity["soften"]
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for modifier in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    print(name, len(geo.vertices), [round(q, 2) for q in obj.dimensions], flush=True)
    obj.select_set(False)


def geometry_args(path):
    verts, faces = read_geometry(path)
    return verts, [], faces


def join_aorta():
    """Loft the two pairs of matching section rims across the atlas seams."""
    chunks = [bpy.data.objects[key] for key in ('FMA3736','FMA3768','FMA3784')]
    bm=bmesh.new()
    for index, chunk in enumerate(chunks):
        part=bmesh.new()
        part.from_mesh(chunk.data)
        crop(part, 2, 1304 if index == 1 else 1301, -1 if index == 1 else 1)
        part.to_mesh(chunk.data)
        part.free()
        bm.from_mesh(chunk.data)
    for side in (1,-1):
        rings=[edge for edge in bm.edges if edge.is_boundary and
               all(side * (v.co.y * SCALE + ORIGIN.y + 93) > 0 and
                   min(abs(v.co.z*SCALE+ORIGIN.z-lim) for lim in (1301,1304)) < .002 for v in edge.verts)]
        print("Join aortic boundary",side,len(rings),flush=True)
        bmesh.ops.bridge_loops(bm,edges=rings)
        seam=list({v for e in rings for v in e.verts})
        for _ in range(4):
            bmesh.ops.smooth_vert(bm,verts=seam,factor=.37,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    for face in bm.faces:
        face.smooth=True
    bm.normal_update()
    bm.to_mesh(chunks[0].data)
    bm.free()
    for chunk in chunks[1:]:
        bpy.data.objects.remove(chunk,do_unlink=True)


def build(source, target,manifest):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.use_scripts_auto_execute = False
    for item in manifest["parts"]:
        path = source / (item["id"] + ".obj")
        if hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]:
            raise ValueError(f"Unexpected geometry for {path.name}")
        shape(path, item)
    if manifest.get('seam')=='aorta':
        join_aorta()
    bpy.ops.export_scene.gltf(
        filepath=str(target.resolve()), export_format='GLB',
        export_texcoords=False, export_materials='NONE', export_animations=False,
        export_yup=True, export_cameras=False, export_lights=False,
    )


if __name__ == "__main__":
    source, target = map(Path, sys.argv[1:3])
    manifest=json.loads((ROOT / ("lungs.json" if "--lungs" in sys.argv[3:] else "parts.json")).read_text())
    if source.is_dir():
        build(source, target,manifest)
    else:
        with tempfile.TemporaryDirectory() as workspace, zipfile.ZipFile(source) as archive:
            dest = Path(workspace)
            names = {Path(i.filename).name: i for i in archive.infolist()}
            for item in manifest['parts']:
                name = item['id'] + '.obj'
                if names[name].file_size > 64_000_000:
                    raise ValueError("Unexpected geometry size")
                (dest / name).write_bytes(archive.read(names[name]))
            build(dest, target,manifest)
