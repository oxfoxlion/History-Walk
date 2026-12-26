import bpy,json,math,os
from pathlib import Path
from collections import defaultdict
from math import sin,cos,pi,hypot
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1]
city=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'))
ids=['osmW449369047','osmW449369043']
recs={b['id']:b for b in city['buildings'] if b['id'] in ids}
church=recs[ids[0]]['polygons'][0][0];tower=recs[ids[1]]['polygons'][0][0]
visit={'x':-476.4,'z':-398.5,'yaw':math.atan2(10.862,-(-447.61+398.5)),'pitch':.24,'zoom':.82}
sources=['https://www.smn.it/en/artworks/the-facade/','https://www.smn.it/en/events/work-in-progress-facade-maintenance/','https://www.smn.it/it/magazine/il-restauro-del-campanile-di-santa-maria-novella/','https://www.openstreetmap.org/way/449369047','https://www.openstreetmap.org/way/449369043','https://www.firenzepatrimoniomondiale.it/wp-content/uploads/2015/12/AB-S.Maria-Novella.pdf']
out=Path(os.environ.get('SMN_BASILICA_STAGE',str(R/'public/models')))
out.mkdir(exist_ok=True,parents=True)
data={'model':'florence-novella-basilica.glb','buildingIds':ids,'visit':visit,'church':church,'tower':tower,'towerHeight':64.57,'sources':sources}
((out if os.environ.get('SMN_BASILICA_STAGE') else R/'src/content')/'novella-basilica.json').write_text(json.dumps(data,indent=2),encoding='utf8')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene['sources']=json.dumps(sources)
palette={'ivory':'dcd5c4','light':'e6dfcf','green':'51685b','darkgreen':'394f45','pink':'b99183','stone':'ab967b','stone2':'b5a087','stone3':'a08a70','tile':'a16a4b','tile2':'925a43','shadow':'303931','glass':'4a6571','wood':'50695c','gold':'b59b63','mortar':'90826c'}
mats={}
def lin(c):
 x=int(c,16)/255
 return x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4
for k,v in palette.items():
 m=bpy.data.materials.new('SMN '+k);m.diffuse_color=tuple(lin(v[i:i+2]) for i in (0,2,4))+(1,);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.93 if k not in ['glass','gold'] else .65;mats[k]=m
G=defaultdict(lambda:[[],[]])
def f(m,pts):
 if len(pts)<3:return
 v,ff=G[m];n=len(v);v.extend(pts);ff.append(tuple(range(n,n+len(pts))))
class Wall:
 def __init__(self,a,b):
  self.a=a;dx=b[0]-a[0];dy=b[1]-a[1];self.L=hypot(dx,dy);self.tx=dx/self.L;self.ty=dy/self.L;self.nx=self.ty;self.ny=-self.tx
 def p(self,u,z,d=0):return(self.a[0]+self.tx*u+self.nx*d,self.a[1]+self.ty*u+self.ny*d,z)
 def poly(self,m,pts,d):f(m,[self.p(*q,d) for q in pts])
 def solid(self,m,pts,d0,d1):
  self.poly(m,pts,d1)
  for a,b in zip(pts,pts[1:]+pts[:1]):f(m,[self.p(*a,d0),self.p(*b,d0),self.p(*b,d1),self.p(*a,d1)])
 def box(self,m,u,v,h,k,d=.05,e=.2):
  self.solid(m,[(u,h),(v,h),(v,k),(u,k)],d,e)
 def rect(self,m,u,v,h,k,d):self.poly(m,[(u,h),(v,h),(v,k),(u,k)],d)
 def ring(self,m,c,h,r,t,d,seg=72):
  for i in range(seg):
   a=2*pi*i/seg;b=2*pi*(i+1)/seg
   self.poly(m,[(c+(r-t)*cos(a),h+(r-t)*sin(a)),(c+r*cos(a),h+r*sin(a)),(c+r*cos(b),h+r*sin(b)),(c+(r-t)*cos(b),h+(r-t)*sin(b))],d)
 def disc(self,m,c,h,r,d,seg=64):
  self.poly(m,[(c+r*cos(2*pi*i/seg),h+r*sin(2*pi*i/seg)) for i in range(seg)],d)
 def arch(self,c,b,s,r,point=False,depth=.24,mat='shadow',frame=.38):
  # Segmented arch reveals, pointed sides or round intrados.
  def pos(a,rad):
   return (c+rad*cos(a),s+rad*sin(a)*(1.27 if point else 1))
  poly=[(c-r,b),(c+r,b)]+[pos(pi*i/32,r) for i in range(33)]
  self.poly(mat,poly,depth)
  for i in range(16):
   a=pi*i/16+.004;bb=pi*(i+1)/16-.004
   self.solid('light' if i%2 else 'green',[pos(a,r),pos(a,r+frame),pos(bb,r+frame),pos(bb,r)],depth-.02,depth+.23)
  for side in [-1,1]:
   x=c+side*(r+frame/2)
   for j in range(9):
    lo=b+(s-b)*j/9;hi=b+(s-b)*(j+1)/9
    self.box('ivory' if j%2 else 'green',x-frame/2,x+frame/2,lo,hi,depth-.02,depth+.22)
 def rosette(self,c,h,r,d):
  self.disc('green',c,h,r,d);self.ring('ivory',c,h,r,.15,d+.015);self.ring('ivory',c,h,r*.78,.1,d+.024)
  for i in range(12):
   a=i*pi/6
   def at(rr,aa):return(c+rr*cos(aa),h+rr*sin(aa))
   self.poly('light',[at(.16*r,a),at(.60*r,a-.18),at(.76*r,a),at(.60*r,a+.18)],d+.04)
  self.disc('ivory',c,h,r*.17,d+.06)
