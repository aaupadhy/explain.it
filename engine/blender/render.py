"""Render an explain.it scene. Only the shipped stage runs in Blender.

The parent supplies validated data and changes into a private working folder.
There is no script, file name or URL field in an agent's scene description.
"""
from pathlib import Path
from math import radians, sin, cos, pi
import json
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector,Matrix

HERE = Path(__file__).resolve().parent
ENGINE = HERE.parent
ASSETS = ENGINE / 'models'
START = time.perf_counter()
sys.path.insert(0,str(HERE))
from solids import wood,clip_material,make,move,interpolate,between,ease


def color(hex_value):
    def linear(v):
        v /= 255
        return v / 12.92 if v < .04045 else ((v+.055) / 1.055)**2.4
    return tuple(linear(int(hex_value[i:i+2],16)) for i in (1,3,5))


def direction(yaw, pitch):
    a, b = radians(yaw), radians(pitch)
    return Vector((sin(a)*cos(b),-cos(a)*cos(b),sin(b)))


def point_at(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def light(name, location, watts, tint, size, target=(0,0,0)):
    lamp = bpy.data.lights.new(name, 'AREA')
    lamp.energy = watts
    lamp.color = color(tint)
    lamp.shape = 'DISK'
    lamp.size = size
    obj = bpy.data.objects.new(name,lamp)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    point_at(obj, target)


def studio(scene, key):
    world = bpy.data.worlds.new('Soft environment')
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = (.21,.28,.38,1)
    background.inputs['Strength'].default_value = .29
    if key=='micro':
        background.inputs['Color'].default_value=(.36,.04,.018,1)
        light('Membrane',(-3,-4,4.6),504,'#ffd2c6',3.8)
        light('Wall bounce',(4,-2.5,.1),204,'#d35941',4.3)
        light('Transmitted light',(1,3,1.8),926,'#ffa76c',2.4)
        light('Edge',(-2.3,1.7,-3),362,'#ff6046',2.1)
    elif key == 'daylight':
        light('Tall window',(-4,-4,6),985,'#fff0d5',4)
        light('Skylight',(3,-2,3),323,'#d4ecfc',5)
        light('Bounce',(3,4,3),617,'#ffefd5',3.3)
    else:
        light('Warm key',(-4,-4,5),785,'#ffdfc9',3.1)
        light('Cool fill',(3.5,-3.7,.9),235,'#bedaff',3.8)
        light('Rim',(2.7,2.9,4.3),1170,'#e9f9ff',2.4)
        light('Lower edge',(-3.3,1.8,-2.5),526,'#ffaf8e',2.3)
        light('Catch light',(-.8,-4.2,-1),63,'#ffffff',1.35)


def shader(name, base, finish, surface=False):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    bs=nodes.get('Principled BSDF')
    rgb=color(base)
    bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Roughness'].default_value={'tissue':.38,'ceramic':.29,'brass':.23,'steel':.27,'matte':.57,'glass':.14,'wood':.45}.get(finish,.38)
    if finish in ('brass','steel'):
        bs.inputs['Metallic'].default_value=.92
    if finish=='wood':
        wood(nodes,links,bs,rgb)
    if finish=='light':
        bs.inputs['Emission Color'].default_value=(*rgb,1)
        bs.inputs['Emission Strength'].default_value=2
    if finish=='glass':
        bs.inputs['Transmission Weight'].default_value=.84
        bs.inputs['IOR'].default_value=1.45
    if finish=='tissue' or surface:
        bs.inputs['Coat Weight'].default_value=.24 if surface else .20
        bs.inputs['Coat Roughness'].default_value=.28
        if surface:
            bs.inputs['Subsurface Weight'].default_value=.087
            bs.inputs['Subsurface Scale'].default_value=.062
        coords=nodes.new('ShaderNodeTexCoord')
        noise=nodes.new('ShaderNodeTexNoise')
        links.new(coords.outputs['Object'],noise.inputs['Vector'])
        noise.inputs['Scale'].default_value=13 if surface else 21
        noise.inputs['Detail'].default_value=5.5
        noise.inputs['Roughness'].default_value=.64
        tones=nodes.new('ShaderNodeValToRGB')
        tones.color_ramp.elements[0].position=.27
        tones.color_ramp.elements[0].color=(*(v*(.64 if surface else .79) for v in rgb),1)
        tones.color_ramp.elements[1].position=.73
        tones.color_ramp.elements[1].color=(*(min(1,v*(1.34 if surface else 1.18)+.005) for v in rgb),1)
        links.new(noise.outputs['Fac'],tones.inputs[0])
        links.new(tones.outputs['Color'],bs.inputs['Base Color'])
        micro=nodes.new('ShaderNodeTexNoise')
        links.new(coords.outputs['Object'],micro.inputs['Vector'])
        micro.inputs['Scale'].default_value=96 if surface else 131
        micro.inputs['Detail'].default_value=3
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.33 if surface else .10
        bump.inputs['Distance'].default_value=.021 if surface else .007
        links.new(micro.outputs['Fac'],bump.inputs['Height'])
        links.new(bump.outputs['Normal'],bs.inputs['Normal'])
    return mat


HEART={
 'wall':'#983831','aorta':'#c64d40','vena-cava':'#305878',
 'pulmonary-arteries':'#34698c','pulmonary-veins':'#cd5e4c',
 'coronary-arteries':'#ff946a','cardiac-veins':'#4d8da9',
 'mitral':'#f0dfbb','tricuspid':'#f0dfbb','pulmonary-valve':'#f4dfbd',
 'papillary-muscles':'#cf6353',
}


def exterior(lungs):
    manifest = json.loads((ENGINE.parent / 'scripts' / 'atlas' / 'parts.json').read_text())
    bpy.ops.import_scene.gltf(filepath=str(ASSETS/'cardiac.glb'), import_shading='NORMALS')
    parts={}
    for item in manifest['parts']:
        if not item.get('mergedInto'):
            parts.setdefault(item['part'],[]).append(bpy.data.objects[item['id']])
    if lungs:
        # The small teaching crop ends near the branching point. Replace it
        # with the same atlas's original pulmonary trees in their own space.
        for key in ('pulmonary-arteries','pulmonary-veins'):
            for piece in parts.pop(key):
                piece.name='clipped-'+piece.name
                piece.hide_render=True
        data=json.loads((ENGINE.parent / 'scripts' / 'atlas' / 'lungs.json').read_text())
        bpy.ops.import_scene.gltf(filepath=str(ASSETS/'lungs.glb'),import_shading='NORMALS')
        for item in data['parts']:
            parts.setdefault(item['part'],[]).append(bpy.data.objects[item['id']])
    for key in ('aorta','vena-cava','pulmonary-arteries','pulmonary-veins'):
        for obj in parts[key]:
            wall=obj.modifiers.new('Vessel wall','SOLIDIFY')
            wall.thickness=.019
            wall.offset=-1
    return parts, {**HEART,'airways':'#e5c8a0','left-lung':'#bf7068','right-lung':'#bf7068'}


def chambers(catalog):
    bpy.ops.import_scene.gltf(filepath=str(ASSETS/'human-heart.glb'), import_shading='NORMALS')
    parts={}
    colors={}
    origin=Vector((.036,.054,.445))
    scale=Matrix.Scale(19.5,4) @ Matrix.Translation(-origin)
    for key,entry in catalog.items():
        parts[key]=[]
        colors[key]=entry['color']
        for name in entry['meshes']:
            obj=bpy.data.objects[name]
            obj.data.transform(scale @ obj.matrix_world)
            obj.parent=None
            obj.matrix_world=Matrix.Identity(4)
            obj.data.update()
            parts[key].append(obj)
    return parts,colors


def pivot(name,objects):
    group=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)
    extent=[obj.matrix_world @ Vector(p) for obj in objects for p in obj.bound_box]
    center=Vector([.5*(min(p[i] for p in extent)+max(p[i] for p in extent)) for i in range(3)])
    for obj in objects:
        obj.parent=group
        obj.matrix_parent_inverse=Matrix.Translation(-center)
    group.location=center
    return group,center


