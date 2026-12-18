"""Original study of a silica shell, lens and contracting pupil. Art for the launch cut."""
import sys
from pathlib import Path
from math import sin, cos, pi, sqrt, atan2
from random import Random
from argparse import ArgumentParser
import bpy, bmesh
from mathutils import Vector, Euler

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'engine'/'blender'))
from render import configure, light, color, point_at

parser = ArgumentParser()
parser.add_argument('--width',type=int,default=1280)
parser.add_argument('--samples',type=int,default=8)
parser.add_argument('--first',type=int,default=0)
parser.add_argument('--last',type=int,default=0)
parser.add_argument('--output',type=Path,default=Path('.local/launch/shell'))
parser.add_argument('--project',action='store_true')
args=parser.parse_args()
args.output.mkdir(exist_ok=True,parents=True)
scene=configure({'width':args.width,'fps':30,'samples':args.samples})
scene.cycles.max_bounces=5
scene.cycles.glossy_bounces=3
scene.cycles.sample_clamp_indirect=4
scene.render.image_settings.compression=12
rng=Random(19)
U=rng.uniform
N=Vector((0,-1,0))
AX=Vector((1,0,0))
UP=Vector((0,0,1))
TAU=pi*2

def add(name,data=None,parent=None):
    ob=bpy.data.objects.new(name,data)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent=parent
    return ob

root=add('SILICA / exterior')
orb=add('LENS / interior')
eye=add('IRIS / muscle',parent=orb)

def material(name,tone,metal=0.,rough=.3,glow=0.,coat=.2,grain=0.):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    bs=nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color(tone),1)
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Coat Weight'].default_value=coat
    bs.inputs['Coat Roughness'].default_value=.12
    if glow:
        bs.inputs['Emission Color'].default_value=(*color(tone),1)
        bs.inputs['Emission Strength'].default_value=glow
    if grain:
        tex=nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=184.
        tex.inputs['Detail'].default_value=3.5
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=grain
        bump.inputs['Distance'].default_value=.012
        links.new(tex.outputs['Fac'],bump.inputs['Height'])
        links.new(bump.outputs[0],bs.inputs['Normal'])
    return mat

silver=material('Diatom / smoked mirror','#d7daca',.87,.208,coat=.6,grain=.18)
bone=material('Chitin / pearly','#cbc9ab',.53,.33,coat=.3,grain=.25)
nickel=material('Quicksilver','#d0d2d6',1,.115,coat=.45)
ink=material('Pupil / oil','#020303',.35,.243,coat=.02)
seal=material('Cassette / oxide','#292930',.69,.27,coat=.55,grain=.24)
acid=material('Photophore / chlorophyll','#cafa37',.22,.3,1.45,coat=.4)
iris=material('Retina / lichen','#819027',.48,.31,.23,coat=.3)
scar=material('Photophore / carmine','#ff3908',.31,.25,1.1)
warm=material('Retina / rust','#6f3015',.55,.32,.2)

def mesh(name,verts,faces,mat,parent=root,subdiv=0):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.materials.append(mat)
    data.update()
    for poly in data.polygons:poly.use_smooth=True
    ob=add(name,data,parent)
    if subdiv:
        mod=ob.modifiers.new('Capillary smoothing','SUBSURF')
        mod.levels=mod.render_levels=subdiv
    return ob

