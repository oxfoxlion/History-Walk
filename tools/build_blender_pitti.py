"""Palazzo Pitti: original dimensional masonry, arches and individually modeled courtyard wings.
Exact OSM multipolygon; LiDAR 2023 DSM/DTM sampled roof. No image projections."""
import bpy,json,math,random,os
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from math import hypot,pi,cos,sin,sqrt
R=Path(__file__).resolve().parents[1]; D=json.loads((R/'src/content/pitti-palace.json').read_text(encoding='utf-8'))
WEB=R/'public/models'; OUT=R/'assets/blender'; random.seed(1637338)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC'
scene['sources']=json.dumps(D['sources']);scene['model_status']='OSM exact exterior footprints/courtyard voids; sampled LiDAR roof; manually interpreted Renaissance details; not a surveyed architectural reconstruction'
COL=bpy.data.collections.new('Palazzo Pitti | dimensional geometry');scene.collection.children.link(COL)
palette={'mortar':'77644e','rust1':'a48a65','rust2':'957958','rust3':'b69b76','rust4':'aa916c','rust5':'8e7457','rust6':'bba17c','upper1':'b4a180','upper2':'ab9776','upper3':'a18a6b','upper4':'bcaa88','voussoir':'b6a185','voussoir2':'a89379','trim':'c2b19a','shade':'83745f','inside':'3e372e','pane':'66665d','warm':'baaa86','warmShade':'988668','banner':'842e28','wood':'64513b','iron':'343730','tile1':'a46a4b','tile2':'9b633f','tile3':'ad7353','tile4':'a66b4b','terrace':'b2a58a','plaza':'ae9e85','ornament':'b3a58e'}
mats={}
def lin(v):
 v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
for name,c in palette.items():
 m=bpy.data.materials.new('Pitti | '+name);m.use_nodes=True;m.diffuse_color=tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,)
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=m.diffuse_color;b.inputs['Roughness'].default_value=.48 if name=='pane' else .88
 mats[name]=m
G=defaultdict(lambda:[[],[]])
def face(m,p):
 if len(p)<3:return
 vs,fs=G[m];i=len(vs);vs.extend(p);fs.append(tuple(range(i,len(vs))))
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))*.5
def dist(p,a,b):
 dx=b[0]-a[0];dy=b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/max(1e-9,dx*dx+dy*dy)));return hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