def library_mesh(spec):
    # Always read the pre-verified, local copy staged by the parent. The
    # registered GLB has no cameras, skins, animations or external resources.
    identifier=spec['mesh']
    if len(identifier)!=64 or any(c not in '0123456789abcdef' for c in identifier):
        raise ValueError('Invalid geometry id')
    previous=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(Path(identifier+'.glb').resolve()), import_shading='NORMALS',import_pack_images=True)
    bpy.context.view_layer.update()
    fresh=[obj for obj in bpy.data.objects if obj not in previous]
    objects=[obj for obj in fresh if obj.type=='MESH']
    # Take the bounds after transforming vertices. Local bounding boxes can
    # overestimate the size of rotated objects considerably.
    low=[float('inf')]*3
    high=[-float('inf')]*3
    for obj in objects:
        matrix=obj.matrix_world.copy()
        for vert in obj.data.vertices:
            point=matrix @ vert.co
            for i in range(3):
                low[i]=min(low[i],point[i])
                high[i]=max(high[i],point[i])
    center=Vector([(lo+hi)/2 for lo,hi in zip(low,high)])
    factor=2/max(hi-lo for lo,hi in zip(low,high))
    norm=Matrix.Scale(factor,4) @ Matrix.Translation(-center)
    group=bpy.data.objects.new(spec['id'],None)
    bpy.context.collection.objects.link(group)
    poses=[(obj,obj.matrix_world.copy()) for obj in objects]
    for obj,matrix in poses:
        obj.parent=group
        obj.matrix_parent_inverse=Matrix.Identity(4)
        obj.matrix_basis=norm @ matrix
    for obj in fresh:
        if obj.type!='MESH':
            bpy.data.objects.remove(obj,do_unlink=True)
    return group,objects