# A continuous double-sided shell. Adjacent Voronoi cells share outer
# walls and each aperture has its own rounded lip and inner surface.
def lace(count,rad,seed,material,name,front):
    b=bmesh.new()
    bmesh.ops.create_icosphere(b,subdivisions=count,radius=1.)
    b.verts.ensure_lookup_table()
    b.faces.ensure_lookup_table()
    rot=b.verts[0].co.rotation_difference(N)
    bmesh.ops.rotate(b,verts=list(b.verts),matrix=rot.to_matrix())
    normal=[v.co.normalized() for v in b.verts]
    def skin(v,offset):
        a=sin(v.x*5+v.z*3)*cos(v.y*5+v.x*2)*.036+sin(v.y*10+v.z*6)*.017
        return tuple(v.normalized()*(rad*(1+a)+offset))
    centers=[f.calc_center_median().normalized() for f in b.faces]
    verts=[skin(v,d) for d in (0,-.067*rad) for v in centers]
    faces=[]
    m=len(centers)
    for v in b.verts:
        c=v.co.normalized()
        x=c.orthogonal().normalized()
        y=c.cross(x)
        def order(j):
            d=centers[j]-c
            return atan2(d@y,d@x)
        outer=sorted([f.index for f in v.link_faces],key=order)
        inner=[i+m for i in outer]
        n=len(outer)
        if c@N>front:
            for j in range(n):
                k=(j+1)%n
                # Close the exposed rim at the central opening.
                common=set(b.faces[outer[j]].verts)&set(b.faces[outer[k]].verts)
                if any(q.co@N<=front for q in common):
                    faces.append([outer[k],outer[j],inner[j],inner[k]])
            continue
        ratio=U(.61,.85)
        if len(outer)==5:ratio=.51
        prev=outer
        for mult,offset in [(ratio+.055,.012),(ratio,.004),(ratio-.035,-.022),(ratio-.022,-.058),(ratio+.05,-.077),(1,-.067)]:
            if mult==1:current=inner
            else:
                current=[]
                for j in outer:
                    current.append(len(verts))
                    verts.append(skin(c.lerp(centers[j],mult).normalized(),offset*rad))
            for a in range(n):
                k=(a+1)%n
                faces.append([prev[a],prev[k],current[k],current[a]])
            prev=current
    b.free()
    ob=mesh(name,verts,faces,material,seed,2 if count<=3 else 1)
    return ob,normal

skin,locs=lace(3,1.46,root,silver,'Porous test / outer lip',.847)
web,_=lace(4,1.29,root,seal,'Reticulate interior',.76)

# Multiple polylines per object keep instancing and ray traversal inexpensive.
wires={}
def strand(points,radii,mat,parent=root,bev=2,closed=False):
    key=(mat.name,parent.name,bev)
    if key not in wires:
        data=bpy.data.curves.new(mat.name+' / set','CURVE')
        data.dimensions='3D'
        data.bevel_depth=1
        data.bevel_resolution=bev
        data.use_fill_caps=True
        data.resolution_u=2
        data.materials.append(mat)
        ob=add(mat.name+' / filaments',data,parent)
        wires[key]=data
    data=wires[key]
    spline=data.splines.new('POLY')
    spline.points.add(len(points)-1)
    for pt,xyz,r in zip(spline.points,points,radii):
        pt.co=(*xyz,1.)
        pt.radius=r
    spline.use_cyclic_u=closed

def ring(center,x,y,r,tube,mat,parent=root,count=96):
    strand([center+(x*cos(t*TAU/count)+y*sin(t*TAU/count))*r for t in range(count)],[tube]*count,mat,parent,3,True)

beads={}
def sphere(center,r,mat,parent=root,n=2):
    key=(mat.name,n)
    if key not in beads:
        data=bpy.data.meshes.new('Droplet')
        bm=bmesh.new()
        bmesh.ops.create_icosphere(bm,subdivisions=n,radius=1.)
        bm.to_mesh(data)
        bm.free()
        data.materials.append(mat)
        for f in data.polygons:f.use_smooth=True
        beads[key]=data
    ob=add(mat.name+' / droplet',beads[key],parent)
    ob.location=center
    ob.scale=(r,r,r)
    return ob

