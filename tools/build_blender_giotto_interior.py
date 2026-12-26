from pathlib import Path
import bpy,json,math,random,sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from giotto_portal_geometry import giotto_portal
from collections import defaultdict
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
R=Path(__file__).resolve().parents[1]; D=json.loads((R/'src/content/giotto-interior.json').read_text(encoding='utf8')); geo=json.loads((R/'src/content/giotto-footprints.json').read_text()); TX,TY=geo['center']; CZ=TY-geo['door'][1]
bpy.ops.wm.read_factory_settings(use_empty=True)
G=defaultdict(lambda:[[],[]])
colors={'stone':'908477','tread':'a99b89','dark':'6f6558','rail':'43413c','brick':'82776a','marble':'e2d6c1','green':'617266','pink':'bb9287','bell':'776648','ground':'b6ab98','roof':'b37052','city':'d9c4ad','cathedral':'e0d9ca','dome':'a75237'}
colors.update({'ashlar0':'aa9c88','ashlar1':'a29685','ashlar2':'b4a48e','ashlar3':'9a8e7b','ashlar4':'b0a18e','ashlar5':'a59989','tread0':'b1a38e','tread1':'aa9c89','tread2':'a59886','tread3':'b7a791','stoneEdge':'988a78','Carrara marble':'e4d9c6','Pink marble':'c89d94','Prato green':'536858','Bronze portal':'56463a','Shadowed stone':'6d6255'})
rng=random.Random(312053)
def face(m,v):
 a,b=G[m]; i=len(a);a.extend([(x,-z,y) for x,y,z in v]);b.append(tuple(range(i,len(a))))
def box(m,x,y,z,w,h,d):
 a,b=x-w/2,x+w/2;c,e=y-h/2,y+h/2;f,g=z-d/2,z+d/2
 v=[(a,c,f),(b,c,f),(b,c,g),(a,c,g),(a,e,f),(b,e,f),(b,e,g),(a,e,g)]
 for ids in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:face(m,[v[i] for i in ids])
def beam(m,a,b,w):
 x,y,z=a;u,v,q=b;dx=u-x;dy=v-y;dz=q-z
 # handrail follows axis with rise; sides polygon prism
 L=math.hypot(dx,dz)
 if L<.001:return box(m,x,(y+v)/2,z,w,abs(y-v),w)
 nx=-dz/L*w/2;nz=dx/L*w/2
 p=[(x+nx,y-w/2,z+nz),(x-nx,y-w/2,z-nz),(u-nx,v-w/2,q-nz),(u+nx,v-w/2,q+nz)]
 p += [(x,y+w,z) for x,y,z in p]
 for ids in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:face(m,[p[i] for i in ids])
rise=D['tower']['rise']
from giotto_stair_geometry import giotto_stairs
# Advance legacy RNG exactly so the preserved wall masonry color sequence stays stable.
for s in D['tower']['segments']:
 n=s['to']-s['from']
 for i in range(n):rng.randrange(4)
 if n and s['from']<104:
  for i in range(3,n-2):rng.randrange(6)
giotto_stairs(D['tower'],face,box,beam)
# platforms: center + narrow viewing spokes, plus diagonal corner connector
for k in D['tower']['rests']:
 y=k*rise
 if k==414:
  # Roof slab leaves open stairwell along final rising flight.
  box('stone',1.50,y-.2,0,9.3,.40,12.3)
  box('stone',-5.50,y-.2,0,1.3,.40,12.3)
  box('stone',-4,y-.2,-4.675,1.7,.40,2.95)
  box('stone',-4,y-.2,3.875,1.7,.40,4.55)
  for x in [-4.86,-3.14]:box('rail',x,y+.5,-.6,.08,1.0,5.0)
  box('rail',-4,y+.5,1.60,1.7,1.0,.08)
  for x,z,w,d in [(-6.2,0,.22,12.6),(6.2,0,.22,12.6),(0,-6.2,12.6,.22),(0,6.2,12.6,.22)]:
   box('marble',x,y+.60,z,w,1.2,d);box('green',x,y+1.25,z,w+.15,.18,d+.15)
 else:
  box('stone',0,y-.18,0,6,.36,6)
  box('stone',-3.45,y-.18,-3.45,2.7,.36,2.7)
  for x,z,w,d in [(4.1,0,2.4,1.65),(-4.1,0,2.4,1.65),(0,4.1,1.65,2.4),(0,-4.1,1.65,2.4)]:
   box('stone',x,y-.18,z,w,.36,d)
  for x,z,w,d in [(0,3.0,4.4,.08),(0,-3.0,4.4,.08),(3.0,0,.08,4.4),(-3.0,.8,.08,3.2)]:
   # fragmented guarding, leave window/entrance apertures
   if w>1:
    for off in [-1.9,1.9]:box('rail',x+off,y+.50,z,1.25,1.0,d)
   elif d>1:
    for off in [-1.2,1.2]:box('rail',x,y+.50,z+off,w,1.0,.7)
