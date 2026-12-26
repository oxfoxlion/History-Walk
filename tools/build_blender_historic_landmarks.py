"""Original geometry for Florence's recognizable medieval and Renaissance facades.
Municipal GIS footprint, institution sources, and optional municipal lidar heights.
No photo projections; all stonework, windows, arches and sculpture silhouettes are geometry.
"""
from pathlib import Path
from collections import defaultdict
from math import sin,cos,pi,hypot,atan2
import json,bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/blender';WEB=ROOT/'public/models'
D=json.loads((ROOT/'src/content/florence.json').read_text());B={b['id']:b for b in D['buildings']};OSM=json.loads((ROOT/'data/raw/florence/osm-landmark-outlines.json').read_text(encoding='utf8'))
IDS={'csEdiId_277':'Palazzo Vecchio','csEdiId_235':'Orsanmichele','csEdiId_419':'Uffizi neighboring municipal east blocks','csEdiId_278':'Uffizi neighboring municipal west blocks','csEdiId_401':'Uffizi neighboring municipal north blocks','osmW477279033':'Galleria degli Uffizi actual OSM footprint','osmLoggia43284457':'Loggia dei Lanzi','csEdiId_216':'Palazzo Strozzi and adjacent block'}
SOURCES={'Palazzo Vecchio':'https://musefirenze.it/san-valentino-sulla-torre-di-arnolfo-3-2/','Orsanmichele':'https://bargellomusei.it/en/museum/orsanmichele/','Uffizi':'https://www.uffizi.it/en/artworks/ll-palazzo-degli-uffizi','Palazzo Strozzi':'https://www.palazzostrozzi.org/en/history-palazzo-strozzi/','Tower placement':'https://www.openstreetmap.org/way/361442653','Loggia location':'https://www.openstreetmap.org/way/43284457','Loggia architecture':'https://www.uffizi.it/en/video/the-loggia-dei-lanzi','Strozzi outline':'https://www.openstreetmap.org/relation/2951949'}
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene['sources']=json.dumps(SOURCES);scene['status']='Original approximate architecture, GIS block footprints; measured tower height only, lidar-derived representative walls where available.'
collection=bpy.data.collections.new('Florence | recognizable landmark geometry');scene.collection.children.link(collection)
def lin(v):v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
palette={'fort':'9e8768','fort_dark':'897961','fort_light':'baa48a','stone':'b5aa98','marble':'ded3bf','gray':'827f74','cream':'e1d8bf','glass':'414b47','dark':'4d463b','bronze':'6c715b','tile':'a96141','wood':'785337','gold':'cbb16f','red':'a26f57','stucco':'d5c8af'}
mats={}
for name,c in palette.items():
 m=bpy.data.materials.new('Historic | '+name);m.use_nodes=True;m.diffuse_color=tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color;m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.85;mats[name]=m
G=defaultdict(lambda:[[],[]])
def face(m,p):
 if len(p)<3:return
 v,f=G[m];i=len(v);v.extend(p);f.append(tuple(range(i,len(v))))
def box(m,x,y,z,w,d,h,angle=0):
 pts=[]
 for zz in [z-h/2,z+h/2]:
  for a,b in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]:pts.append((x+a*cos(angle)-b*sin(angle),y+a*sin(angle)+b*cos(angle),zz))
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[pts[i] for i in f])
def cylinder(m,x,y,z0,z1,r0,r1,n=12):
 for i in range(n):
  a,b=2*pi*i/n,2*pi*(i+1)/n;face(m,[(x+r0*cos(a),y+r0*sin(a),z0),(x+r0*cos(b),y+r0*sin(b),z0),(x+r1*cos(b),y+r1*sin(b),z1),(x+r1*cos(a),y+r1*sin(a),z1)])
 face(m,[(x+r1*cos(i*2*pi/n),y+r1*sin(i*2*pi/n),z1) for i in range(n)])
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))*.5
def ring(raw,outer=True):
 pts=[]
 for x,y in raw:
  if not pts or hypot(x-pts[-1][0],y-pts[-1][1])>.03:pts.append((x,y))
 if len(pts)>2 and hypot(pts[0][0]-pts[-1][0],pts[0][1]-pts[-1][1])<.03:pts.pop()
 return pts if (area(pts)>0)==outer else pts[::-1]
