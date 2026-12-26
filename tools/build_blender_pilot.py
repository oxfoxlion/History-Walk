"""Create the first editable Florence streetscape and a batched web overlay.
Coordinates: projected metres, east X / north Y / up Z. The existing web shell
and its collision geometry remain authoritative. All facade/roof/paving details
and heights are illustrative, not measurements or a surveyed historic model.
Run: blender -b --factory-startup -t 2 --python tools/build_blender_pilot.py
"""
from pathlib import Path
from collections import defaultdict
from math import hypot, floor, sin, cos, pi
import json, random
import bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24 # preserve centimetre-level facade separation in city coordinates
from mathutils import Vector, Quaternion
from mathutils.geometry import delaunay_2d_cdt

ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))
OUT=ROOT/'assets'/'blender'
WEB=ROOT/'public'/'models'
OUT.mkdir(parents=True, exist_ok=True)
WEB.mkdir(parents=True, exist_ok=True)
RADIUS=82.0
SPECIAL=set(json.loads((ROOT/'src/content/florence-landmarks.json').read_text())['buildingIds'])|{'osmPitti1637338','osmStation3324492','osmR21745400','osmW1394832039','osmW1394832041','osmW480015428'}|{'osmW599900778','osmW24883267','osmW449369047','osmW449369043'}
ROOFS_FILE=ROOT/'assets/blender/lidar-roof-samples.json'
SAMPLED_ROOFS=json.loads(ROOFS_FILE.read_text()) if ROOFS_FILE.exists() else {}
rng=random.Random(45)

# Keep the first pilot near the actual in-game starting point.
def close_ring(ring):
    pts=[]
    for x,y in ring:
        p=(float(x),float(y))
        if not pts or hypot(p[0]-pts[-1][0],p[1]-pts[-1][1])>.005:
            pts.append(p)
    if len(pts)>2 and hypot(pts[0][0]-pts[-1][0],pts[0][1]-pts[-1][1])<.005:
        pts.pop()
    return pts
def area(ring):
    return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:]+ring[:1]))*.5
def ccw(ring):
    return ring if area(ring)>0 else list(reversed(ring))
