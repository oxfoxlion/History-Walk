"""Targeted open portal of Palazzo Vecchio (OSM node 2292273576).
Geometry only; municipal entry guide + public photographs, approximate proportions.
Can run on original generator mesh or an already saved historic-landmarks Blender file.
"""
from pathlib import Path
from math import sin,cos,pi,hypot
import json,bpy
from mathutils import Vector,Matrix
A=(57.471,-100.176);B=(64.348,-62.412);OSM=(57.807,-92.312)
L=hypot(B[0]-A[0],B[1]-A[1]);T=((B[0]-A[0])/L,(B[1]-A[1])/L);N=(-T[1],T[0])
s=(OSM[0]-A[0])*T[0]+(OSM[1]-A[1])*T[1]
C=(A[0]+s*T[0],A[1]+s*T[1]);approach=(C[0]+4.6*N[0],C[1]+4.6*N[1])
def W(u,z,d=0):return (C[0]+T[0]*u+N[0]*d,C[1]+T[1]*u+N[1]*d,z)
def P(v):return ((v[0]-C[0])*T[0]+(v[1]-C[1])*T[1],v[2],(v[0]-C[0])*N[0]+(v[1]-C[1])*N[1])
def clip(poly,k,val,positive):
 out=[]
 for a,b in zip(poly,poly[1:]+poly[:1]):
  fa=(a[k]-val)*(1 if positive else -1);fb=(b[k]-val)*(1 if positive else -1)
  ia,ib=fa>=-1e-8,fb>=-1e-8
  if ia:out.append(a)
  if ia!=ib:
   q=fa/(fa-fb);out.append(tuple(a[i]+(b[i]-a[i])*q for i in range(3)))
 return out
def area_ok(poly):
 if len(poly)<3:return False
 e=Vector(poly[1])-Vector(poly[0]);return any(e.cross(Vector(p)-Vector(poly[0])).length>1e-7 for p in poly[2:])
def cut_walls(meshes):
 count=0
 for ob in meshes:
  if ob.type!='MESH' or not ob.name.startswith('Landmark | '):continue
  # Unique vertices per generated face; preserve all non-portal coordinates.
  mesh=ob.data;vs=[tuple(v.co) for v in mesh.vertices];fs=[];changed=0
  for f in mesh.polygons:
   q=[P(vs[i]) for i in f.vertices]
   if max(v[0] for v in q)<-2.20 or min(v[0] for v in q)>2.20 or min(v[1] for v in q)>6.15 or max(v[1] for v in q)<-.05 or max(abs(v[2]) for v in q)>.55:
    fs.append(tuple(f.vertices));continue
   # Complement of rectangle; exterior portal surface only, no arbitrary mesh boolean.
   pieces=[];r=q
   for k,v,positive in [(0,-2.20,True),(0,2.20,False),(1,-.05,True),(1,6.15,False)]:
    o=clip(r,k,v,not positive)
    if area_ok(o):pieces.append(o)
    r=clip(r,k,v,positive)
    if len(r)<3:break
   if not area_ok(r):fs.append(tuple(f.vertices));continue
   changed+=1
   for p in pieces:
    i=len(vs);vs.extend(W(*v) for v in p);fs.append(tuple(range(i,len(vs))))
  if changed:
   new=bpy.data.meshes.new(mesh.name+' | portal recess');new.from_pydata(vs,[],fs);new.update()
   for m in mesh.materials:new.materials.append(m)
   ob.data=new;count+=changed
 if count<1:raise RuntimeError('No facade faces removed: portal source mismatch')
 print('Portal cut original faces:',count,flush=True)
 return count