def inside(p,r):
 x,y=p;yes=False
 for a,b in zip(r,r[1:]+r[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
 return yes
def polygon(ident):return [[ring(r,i==0) for i,r in enumerate(p)] for p in B[ident]['polygons']]
def clip(r,axis,v,greater):
 out=[]
 for a,b in zip(r,r[1:]+r[:1]):
  ia=(a[axis]>=v)==greater;ib=(b[axis]>=v)==greater
  if ia:out.append(a)
  if ia!=ib:
   t=(v-a[axis])/(b[axis]-a[axis]);out.append((a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])))
 return out

def clip_south(r,a,b):
 out=[]
 def side(p):return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
 for x,y in zip(r,r[1:]+r[:1]):
  u,v=side(x),side(y)
  if u<=0:out.append(x)
  if (u<=0)!=(v<=0):
   t=u/(u-v);out.append((x[0]+t*(y[0]-x[0]),x[1]+t*(y[1]-x[1])))
 return out

def roof(rings,h,m='tile',rise=1.6):
 pts=[];edges=[]
 for r in rings:
  if len(r)<3:continue
  j=len(pts);pts.extend(r);edges.extend((j+i,j+(i+1)%len(r)) for i in range(len(r)))
 if len(pts)<3:return
 def dist(p,a,b):
  dx,dy=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/max(1e-9,dx*dx+dy*dy)));return hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
 boundary=[(a,b) for r in rings for a,b in zip(r,r[1:]+r[:1])]
 def contains(p):return inside(p,rings[0]) and not any(inside(p,r) for r in rings[1:])
 for x in range(int(min(p[0] for p in pts)),int(max(p[0] for p in pts))+1,4):
  for y in range(int(min(p[1] for p in pts)),int(max(p[1] for p in pts))+1,4):
   if contains((x,y)) and min(dist((x,y),a,b) for a,b in boundary)>.35:pts.append((x,y))
 vs,_,fs,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,.004,False)
 for f in fs:
  if len(f)!=3:continue
  p=[tuple(vs[i]) for i in f];c=tuple(sum(v[k] for v in p)/3 for k in (0,1))
  if contains(c):face(m,[(x,y,h+.04+min(rise,min(dist((x,y),a,b) for a,b in boundary)*.30)) for x,y in p])

class Wall:
 def __init__(self,a,b):
  self.a=a;dx,dy=b[0]-a[0],b[1]-a[1];self.L=hypot(dx,dy);self.tx=dx/max(self.L,1e-9);self.ty=dy/max(self.L,1e-9);self.nx,self.ny=self.ty,-self.tx;self.angle=atan2(dy,dx)
 def p(self,u,z,d=0):return (self.a[0]+self.tx*u+self.nx*d,self.a[1]+self.ty*u+self.ny*d,z)
 def panel(self,m,u0,u1,z0,z1,d):
  if u1<=u0 or z1<=z0:return
  face(m,[self.p(u0,z0,d),self.p(u1,z0,d),self.p(u1,z1,d),self.p(u0,z1,d)])
 def block(self,m,u,z,w,h,depth=.2,out=.1):
  x,y,_=self.p(u,z,out);box(m,x,y,z,w,depth,h,self.angle)
 def strip(self,m,z,thick,depth=.16):self.block(m,self.L/2,z,self.L+.035,thick,depth,depth/2)
 def arch(self,m,u,w,z0,top,d,pointed=False):
  radius=w/2;shoulder=top-radius*(1.25 if pointed else 1);poly=[self.p(u-radius,z0,d),self.p(u+radius,z0,d),self.p(u+radius,shoulder,d)]
  poly.extend(self.p(u+radius*cos(pi*i/12),shoulder+(top-shoulder)*sin(pi*i/12)**(.63 if pointed else 1),d) for i in range(1,13));face(m,poly)
 def window(self,u,w,b,t,gothic=False,frame='marble',offset=.12,mullion=True):
  self.arch(frame,u,w+.38,b-.16,t+.23,offset,gothic);self.arch('dark',u,w,b,t,offset+.035,gothic);self.arch('glass',u,w*.76,b+.13,t-.14,offset+.058,gothic)
  if mullion:self.block(frame,u,(b+t)*.5,.13,t-b-.23,.11,offset+.09)
  self.block(frame,u,b-.23,w+.55,.18,.32,offset+.09)
 def col(self,u,b,t,r,kind='gray',offset=.2):
  x,y,_=self.p(u,b,offset+r*.4);cylinder(kind,x,y,b+.4,t-.43,r*.75,r*.62,8);cylinder(kind,x,y,b,b+.4,r*1.3,r,8);cylinder(kind,x,y,t-.43,t,r,r*1.35,8)
 def masonry(self,z0,z1,spacing=.88):
  z=z0+spacing
  while z<z1-.05:self.panel('fort_dark',0,self.L,z,z+.045,.095);z+=spacing
  if self.L>2:
   for level in range(int((z1-z0)/spacing)):
    z=z0+level*spacing+.05
    for i in range(int(self.L/1.55)):
     u=(i+.25+(level%2)*.45)*1.55
     if .06<u<self.L-.06:self.panel('fort_dark',u,u+.04,z,z+spacing-.09,.099)