def in_ring(x,y,ring):
    inside=False
    for a,b in zip(ring,ring[1:]+ring[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return inside
def in_poly(x,y,rings):
    return in_ring(x,y,rings[0]) and not any(in_ring(x,y,r) for r in rings[1:])
def bbox(ring):
    return min(p[0] for p in ring),min(p[1] for p in ring),max(p[0] for p in ring),max(p[1] for p in ring)
def distance_to_edge(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/max(1e-10,dx*dx+dy*dy)))
    return hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
ALL=[]
for b in DATA['buildings']:
    for raw in b['polygons']:
        rings=[close_ring(r) for r in raw]
        rings=[r for r in rings if len(r)>=3]
        if not rings:continue
        rings=[ccw(rings[0])]+[list(reversed(ccw(r))) for r in rings[1:]]
        ALL.append((b,rings,bbox(rings[0])))
PILOT=[(b,r,bb) for b,r,bb in ALL if b['id'] not in SPECIAL and bb[0]<RADIUS and bb[2]>-RADIUS and bb[1]<RADIUS and bb[3]>-RADIUS]
grid=defaultdict(list)
for _,r,bb in ALL:
    for cx in range(floor(bb[0]/32),floor(bb[2]/32)+1):
        for cy in range(floor(bb[1]/32),floor(bb[3]/32)+1):grid[cx,cy].append((r,bb))
def occupied(x,y):
    for r,bb in grid.get((floor(x/32),floor(y/32)),[]):
        if bb[0]<=x<=bb[2] and bb[1]<=y<=bb[3] and in_poly(x,y,r):return True
    return False


bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.length_unit='METERS'
scene['source']=DATA['source']
scene['source_url']=DATA['sourceUrl']
scene['detail_note']='Real plan geometry; representative lidar-derived heights and sampled roofs where available. Illustrative facade details and paving; not surveyed elevations.'
scene['origin_epsg3003']=str(DATA['origin'])
def collection(name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
BASE=collection('01 GIS building shells (reference)')
DETAIL=collection('02 Facades and roofs (web export)')
PAVING=collection('03 Pilot paving (web export)')
CAMERA=collection('04 Preview camera')

def linear(c):
    c=c/255
    return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def mat(name,col,rough=.86):
    m=bpy.data.materials.new(name);m.use_nodes=True
    rgb=tuple(linear(int(col[i:i+2],16)) for i in (0,2,4))+(1,)
    m.diffuse_color=rgb
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=rgb;p.inputs['Roughness'].default_value=rough
    return m
materials={}
for name,col in {
    'Plaster ochre':'d8ba8c','Plaster cream':'e1d2b3','Plaster rose':'cfa48d','Plaster honey':'d7ac78',
    'Plaster linen':'cbbda5','Pietra rustica':'a89a87','Stone trim':'c8b49a','Window recess':'342b26',
    'Glass bluegrey':'506065','Shutters olive':'53634b','Shutters teal':'4e6662','Wood doors':'635048',
    'Roof tile':'b06444','Roof warm':'a95739','Roof weathered':'9d654d'
}.items(): materials[name]=mat(name,col)
facades=['Plaster ochre','Plaster cream','Plaster rose','Plaster honey','Plaster linen']
roof_mats=['Roof tile','Roof warm','Roof weathered']
color_names={'red':'a65c42','brown':'895c49','grey':'8b8984','gray':'8b8984','black':'4b4b48','white':'e7e1d6','orange':'bf7952','yellow':'d5bf83','beige':'cbbda5','cream':'e1d2b3','green':'70806a','blue':'7b8d9d'}
def clean_color(c):
    if not c:return None
    c=str(c).strip().lower().lstrip('#');c=color_names.get(c,c)
    return c if len(c)==6 and all(x in '0123456789abcdef' for x in c) else None
def color_mat(kind,c):
    c=clean_color(c)
    if not c:return None
    # Bounded palette quantization preserves near-original swatches while batching meshes.
    q=''.join(f'{min(255,round(int(c[i:i+2],16)/24)*24):02x}' for i in (0,2,4));name=kind+' survey '+q
    if name not in materials:materials[name]=mat(name,q)
    return name
def appearance(b,index):
    kind=b.get('buildingType','yes');construction=b.get('building:material','');facade=color_mat('Plaster',b.get('building:colour') or b.get('building:color'))
    if not facade:
        if kind in ('church','cathedral','palace','civic','public','train_station') or construction in ('stone','sandstone'):facade='Pietra rustica'
        elif kind in ('industrial','warehouse','garage','garages'):facade='Plaster linen'
        else:facade=facades[sum(ord(x) for x in b['id'])%len(facades)]
    roof=color_mat('Roof',b.get('roof:colour') or b.get('roof:color') or b.get('roofColor')) or roof_mats[index%len(roof_mats)]
    try:levels=int(float(b.get('building:levels','0')))
    except (TypeError,ValueError):levels=0
    return facade,roof,levels


# Batches by material: ~15 draw calls, not thousands of per-window objects.
class Batch:
    def __init__(self, col):
        self.col=col
        self.groups=defaultdict(lambda: [[],[]])
    def face(self, m, points):
        if len(points)<3:return
        v,f=self.groups[m]
        q=len(v);v.extend(points);f.append(tuple(range(q,len(v))))
    def finish(self,prefix):
        result=[]
        for name,(verts,faces) in self.groups.items():
            mesh=bpy.data.meshes.new(prefix+name)
            mesh.from_pydata(verts,[],faces);mesh.update()
            ob=bpy.data.objects.new(prefix+name,mesh)
            self.col.objects.link(ob);ob.data.materials.append(materials[name]);result.append(ob)
        return result

base=Batch(BASE); detail=Batch(DETAIL)
stats={'building_ids':set(),'polygons':0,'windows':0,'doors':0,'roof_triangles':0,'exposed_segments':0}
def roof_mesh(rings,h,roofmat,building):
    # A constrained triangulation follows the real outline. Add low interior
    # points for an approximate hipped tile roof; exclude any courtyards.
    outer=rings[0]; bb=bbox(outer)
    pts=[]; edges=[]
    for ring in rings:
        start=len(pts);pts.extend(ring)
        edges.extend((start+i,start+(i+1)%len(ring)) for i in range(len(ring)))
    boundaries=[(a,b) for ring in rings for a,b in zip(ring,ring[1:]+ring[:1])]
    x=floor(bb[0]/4)*4+2
    while x<bb[2]:
        y=floor(bb[1]/4)*4+2
        while y<bb[3]:
            if in_poly(x,y,rings) and min(distance_to_edge((x,y),a,b) for a,b in boundaries)>.45:pts.append((x,y))
            y+=4
        x+=4
    if len(pts)==sum(len(r) for r in rings):
        cx=sum(v[0] for v in outer)/len(outer);cy=sum(v[1] for v in outer)/len(outer)
        if in_poly(cx,cy,rings) and min(distance_to_edge((cx,cy),a,b) for a,b in boundaries)>.4:pts.append((cx,cy))
    vs,_,fs,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,.002,False)
    sampled=SAMPLED_ROOFS.get(building['id'],{});rise=building.get('roofRise',2.0)
    def roof_height(x,y):
        d=min(distance_to_edge((x,y),a,b) for a,b in boundaries)
        measured=sampled.get(f'{round(x)},{round(y)}') if abs(x-round(x))<.01 and abs(y-round(y))<.01 else None
        return h+.055+(min(max(0,measured-h),max(4.5,rise+3.5))*min(1,d/2.5) if measured is not None else min(rise,d*.30))
    for face in fs:
        if len(face)!=3:continue
        v=[(float(vs[i][0]),float(vs[i][1])) for i in face]
        if not in_poly(sum(p[0] for p in v)/3,sum(p[1] for p in v)/3,rings):continue
        if area(v)<0:v.reverse()
        base.face('Plaster cream',[(x,y,h) for x,y in v])
        # Eaves are at the estimated wall height; modest shallow pitch above.
        detail.face(roofmat,[(x,y,roof_height(x,y)) for x,y in v])
        stats['roof_triangles']+=1

def facade_wall(a,b,h,paint,shutters,levels=0):
    dx,dy=b[0]-a[0],b[1]-a[1];L=hypot(dx,dy)
    if L<.025:return
    tx,ty=dx/L,dy/L;nx,ny=ty,-tx
    def pos(u,z,offset):
        return (a[0]+tx*u+nx*offset,a[1]+ty*u+ny*offset,z)
    def quad(m,u0,u1,z0,z1,off):
        if u1<=u0 or z1<=z0:return
        detail.face(m,[pos(u0,z0,off),pos(u1,z0,off),pos(u1,z1,off),pos(u0,z1,off)])
    base.face(paint,[pos(0,0,0),pos(L,0,0),pos(L,h,0),pos(0,h,0)])
    # Whole facade tinted plaster, thin offsets avoid z-fighting with GIS shell.
    quad(paint,0,L,.02,h-.005,.025)
    if L<.6:return
    if occupied(*pos(L*.5,0,.65)[:2]):return
    stats['exposed_segments']+=1
    quad('Pietra rustica',0,L,.035,min(2.8,h*.24),.042)
    quad('Stone trim',0,L,.08,.36,.055)
    quad('Stone trim',0,L,min(2.8,h*.24),min(2.8,h*.24)+.13,.067)
    quad('Stone trim',0,L,h-.28,h-.07,.07)
    if L<2.35:return
    # Windows fit within the actual straight GIS wall segments, never across corners.
    count=max(1,min(18,int(L/2.75)))
    step=L/(count+1)
    if step<1.08:return
    floors=max(1,min(max(1,int(h/2.2)),levels)) if levels>0 else max(1,int(h/3))
    for i in range(1,count+1):
        mid=step*i
        if occupied(*pos(mid,0,.85)[:2]):continue
        w=min(.94,step*.53)
        is_door=(i==1 or (i-1)%5==0) and L>3.5
        if is_door:
            dw=min(1.32,step*.76); z=2.13; rad=dw*.5
            # Stone arched portal, dark wooden inner door; applied, not a collision opening.
            def arch(m,width,top,off):
                radius=width/2
                pts=[pos(mid-radius,.04,off),pos(mid+radius,.04,off),pos(mid+radius,top-radius,off)]
                pts.extend(pos(mid+radius*cos(t*pi/8),top-radius+radius*sin(t*pi/8),off) for t in range(1,9))
                detail.face(m,pts)
            arch('Stone trim',dw+.25,z+.22,.088)
            arch('Window recess',dw+.07,z+.06,.105)
            arch('Wood doors',dw,z,.115)
            quad('Window recess',mid-.018,mid+.018,.12,z-.2,.128)
            stats['doors']+=1
        else:
            quad('Stone trim',mid-w*.66,mid+w*.66,1.06,2.25,.075)
            quad('Window recess',mid-w*.53,mid+w*.53,1.17,2.14,.086)
            quad('Glass bluegrey',mid-w*.38,mid+w*.38,1.23,2.08,.094)
            quad('Wood doors',mid-.024,mid+.024,1.23,2.08,.104)
            stats['windows']+=1
        # Upper windows, stone surrounds, glazing, mullions, sills and open shutters.
        for level in range(1,floors):
            z=2.95+level*(h-3.25)/floors-.55
            wh=min(1.46,(h-3.1)/floors*.69)
            if z+wh>h-.55:continue
            u0,u1=mid-w*.5,mid+w*.5
            quad('Stone trim',u0-.105,u1+.105,z-.075,z+wh+.09,.065)
            quad('Window recess',u0,u1,z,z+wh,.083)
            quad('Glass bluegrey',u0+.095,u1-.095,z+.09,z+wh-.09,.102)
            quad('Wood doors',mid-.024,mid+.024,z+.09,z+wh-.09,.112)
            quad('Wood doors',u0+.095,u1-.095,z+wh*.52-.018,z+wh*.52+.018,.112)
            quad('Stone trim',u0-.17,u1+.17,z-.13,z-.01,.115)
            sw=min(.40,step*.17)
            if step>w+2*sw+.12:
                quad(shutters,u0-sw-.04,u0-.04,z+.025,z+wh-.025,.091)
                quad(shutters,u1+.04,u1+sw+.04,z+.025,z+wh-.025,.091)
                for zz in [z+wh*.28,z+wh*.65]:
                    quad('Wood doors',u0-sw-.04,u0-.04,zz,zz+.025,.104)
                    quad('Wood doors',u1+.04,u1+sw+.04,zz,zz+.025,.104)
            stats['windows']+=1

for index,(b,rings,bb) in enumerate(PILOT):
    h=float(b['height']);paint,roof,levels=appearance(b,index)
    shutter='Shutters olive' if index%3 else 'Shutters teal'
    stats['building_ids'].add(b['id']);stats['polygons']+=1
    for ring in rings:
        for a,bb in zip(ring,ring[1:]+ring[:1]):
            facade_wall(a,bb,h,paint,shutter)
    roof_mesh(rings,h,roof,b)

base_objs=base.finish('GIS | ')
detail_objs=detail.finish('Detail | ')

# Seamless, original low-resolution procedural stone paving (no downloaded
# imagery). A repeat texture is much cheaper than individual cobblestone meshes.
size=256; pixels=[]; cols=8; rows=8
for y in range(size):
    row=int(y*rows/size)
    yy=(y*rows/size)%1
    for x in range(size):
        xf=(x*cols/size+(row%2)*.5)
        col=int(xf)%cols;xx=xf%1
        seam=min(xx,1-xx,yy,1-yy)
        seed=(row*19+col*31)%17
        base_rgb=(.57+seed*.005,.52+seed*.004,.45+seed*.003)
        noise=((x*71+y*43+x*y*7)%23-11)/750
        if seam<.035:base_rgb=(.37,.34,.30)
        elif seam<.075:base_rgb=tuple(c*.91 for c in base_rgb)
        pixels.extend([max(0,min(1,c+noise)) for c in base_rgb]+[1.0])
img=bpy.data.images.new('Original stone pavers 256',width=size,height=size,alpha=True)
img.colorspace_settings.name='sRGB';img.pixels.foreach_set(pixels);img.update();img.pack()
paver=mat('Stone paving','c5b49b')
nodes=paver.node_tree.nodes;links=paver.node_tree.links
tex=nodes.new('ShaderNodeTexImage');tex.image=img;tex.extension='REPEAT';tex.interpolation='Linear'
links.new(tex.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
# Restrict to the pilot area; roads/river and terrain are not yet surveyed.
radius=85
mesh=bpy.data.meshes.new('Pilot paving plane')
mesh.from_pydata([(-radius,-radius,.018),(radius,-radius,.018),(radius,radius,.018),(-radius,radius,.018)],[],[(0,1,2,3)]);mesh.update()
uv=mesh.uv_layers.new(name='Paver UV')
for loop in mesh.loops:
    v=mesh.vertices[loop.vertex_index].co
    uv.data[loop.index].uv=((v.x+radius)/2.8,(v.y+radius)/2.8)
paving=bpy.data.objects.new('Pilot paving',mesh);PAVING.objects.link(paving);paving.data.materials.append(paver)
detail_objs.append(paving)

# Open the .blend in a usable perspective with material colors, not a blank default scene.
cam_data=bpy.data.cameras.new('Street preview')
cam=bpy.data.objects.new('Street preview',cam_data);CAMERA.objects.link(cam)
cam.location=(0,0,1.72);cam.rotation_euler=(Vector((0,1,.03))).to_track_quat('-Z','Y').to_euler()
cam.data.lens=26;scene.camera=cam
for s in bpy.data.screens:
    for a in s.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active;sp.shading.type='SOLID';sp.shading.color_type='MATERIAL'
            sp.region_3d.view_location=(0,0,7);sp.region_3d.view_distance=125
            sp.region_3d.view_rotation=Quaternion((1,0,0),.95) @ Quaternion((0,0,1),.36)
            sp.clip_end=1800
for o in bpy.context.selected_objects:o.select_set(False)
for o in detail_objs:o.select_set(True)
bpy.context.view_layer.objects.active=detail_objs[0]
scene.render.resolution_x=900;scene.render.resolution_y=500;scene.render.resolution_percentage=100
scene.render.threads_mode='FIXED';scene.render.threads=2
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.color_type='MATERIAL';scene.display.shading.light='STUDIO'
scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH'
stats['building_count']=len(stats.pop('building_ids'))
stats['detail_objects']=len(detail_objs)
stats['detail_triangles']=sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in detail_objs)
blend=OUT/'florence-street-pilot.blend'
glb=WEB/'florence-street-pilot.glb'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
stats['glb_bytes']=glb.stat().st_size
stats['blend_bytes']=blend.stat().st_size
stats['source']=DATA['source'];stats['sourceUrl']=DATA['sourceUrl'];stats['detailStatus']=scene['detail_note']
(OUT/'pilot-manifest.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
print('PILOT_STATS '+json.dumps(stats))