def arrange(shot,options):
    atlas=shot['scene']
    parts,tones=({},{})
    if atlas in ('cardiac','thorax'):
        parts,tones=exterior(atlas=='thorax')
    elif atlas=='chambers':
        parts,tones=chambers(options['chambers'])
    selected={p['id']:p for p in shot.get('parts',[])}
    cut=shot.get('cut')
    targets,poses,planes={},{},[]
    def paint(key,mat,objects):
        if cut and (not cut.get('parts') or key in cut['parts']):
            planes.append(clip_material(mat,cut))
        for obj in objects:
            obj.data.materials.clear()
            obj.data.materials.append(mat)
    for key,objects in parts.items():
        spec=selected.get(key,{})
        if shot.get('context')=='isolate' and not spec:
            for obj in objects:
                obj.hide_render=True
            continue
        dim=shot.get('context')=='dim' and not spec
        tint='#485363' if dim else spec.get('color',tones[key])
        material=shader(key,tint,'matte' if dim else 'tissue',(key=='wall' or key.endswith('-lung')) and not dim)
        paint(key,material,objects)
        for obj in objects:
            obj.data.polygons.foreach_set('use_smooth',[True]*len(obj.data.polygons))
        group,center=pivot(key,objects)
        targets[key]=group
        poses[key]=(group,spec,center)
    for spec in shot.get('objects',[]):
        key=spec['id']
        if spec['kind']=='model':
            obj,objects=library_mesh(spec)
        else:
            obj=make(spec)
        targets[key]=obj
        poses[key]=(obj,spec,Vector())
        if 'parent' in spec:
            obj.parent=targets[spec['parent']]
        if spec['kind']=='model':
            if spec.get('finish') or spec.get('color'):
                paint(key,shader(key,spec.get('color','#e4d1ad'),spec.get('finish','ceramic')),objects)
            elif cut and (not cut.get('parts') or key in cut['parts']):
                for piece in objects:
                    if not len(piece.material_slots):
                        piece.data.materials.append(shader(key,'#e4d1ad','ceramic'))
                    for slot in piece.material_slots:
                        slot.link='OBJECT'
                        current=slot.material
                        mat=current.copy() if current and current.node_tree else shader(key,'#e4d1ad','ceramic')
                        slot.material=mat
                        planes.append(clip_material(mat,cut))
        elif spec['kind']!='group':
            paint(key,shader(key,spec.get('color','#e4d1ad'),spec.get('finish','ceramic')),[obj])
            if spec.get('mark'):
                mark=spec['mark']
                diameter,_,height=spec['size']
                step=diameter/(spec['teeth']+2)
                angle=2*pi*mark['tooth']/spec['teeth']
                r=(spec['teeth']/2+.01)*step
                index=make({'id':key+'-index','kind':'cylinder','size':[.92*step,.92*step,.06*step],'bevel':.02*step})
                index.parent=obj
                index.location=(r*cos(angle),r*sin(angle),height/2+.013*step)
                paint(key,shader(key+'-index',mark.get('color','#fff9db'),'light'),[index])
    if 'floor' in shot:
        bpy.ops.mesh.primitive_plane_add(size=136,location=(0,0,shot['floor']))
        colors={'slate':'#1e2938','black':'#0b0f17','ivory':'#e1d3bb','forest':'#13342c','plasma':'#391018'}
        floor=shader('Floor',colors[shot.get('background','slate')],'matte')
        bpy.context.object.data.materials.append(floor)
    def update(t):
        for obj,spec,origin in poses.values():
            move(obj,spec,t)
            obj.location+=origin
        if cut:
            start,end=cut.get('start',0),cut.get('end',1)
            d=between(cut['from'],cut['to'],ease((t-start)/(end-start),'smooth'))
            for socket in planes:
                socket.default_value=d
        bpy.context.view_layer.update()
    def keyframe(frame):
        for obj,spec,_ in poses.values():
            if not spec.get('keys'):
                continue
            for prop in ('location','rotation_euler','scale'):
                obj.keyframe_insert(data_path=prop,frame=frame)
        for socket in planes:
            socket.keyframe_insert(data_path='default_value',frame=frame)
    return targets,update,keyframe