def outline(rings,h,style,z0=0,roofing=True):
 for r in rings:
  for a,b in zip(r,r[1:]+r[:1]):
   wall=Wall(a,b);L=wall.L
   if L<.025:continue
   material={'vecchio':'fort','orsan':'stone','uffizi':'stucco','strozzi':'fort_light','annex':'stucco'}[style]
   wall.panel(material,0,L,z0,h,0)
   if L<1.0:continue
   if style=='vecchio':
    for z in [3.0,9.2,16.0,22.0,28.5]:
     if z0+.4<z<h-.3:wall.strip('fort_light',z,.25,.26)
    wall.masonry(z0,h,1.03)
    if L>3.0:
     for j in range(max(1,round(L/5.2))):
      u=(j+.5)*L/max(1,round(L/5.2))
      for b in [12.2,20.5,26.3]:
       if b>z0+.1 and b+3.25<h-.4:wall.window(u,1.74,b,b+3.25,True,'fort_light')
      if z0==0 and h>20:wall.window(u,min(1.0,L*.30),4.5,6.5,False,'fort_light',mullion=False)
    wall.strip('fort_dark',h-.12,.65,.62)
   elif style=='orsan':
    for z in [1.1,h*.35,h*.62,h-.6]:wall.strip('gray',z,.20,.30)
    if L>3:
     n=max(1,round(L/7.5))
     for j in range(n):
      u=(j+.5)*L/n;w=min(4.3,L/n*.78)
      wall.window(u,w,1.9,h*.34-1.1,True,'marble')
      for du in [-w*.25,w*.25]:wall.col(u+du,2.2,h*.34-2.0,.15,'marble',.25)
      for b in [h*.43,h*.70]:
       if b+h*.18<h:wall.window(u,w*.67,b,b+h*.18,True,'marble')
      # Small marble tabernacles with original simplified sculptural silhouettes.
      v=u-w*.55
      if v>.9:
       wall.arch('marble',v,1.75,2.45,6.3,.24,True);wall.arch('dark',v,1.25,2.65,5.9,.28,True);wall.block('marble',v,2.5,1.95,.33,.5,.37)
       x,y,_=wall.p(v,3.0,.50);cylinder('bronze',x,y,2.8,4.65,.31,.19,8);cylinder('marble',x,y,4.65,5.11,.17,.16,10)
       for side in [-1,1]:wall.col(v+side*.76,2.67,5.54,.08,'marble',.39)
   elif style=='uffizi':
    for z in [1.0,7.9,9.0,17.0,h-.48]:
     if z<h:wall.strip('gray',z,.24,.38)
    if L>3.0:
     n=max(1,round(L/4.6));step=L/n
     for j in range(n):
      u=(j+.5)*step;w=min(3.45,step*.77)
      wall.arch('gray',u,w+.40,.25,7.6,.22);wall.arch('dark',u,w,.39,7.22,.27)
      for b,t in [(10.0,14.7),(18.0,min(h-.9,22.2))]:
       if t>b+1:wall.window(u,min(2.0,step*.55),b,t,False,'gray')
      if j==0:wall.col(.22,.3,7.45,.39,'gray',.25)
      wall.col((j+1)*step-.18,.3,7.45,.39,'gray',.25)
      if h>22:wall.col((j+1)*step-.18,17.25,h-.95,.25,'gray',.21)
   elif style=='strozzi':
    wall.masonry(0,h,.72)
    for z in [1.2,8.9,17.7,h-.6]:wall.strip('fort',z,.38,.45)
    if L>3:
     n=max(1,round(L/5.5));step=L/n
     for j in range(n):
      u=(j+.5)*step
      if j==n//2:wall.window(u,min(3.4,step*.8),.20,6.8,False,'fort_dark',.17,False)
      else:wall.window(u,min(1.45,step*.6),2.0,4.9,False,'fort_dark',.15,False)
      for b in [11.1,19.2]:
       if b+4.2<h:wall.window(u,min(2.9,step*.70),b,b+4.2,False,'marble',.17,True)
    wall.strip('fort_dark',h-.35,.75,.85);wall.strip('fort_light',h+.0,.55,1.15)
   else:
    for z in [3.5,7.0,10.5,14.0,17.5,21.0]:
     if z<h-2 and L>2:
      for j in range(max(1,round(L/3.6))):wall.window((j+.5)*L/max(1,round(L/3.6)),min(.95,L*.4),z,z+1.55,False,'stone',mullion=False)
    wall.strip('gray',h-.15,.25,.35)
 if roofing:roof(rings,h,'tile',1.8 if style!='vecchio' else .9)

