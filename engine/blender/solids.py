"""Geometry primitives for educational animations. No I/O or drivers."""
from math import sin,cos,pi,radians
import bpy
from mathutils import Vector,Matrix


def between(a,b,t):
    return a+(b-a)*t


def ease(t, curve):
    t=max(0,min(1,t))
    if curve=='linear':
        return t
    if curve=='accelerate':
        return t*t
    if curve=='decelerate':
        return t*(2-t)
    return t*t*(3-2*t)


def interpolate(keys, prop, start, t):
    a=0
    for key in keys:
        if prop not in key:
            continue
        b=key['at']
        end=key[prop]
        if t < b:
            u=ease((t-a)/(b-a),key.get('ease'))
            if isinstance(end,list):
                return [between(x,y,u) for x,y in zip(start,end)]
            return between(start,end,u)
        a,start=b,end
    return start


def move(obj,spec,t):
    keys=spec.get('keys',[])
    def track(name,default):
        return interpolate(keys,name,spec.get(name,default),t)
    obj.location=track('position',[0,0,0])
    obj.rotation_euler=[radians(q) for q in track('rotation',[0,0,0])]
    obj.scale=track('scale',[1,1,1])


def custom_mesh(name,verts,faces):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(verts,[],faces)
    geo.validate()
    geo.update()
    obj=bpy.data.objects.new(name,geo)
    bpy.context.collection.objects.link(obj)
    return obj


def gear(spec):
    # A unit outer diameter, full-depth involute wheel with a turned face.
    # Profiles and synchronized keyframes come from shared/gears.ts.
    teeth=spec['outline']
    n=len(teeth)
    root=(spec['teeth']-2.5)/(2*(spec['teeth']+2))
    rings=[(.105,-.5),(.117,-.38),(root-.048,-.38),(root-.035,-.5),
           (None,-.5),(None,.5),(root-.035,.5),(root-.048,.38),(.117,.38),(.105,.5)]
    verts=[]
    for radius,z in rings:
        for x,y in teeth:
            scale=1 if radius is None else radius/(x*x+y*y)**.5
            verts.append((x*scale,y*scale,z))
    faces=[list(reversed(range(n))),list(range((len(rings)-1)*n,len(rings)*n))]
    for row in range(len(rings)-1):
        k=row*n
        for i in range(n):
            a,b=k+i,k+(i+1)%n
            faces.append([a,b,b+n,a+n])
    return custom_mesh(spec['id'],verts,faces)


def lathe(spec):
    n=96
    profile=spec['profile']
    verts=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),z) for r,z in profile for i in range(n)]
    faces=[]
    for row in range(len(profile)-1):
        base=n*row
        for i in range(n):
            a,b=base+i,base+(i+1)%n
            faces.append([a,b,b+n,a+n])
    faces.append(list(reversed(range(n))))
    faces.append(list(range(len(verts)-n,len(verts))))
    return custom_mesh(spec['id'],verts,faces)


def pipe(spec):
    data=bpy.data.curves.new(spec['id'],'CURVE')
    data.dimensions='3D'
    data.bevel_depth=spec.get('radius',.035)
    data.bevel_resolution=5
    data.resolution_u=10
    data.use_fill_caps=True
    spline=data.splines.new('BEZIER')
    spline.bezier_points.add(len(spec['points'])-1)
    for point,co in zip(spline.bezier_points,spec['points']):
        point.co=co
        point.handle_left_type=point.handle_right_type='AUTO'
    ob=bpy.data.objects.new(spec['id'],data)
    bpy.context.collection.objects.link(ob)
    return ob


def make(spec):
    kind=spec['kind']
    if kind=='group':
        ob=bpy.data.objects.new(spec['id'],None)
        bpy.context.collection.objects.link(ob)
        return ob
    if kind=='tube':
        return pipe(spec)
    if kind=='gear':
        ob=gear(spec)
    elif kind=='lathe':
        ob=lathe(spec)
    else:
        if kind=='sphere':
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.5,segments=64,ring_count=40)
        elif kind=='cylinder':
            bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=.5,depth=1)
        elif kind=='cone':
            bpy.ops.mesh.primitive_cone_add(vertices=96,radius1=.5,radius2=0,depth=1)
        elif kind=='torus':
            small=min(.239,spec.get('radius',.065))
            bpy.ops.mesh.primitive_torus_add(major_radius=.5-small,minor_radius=small,major_segments=88,minor_segments=28)
        else:
            bpy.ops.mesh.primitive_cube_add(size=1)
        ob=bpy.context.object
    ob.name=spec['id']
    ob.data.transform(Matrix.Diagonal(Vector((*spec.get('size',[1,1,1]),1))))
    for face in ob.data.polygons:
        face.use_smooth=kind in ('sphere','torus') or (kind in ('cone','cylinder','lathe') and len(face.vertices)<=4)
    amount=spec.get('bevel',.021 if kind in ('box','gear','cylinder','cone') else 0)
    if amount:
        bevel=ob.modifiers.new('Edge highlight','BEVEL')
        bevel.width=amount
        bevel.segments=4
        bevel.harden_normals=True
        bevel.limit_method='ANGLE'
        bevel.angle_limit=.38
        weight=ob.modifiers.new('Surface normals','WEIGHTED_NORMAL')
        weight.keep_sharp=True
    return ob


def wood(nodes,links,bs,tint):
    coord=nodes.new('ShaderNodeTexCoord')
    stretch=nodes.new('ShaderNodeVectorMath')
    stretch.operation='MULTIPLY'
    stretch.inputs[1].default_value=(1.1,9,13)
    links.new(coord.outputs['Object'],stretch.inputs[0])
    grain=nodes.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value=2.8
    grain.inputs['Detail'].default_value=5
    grain.inputs['Roughness'].default_value=.62
    links.new(stretch.outputs[0],grain.inputs['Vector'])
    tones=nodes.new('ShaderNodeValToRGB')
    tones.color_ramp.elements[0].color=(*(v*.42 for v in tint),1)
    tones.color_ramp.elements[0].position=.31
    tones.color_ramp.elements[1].color=(*(min(1,v*1.4) for v in tint),1)
    tones.color_ramp.elements[1].position=.69
    links.new(grain.outputs[0],tones.inputs['Fac'])
    links.new(tones.outputs['Color'],bs.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value=.007
    bump.inputs['Strength'].default_value=.19
    links.new(grain.outputs['Fac'],bump.inputs['Height'])
    links.new(bump.outputs['Normal'],bs.inputs['Normal'])
    bs.inputs['Coat Weight'].default_value=.13


def clip_material(mat,cut):
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    point=nodes.new('ShaderNodeNewGeometry')
    channel=nodes.new('ShaderNodeSeparateXYZ')
    links.new(point.outputs['Position'],channel.inputs[0])
    test=nodes.new('ShaderNodeMath')
    test.operation='LESS_THAN' if cut['keep']=='above' else 'GREATER_THAN'
    links.new(channel.outputs[cut['axis'].upper()],test.inputs[0])
    mixture=nodes.new('ShaderNodeMixShader')
    clear=nodes.new('ShaderNodeBsdfTransparent')
    output=nodes.get('Material Output')
    prior=output.inputs['Surface'].links[0].from_socket
    links.new(test.outputs[0],mixture.inputs[0])
    links.new(prior,mixture.inputs[1])
    links.new(clear.outputs[0],mixture.inputs[2])
    links.new(mixture.outputs[0],output.inputs['Surface'])
    return test.inputs[1]