def lance(normal,l,j):
    x=normal.orthogonal().normalized()
    y=normal.cross(x).normalized()
    phase=U(0,TAU)
    def curve(k):
        turn=phase+k*.96
        return normal*(1.244+l*k)+.26*l*k**1.8*(cos(turn)*x+sin(turn)*y)
    h=U(.79,1.16)
    verts=[]
    faces=[]
    for i in range(23):
        k=i/22
        mid=curve(k)
        for q in range(12):
            a=q*pi/6+phase+k*1.75
            r=.098*h*(1-k)**2.6*(.76+.24*cos(q*pi*.5))+.014*h*(1-k)+.00012
            point=mid+r*(x*cos(a)+y*sin(a))
            verts.append(point)
            if i:
                f=(i-1)*12
                m=(q+1)%12
                faces.append([f+q,f+m,f+m+12,f+q+12])
    mesh('Stylus '+str(j),verts,faces,nickel if j%3 else bone,root,1)
    if j%3==0:
        for u in range(2):
            base=.37+.145*u
            left=curve(base)
            outward=(x if not u else -x)*.18
            pts=[left.lerp(curve(base+.24),t/10)+outward*(t/10)**1.6 for t in range(11)]
            strand(pts,[.029*(1-t/10)**2+.0004 for t in range(11)],nickel)
            sphere(left,.036,scar if u else acid)
    if j%4==0:
        e=curve(.715)
        ring(e,x,y,.044,.006,nickel,count=24)
        sphere(e,.022,acid)

for j,c in enumerate(locs):
    k=c@N
    if k>.84:continue
    if j%4==1 or j<12 or -.07<k<.08:
        lance(c,U(.61,1.02) if j>=12 else U(1.18,1.56),j)
    else:
        at=c*1.37
        x=c.orthogonal().normalized()
        y=c.cross(x).normalized()
        ring(at,x,y,.088,.009,nickel,count=27)
        if j%3:sphere(at,.051,scar if j%11==0 else iris)
        if j%5==0:
            for n in range(3):
                phase=U(0,TAU)
                def branch(s):
                    a=phase+s*1.65
                    return at+c*(s*.42)+x*(s*.153*cos(a))+y*(s*.11*sin(a))
                strand([branch(i/19) for i in range(20)],[.011*(1-i/24) for i in range(20)],bone)
                sphere(branch(1),.014,acid)
# Tension filaments just under the shell.
for j in range(39):
    norm=Vector([U(-1,1) for _ in range(3)]).normalized()
    x=norm.orthogonal().normalized()
    y=norm.cross(x)
    if abs(norm@N)>.61:ring(Vector(),x,y,U(1.16,1.29),.006,iris if j%4 else scar)

sphere(Vector(),1.106,seal,orb,6)
for r,c,material_ in [(1.01,.023,bone),(.95,.009,scar),(.76,.047,silver),(.705,.015,acid),(.686,.021,ink),(.663,.011,bone)]:
    ring(N*(sqrt(1.104**2-r*r)+.08),AX,UP,r,c,material_,orb,156)
for i in range(140):
    a=i*TAU/140
    d=AX*cos(a)+UP*sin(a)
    normal=N*.831+d*.556
    strand([normal*1.105,normal*(1.128+(i%5==0)*.066)],[.007,.003],acid if i%5==0 else bone,orb)
# Iris drawn from interleaved fibres following curved teardrop splines.
for i in range(525):
    a=i*TAU/525
    dr=U(.0,.11)
    phi=U(0,TAU)
    twist=U(-.092,.13)
    def fibre(u):
        rad=.267+dr+u*(.349-dr)
        az=a+twist*u+sin(20*u+phi)*.012+sin(5*u+phi)*.018
        return N*(sqrt(1.11**2-rad**2)+.023+.008*cos(phi+u*7))+(AX*cos(az)+UP*sin(az))*rad
    shade=rng.choice([iris,iris,ink,warm,scar,bone,acid])
    strand([fibre(t/20) for t in range(21)],[.005*(.56+.5*sin(pi*t/21)) for t in range(21)],shade,eye,1)