def height(id,fallback,low,high):
 b=B[id];return max(low,min(high,b['height'])) if b.get('heightStatus')=='lidar-derived' else fallback
# Palazzo Vecchio: actual footprint, distinct elevated medieval core, exterior battlements and 95m Arnolfo tower.
for r in polygon('csEdiId_277'):
 base=height('csEdiId_277',23,21,29);outline(r,base,'vecchio')
 core=clip(r[0],0,103,False)
 if len(core)>3:
  top=max(31.5,base+6.0);outline([core],top,'vecchio',base,False);roof([core],top,'fort_dark',0.1)
  for a,b in zip(core,core[1:]+core[:1]):
   w=Wall(a,b)
   if w.L<1.5:continue
   w.strip('fort_light',top-.4,1.5,1.2)
   n=max(1,int(w.L/2.7))
   for j in range(n):
    u=(j+.5)*w.L/n;w.block('fort',u,top+.68,min(1.6,w.L/n*.57),1.55,.85,.34);w.block('fort_light',u,top+1.5,min(1.72,w.L/n*.62),.20,.95,.34)
    w.arch('dark',u,.65,top-3.3,top-1.35,.71)
# Position anchor from Torre di Arnolfo, projected into municipal coordinates.
tx,ty,ang=62.94,-84.23,-.172
box('fort',tx,ty,57.0,7.1,10.9,52.0,ang)
for z,w,d,h in [(33.0,10.4,10.7,.55),(51.0,10.2,10.4,.35),(81.6,12.0,12.3,.8),(82.3,13.0,13.1,.75),(84.5,12.8,12.9,3.5),(89.7,9.6,9.7,.4),(92.9,8.9,9.0,.5)]:box('fort_light',tx,ty,z,w,d,h,ang)
box('fort',tx,ty,89.0,8.5,8.6,7.5,ang)
# Four corner merlons plus middle ones on the elevated lookout.
for a,b in [(-5.5,-5.5),(-5.5,5.5),(5.5,-5.5),(5.5,5.5),(-5.5,0),(5.5,0),(0,-5.5),(0,5.5)]:
 x=tx+a*cos(ang)-b*sin(ang);y=ty+a*sin(ang)+b*cos(ang);box('fort',x,y,86.9,1.9,1.9,1.7,ang)
for a,b in [(-3.9,-3.9),(-3.9,3.9),(3.9,-3.9),(3.9,3.9)]:
 x=tx+a*cos(ang)-b*sin(ang);y=ty+a*sin(ang)+b*cos(ang);box('fort',x,y,94.1,1.3,1.3,1.8,ang)
# Clock on western face, geometry only.
west=Wall((tx-3.58*cos(ang)+5.4*sin(ang),ty-3.58*sin(ang)-5.4*cos(ang)),(tx-3.58*cos(ang)-5.4*sin(ang),ty-3.58*sin(ang)+5.4*cos(ang)))
# On this oriented face the outward normal is opposite the generic wall normal.
west=Wall(west.p(west.L,0)[:2],west.p(0,0)[:2]);u=west.L/2;z=37.8
for m,r,depth in [('fort_dark',2.15,.12),('marble',1.91,.15),('dark',1.72,.20)]:face(m,[west.p(u+r*cos(i*2*pi/40),z+r*sin(i*2*pi/40),depth) for i in range(40)])
for k in range(12):
 a=k*2*pi/12;west.block('gold',u+1.42*sin(a),z+1.42*cos(a),.11,.19,.07,.255)