def inring(p,r):
 x,y=p;yes=False
 for a,b in zip(r,r[1:]+r[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
 return yes
rings=D['polygons'][0]
class Wall:
 def __init__(self,a,b,n=None):
  self.a=a; self.b=b; dx=b[0]-a[0];dy=b[1]-a[1];self.L=hypot(dx,dy);self.tx=dx/self.L;self.ty=dy/self.L
  self.nx,self.ny=n or (self.ty,-self.tx)
 def p(self,u,z,d=0):return (self.a[0]+self.tx*u+self.nx*d,self.a[1]+self.ty*u+self.ny*d,z)
 def surf(self,m,pts,d):face(m,[self.p(u,z,d) for u,z in pts])
 def rect(self,m,u0,u1,z0,z1,d):
  if u1>u0 and z1>z0:self.surf(m,[(u0,z0),(u1,z0),(u1,z1),(u0,z1)],d)
 def prism(self,m,pts,d0,d1):
  face(m,[self.p(u,z,d1) for u,z in pts])
  for a,b in zip(pts,pts[1:]+pts[:1]):face(m,[self.p(*a,d0),self.p(*b,d0),self.p(*b,d1),self.p(*a,d1)])
 def block(self,m,u0,u1,z0,z1,d0=0,d1=.2,bevel=0):
  if u1-u0<.04 or z1-z0<.04:return
  if bevel<=0:self.prism(m,[(u0,z0),(u1,z0),(u1,z1),(u0,z1)],d0,d1);return
  w=min(bevel,(u1-u0)*.11,(z1-z0)*.19);base=[(u0,z0),(u1,z0),(u1,z1),(u0,z1)];top=[(u0+w,z0+w),(u1-w,z0+w),(u1-w,z1-w),(u0+w,z1-w)]
  face(m,[self.p(*a,d1) for a in top])
  for i in range(4):
   j=(i+1)%4;face(m,[self.p(*base[i],d0),self.p(*base[j],d0),self.p(*top[j],d1),self.p(*top[i],d1)])
 def cornice(self,u0,u1,z,d=.65):
  for q,h,dep,m in [(-.27,.19,d*.57,'shade'),(-.12,.18,d*.79,'trim'),(.08,.26,d,'trim'),(.27,.12,d*.78,'voussoir')]:
   self.block(m,u0,u1,z+q-h/2,z+q+h/2,.01,dep)
 def arch_poly(self,c,r,b,s,n=16):return [(c-r,b),(c+r,b),(c+r,s)]+[(c+r*cos(pi*i/n),s+r*sin(pi*i/n)) for i in range(1,n+1)]
 def opening(self,c,w,b,t,arch=True,grille=False,entry=False,depth=.45,front_frame=None,upper=False):
  r=w/2;s=t-r;frame=front_frame if front_frame is not None else (.43 if w<4 else .75)
  if arch:
   self.surf('inside',self.arch_poly(c,r,b,s),depth)
   # Splayed reveal and segmented voussoirs; sandstone joints divide every wedge.
   for i in range(13):
    a=pi*i/13+.014;g=pi*(i+1)/13-.014
    pts=[(c+r*cos(a),s+r*sin(a)),(c+(r+frame)*cos(a),s+(r+frame)*sin(a)),(c+(r+frame)*cos(g),s+(r+frame)*sin(g)),(c+r*cos(g),s+r*sin(g))]
    self.prism('voussoir' if i%3 else 'voussoir2',pts,.06,depth+.16+(i==6)*.1)
   for side in [-1,1]:
    u=c+side*(r+frame/2)
    for j in range(max(1,int((s-b)/.65))):
     n=max(1,int((s-b)/.65));self.block('voussoir' if j%3 else 'voussoir2',u-frame/2,u+frame/2,b+(s-b)*j/n+.025,b+(s-b)*(j+1)/n-.025,.04,depth+.14,.035)
   if not entry and upper:
    self.surf('trim',self.arch_poly(c,r*.84,b+.18,s-.08),depth+.015)
    self.rect('pane',c-r*.58,c+r*.58,b+.25,s-.18,depth+.035)
    self.surf('pane',[(c+r*.26*cos(2*pi*i/20),s+r*.40+r*.26*sin(2*pi*i/20)) for i in range(20)],depth+.036)
   elif not entry:self.surf('pane',self.arch_poly(c,r*.77,b+.22,s-.10),depth+.012)
  else:
   self.block('voussoir',c-r-frame,c+r+frame,b-frame,t+frame,.02,depth+.10)
   self.rect('inside',c-r,c+r,b,t,depth+.13);self.rect('pane',c-r+.22,c+r-.22,b+.18,t-.2,depth+.15)
   self.block('trim',c-r-frame-.12,c+r+frame+.12,t+.19,t+.45,.01,depth+.31)
  if entry:
   self.surf('wood',self.arch_poly(c,r*.89,b+.08,s-.12),depth+.015)
   for j in range(9):
    x=c-r*.76+j*r*1.52/8;self.block('shade',x-.035,x+.035,b+.13,s+.35,depth+.025,depth+.055)
   self.block('iron',c-.045,c+.045,b+.2,t-.35,depth+.03,depth+.07)
  else:
   self.block('trim',c-r-frame-.14,c+r+frame+.14,b-.32,b-.09,.015,depth+.4)
   if grille:
    for x in [-.76,-.38,0,.38,.76]:self.block('iron',c+r*x-.045,c+r*x+.045,b+.08,t-(r*.8 if arch else .1),depth+.18,depth+.28)
    for z in [b+(t-b)*.23,b+(t-b)*.56]:self.block('iron',c-r+.1,c+r-.1,z-.05,z+.05,depth+.18,depth+.28)
   elif upper:
    for x in (c-r*.21,c+r*.21):self.block('wood',x-.037,x+.037,b+.26,s-.22,depth+.043,depth+.095)
    for v in (.36,.68):self.block('wood',c-r*.57,c+r*.57,b+.25+(s-b-.45)*v,b+.31+(s-b-.45)*v,depth+.045,depth+.10)
   else:
    self.block('shade',c-.055,c+.055,b+.22,t-.24,depth+.025,depth+.08)
    self.block('shade',c-r*.72,c+r*.72,s-.48 if arch else (b+t)/2,s-.38 if arch else (b+t)/2+.10,depth+.03,depth+.08)
 def masonry(self,u0,u1,z0,z1,holes,strong=True,fill=True):
  if fill:self.rect('mortar',u0,u1,z0,z1,0)
  n=max(1,round((z1-z0)/(1.03 if strong else .86)))
  for j in range(n):
   a=z0+(z1-z0)*j/n+.025;b=z0+(z1-z0)*(j+1)/n-.025
   ranges=[(u0,u1)]
   for c,w,lo,hi,arc in holes:
    if b<lo-.12 or a>hi+.48:continue
    r=w/2+.45;s=hi-w/2
    hw=r if not arc or a<=s else sqrt(max(0,r*r-(a-s)**2))
    l,h=c-hw-.05,c+hw+.05
    ranges=[i for x,y in ranges for i in [(x,min(y,l)),(max(x,h),y)] if i[1]-i[0]>.09]
   for x,y in ranges:
    k=0;step=1.58 if strong else 1.37
    while x<y-.08:
     width=min(y-x,step*random.uniform(.70,1.34) if k or j%2==0 else step*.55)
     dep=random.uniform(.21,.46) if strong else random.uniform(.075,.17)
     self.block(random.choice(['rust1','rust2','rust3','rust4','rust5','rust6'] if strong else ['upper1','upper2','upper3','upper4']),x+.019,x+width-.019,a,b,.012,dep,random.uniform(.08,.17) if strong else .052)
     x+=width;k+=1

# Open Rondo arcade: true recessed depth, splayed sandstone reveal, and warm
# inner plaster wall behind the arch, rather than a pane or trompe-l'oeil image.
def loggia_opening(w,c,width,b,t):
 r=width/2;s=t-r;frame=.76;front=.33;back=-2.4
 w.surf('warm',w.arch_poly(c,r,b,s),back)
 for j in range(17):
  a=pi*j/17+.010;g=pi*(j+1)/17-.010
  poly=[(c+r*cos(a),s+r*sin(a)),(c+(r+frame)*cos(a),s+(r+frame)*sin(a)),(c+(r+frame)*cos(g),s+(r+frame)*sin(g)),(c+r*cos(g),s+r*sin(g))]
  w.prism('voussoir' if j%4 else 'voussoir2',poly,-.04,front)
  face('warmShade',[w.p(c+r*cos(a),s+r*sin(a),front),w.p(c+r*cos(g),s+r*sin(g),front),w.p(c+r*cos(g),s+r*sin(g),back),w.p(c+r*cos(a),s+r*sin(a),back)])
 for d in [-1,1]:
  u=c+d*r
  face('warmShade',[w.p(u,b,front),w.p(u,s,front),w.p(u,s,back),w.p(u,b,back)])
  w.block('voussoir',min(u,u+d*frame),max(u,u+d*frame),b,s,-.02,front,.045)
 face('terrace',[w.p(c-r,b,front),w.p(c+r,b,front),w.p(c+r,b,back),w.p(c-r,b,back)])
 w.rect('shade',c-r*.39,c+r*.39,b+.12,s-.45,back+.02)
 w.rect('wood',c-r*.32,c+r*.32,b+.12,s-.55,back+.04)
 for d in [-.20,.20]:w.block('shade',c+r*d-.027,c+r*d+.027,b+.15,s-.58,back+.04,back+.08)

# Exact main front polyline. The OSM centre point is slightly offset from its endpoints.
a=tuple(D['front']['a']);b=tuple(D['front']['b']);q=tuple(rings[0][8])
L=D['front']['lengthM'];n=tuple(D['front']['outward']);fw=Wall(a,b,n)
split=(q[0]-a[0])*fw.tx+(q[1]-a[1])*fw.ty
def fp(u,z,d=0):
 if u<=split: x,y=[a[i]+(q[i]-a[i])*u/split for i in (0,1)]
 else:x,y=[q[i]+(b[i]-q[i])*(u-split)/(L-split) for i in (0,1)]
 return x+n[0]*d,y+n[1]*d,z
fw.p=fp; bay=L/23
# Long strips must follow the slight measured bend rather than chord across its face.
original_rect=fw.rect;original_block=fw.block
def front_rect(m,u0,u1,z0,z1,d):
 if u0<split<u1:
  original_rect(m,u0,split,z0,z1,d);original_rect(m,split,u1,z0,z1,d)
 else:original_rect(m,u0,u1,z0,z1,d)
def front_block(m,u0,u1,z0,z1,d0=0,d1=.2,bevel=0):
 if u0<split<u1:
  original_block(m,u0,split,z0,z1,d0,d1,bevel);original_block(m,split,u1,z0,z1,d0,d1,bevel)
 else:original_block(m,u0,u1,z0,z1,d0,d1,bevel)
fw.rect=front_rect;fw.block=front_block
for lo,hi,z0,z1,row in [(0,23,0.0,11.6,0),(0,23,11.6,23.8,1),(5,18,23.8,36.65,2)]:
 holes=[]
 for i in range(lo,hi):
  c=(i+.5)*bay;entry=row==0 and i in (7,11,15)
  if row==0:
   if entry:w,low,high,arc=(5.15 if i==11 else 3.8),.2,(9.6 if i==11 else 8.8),True
   else:w,low,high,arc=2.66,3.05,7.65,False
  elif row==1:w,low,high,arc=3.38,14.3,21.35,True
  else:w,low,high,arc=3.32,26.8,34.1,True
  holes.append((c,w,low,high,arc))
 fw.masonry(lo*bay,hi*bay,z0,z1,holes+([(j*bay,1.0,6.8,8.04,False) for j in range(1,23)] if row==0 else []),row==0)
 for c,w,low,high,arc in holes:
  isentry=row==0 and arc
  fw.opening(c,w,low,high,arc,row==0,isentry,depth=.46 if row==0 else .21,front_frame=.90 if arc else .44,upper=row>0)
  if row==0 and not arc:
   # Front lower windows: triangular stone pediment inside characteristic broad fan.
   r=w/2+.22;s=high+.15;ff=.73
   for j in range(15):
    aa=pi*j/15+.012;gg=pi*(j+1)/15-.012
    fw.prism('voussoir' if j%4 else 'voussoir2',[(c+r*cos(aa),s+r*sin(aa)),(c+(r+ff)*cos(aa),s+(r+ff)*sin(aa)),(c+(r+ff)*cos(gg),s+(r+ff)*sin(gg)),(c+r*cos(gg),s+r*sin(gg))],.07,.53)
   fw.prism('trim',[(c-r-.11,high+.21),(c+r+.11,high+.21),(c,high+.98)],.09,.59)
 if row==0:
  for j in range(1,23):
   c=j*bay
   fw.rect('inside',c-.49,c+.49,6.8,8.04,.22)
   fw.rect('pane',c-.34,c+.34,6.95,7.89,.24)
   for off in [-.18,.18]:fw.block('iron',c+off-.035,c+off+.035,6.98,7.88,.24,.33)
   fw.block('trim',c-.58,c+.58,6.63,6.79,.03,.36)
 fw.cornice(lo*bay,hi*bay,z1-.25,1.10 if row==2 else .78)
 # Fine, continuous balustrade on the horizontal terraces and top parapet.
 fw.block('trim',lo*bay,hi*bay,z1+.01,z1+.13,.13,.54)
 for j in range(max(1,int((hi-lo)*bay/.64))):
  c=lo*bay+(j+.5)*(hi-lo)*bay/max(1,int((hi-lo)*bay/.64))
  fw.block('ornament',c-.095,c+.095,z1+.13,z1+.66,.17,.42,.026)
 fw.block('trim',lo*bay,hi*bay,z1+.64,z1+.78,.10,.56)
fw.block('shade',0,L,.02,.50,0,.48)
# Pitti foreground central portal provides modest dimensional steps; no collision changes.
for j in range(3):fw.block('shade',11.5*bay-3.05,11.5*bay+3.05,.02,.10+j*.095,.05,(3-j)*.32+.60)
# Later Rondò wings, rear facades and three open courtyards.
edgeH=[]
for ri,r in enumerate(rings):
 e=D['edgeRoofElevations'][ri]
 hs=[]
 for i,v in enumerate(e):
  h=v['roofMedian']
  if h is None:h=e[i-1]['roofMedian'] or 13.2
  if ri==0 and i in (7,8):h=36.65
  elif h<6:h=3.55
  elif h<15:h=12.65 if h<13.1 else 13.42
  else:h=max(17,h-.65)
  hs.append(h)
 edgeH.append(hs)
 # orientation outward from footprint (away from solid toward outside or hole).
 side=1 if (area(r)>0)==(ri==0) else -1
 for i,(p,s) in enumerate(zip(r,r[1:]+r[:1])):
  if ri==0 and i in (7,8):continue
  w=Wall(p,s);w.nx*=side;w.ny*=side
  h=hs[i]
  # Real edges at differing roof heights: extend wall top at shared corners and bridge h discontinuities.
  hp=hs[i-1]; hn=hs[(i+1)%len(hs)]
  left=h if ri==0 and i==9 else max(h,min(h+2,hp));right=h if ri==0 and i==6 else max(h,min(h+2,hn))
  if ri==0 and i==6:right=h
  arcade=ri==0 and i in (5,6,10,11) and 8<h<15
  if arcade:
   # The side wings stand on high terraced stone bases above the sloping street.
   w.masonry(0,w.L,-5.6,-.03,[],True)
   w.rect('warmShade',0,w.L,0,h,-2.45)
  else:
   w.surf('mortar',[(0,0),(w.L,0),(w.L,right),(0,left)],0)
  if w.L<1.2 or h<5:continue
  levels=1 if h<15 else (2 if h<29 else 3)
  if ri==3 and h>=22:levels=3
  for f in range(levels):
   lo=f*h/levels;hi=(f+1)*h/levels
   count=max(1,round(w.L/(6 if ri else 6.8)));spacing=w.L/count
   holes=[]
   for j in range(count):
    c=(j+.5)*spacing
    if spacing<3.6:continue
    arch=(ri==3 or h<15 or f>0)
    wide=min(spacing*.61,3.0 if ri!=3 else 3.9)
    low=lo+(hi-lo)*(.10 if ri==3 and f==0 else .24);high=hi-(hi-lo)*.17
    if arcade:wide=min(spacing*.70,4.5);low=.08;high=h-.95
    holes.append((c,wide,low,high,arch))
   w.masonry(0,w.L,lo,hi-.20,holes,ri==3 or f==0,fill=not arcade)
   for c,ww,low,high,arc in holes:
    if arcade:loggia_opening(w,c,ww,low,high)
    else:w.opening(c,ww,low,high,arc,ri!=3 and f==0 and h>15,depth=.25 if ri else .30)
    if ri==3:
     w.block('voussoir',c-spacing/2+.12,c-spacing/2+.76,lo+.10,hi-.12,.04,.47)
   w.cornice(0,w.L,hi-.21,.53 if ri==3 else .40)
  # Rondò flat terrace stone parapet, modest repeated balusters and cap.
  if h<15 and h>8:
   w.block('trim',0,w.L,h-.10,h+.13,.015,.48)
   for j in range(max(1,int(w.L/.95))):
    c=(j+.5)*w.L/max(1,int(w.L/.95));w.block('ornament',c-.13,c+.13,h+.1,h+.92,.03,.24,.035)
   w.block('trim',0,w.L,h+.87,h+1.05,0,.36)
# Roof: constrained triangulation over original perimeter and holes with measured DSM grid.
pts=[]; edges=[]; heights=[]
for ri,rr in enumerate(rings):
 start=len(pts);expanded=[]
 for i,p in enumerate(rr):
  v=tuple(p);h=edgeH[ri][i];prev=edgeH[ri][i-1]
  if ri==0 and i in (7,9):h=24.0
  elif ri==0 and i==8:h=36.65
  else:h=max(h,min(h+2,prev))
  expanded.append((v,h))
  if ri==0 and i in (7,8):
   # roof step closely follows the actual higher central thirteen bays
   u=5*bay if i==7 else 18*bay
   for uu in ([u-.12,u+.12] if i==7 else [u-.12,u+.12]):
    pp=fp(uu,0);expanded.append(((pp[0],pp[1]),24.0 if (uu<5*bay or uu>18*bay) else 36.65))
 for p,h in expanded:pts.append(p);heights.append(h)
 edges += [(start+j,start+(j+1)%len(expanded)) for j in range(len(expanded))]
boundary=[(a,b) for r in rings for a,b in zip(r,r[1:]+r[:1])]
for x,y,z,g in D['roofSamples']:
 if min(dist((x,y),p,q) for p,q in boundary)>.28:
  pts.append((x,y));heights.append(max(3.2,min(40.0,z)))
vss,_,fs,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,.004,False)
lookup={tuple(round(k,3) for k in p):z for p,z in zip(pts,heights)}
def height(p):
 k=tuple(round(v,3) for v in p)
 return lookup.get(k,heights[min(range(len(pts)),key=lambda i:(p[0]-pts[i][0])**2+(p[1]-pts[i][1])**2)])
for f in fs:
 if len(f)!=3:continue
 p=[tuple(vss[i]) for i in f];c=[sum(j[i] for j in p)/3 for i in (0,1)]
 if not inring(c,rings[0]) or any(inring(c,r) for r in rings[1:]):continue
 z=[height(q) for q in p]
 if area(p)<0:p=p[::-1];z=z[::-1]
 m='terrace' if max(z)<15 else 'tile1'
 face(m,[(q[0],q[1],h+.035) for q,h in zip(p,z)])
for rr in rings[1:]:
 vs,_,fs,*_=delaunay_2d_cdt([Vector(p) for p in rr],[(i,(i+1)%len(rr)) for i in range(len(rr))],[],0,.005,False)
 for f in fs:
  if len(f)!=3:continue
  p=[tuple(vs[i]) for i in f];c=[sum(q[i] for q in p)/3 for i in (0,1)]
  if inring(c,rr):face('plaza',[(q[0],q[1],.045) for q in (p if area(p)>0 else p[::-1])])
# Mesh batch by material, two-sided original solids and relief.
triangles=0;objects=[]
for m,(vs,fs) in G.items():
 mesh=bpy.data.meshes.new('Pitti | '+m);mesh.from_pydata(vs,[],fs);mesh.update();mesh.materials.append(mats[m])
 ob=bpy.data.objects.new('Pitti | '+m,mesh);COL.objects.link(ob);objects.append(ob)
 mesh.calc_loop_triangles();triangles+=len(mesh.loop_triangles)
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
scene['triangle_count']=triangles
stage=Path(os.environ['PITTI_STAGE']) if os.environ.get('PITTI_STAGE') else None
if stage:stage.mkdir(parents=True,exist_ok=True)
glb=(stage or WEB)/'florence-pitti-palace.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
# Camera left in editable source for quick architectural inspection.
cx=(a[0]+b[0])/2;cy=(a[1]+b[1])/2
camera_data=bpy.data.cameras.new('Pitti facade review');camera=bpy.data.objects.new('Pitti facade review',camera_data);scene.collection.objects.link(camera)
camera.location=(cx+n[0]*169-16,cy+n[1]*169-8,100)
camera.rotation_euler=(Vector((cx,cy,13))-camera.location).to_track_quat('-Z','Y').to_euler();camera_data.type='ORTHO';camera_data.ortho_scale=225;scene.camera=camera
scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='STUDIO';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_shadows=False;scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='WORLD';scene.display.shading.cavity_ridge_factor=1.0;scene.display.shading.cavity_valley_factor=1.05;scene.display.shading.background_type='WORLD';scene.world=bpy.data.worlds.new('Pitti studio');scene.world.color=(.30,.33,.36)
scene.render.resolution_x=1440;scene.render.resolution_y=900;scene.render.resolution_percentage=100
bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=str((stage or OUT)/'florence-pitti-palace.blend'))
manifest={'meshTriangles':triangles,'materialBatches':len(objects),'glbBytes':glb.stat().st_size,'frontBays':23,'centralUpperBays':13,'lidarSamples':len(D['roofSamples']),'courtyards':3,'modelStatus':scene['model_status'],'sources':D['sources']}
((stage or OUT)/'pitti-palace-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
scene.render.filepath=str(OUT/'pitti-palace-preview.png')
if not os.environ.get('PITTI_NO_PREVIEW'):
 try:bpy.ops.render.render(write_still=True)
 except Exception as ex:print('RENDER_FAILED',str(ex))
print('PITTI_COMPLETE',json.dumps(manifest))