# Ground passage connects the actual east-facing opening to the first room.
box('stone',4.45,-.18,CZ,4.08,.36,1.66)
# Ground corridor stone floor joints (subtle relief, not texture).
for i in range(8):
 xx=2.48+i*.47
 for j in range(2):box('tread'+str((i+j)%4),xx,.012,CZ-.39+j*.78,.453,.024,.757)
giotto_portal(face,box,CZ,6.55)
# Recessed interior door surround visible at the entrance and exit.
for side in [-1,1]:
 box('ashlar2',5.32,1.48,CZ+side*.93,.23,2.96,.27)
 for yy in [.14,2.89,3.05]:box('stone',5.25,yy,CZ+side*.93,.35,.14,.37)
box('ashlar2',5.25,3.08,CZ,.30,.22,2.20)
# Weathered individual stone blocks on the visible inner wall surfaces.
def ashlar(axis,sign,lo,hi,y0,y1):
 if hi-lo<.035 or y1-y0<.035:return
 course=.47; row0=math.floor(y0/course);row1=math.ceil(y1/course)
 for row in range(row0,row1):
  bottom=max(y0,row*course+.016);top=min(y1,(row+1)*course-.017)
  if top-bottom<.03:continue
  u0=math.floor((lo+(row%2)*.49)/.98)*.98-(row%2)*.49
  for k in range(math.ceil((hi-u0)/.98)):
   a=max(lo,u0+k*.98+.016);b=min(hi,u0+(k+1)*.98-.016)
   if b-a<.035:continue
   m='ashlar'+str(rng.randrange(6));depth=sign*(5.4-.015-rng.random()*.025)
   def v(u,y):return (depth,y,u) if axis==0 else (u,y,depth)
   face(m,[v(a,bottom),v(b,bottom),v(b,top),v(a,top)])
# Thick masonry wall; openings above three viewing decks. 15m measured outer, 11m inner.
rest=[k*rise for k in D['tower']['rests'][1:-1]]
bands=[(h+.8,h+5.5) for h in rest]
for axis in [0,1]:
 for sign in [-1,1]:
  def panel(lo,hi,y0,y1,m='brick'):
   if hi<=lo or y1<=y0:return
   c=(lo+hi)/2;w=hi-lo
   if axis==0:
    # The lower east wall is recessed to mapped shaft face, and opened to the door.
    outer=6.55 if sign==1 and y1<=3.0 else 7.5
    box(m,sign*(5.4+outer)/2,(y0+y1)/2,c,outer-5.4,y1-y0,w)
   else:box(m,c,(y0+y1)/2,sign*6.45,w,y1-y0,2.1)
   ashlar(axis,sign,lo,hi,y0,y1)
  prior=0
  if axis==0 and sign==1:
   # No wall, cladding, or mortar across the east portal.
   panel(-7.5,CZ-.81,0,3.0);panel(CZ+.81,7.5,0,3.0)
   prior=3.0
  for j,(lo,hi) in enumerate(bands):
   panel(-7.5,7.5,prior,lo)
   # center Gothic multi-light, actual clear openings with mullions
   centers=[-2.6,0,2.6] if j==2 else [-1.5,1.5]
   openings=[(c-.92,c+.92) for c in centers];cur=-7.5
   for a,b in openings:
    panel(cur,a,lo,hi);panel(a,b,hi-.6,hi,'stone');cur=b
   panel(cur,7.5,lo,hi)
   prior=hi
  panel(-7.5,7.5,prior,82.6)
# Commemorative, closed historic passage niche facing cathedral (north).
# Representative placement at first rest; no traversable modern skybridge.
yy=D['tower']['rests'][1]*rise
box('Shadowed stone',0,yy+1.20,-5.35,1.12,2.4,.10)
for side in [-1,1]:box('Carrara marble',side*.62,yy+1.22,-5.26,.16,2.45,.23)
for i in range(12):
 t=i/12;u=(i+1)/12
 for side in [-1,1]:
  p=side*(.68*(1-t));q=side*(.68*(1-u));a=yy+2.26+.64*t;b=yy+2.26+.64*u
  face('Carrara marble',[(p,a,-5.14),(q,b,-5.14),(q+side*.12,b+.05,-5.14),(p+side*.12,a+.05,-5.14)])