# South face exact mapped front.
a=church[12]; b=church[10];w=Wall(a,b); W=w.L; C=W/2
w.box('ivory',0,W,0,15,-.22,.05)
for h in [.48,1.03,8.7,9.6,12.1,13.7]:
 w.box('green',0,W,h,h+.36,.06,.17)
for u in [0,W-.94]:
 for i in range(26):w.box('green' if i%2==0 else 'light',u,u+.94,i*.51,(i+1)*.51,.1,.38)
# Six tomb niches, doorways and relief paneling
for side in [-1,1]:
 for off in [5.6,10.9,13.65]:
  c=C+side*off
  w.arch(c,1.05,3.16,1.06,True,.24,'stone3',.22)
  w.box('stone2',c-.93,c+.93,1.03,1.82,.27,.62)
  w.box('light',c-1.02,c+1.02,1.78,1.99,.48,.74)
  w.rect('ivory',c-.73,c+.73,2.05,2.49,.32)
 for off in [5.6,10.9,13.65]:
  c=C+side*off
  w.arch(c,5.75,7.62,.85,True,.25,'green',.18)
  w.rect('ivory',c-.46,c+.46,6.15,7.2,.28)
 c=C+side*8.15
 w.arch(c,.65,5.35,1.35,True,.4,'wood',.35)
 for q in [-.78,.05,.78]:
  w.box('darkgreen',c+q-.04,c+q+.04,.86,5.20,.41,.46)
 for h in [1.22,3.1,4.85]:w.box('darkgreen',c-1.13,c+1.13,h,h+.07,.41,.46)
# Four semi-column stacks, taper varied stripes
for c in [1.95,C-3.6,C+3.6,W-1.95]:
 w.box('ivory',c-.89,c+.89,.45,1.12,.09,.84)
 for i in range(24):
  h=1.12+i*.49;r=.61-i*.004
  for j in range(12):
   aa=pi*j/12;bb=pi*(j+1)/12
   f('green' if i%2==0 else 'ivory',[w.p(c+r*cos(aa),h,.10+r*sin(aa)),w.p(c+r*cos(bb),h,.10+r*sin(bb)),w.p(c+r*cos(bb),h+.489,.10+r*sin(bb)),w.p(c+r*cos(aa),h+.489,.10+r*sin(aa))])
 w.box('light',c-.85,c+.85,12.86,13.52,.12,.87)
# Main round arched entry, red marble framing and heavy doors
w.arch(C,.50,7.16,2.48,False,.40,'wood',.62)
for c in [C-2.06,C-1.02,C+.02,C+1.06,C+2.06]:
 w.box('darkgreen',c-.055,c+.055,.68,7.05,.41,.49)
for h in [1.03,3.6,5.92,6.96]:w.box('darkgreen',C-2.35,C+2.35,h,h+.085,.415,.51)
for side in [-1,1]:
 c=C+side*3.01
 w.box('pink',c-.17,c+.17,.45,7.25,.45,.76)
w.ring('gold',C+.24,3.55,.16,.045,.50,24);w.ring('gold',C-.24,3.55,.16,.045,.50,24)
for i in range(4):
 h=.12+i*.12;w.box('stone2',C-3.35+i*.12,C+3.35-i*.12,h,h+.115,.03,1.42-i*.28)
