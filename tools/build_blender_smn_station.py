"""Original Firenze Santa Maria Novella station and open platform canopy model.
OSM exact plan outlines, independent geometric facade study. No photo textures.
Passenger hall and platform roof heights are architectural approximations; institutional
references describe low horizontal pietra-forte masonry and glass/steel entrance hall.
Coordinates remain in History Walk local projected metres (XY east/north, Z height).
"""
from pathlib import Path
from collections import defaultdict
from math import hypot, atan2, cos, sin, pi
import json,bpy,os
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
from mathutils import Vector,Matrix
from mathutils.geometry import delaunay_2d_cdt
ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'src/content/tram-station.json').read_text(encoding='utf8'))
TERMINAL=json.loads((ROOT/'src/content/smn-terminal.json').read_text(encoding='utf8'))
stage=Path(os.environ['SMN_STAGE']) if os.environ.get('SMN_STAGE') else None
OUT=stage or ROOT/'assets/blender';WEB=stage or ROOT/'public/models'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene['source']=json.dumps(D['sources']);scene['attribution']=D['attribution'];scene['status']='Approximate independent architectural geometry from OSM plan. Exact height survey not claimed.'
col=bpy.data.collections.new('Firenze Santa Maria Novella | station exterior');scene.collection.children.link(col)
colors={'stone':'aa9172','stoneLight':'b5a184','stoneDark':'92806a','joint':'81715c','plinth':'887b6d','glass':'647d80','glassDark':'3c555c','skylight':'c7d9da','steel':'657174','rail':'535c60','roof':'827e73','canopy':'9d9b8b','canopyBottom':'c7c2b4','sign':'ded9cc','black':'344143'}
M={};G=defaultdict(lambda:[[],[]])
def lin(v):v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
for k,c in colors.items():
 m=bpy.data.materials.new('SMN | '+k);m.use_nodes=True;m.diffuse_color=tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.39 if 'glass' in k else .86;p.inputs['Metallic'].default_value=.15 if k in ('steel','rail') else 0;M[k]=m

def face(m,p):
 if len(p)<3:return
 v,f=G[m];i=len(v);v.extend(tuple(x) for x in p);f.append(tuple(range(i,len(v))))