for j in range(4):
    r=.289+j*.018
    ring(N*(sqrt(1.11**2-r*r)+.042),AX,UP,r,.007,scar if j==1 else ink,eye)
lens=sphere(N*.99,.329,ink,eye,5)
lens.scale.y=.15
pupil=sphere(N*1.1,.26,ink,eye,5)
pupil.scale.y=.063
# Two sweeping sensor vanes curve off the equator.
for flank in [-1,1]:
    for stripe in range(6):
        a=stripe*.049
        pts=[]
        for i in range(111):
            s=i/110
            az=s*4.1+a
            x=(.65+.47*sin(.75*az)+.45*s)*flank
            z=.8*sin(az+.18)*flank
            y=cos(az+.18)
            v=Vector((x,y,z)).normalized()
            pts.append(v*(1.31+s*.94+.168*sin(az)+.012*stripe))
        strand(pts,[.018*(1-i/112)**1.18+.002 for i in range(111)],nickel if stripe%3 else scar)

world=bpy.data.worlds.new('Void')
scene.world=world
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=(.19,.23,.2,1)
bg.inputs['Strength'].default_value=.11
def strip(name,position,width,height,power,tint):
    light(name,position,power,tint,width)
    obj=bpy.data.objects[name]
    obj.data.shape='RECTANGLE'
    obj.data.size_y=height
strip('Left bank',(-4,-2,2),1.3,6,675,'#f9ffed')
strip('Right bank',(4,-3,.22),1.3,4.2,520,'#b9c4ff')
strip('Sharp rim',(.2,3,3),5.1,1.3,1220,'#dee3ff')
strip('Laser',(-2,-.8,-3),4.5,.28,395,'#c4f01e')
strip('Side',(2,1,-1.6),2,3.7,544,'#ff3d0c')
strip('Card',(-.1,-3.8,3.3),2.3,.2,255,'#ffffff')
camera=add('Scope',bpy.data.cameras.new('Macro'))
scene.camera=camera
camera.data.lens=62
camera.data.clip_start=.02
camera.data.clip_end=80
def animate(i):
    v=i/144.
    def ease(a,b):
        t=min(1,max(0,(i-a)/(b-a)))
        return t*t*(3-2*t)
    roll=ease(8,60)-ease(89,130)
    fast=ease(71,97)
    root.rotation_euler=Euler((.173*sin(v*TAU*1.4),-.45+v*.94+fast*1.8,.211*sin(v*TAU)+.98*roll))
    orb.rotation_euler=Euler((.037*sin(v*TAU*1.4),v*-.2,.031*sin(v*TAU)))
    y=.986+.045*cos(v*TAU*3)
    eye.scale=(y,1,y)
    pupil.scale.x=pupil.scale.z=.26+.045*sin(v*TAU*2)+.16*ease(113,126)-.11*ease(132,141)
    pupil.location.y=-1.086-.075*ease(113,126)
    distance=9.03-2.9*ease(0,17)+9.35*ease(18,52)+1.5*ease(55,77)-10.5*ease(89,120)-3.8*ease(128,144)
    camera.location=(.72*sin(TAU*v)+4*roll,-distance,.46*sin(TAU*v*2)+1.6*roll)
    point_at(camera,Vector())
    if args.project:
        for ob in [root,orb,eye,pupil,camera]:
            for k in ['rotation_euler','scale','location']:ob.keyframe_insert(data_path=k,frame=i+1)
scene.frame_end=145
if args.project:
    for n in range(145):animate(n)
    bpy.ops.wm.save_as_mainfile(filepath=str((args.output/'specimen.blend').resolve()),compress=True,check_existing=False)
else:
    for n in range(args.first,args.last+1):
        file=(args.output/('%04d.png'%n)).resolve()
        if file.exists():continue
        animate(n)
        scene.render.filepath=str(file)
        bpy.ops.render.render(write_still=True)
        print('Rendered',file,flush=True)