def project_labels(scene,cam,labels,targets,t):
    result=[]
    for item in labels:
        start,end=item.get('start',0),item.get('end',1)
        if not start<=t<=end:
            continue
        p=Vector(item.get('point',[0,0,0]))
        if 'part' in item:
            p=targets[item['part']].matrix_world @ p
        v=world_to_camera_view(scene,cam,p)
        if v.z<=0 or not 0<v.x<1 or not 0<v.y<1:
            raise ValueError(f"Callout target off camera at {t:.3f}: {item['text']}")
        opacity=min(ease((t-start)/.075,'smooth') if start>0 else 1,ease((end-t)/.075,'smooth') if end<1 else 1)
        result.append({**item,'x3':v.x,'y3':1-v.y,'opacity':opacity})
    return result


def camera(scene, spec):
    lens=bpy.data.cameras.new('Camera')
    cam=bpy.data.objects.new('Camera',lens)
    bpy.context.collection.objects.link(cam)
    lens.lens=spec.get('lens',67)
    if 'aperture' in spec:
        lens.dof.use_dof=True
        lens.dof.aperture_fstop=spec['aperture']
        lens.dof.aperture_blades=8
    scene.camera=cam
    return cam


def configure(options):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.use_scripts_auto_execute=False
    scene=bpy.context.scene
    scene.render.resolution_percentage=100
    scene.render.resolution_x=options['width']
    scene.render.resolution_y=options['width']*9//16
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.image_settings.compression=12
    scene.render.film_transparent=True
    scene.render.use_persistent_data=True
    scene.render.fps=options['fps']
    scene.render.engine=options.get('engine','CYCLES')
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    if scene.render.engine=='CYCLES':
        scene.cycles.samples=options.get('samples',6)
        scene.cycles.max_bounces=3
        scene.cycles.transparent_max_bounces=20
        scene.cycles.use_denoising=True
        scene.cycles.use_adaptive_sampling=False
        prefs=bpy.context.preferences.addons['cycles'].preferences
        devices={d[0] for d in prefs.get_device_types(bpy.context)}
        for backend in (() if options.get('cpu') else ('OPTIX','METAL','CUDA','HIP','ONEAPI')):
            if backend not in devices:
                continue
            prefs.compute_device_type=backend
            prefs.get_devices()
            if not any(d.type==backend for d in prefs.devices):
                continue
            for d in prefs.devices:
                d.use=(d.type==backend)
            scene.cycles.device='GPU'
            print("Device",backend,flush=True)
            break
    else:
        scene.eevee.taa_render_samples=options.get('samples',12)
        scene.eevee.use_fast_gi=True
        scene.eevee.fast_gi_distance=.23
    return scene