def box(m,x,y,z,w,d,h,angle=0):
 pts=[]
 for zz in [z-h/2,z+h/2]:
  for a,b in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]:pts.append((x+a*cos(angle)-b*sin(angle),y+a*sin(angle)+b*cos(angle),zz))
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[pts[i] for i in f])
def inside(p,r):
 x,y=p;yes=False
 for a,b in zip(r,r[1:]+r[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
 return yes

def roof(rings,z,m):
 pts=[];edges=[]
 for ring in rings:
  j=len(pts);pts.extend(ring);edges.extend((j+i,j+(i+1)%len(ring)) for i in range(len(ring)))
 if len(pts)<3:return
 vs,_,fs,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,.0002,False)
 for f in fs:
  if len(f)!=3:continue
  p=[tuple(vs[i]) for i in f];c=tuple(sum(v[k] for v in p)/3 for k in (0,1))
  if inside(c,rings[0]) and not any(inside(c,h) for h in rings[1:]):face(m,[(x,y,z) for x,y in p])

class Wall:
 def __init__(self,a,b):
  self.a=a;self.L=hypot(b[0]-a[0],b[1]-a[1]);self.tx=(b[0]-a[0])/max(self.L,.0001);self.ty=(b[1]-a[1])/max(self.L,.0001);self.nx=self.ty;self.ny=-self.tx;self.angle=atan2(self.ty,self.tx)
 def p(self,u,z,d=0):return (self.a[0]+self.tx*u+self.nx*d,self.a[1]+self.ty*u+self.ny*d,z)
 def panel(self,m,u0,u1,z0,z1,d):
  if u1<=u0 or z1<=z0:return
  face(m,[self.p(u0,z0,d),self.p(u1,z0,d),self.p(u1,z1,d),self.p(u0,z1,d)])
 def block(self,m,u,z,w,h,depth=.15,out=.06):
  x,y,_=self.p(u,z,out);box(m,x,y,z,w,depth,h,self.angle)
 def strip(self,m,z,t,depth=.12):self.block(m,self.L/2,z,self.L,t,depth,depth/2)

def walls(rings,z0,z1,kind,pi=0):
 for ri,ring in enumerate(rings):
  for i,(a,b) in enumerate(zip(ring,ring[1:]+ring[:1])):
   w=Wall(a,b)
   if w.L<.009:continue
   cuts=TERMINAL['edgeMap'].get(f'{pi}:{ri}:{i}',{}).get('open',[]) if kind=='station' else []
   solid=TERMINAL['edgeMap'].get(f'{pi}:{ri}:{i}',{}).get('solid',[[0,1]]) if kind=='station' else [[0,1]]
   if cuts:
    w.panel('stone',0,w.L,3.55,z1,0)
    for f,t in solid:
     u0,u1=f*w.L,t*w.L
     w.panel('stone',u0,u1,z0,3.55,0)
     w.block('plinth',(u0+u1)/2,.22,u1-u0,.44,.17,.08)
    for f,t in cuts:
     a0,b0=f*w.L,t*w.L
     w.block('stoneDark',(a0+b0)/2,3.55,b0-a0,.16,.25,.15)
   else:w.panel('stone',0,w.L,z0,z1,0)
   if kind=='station':
    if not cuts:w.strip('plinth',.22,.44,.17)
    w.strip('stoneLight',z1-.08,.16,.21)
    for v in [1.3,2.5,3.7,4.9,6.1]:
     if v<z1-.35:
      if cuts and v<3.55:
       for f,t in solid:w.panel('joint',f*w.L,t*w.L,v,v+.022,.017)
      else:w.panel('joint',0,w.L,v,v+.022,.017)
    if w.L>5:
     # Restrained bands of horizontal openings framed in light stone.
     count=max(1,int(w.L/4.1)); bay=w.L/count
     for i in range(count):
      center=(i+.5)*bay; width=min(bay-.45,2.65)
      if width<1.15:continue
      w.panel('stoneDark',center-width/2-.13,center+width/2+.13,3.1,5.78,.029)
      w.panel('glassDark',center-width/2,center+width/2,3.26,5.6,.052)
      w.panel('glass',center-width/2+.08,center+width/2-.08,3.38,5.48,.057)
      w.block('steel',center,4.43,.07,2.2,.06,.085)
      if (w.ny<-.45 or w.nx>.6) and i%3==1 and (not cuts or any(center-1.15>=f*w.L and center+1.15<=t*w.L for f,t in solid)):
       w.panel('stoneDark',center-1.15,center+1.15,.15,2.95,.034)
       w.panel('glassDark',center-1.02,center+1.02,.24,2.84,.058)
       w.block('steel',center,1.55,.09,2.60,.065,.095)
   else:
    w.strip('stoneLight',z1-.10,.2,.24)

# Main footprint is a low horizontal piece of pietra forte rather than an enormous railway block.
for pi,rings in enumerate(D['stationPolygons']):
 walls(rings,0,7.4,'station',pi)
 # The tall glass hall must be open from below, not blocked by the lower roof.
 roof(rings+[D['mainHallPolygons'][0][0]],7.4,'roof')
# The glass/steel ticketing hall forms a visually distinct upper volume.
main=D['mainHallPolygons'][0];walls(main,7.42,10.25,'hall');roof(main,10.25,'skylight')
# Broad glass opening on the mapped hall's longest south-facing edge; a folded canopy
# visually evokes the modernist atrium without copying a photographic facade.
choices=[]
for a,b in zip(main[0],main[0][1:]+main[0][:1]):
 w=Wall(a,b)
 if w.ny<-.45:choices.append(w)
front=max(choices,key=lambda w:w.L);u0=front.L*.15;u1=front.L*.85
# Main portico beneath the existing glazed volume: genuine central opening.
front.panel('glassDark',u0,u1,3.62,9.9,.085)
for a,b in [(u0,front.L*.20),(front.L*.80,u1)]:
 if b>a:front.panel('glassDark',a,b,.6,3.55,.085)
for i in range(1,10):front.block('steel',u0+(u1-u0)*i/10,6.75,.115,6.25,.12,.145)
for z in [3.62,5.2,7.4,9.92]:front.block('steel',(u0+u1)/2,z,u1-u0,.1,.13,.15)
# Shallow horizontal metal awning above the entry, mounted outward from the facade.
front.block('steel',(u0+u1)/2,3.55,u1-u0+.65,.16,2.3,1.12)
# Roof skylight members follow its principal front axis and the OSM roof outline.
for i in range(1,12):
 u=u0+(u1-u0)*i/12
 for j in range(1,35):
  p=front.p(u,10.29,-j)
  if inside((p[0],p[1]),main[0]):box('steel',p[0],p[1],10.31,.1,1.06,.075,front.angle)
# A restrained freestanding station name in original simple lettering.
font=bpy.data.curves.new('SMN identity','FONT');font.body='FIRENZE SANTA MARIA NOVELLA';font.align_x='CENTER';font.size=.72;font.extrude=.007
label=bpy.data.objects.new('Station name',font);col.objects.link(label);label.location=front.p((u0+u1)/2,10.45,.24)
label.rotation_euler=Matrix(((front.tx,0,front.nx),(front.ty,0,front.ny),(0,1,0))).to_euler();font.materials.append(M['sign'])

# Open platform canopies: real OSM roof outlines, only thin roof slabs and support columns.
# No solid walls are added under the roofs, and a physics system should not block paths there.
for idx,c in enumerate(D['canopies']):
 h=5.35+(idx%3)*.045
 for rings in c['polygons']:
  roof(rings,h,'canopy');roof(rings,h-.16,'canopyBottom')
  for ring in rings:
   for a,b in zip(ring,ring[1:]+ring[:1]):
    w=Wall(a,b)
    if w.L>.01:w.panel('steel',0,w.L,h-.16,h,.012)
 for x,y in c['supports']:
  ang=atan2(c['axis'][1],c['axis'][0]);box('steel',x,y,(h-.16)/2,.23,.23,h-.16,ang);box('plinth',x,y,.16,.37,.37,.32,ang)
  box('steel',x,y,h-.30,.16,2.4,.24,ang)

created=[]
for name,(verts,faces) in G.items():
 if not faces:continue
 mesh=bpy.data.meshes.new('SMN | '+name);mesh.from_pydata(verts,[],faces);mesh.update();obj=bpy.data.objects.new('SMN | '+name,mesh);col.objects.link(obj);mesh.materials.append(M[name]);created.append(obj)
bpy.ops.object.select_all(action='DESELECT');label.select_set(True);bpy.context.view_layer.objects.active=label;bpy.ops.object.convert(target='MESH');created.append(bpy.context.object)
bpy.ops.object.select_all(action='DESELECT')
scene['mapped_station_relation']='3324492';scene['mapped_canopies']=','.join(D['canopyWayIds']);scene['municipal_complex_id']='csEdiId_425';scene['building_collision']='Public entrance and platform passages open; station wall strips in smn-terminal.json replace full solid footprint.'
for obj in created:obj.select_set(True)
bpy.context.view_layer.objects.active=created[0]
OUT.mkdir(parents=True,exist_ok=True);WEB.mkdir(parents=True,exist_ok=True)
blend=OUT/'florence-smn-station.blend';glb=WEB/'florence-smn-station.glb'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_apply=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
tris=sum(sum(max(0,len(p.vertices)-2) for p in o.data.polygons) for o in created if o.type=='MESH')
manifest={'source':D['attribution'],'sourceUrls':D['sources'],'stationRelation':D['stationRelation'],'hallPartId':D['hallPartId'],'canopyWayIds':D['canopyWayIds'],'municipalComplexId':D['municipalComplexId'],'notes':'Geometric station exterior with original OSM plan and open canopy footprints; main and side entry and rail concourse openings. Public hall open from below. Heights and individual facade detail are estimates; collision uses station wall strips in smn-terminal.json.','meshoptPositionPrecisionBits':24,'triangles':tris,'bytes':glb.stat().st_size,'filename':glb.name}
(OUT/'tram-station-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8');print('SMN_STATION_STATS',json.dumps(manifest))