# Broad Albertian geometric frieze
for h,k,m,d in [(14.2,14.66,'light',.58),(14.66,14.92,'green',.50),(14.92,17.02,'ivory',.29),(17.02,17.36,'green',.53),(17.36,17.8,'light',.67)]:
 w.box(m,-.1,W+.1,h,k,.01,d)
for i in range(15):
 u=.50+i*(W-1)/15;v=u+(W-1)/15-.13
 w.box('green',u,v,15.16,16.78,.30,.35)
 w.box('ivory',u+.14,v-.14,15.3,16.64,.36,.38)
 c=(u+v)/2
 w.rosette(c,15.97,.52,.40)
# Upper order
L=C-8.15;Rr=C+8.15
w.box('ivory',L,Rr,17.8,27.25,-.15,.05)
for u in [L+.08,L+2.25,Rr-2.25-.64,Rr-.72]:
 for i in range(17):
  h=17.82+i*.53;w.box('green' if i%2 else 'light',u,u+.64,h,h+.53,.06,.26)
for h in [18.2,20.15,25.25,26.64]:
 w.box('green',L,Rr,h,h+.24,.052,.17)
# large recessed oculus with layered rings
w.disc('darkgreen',C,22.51,3.73,.27);w.ring('light',C,22.51,3.67,.46,.37);w.ring('green',C,22.51,3.18,.25,.40);w.disc('glass',C,22.51,2.83,.43)
w.ring('darkgreen',C,22.51,2.82,.12,.46);w.ring('darkgreen',C,22.51,1.83,.10,.47);w.ring('darkgreen',C,22.51,.75,.10,.48)
for i in range(12):
 a=i*pi/6;t=.036
 w.poly('darkgreen',[(C+.20*cos(a-t),22.51+.20*sin(a-t)),(C+2.8*cos(a-t),22.51+2.8*sin(a-t)),(C+2.8*cos(a+t),22.51+2.8*sin(a+t)),(C+.20*cos(a+t),22.51+.20*sin(a+t))],.49)
for side in [-1,1]:
 c=C+side*5.45
 for h in [19.12,24.92]:w.rosette(c,h,.48,.25)
 # Mirrored large scroll profile with layered white/green bands.
 def mirror(x,h):return(C+side*x,h)
 curve=[mirror(8.13,17.82),mirror(16.48,17.82)]
 curve+= [mirror(8.35+8.13*(1-t)**2,17.82+8.65*t) for t in [i/30 for i in range(1,31)]]
 w.solid('ivory',curve,-.02,.15)
 inner=[mirror(8.48,18.18),mirror(15.60,18.18)]+[mirror(8.62+7*(1-t)**2,18.18+7.41*t) for t in [i/30 for i in range(1,31)]]
 w.poly('green',inner,.19)
 inside=[mirror(8.78,18.46),mirror(14.95,18.46)]+[mirror(8.94+5.95*(1-t)**2,18.46+6.48*t) for t in [i/30 for i in range(1,31)]]
 w.poly('ivory',inside,.22)
 w.rosette(C+side*11.14,20.04,1.31,.29)
 w.rosette(C+side*8.94,24.08,.45,.29)
for h,k,m,d in [(27.25,27.51,'green',.62),(27.51,27.94,'light',.82),(27.94,28.63,'ivory',.31),(28.63,29.07,'green',.48)]:
 w.box(m,C-8.75,C+8.75,h,k,.04,d)
# Pediment alternating sloped frames
for m,half,base,apex,d in [('ivory',9.16,29.05,34.1,.19),('green',8.73,29.25,33.76,.24),('light',8.27,29.47,33.43,.30),('green',7.73,29.68,33.02,.34),('ivory',7.27,29.89,32.65,.38)]:
 w.solid(m,[(C-half,base),(C+half,base),(C,apex)],.03,d)
w.rosette(C,31.09,1.0,.43)
# Exact polygon long body and roof triangulation.
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
if area(church)<0:church=church[::-1]
cx=w.a[0]+w.tx*C
# Side aisle near facade lower than central nave.
def roofheight(x,y):
 d=abs(x-cx)
 if y>507:return 20.0+max(0,4.2-d*.27)
 if d<7.5:return 22.1+3.5*(1-d/7.5)
 return 16.5+max(0,(16.6-d)*.36)