def render(options):
    scene=configure(options)
    shot=options['shot']
    studio(scene,shot.get('lighting','studio'))
    cam=camera(scene,shot)
    targets,update,animate=arrange(shot,options)
    project=options.get('project')
    if project:
        scene.frame_start=1
        scene.frame_end=len(options['times'])
        scene.render.filepath='//frames/'
        bpy.context.preferences.edit.keyframe_new_interpolation_type='LINEAR'
    last_camera_rotation=None
    for i,t in enumerate(options['times']):
        keys=shot['camera']
        view={k:interpolate(keys,k,keys[0][k],t) for k in ('target','yaw','pitch','width')}
        target=Vector(view['target'])
        cam.location=target+direction(view['yaw'],view['pitch'])*(view['width']*cam.data.lens/36)
        point_at(cam,target)
        if cam.data.dof.use_dof:
            cam.data.dof.focus_distance=(target-cam.location).length
        update(t)
        labels=project_labels(scene,cam,shot.get('labels',[]),targets,t)
        if project:
            frame=i+1
            if last_camera_rotation is not None:
                orientation=cam.rotation_euler.copy()
                orientation.make_compatible(last_camera_rotation)
                cam.rotation_euler=orientation
            last_camera_rotation=cam.rotation_euler.copy()
            cam.keyframe_insert(data_path='location',frame=frame)
            cam.keyframe_insert(data_path='rotation_euler',frame=frame)
            if cam.data.dof.use_dof:
                cam.data.dof.keyframe_insert(data_path='focus_distance',frame=frame)
            animate(frame)
            continue
        Path(f'labels-{i:05}.json').write_text(json.dumps(labels))
        scene.render.filepath=str(Path(f'img-{i:05}.png').resolve())
        bpy.ops.render.render(write_still=True)
        print(f'Frame {i} {time.perf_counter()-START:.3f}',flush=True)
    if project:
        data=bpy.data.texts.new('shot.json')
        data.write(json.dumps(project['source'],indent=2,ensure_ascii=False))
        if project.get('credits'):
            notice=bpy.data.texts.new('Credits.txt')
            notice.write(project['credits'])
        scene.frame_set(1)
        bpy.ops.object.select_all(action='DESELECT')
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    area.spaces.active.region_3d.view_perspective='CAMERA'
                    area.spaces.active.overlay.show_overlays=False
        bpy.ops.wm.save_as_mainfile(filepath=str(Path('shot.blend').resolve()),compress=True,check_existing=False)


if __name__ == '__main__':
    render(json.loads(Path('shot.json').read_text()))