def add_portal(collection,meshes):
 cut_count=cut_walls(meshes)
 palette={'masonry':'9e8768','voussoir':'ab987b','jamb':'b5a68c','recess':'746350','floor':'897b69','shadow':'201c18','door':'5d422d','woodtrim':'35281f','blue':'2c4670','ivory':'ded4b6','gold':'cba34c','darkgold':'9a7939'}
 materials={}
 for name,col in palette.items():
  m=bpy.data.materials.new('Vecchio portal | '+name);m.use_nodes=True
  def lin(v):v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
  m.diffuse_color=tuple(lin(col[i:i+2]) for i in (0,2,4))+(1,);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color;materials[name]=m
 geom={k:[[],[]] for k in palette}
 def face(k,p):
  v,f=geom[k];i=len(v);v.extend(W(*q) for q in p);f.append(tuple(range(i,len(v))))
 def panel(k,a,b,z0,z1,d):face(k,[(a,z0,d),(b,z0,d),(b,z1,d),(a,z1,d)])
 def box(k,u,z,d,w,h,t,ang=0):
  pts=[(u+a*cos(ang)-b*sin(ang),zz,d+a*sin(ang)+b*cos(ang)) for zz in [z-h/2,z+h/2] for a,b in [(-w/2,-t/2),(w/2,-t/2),(w/2,t/2),(-w/2,t/2)]]
  for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(k,[pts[i] for i in f])
 R=1.52;O=2.14;spring=3.96;threshold=.90;depth=-3.55
 # Fill remaining rectangle beneath/around authentic arched opening.
 panel('masonry',-2.2,2.2,0,threshold,0)
 for sign in [-1,1]:
  a,b=sorted([sign*R,sign*2.2]);panel('masonry',a,b,threshold,spring,0)
  for j in range(7):box('jamb',sign*(R+.25),threshold+(j+.5)*(spring-threshold)/7,.12,.50,(spring-threshold)/7-.014,.30)
  face('recess',[(sign*R,threshold,.13),(sign*R,spring,.13),(sign*R,spring,depth),(sign*R,threshold,depth)])
 for j in range(28):
  a,b=pi*j/28,pi*(j+1)/28;u0,u1=O*cos(b),O*cos(a);z0,z1=spring+O*sin(b),spring+O*sin(a)
  face('masonry',[(u0,z0,0),(u1,z1,0),(u1,6.15,0),(u0,6.15,0)])
  # True wedge-shaped voussoirs, slightly separated joints.
  aa=a+.006;bb=b-.006
  face('voussoir',[(R*cos(aa),spring+R*sin(aa),.16),(R*cos(bb),spring+R*sin(bb),.16),(O*cos(bb),spring+O*sin(bb),.16),(O*cos(aa),spring+O*sin(aa),.16)])
  face('recess',[(R*cos(a),spring+R*sin(a),.16),(R*cos(b),spring+R*sin(b),.16),(R*cos(b),spring+R*sin(b),depth),(R*cos(a),spring+R*sin(a),depth)])
 # Actual dark vestibule extends behind the wall. Rear terminates independently
 # because the game loads the separate Salone dei Cinquecento scene by Enter.
 face('floor',[(-R,threshold,.12),(R,threshold,.12),(R,threshold,depth),(-R,threshold,depth)])
 panel('shadow',-R,R,threshold,spring,depth)
 for j in range(24):
  a=pi*j/24;b=pi*(j+1)/24;face('shadow',[(0,spring,depth),(R*cos(a),spring+R*sin(a),depth),(R*cos(b),spring+R*sin(b),depth)])
 # Open wooden leaves sit in the deep recess, not a painted door on the wall.
 for side in [-1,1]:
  u=side*1.30;ang=side*1.24
  box('door',u,2.47,-.82,1.44,3.10,.14,ang)
  for k in [-1,1]:box('woodtrim',u+k*.32*cos(ang),2.47,-.82+k*.32*sin(ang),.07,2.96,.18,ang)
 # Six documented steps, tapered full-width tread and lower solid riser.
 for j in range(6):
  h=(j+1)*.15;back=.22;front=2.50-j*.38
  box('floor',0,h/2,(front+back)/2,4.65,h,front-back)
  box('jamb',0,h-.025,front-.02,4.68,.05,.10)
 # Original blue-and-gold frontispiece: triangular pediment, inset blue field,
 # central sunburst IHS, two gold rampant lions rendered as relief silhouettes.
 box('ivory',0,6.62,.20,4.64,.38,.44);box('ivory',0,7.04,.17,4.37,.62,.34)
 face('blue',[(-2.04,7.28,.38),(2.04,7.28,.38),(2.04,8.27,.38),(0,9.03,.38),(-2.04,8.27,.38)])
 for u in [-2.13,2.13]:box('ivory',u,7.82,.40,.18,1.23,.32)
 for side in [-1,1]:
  # Pediment raking cornice
  u=side*1.05;z=8.68
  ends=[(0,9.12,.44),(side*2.18,8.29,.44),(side*2.18,8.10,.44),(0,8.92,.44)]
  face('ivory',ends)
 def disc(k,u,z,rx,rz,d,n=24):face(k,[(u+rx*cos(i*2*pi/n),z+rz*sin(i*2*pi/n),d) for i in range(n)])
 disc('ivory',0,8.30,.66,.66,.425);disc('gold',0,8.30,.55,.55,.45);disc('darkgold',0,8.30,.40,.40,.47);disc('gold',0,8.30,.33,.33,.49)
 for j in range(22):
  a=j*2*pi/22;face('gold',[(.34*cos(a-.04),8.30+.34*sin(a-.04),.495),(.51*cos(a),8.30+.51*sin(a),.495),(.34*cos(a+.04),8.30+.34*sin(a+.04),.495)])
 for side in [-1,1]:
  u=side*1.35
  disc('gold',u,7.70,.39,.25,.45);disc('gold',u-side*.28,7.96,.17,.18,.46)
  for du in [-.30,.17]:box('gold',u+side*du,7.49,.45,.12,.33,.07)
  face('gold',[(u+side*.28,7.78,.46),(u+side*.56,8.12,.46),(u+side*.43,8.15,.46),(u+side*.12,7.86,.46)])
  for uz in [-1.9,-.83,.83,1.9]:
   if uz*side<0:continue
   for zz in [7.42,8.12]:
    disc('gold',uz,zz,.055,.08,.44,6)
 # Engraving as actual mesh lettering. Text axis x->T, y->up, normal->out.
 def text(body,z,size,u=0,mat='darkgold',d=.45):
  cu=bpy.data.curves.new('Portal inscription','FONT');cu.body=body;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=.004;cu.materials.append(materials[mat])
  ob=bpy.data.objects.new('Vecchio portal inscription | '+body,cu);collection.objects.link(ob);ob.matrix_world=Matrix(((-T[0],0,N[0],W(u,z,d)[0]),(-T[1],0,N[1],W(u,z,d)[1]),(0,1,0,z),(0,0,0,1)))
  bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');meshes.append(bpy.context.object)
 text('REX REGUM ET DOMINUS DOMINANTIUM',7.03,.161,d=.355)
 text('IHS',8.30,.22,mat='shadow',d=.51)
 text('MUSEO DI PALAZZO VECCHIO',1.62,.10,u=-2.80,mat='darkgold',d=.14)
 box('ivory',-2.80,1.62,.09,1.42,.29,.12)
 for k,(v,f) in geom.items():
  if not f:continue
  me=bpy.data.meshes.new('Vecchio portal | '+k);me.from_pydata(v,[],f);me.update();me.materials.append(materials[k]);ob=bpy.data.objects.new(me.name,me);collection.objects.link(ob);meshes.append(ob)
 print('Vecchio portal center',C,'approach',approach,'cut',cut_count,flush=True)
 return {'osmEntrance':[OSM[0],-OSM[1]],'portalCenter':[round(C[0],4),round(-C[1],4)],'approach':[round(approach[0],4),round(-approach[1],4)],'yaw':round(__import__('math').atan2(N[0],-N[1]),8),'facesCut':cut_count,'openingWidthM':2*R,'depthM':-depth}