for aa,bb in zip(church,church[1:]+church[:1]):
 ww=Wall(aa,bb);Lw=ww.L
 if max(aa[1],bb[1])<448.2:continue
 ha=roofheight(*aa)-1.25;hb=roofheight(*bb)-1.25
 ww.poly('stone',[(0,0),(Lw,0),(Lw,hb),(0,ha)],0)
 for j in range(int(min(ha,hb)/.62)):
  z=j*.62+.012
  ww.rect('stone2' if j%4!=0 else 'stone3',.012,Lw-.012,z,z+.595,.018)
 if Lw>7:
  n=max(1,round(Lw/7.6))
  for i in range(n):
   u=Lw*(i+.5)/n
   ww.arch(u,5.6,min(ha,hb)-4.4,.78,True,.06,'glass',.20)
  for i in range(1,n):
   u=Lw*i/n
   ww.box('stone2',u-.44,u+.44,.1,min(ha,hb)-1.4,.03,.78)
 ww.poly('stone3',[(0,ha-1.15),(Lw,hb-1.15),(Lw,hb),(0,ha)],.18)
points=[Vector(x) for x in church]
# Constrained triangulation with additional roof ridge control points.
def inside(x,y,ring):
 yes=False
 for a,b in zip(ring,ring[1:]+ring[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
 return yes
for yy in range(450,550,4):
 for xx in [cx-13,cx-7.51,cx-7.49,cx,cx+7.49,cx+7.51,cx+13]:
  if inside(xx,yy,church):points.append(Vector((xx,yy)))
vs,es,fs,*_=delaunay_2d_cdt(points,[],[list(range(len(church)))],1,.0001)
for i,poly in enumerate(fs):
 xx=sum(vs[j].x for j in poly)/len(poly);yy=sum(vs[j].y for j in poly)/len(poly)
 if inside(xx,yy,church):f('tile' if i%5 else 'tile2',[(vs[j].x,vs[j].y,roofheight(vs[j].x,vs[j].y)) for j in poly])
# Exact bell tower, four walls and upper lancet arcades, spire above measured shaft.
if area(tower)<0:tower=tower[::-1]
tcx=sum(p[0] for p in tower)/len(tower);tcy=sum(p[1] for p in tower)/len(tower)
for aa,bb in zip(tower,tower[1:]+tower[:1]):
 wt=Wall(aa,bb);L=wt.L
 wt.box('stone',0,L,0,49.0,-.02,.02)
 for i in range(82):
  h=i*.59;wt.rect('stone2' if i%4 else 'stone3',.01,L-.01,h+.012,h+.565,.04)
 for h in [4.2,10.6,17.1,23.6,30.1,36.6,43.25,48.65]:
  wt.box('stone3',-.015,L+.015,h,h+.23,.043,.21)
 if L<3:continue
 for h,n in [(18.0,1),(25.0,1),(31.6,2),(38.1,2),(44.1,3)]:
  for i in range(n):
   c=L*(i+.5)/n;r=min(.64,L/n*.34)
   wt.arch(c,h,h+2.35,r,True,.05,'shadow',.16)
 wt.box('stone2',0,.25,0,48.8,.04,.24);wt.box('stone2',L-.25,L,0,48.8,.04,.24)
 f('tile',[(aa[0],aa[1],49.0),(bb[0],bb[1],49.0),(tcx,tcy,63.75)])
# Cross from bronze/iron geometry
for m,(x,y,z),(dx,dy,dz) in [('gold',(tcx,tcy,63.65),(.11,.11,.92)),('gold',(tcx-.33,tcy,64.25),(.77,.11,.09))]:
 vv=[(x,y,z),(x+dx,y,z),(x+dx,y+dy,z),(x,y+dy,z),(x,y,z+dz),(x+dx,y,z+dz),(x+dx,y+dy,z+dz),(x,y+dy,z+dz)]
 for inds in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:f(m,[vv[i] for i in inds])
for mat,(verts,faces) in G.items():
 mesh=bpy.data.meshes.new(mat);mesh.from_pydata(verts,[],faces);mesh.update()
 obj=bpy.data.objects.new('SMN '+mat,mesh);bpy.context.collection.objects.link(obj);mesh.materials.append(mats[mat]);obj.select_set(True)
 # Double-sided opaque surfaces appropriate to independently generated fine relief.
 mats[mat].use_backface_culling=False
bpy.ops.wm.save_as_mainfile(filepath=str((out if os.environ.get('SMN_BASILICA_STAGE') else R/'assets/blender')/'florence-novella-basilica.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/data['model']),export_format='GLB',export_yup=True,export_materials='EXPORT',export_animations=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
print('SMN',len(G),sum(sum(len(f)-2 for f in fs) for _,fs in G.values()),data['visit'])