west.block('gold',u+.32,z,.72,.11,.09,.27);west.block('gold',u,z+.58,.10,1.18,.09,.27)
# Orsanmichele, former guild granary and sanctuary.
for r in polygon('csEdiId_235'):outline(r,height('csEdiId_235',27.2,24,42),'orsan')
# Uffizi and adjacent residuals now supplied by independent validated florence-uffizi-exterior.glb.
# Open, three-bay Loggia dei Lanzi. Separate mapped outline, deep piers and
# voussoir arches rather than painted black rectangles. Back wall connects to Uffizi.
log=ring(OSM['loggia']);front=Wall((48.01,-97),(11.61,-82.84));back=Wall((7.1,-95.84),(43.84,-108.43));step=front.L/3
roof([log],13.8,'fort_light',.1);roof([log],.35,'stone',0)
back.panel('fort_light',0,back.L,.35,13.7,0)
for i in range(4):front.col(i*step,.4,8.2,.72,'fort_light',-.3)
for i in range(3):
 u=(i+.5)*step;w=step*.84;r=w/2;spring=6.55;outer=r+.60
 for j in range(24):
  a=j*pi/24;b=(j+1)*pi/24
  for depth in [0,-1.1]:face('fort_light',[front.p(u+r*cos(a),spring+r*sin(a),depth),front.p(u+r*cos(b),spring+r*sin(b),depth),front.p(u+outer*cos(b),spring+outer*sin(b),depth),front.p(u+outer*cos(a),spring+outer*sin(a),depth)])
  face('stone',[front.p(u+r*cos(a),spring+r*sin(a),0),front.p(u+r*cos(b),spring+r*sin(b),0),front.p(u+r*cos(b),spring+r*sin(b),-1.1),front.p(u+r*cos(a),spring+r*sin(a),-1.1)])
  # Masonry spandrel fills the area above the true arc.
  x0=u+outer*cos(b);x1=u+outer*cos(a);z0=spring+outer*sin(b);z1=spring+outer*sin(a)
  face('fort_light',[front.p(x0,z0,0),front.p(x1,z1,0),front.p(x1,13.6,0),front.p(x0,13.6,0)])
 # Sculptures now supplied by the independently attributed Signoria GLB models.
front.strip('fort_light',13.5,.45,.70);front.strip('stone',13.99,.22,.65)
# Palazzo Strozzi's court and rectangular stone palazzo from open map outlines.
# Neighboring south part of the merged municipal block retains ordinary facade.
for r in polygon('csEdiId_216'):
 south=clip_south(r[0],(-310.95,103.68),(-253.96,105.88))
 if len(south)>3:outline([south],height('csEdiId_216',18.0,15,24),'annex')
outline([ring(OSM['strozzi'][0]),ring(OSM['strozzi'][1],False)],31.5,'strozzi')
# Export batched geometry, one material per mesh, editable Blender file.
objects=[]
for m,(v,f) in G.items():
 mesh=bpy.data.meshes.new('Landmark geometry | '+m);mesh.from_pydata(v,[],f);mesh.update();o=bpy.data.objects.new('Landmark | '+m,mesh);collection.objects.link(o);mesh.materials.append(mats[m]);o.select_set(True);objects.append(o)
import sys
sys.path.insert(0,str(ROOT/'tools'))
from vecchio_portal_geometry import add_portal
portal=add_portal(collection,objects)
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:obj.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
blend=OUT/'florence-historic-landmarks.blend';glb=WEB/'florence-historic-landmarks.glb';bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
manifest={'buildingIds':list(IDS),'features':IDS,'sources':SOURCES,'heightStatus':'95m tower officially documented; other walls representative LiDAR where sampled, approximate architecture','portal':portal,'glbBytes':glb.stat().st_size,'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects)}
(OUT/'historic-landmarks-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8');(ROOT/'src/content/florence-landmarks.json').write_text(json.dumps({'buildingIds':list(IDS),'file':glb.name,'features':IDS,'vecchioPortal':portal},indent=2),encoding='utf8')
print('HISTORIC',json.dumps(manifest))