# Distinct stone relief plaque within sealed arch.
box('ashlar2',0,yy+1.85,-5.23,.54,.74,.07)
box('stone',0,yy+1.20,-5.16,.49,.09,.06)
# tower inner masonry corner stone courses, window jamb trim
for y in range(1,83,3):
 for x,z in [(-5.4,-5.4),(-5.4,5.4),(5.4,5.4),(5.4,-5.4)]:box('stone',x,y,z,.36,.17,.36)
# suspended stylized bronze bells in upper shaft off path
for cx,cz,cy,rad in [(0,1,70,1.2),(0,-1.8,75,.9)]:
 for j in range(9):
  v=j/9;w=(j+1)/9;r=rad*(.55+.45*v*v*v);rr=rad*(.55+.45*w*w*w)
  for i in range(24):
   a=i*math.tau/24;b=(i+1)*math.tau/24
   face('bell',[(cx+r*math.cos(a),cy-v*2,cz+r*math.sin(a)),(cx+r*math.cos(b),cy-v*2,cz+r*math.sin(b)),(cx+rr*math.cos(b),cy-w*2,cz+rr*math.sin(b)),(cx+rr*math.cos(a),cy-w*2,cz+rr*math.sin(a))])
 box('rail',cx,cy+.45,cz,.3,.95,.3)
# Real geographic city skyline proxy, using existing public city footprint data.
C=json.loads((R/'src/content/florence.json').read_text(encoding='utf-8-sig'))
box('ground',0,-.45,0,2200,.5,2200)
for b in C['buildings']:
 if b.get('id') in ['csEdiId_397','csEdiId_362','osmW251650632']:continue
 if not b.get('polygons'):continue
 for polygon in b['polygons']:
  if not polygon:continue
  ring=[(p[0]-TX,-(p[1]-TY)) for p in polygon[0]]
  if len(ring)<3:continue
  if ring[0]==ring[-1]:ring.pop()
  if len(ring)<3:continue
  cx=sum(p[0] for p in ring)/len(ring);cz=sum(p[1] for p in ring)/len(ring)
  if abs(cx)<8 and abs(cz)<8:continue
  if math.hypot(cx,cz)>850:continue
  h=b.get('height',b.get('heightM',12))
  if not isinstance(h,(float,int)):h=12
  h=max(3,min(h,65))
  if b['id']=='csEdiId_397':h=30.5
  if b['id']=='csEdiId_362':h=22
  for (x,z),(u,v) in zip(ring,ring[1:]+ring[:1]):face('cathedral' if b['id']=='csEdiId_397' else 'city',[(x,0,z),(u,0,v),(u,h,v),(x,h,z)])
  for tri in tessellate_polygon([[Vector((x,z,h)) for x,z in ring]]):
   face('roof',[(ring[t][0],h,ring[t][1]) if isinstance(t,int) else (t.x,t.z,t.y) for t in tri])
def linear(v):
 x=int(v,16)/255
 return x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4
for name,(v,f) in G.items():
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
 o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
 m=bpy.data.materials.new(name);m.use_nodes=True
 color=colors[name];rgba=tuple(linear(color[i:i+2]) for i in (0,2,4))+(1,)
 m.diffuse_color=rgba;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=rgba
 m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.78 if name=='rail' else .9
 if name=='rail':m.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value=.45
 mesh.materials.append(m)
# Reuse the project's own detailed cathedral exterior; remove tower polygons before
# shifting to tower-local coordinates. No duplicate tower exterior blocking windows.
import bmesh
before=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(R/'public/models/florence-duomo-exterior.glb'))
for obj in [o for o in bpy.data.objects if o not in before and o.type=='MESH']:
 mw=obj.matrix_world.copy()
 mesh=obj.data
 # imported geometry may have transformed local axes; inspect world-space vertices
 bm=bmesh.new();bm.from_mesh(mesh)
 doomed=[]
 for f in bm.faces:
  coords=[mw@v.co for v in f.verts]
  if all(abs(v.x-TX)<8.6 and abs(v.y-TY)<8.6 for v in coords):doomed.append(f)
 bmesh.ops.delete(bm,geom=doomed,context='FACES')
 bm.to_mesh(mesh);bm.free();mesh.update()
 obj.location.x-=TX;obj.location.y-=TY
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.wm.save_as_mainfile(filepath=str(R/'assets/blender/florence-giotto-interior.blend'))
bpy.ops.export_scene.gltf(filepath=str(R/'public/models/florence-giotto-interior.glb'),export_format='GLB')
print('GIOTTO',sum(len(f) for v,f in G.values()),'faces',len(G),'materials')



