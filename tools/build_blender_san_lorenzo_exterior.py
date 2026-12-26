"""Original San Lorenzo exterior based on exact local OSM shell, roof parts
and public institutional/photographic architectural references. No imagery.
"""
import bpy,json,math,random
from pathlib import Path
from collections import defaultdict
from math import sin,cos,pi,hypot,atan2
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];O=R/'assets/blender';D=json.loads((O/'san-lorenzo-exterior-stage.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene['sources']=json.dumps(D['sources'])
G=defaultdict(lambda:[[],[]]);rng=random.Random(1434)
palette={'stone':'a5977b','mortar':'847967','rough1':'aaa08b','rough2':'9a907e','rough3':'b5aa93','rough4':'938975','rough5':'a69b83','ochre':'b79868','ochreDark':'947950','trim':'a29881','ivory':'e0d4bb','shadow':'3b3b34','wood':'5e4434','wood2':'765441','metal':'4a5049','tile':'ae6546','tile2':'9d563c','tile3':'b77351','gold':'b79b57'}
mats={}
def rgba(c):
 def y(v):x=int(v,16)/255;return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
 return tuple(y(c[i:i+2]) for i in (0,2,4))+(1,)
for k,col in palette.items():
 m=bpy.data.materials.new('San Lorenzo | '+k);m.use_nodes=True;m.diffuse_color=rgba(col);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color;m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.92;mats[k]=m
def f(m,p):
 if len(p)<3:return
 v,fs=G[m];i=len(v);v.extend(p);fs.append(tuple(range(i,len(v))))
def area(r):return sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(r,r[1:]+r[:1]))*.5
def orient(r):return r if area(r)>0 else r[::-1]
def roof(r,z,mat='tile'):
 vs=[Vector((x,y,z)) for x,y in orient(r)]
 for tri in tessellate_polygon([vs]):f(mat,[tuple(vs[v]) if isinstance(v,int) else tuple(v) for v in tri])
class Wall:
 def __init__(self,a,b):
  self.a=a;dx=b[0]-a[0];dy=b[1]-a[1];self.L=hypot(dx,dy);self.tx=dx/self.L;self.ty=dy/self.L;self.nx=self.ty;self.ny=-self.tx
 def p(self,u,z,d=0):return(self.a[0]+self.tx*u+self.nx*d,self.a[1]+self.ty*u+self.ny*d,z)
 def poly(self,m,coords,d=0):f(m,[self.p(u,z,d) for u,z in coords])
 def rect(self,m,a,b,z0,z1,d=0):
  if b>a and z1>z0:self.poly(m,[(a,z0),(b,z0),(b,z1),(a,z1)],d)
 def solid(self,m,p,d0,d1):
  self.poly(m,p,d1)
  for a,b in zip(p,p[1:]+p[:1]):f(m,[self.p(*a,d0),self.p(*b,d0),self.p(*b,d1),self.p(*a,d1)])
 def box(self,m,a,b,z0,z1,d0=.02,d1=.2):
  if b>a and z1>z0:self.solid(m,[(a,z0),(b,z0),(b,z1),(a,z1)],d0,d1)
 def arch(self,u,bot,sp,r,frame=.25,mat='shadow',d=.15):
  pts=[(u-r,bot),(u+r,bot)]+[(u+r*cos(pi*i/24),sp+r*sin(pi*i/24)) for i in range(25)]
  self.poly(mat,pts,d)
  for j in range(20):
   a=pi*j/20+.007;b=pi*(j+1)/20-.007
   self.solid('trim',[(u+r*cos(a),sp+r*sin(a)),(u+(r+frame)*cos(a),sp+(r+frame)*sin(a)),(u+(r+frame)*cos(b),sp+(r+frame)*sin(b)),(u+r*cos(b),sp+r*sin(b))],d-.025,d+.15)
  for side in [-1,1]:
   a,b=sorted([u+side*r,u+side*(r+frame)]);self.box('trim',a,b,bot,sp,d-.025,d+.15)
 def bands(self,h,mat='stone',period=.66):
  z=period
  while z<h-.1:self.rect('mortar',0,self.L,z,z+.028,.015);z+=period
  self.box('trim',0,self.L,h-.14,h+.08,.03,.22)
frontA,frontB=D['front'];fl=math.dist(frontA,frontB);ft=((frontB[0]-frontA[0])/fl,(frontB[1]-frontA[1])/fl);fn=(ft[1],-ft[0])
def frontDistance(p):return (p[0]-frontA[0])*fn[0]+(p[1]-frontA[1])*fn[1]
def walls(r,z0,z1,mat='stone',detail=True,skipFront=False):
 for a,b in zip(orient(r),orient(r)[1:]+orient(r)[:1]):
  if math.dist(a,b)<.04:continue
  if skipFront and abs(frontDistance(a))<.8 and abs(frontDistance(b))<.8:continue
  w=Wall(a,b);w.rect(mat,0,w.L,z0,z1,0)
  if detail and w.L>3:
   for j in range(max(1,round(w.L/4.5))):
    c=(j+.5)*w.L/max(1,round(w.L/4.5));r0=min(.63,w.L*.13)
    w.arch(c,z0+3.3,z0+5.4,r0,.15,'shadow',.045)
   w.bands(z1,period=.76)
# Exact mapped overall footprint. Separate nave/aisles and real roof subparts
# replace the previous generic 16.58m extrusion.
church=D['church'];chapel=D['chapel'];parts=D['parts'];walls(church,0,11.8,'stone',True,True);roof(church,11.8,'tile')
a,b=D['front'];W=Wall(a,b);C=W.L/2;U=(W.tx,W.ty);N=(W.nx,W.ny);base=((a[0]+b[0])/2,(a[1]+b[1])/2)
def X(u,v,z):return (base[0]+U[0]*u-N[0]*v,base[1]+U[1]*u-N[1]*v,z)
# Nave long central ridge + flanking low lean-to aisles. Gable stepped front.
for side in [-1,1]:
 face=[X(side*7.7,.02,12.0),X(side*7.7,51.0,12.0),X(side*7.7,51.0,19.8),X(side*7.7,.02,19.8)];f('ochre',face)
 aa=X(side*7.7,0,0)[:2];bb=X(side*7.7,51,0)[:2]
 cw=Wall(aa,bb) if side==1 else Wall(bb,aa)
 for i in range(9):
  u=(i+.5)*cw.L/9;cw.arch(u,14.0,17.15,.68,.14,'shadow',.065)
  cw.box('trim',u-.86,u+.86,13.86,14.05,.055,.20)
 # Tiled sloped roofing in low ribs, not photographs; each polygon normal varies subtly.
 for j in range(34):
  v0=51*j/34;v1=51*(j+1)/34
  f(['tile','tile2','tile3'][j%3],[X(0,v0,23.45),X(side*7.85,v0,19.8),X(side*7.85,v1,19.8),X(0,v1,23.45)])
  f(['tile2','tile','tile3'][j%3],[X(side*7.85,v0,14.9),X(side*15.75,v0,11.87),X(side*15.75,v1,11.87),X(side*7.85,v1,14.9)])
# Actual rough unfinished stepped stone front. Broad, large central blind
# arch, high niche and three straight-topped segmental-arched timber portals.
W.poly('mortar',[(0,0),(W.L,0),(W.L,11.8),(C+8.2,11.8),(C+8.2,19.75),(C,23.4),(C-8.2,19.75),(C-8.2,11.8),(0,11.8)],.035)
def facade_top(u):return 11.8 if abs(u-C)>8.2 else 23.4-abs(u-C)*(3.65/8.2)
doors=[(C-10.4,1.08,3.05),(C,1.55,4.15),(C+10.4,1.08,3.05)]
def is_hole(x,z):
 for u,r,top in doors:
  if abs(x-u)<r+.29 and z<top+.38:return True
 # blocked upper former window / arch recess and tiny top window
 if abs(x-C)<3.55 and 11.6<z<18.15:return True
 if abs(x-C)<.78 and 20.3<z<22.55:return True
 return False
z=.08
while z<23.35:
 h=rng.uniform(.28,.46);u=0
 while u<W.L-.03:
  width=rng.uniform(.45,1.02);v=min(W.L,u+width);zz=min(z+h,facade_top(u+.01),facade_top(v-.01))
  if zz>z+.04 and not is_hole((u+v)/2,(z+zz)/2):
   d=rng.uniform(.06,.23);mat='rough'+str(rng.randrange(1,6))
   W.solid(mat,[(u+.012,z+.012),(v-.012,z+.018),(v-.025,zz-.012),(u+.022,zz-.014)],.037,d)
  u=v
 z+=h
for u,r,top in doors:
 sp=top-.35
 W.arch(u,.28,sp,r,.28,'wood',.25)
 # Segmental appearance, actual dark wooden leaves with recessed planks.
 W.box('wood2',u-.045,u+.045,.35,top-.12,.27,.33)
 for j in range(1,7):
  s=u-r+j*2*r/7;W.box('wood2',s-.021,s+.021,.36,sp-.1,.26,.32)
 for z in [1.12,2.18]:W.box('metal',u-r*.91,u+r*.91,z,z+.07,.28,.35)
# Large blind semicircular upper feature, recessed-looking rough infill.
W.arch(C,11.85,14.6,3.03,.43,'rough2',.24)
for z in [12.3,12.8,13.3,13.8,14.3,14.8,15.3,15.8,16.3,16.8]:
 half=min(2.95,math.sqrt(max(0,3.03**2-max(0,z-14.6)**2)))
 if half>.1:W.rect('mortar',C-half,C+half,z,z+.025,.255)
W.arch(C,20.0,21.05,.49,.17,'shadow',.23)
# Existing elevated paved church platform: 5 low treads, width is mapped facade.
for j in range(5):
 h=.14*(j+1);W.box('trim',-.03,W.L+.03,0,h,.0,2.16-.37*j)
# Transverse arm and crossing volume on the mapped OSM subparts.
upper=parts['upperNave'];walls(upper,11.4,16.3,'ochre',False,True);roof(upper,16.3,'tile')
cross=parts['crossing'];walls(cross,16.3,25.7,'ochre',False)
for A,B in zip(orient(cross),orient(cross)[1:]+orient(cross)[:1]):
 w=Wall(A,B);n=max(2,round(w.L/3.2))
 for j in range(n):w.arch((j+.5)*w.L/n,22.25,24.1,min(.9,w.L/n*.34),.16,'shadow',.12)
 w.box('trim',0,w.L,25.3,25.7,.08,.27)
cx=sum(x for x,y in cross)/len(cross);cy=sum(y for x,y in cross)/len(cross)
for A,B in zip(cross,cross[1:]+cross[:1]):f('tile',[(A[0],A[1],25.7),(B[0],B[1],25.7),(cx,cy,29.15)])
# Sacristies: original mapped plan, lantern and subtly fluted terracotta domes.
def radial(c,r,z0,h,n=40,mat='stone'):
 for i in range(n):
  a=2*pi*i/n;b=2*pi*(i+1)/n;f(mat,[(c[0]+r*cos(a),c[1]+r*sin(a),z0),(c[0]+r*cos(b),c[1]+r*sin(b),z0),(c[0]+r*cos(b),c[1]+r*sin(b),z0+h),(c[0]+r*cos(a),c[1]+r*sin(a),z0+h)])
def dome(c,r,z0,h,n=48,levels=15):
 for j in range(levels):
  a0=(pi/2)*j/levels;a1=(pi/2)*(j+1)/levels
  r0=r*cos(a0);r1=max(.28,r*cos(a1));z=z0+h*sin(a0);zz=z0+h*sin(a1)
  for i in range(n):
   a=2*pi*i/n;b=2*pi*(i+1)/n;m=('tile','tile2','tile3')[((i//6)+j)%3]
   f(m,[(c[0]+r0*cos(a),c[1]+r0*sin(a),z),(c[0]+r0*cos(b),c[1]+r0*sin(b),z),(c[0]+r1*cos(b),c[1]+r1*sin(b),zz),(c[0]+r1*cos(a),c[1]+r1*sin(a),zz)])
 radial(c,r*.12,z0+h-.2,1.55,12,'ivory');domecap(c,r*.15,z0+h+1.35,1.08)
def domecap(c,r,z,h):
 for j in range(16):
  a=2*pi*j/16;b=2*pi*(j+1)/16;f('tile',[(c[0]+r*cos(a),c[1]+r*sin(a),z),(c[0]+r*cos(b),c[1]+r*sin(b),z),(c[0],c[1],z+h)])
for name,z0,h in [('oldSacristy',13.6,5.7),('newSacristy',17.7,6.8)]:
 r=parts[name];walls(r,11.5,z0,'stone',True);roof(r,z0,'stone');c=tuple(sum(v[k] for v in r)/len(r) for k in (0,1));rr=5.8 if name=='oldSacristy' else 6.5
 radial(c,rr,z0,1.45,32,'ochre');dome(c,rr,z0+1.45,h)
# Bell tower from OSM 662907266 exact tiny base, documented 54m total.
t=parts['tower'];tc=tuple(sum(v[k] for v in t)/len(t) for k in (0,1))
walls(t,0,44.6,'ochre',False)
for A,B in zip(orient(t),orient(t)[1:]+orient(t)[:1]):
 w=Wall(A,B)
 for z in [18.6,28.0,39.7,44.4]:w.box('trim',0,w.L,z-.13,z+.15,.025,.24)
 # Visible high belfry arch recess, corner frame, bell silhouette
 w.arch(w.L/2,44.6,48.4,min(.86,w.L*.24),.19,'shadow',.09)
 for side in [-1,1]:
  c=w.L/2+side*(w.L*.43);w.box('trim',c-.16,c+.16,44.6,49.8,.02,.22)
 w.box('trim',0,w.L,49.75,50.18,.0,.42)
 # Bell silhouette in each open belfry bay.
 w.poly('gold',[(w.L/2-.45,46.13),(w.L/2-.28,47.2),(w.L/2+.28,47.2),(w.L/2+.45,46.13)],.11)
for A,B in zip(t,t[1:]+t[:1]):
 f('tile',[(A[0],A[1],50.18),(B[0],B[1],50.18),(tc[0],tc[1],52.8)])
radial(tc,.16,52.8,1.2,10,'gold')
# Huge Chapel of the Princes: exact lower footprint and mapped octagonal drum.
walls(chapel,0,26.6,'ochre',True);roof(chapel,26.6,'ochreDark')
drum=orient(parts['chapelDrum']);dc=tuple(sum(v[k] for v in drum)/len(drum) for k in (0,1))
walls(drum,26.45,38.0,'ochre',False)
for A,B in zip(drum,drum[1:]+drum[:1]):
 w=Wall(A,B);c=w.L/2
 for u in [.58,w.L-.58]:w.box('ivory',u-.55,u+.55,26.7,37.65,.10,.29)
 w.arch(c,28.4,34.22,min(2.14,w.L*.24),.39,'shadow',.13)
 for z in [29.2,31.0,32.8,34.0]:w.box('metal',c-1.75,c+1.75,z,z+.055,.14,.20)
 for u in [-.9,0,.9]:w.box('metal',c+u-.055,c+u+.055,28.7,34.1,.14,.22)
 for z in [26.7,37.65,38.0]:w.box('ivory',0,w.L,z-.17,z+.17,.07,.32)
# Faceted eight-sail dome, with each side bowed outward slightly, actual
# 59m top. No fictitious tall lantern on the chapel.
for k,(A,B) in enumerate(zip(drum,drum[1:]+drum[:1])):
 for i in range(10):
  def baseat(t):
   q=(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t)
   return(q[0]+(q[0]-dc[0])*.065*sin(pi*t),q[1]+(q[1]-dc[1])*.065*sin(pi*t))
  a,b=baseat(i/10),baseat((i+1)/10)
  for j in range(20):
   t0=j/20;t1=(j+1)/20
   def p(v,t):
    scale=max(.045,cos(t*pi/2)**.77);z=38+20.0*sin(t*pi/2)
    return (dc[0]+(v[0]-dc[0])*scale,dc[1]+(v[1]-dc[1])*scale,z)
   col='tile2' if i==0 else ['tile','tile3','tile2'][((i//4)+j//4+k)%3]
   f(col,[p(a,t0),p(b,t0),p(b,t1),p(a,t1)])
radial(dc,1.48,57.55,.58,24,'ivory');domecap(dc,1.65,58.13,.87)
# The rear public chapel entrance is marked visibly close to mapped node
# 867469419, not an interior representation.
rear=Wall(chapel[12],chapel[15]);rear.arch(rear.L*.53,.3,4.0,1.45,.23,'wood',.20)
# Batched material mesh export, small original low-poly geometry.
collection=bpy.data.collections.new('San Lorenzo exterior');bpy.context.scene.collection.children.link(collection)
objects=[]
for m,(v,fs) in G.items():
 if not fs:continue
 me=bpy.data.meshes.new('San Lorenzo '+m);me.from_pydata(v,[],fs);me.update();me.materials.append(mats[m]);ob=bpy.data.objects.new(me.name,me);collection.objects.link(ob);ob.select_set(True);objects.append(ob)
bpy.context.view_layer.objects.active=objects[0]
stage=O/'florence-san-lorenzo-exterior-staging.glb';blend=O/'florence-san-lorenzo-exterior.blend';bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(stage),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
D['triangles']=sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects);D['bytes']=stage.stat().st_size
(O/'san-lorenzo-exterior-stage.json').write_text(json.dumps(D,indent=2));print('SAN_LORENZO_STAGED',D['triangles'],D['bytes'],flush=True)
