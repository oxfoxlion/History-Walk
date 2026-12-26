"""Firenze SMN: original rail terminal geometry from public OSM rail and platform
centrelines; interpreted platform extents, passenger fixtures, hall and trains.
No image projection, live timetable, or licensed third-party model."""
from pathlib import Path
import json,math,random,os,bpy
from collections import defaultdict
from mathutils import Vector,Matrix
from mathutils.geometry import delaunay_2d_cdt
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parent.parent
D=json.loads((R/'src/content/smn-terminal.json').read_text(encoding='utf8'))
O=D['originXY'];U=D['axisU'];V=D['axisV']
stage=Path(os.environ['SMN_STAGE']) if os.environ.get('SMN_STAGE') else None
WEB=stage or R/'public/models';OUT=stage or R/'assets/blender';WEB.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
random.seed(3324492)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.unit_settings.system='METRIC';sc['sources']=json.dumps(D['sources']);sc['notes']=D['notes'];sc['meshoptPositionPrecisionBits']=24
col=bpy.data.collections.new('Rail terminal | SMN platform geometry');sc.collection.children.link(col)
colors={'floor':'686e68','marble':'a0a59b','stripe':'d0cbbd','platform':'a5a39b','edge':'d7d4c6','skirt':'7a7973','joint':'807e76','yellow':'ebc13b','tactile':'d6a52e','ballast':'69625b','ballast2':'8b8072','ballast3':'514f48','sleep':'8a8980','iron':'42474b','steel':'8b9395','railHead':'b4b6b1','wire':'484b48','post':'878b87','glass':'73888a','skylight':'c3d7d7','darkGlass':'263c49','stone':'b4a58d','marbleColumn':'4f5a55','wood':'8c7559','board':'202c30','boardBlue':'20485a','amber':'efb44b','light':'eee6c5','green':'4d6a54','leaf':'677952','black':'24292a','red':'af242d','redBright':'d53332','redDark':'8f252b','silver':'c4c9c9','silverDark':'8d979b','window':'283941','windowBlue':'3c5662','regionalWhite':'e5e6df','regionalBlue':'315d85','regionalTeal':'388c91','door':'3b7191','orange':'df812b','wheel':'3e4346','rubber':'2f3234','warning':'e9e4da'}
M={};G=defaultdict(lambda:[[],[]])
def lin(s):v=int(s,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
for k,c in colors.items():
 m=bpy.data.materials.new('SMN terminal | '+k);m.use_nodes=True;m.diffuse_color=tuple(lin(c[i:i+2])for i in(0,2,4))+(1,)
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.5 if k in ('glass','window','darkGlass','skylight','red','silver','regionalBlue')else .86
 p.inputs['Metallic'].default_value=.28 if k in ('steel','railHead','silver','red','regionalBlue')else 0
 if k in ('amber','light'):p.inputs['Emission Color'].default_value=m.diffuse_color;p.inputs['Emission Strength'].default_value=.25
 M[k]=m
# Original small procedural paving images (not photos); baked into the GLB.
def tile_texture(key,base,rows):
 S=256;rand=random.Random(419 if key=='platform'else 420);rh=S//rows
 pix=[0.]*(S*S*4)
 for y in range(S):
  j=y//rh;off=(j%2)*23;yy=y%rh
  for x in range(S):
   xx=(x+off)%64;tile=((x+off)//64+j*5)%7
   joint=yy<1 or xx<1
   noise=rand.uniform(-.012,.012);shade=(tile-3)*.009+( -.105 if joint else 0.)
   i=(y*S+x)*4
   for k in range(3):pix[i+k]=max(0.,min(1.,base[k]+shade+noise))
   pix[i+3]=1.
 img=bpy.data.images.new('SMN original '+key+' stone',width=S,height=S,alpha=False);img.colorspace_settings.name='sRGB';img.pixels.foreach_set(pix);img.update();img.pack()
 m=M[key];nt=m.node_tree;tx=nt.nodes.new('ShaderNodeTexImage');tx.image=img;tx.interpolation='Linear';tx.extension='REPEAT';nt.links.new(tx.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color'])
tile_texture('platform',(.62,.62,.59),6)
tile_texture('floor',(.35,.40,.37),4)
def p(u,v,h):return (O[0]+U[0]*u+V[0]*v,O[1]+U[1]*u+V[1]*v,h)
def face(k,points):
 if len(points)<3:return
 a,b=G[k];i=len(a);a.extend(tuple(q)for q in points);b.append(tuple(range(i,len(a))))
def box(k,u,v,h,w,l,d,angle=0):
 c,s=math.cos(angle),math.sin(angle);a=[]
 for y in (h-d/2,h+d/2):
  for x,z in [(-w/2,-l/2),(w/2,-l/2),(w/2,l/2),(-w/2,l/2)]:
   a.append(p(u+x*c-z*s,v+x*s+z*c,y))
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(k,[a[i]for i in f])
def seg(k,a,b,width,h,thick):
 u,v=a;du=b[0]-u;dv=b[1]-v
 L=math.hypot(du,dv)
 if L<.001:return
 box(k,u+du/2,v+dv/2,h,width,L+.005,thick,math.atan2(-du,dv))
def flatband(k,a,b,width,h):
 du,dv=b[0]-a[0],b[1]-a[1];L=math.hypot(du,dv)
 if L<.002:return
 x,y=dv/L*width/2,-du/L*width/2
 face(k,[p(a[0]-x,a[1]-y,h),p(b[0]-x,b[1]-y,h),p(b[0]+x,b[1]+y,h),p(a[0]+x,a[1]+y,h)])
def sleeper(k,u,v,angle):
 # Visible top and sides only, no buried bottom face; same standard gauge.
 c,s=math.cos(angle),math.sin(angle);a=[]
 for h in (.025,.125):
  for x,z in [(-1.21,-.12),(1.21,-.12),(1.21,.12),(-1.21,.12)]:
   a.append(p(u+x*c-z*s,v+x*s+z*c,h))
 for f in [(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(k,[a[i]for i in f])
def cyl(k,u,v,h,r,l,axis='z',steps=10):
 a=[];b=[]
 for i in range(steps):
  ang=2*math.pi*i/steps;c=r*math.cos(ang);s=r*math.sin(ang)
  if axis=='u':a.append(p(u-l/2,v+c,h+s));b.append(p(u+l/2,v+c,h+s))
  elif axis=='v':a.append(p(u+c,v-l/2,h+s));b.append(p(u+c,v+l/2,h+s))
  else:a.append(p(u+c,v+s,h-l/2));b.append(p(u+c,v+s,h+l/2))
 face(k,a[::-1]);face(k,b)
 for i in range(steps):j=(i+1)%steps;face(k,[a[i],a[j],b[j],b[i]])
def inside(p,r):
 x,y=p;ok=False
 for a,b in zip(r,r[1:]+r[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:ok=not ok
 return ok
def tris(rings):
 pts=[];e=[]
 for r in rings:
  a=len(pts);pts+=r;e += [(a+i,a+(i+1)%len(r))for i in range(len(r))]
 if len(pts)<3:return
 vs,_,fs,*_=delaunay_2d_cdt([Vector(q)for q in pts],e,[],0,.0004,False)
 for f in fs:
  if len(f)!=3:continue
  a=[tuple(vs[i])for i in f];c=(sum(q[0]for q in a)/3,sum(q[1]for q in a)/3)
  if inside(c,rings[0]) and not any(inside(c,r)for r in rings[1:]):
   if (a[1][0]-a[0][0])*(a[2][1]-a[0][1])-(a[1][1]-a[0][1])*(a[2][0]-a[0][0])<0:a.reverse()
   yield a
def surface(rings,height,k,sub=False):
 def triangle(a,b,c,n=0):
  ds=[math.dist(a,b),math.dist(b,c),math.dist(c,a)];m=max(ds)
  if sub and n<15 and m>3.2:
   i=ds.index(m)
   if i==0:
    q=((a[0]+b[0])/2,(a[1]+b[1])/2);triangle(a,q,c,n+1);triangle(q,b,c,n+1)
   elif i==1:
    q=((b[0]+c[0])/2,(b[1]+c[1])/2);triangle(a,b,q,n+1);triangle(a,q,c,n+1)
   else:
    q=((c[0]+a[0])/2,(c[1]+a[1])/2);triangle(a,b,q,n+1);triangle(q,b,c,n+1)
  else:face(k,[p(u,v,height(u,v) if callable(height)else height)for u,v in [a,b,c]])
 for a,b,c in tris(rings):triangle(a,b,c)
def hallheight(u,v):
 q=max(0,min(1,(v+70)/34));return .62*q*q*(3-2*q)
# Station internal public floor and broad head-end cross concourses.
for r in D['stationFootprint']:surface(r,lambda u,v:hallheight(u,v)+.013,'floor',True)
for v in range(-67,-29,5):
 a=[(13,v),(45,v),(45,v+.5),(13,v+.5)]
 face('stripe',[p(u,w,hallheight(u,w)+.026)for u,w in a])
# A luminous glass/steel ticket hall and dark green marble-clad supports,
# restrained interior ticket/self service and station wayfinding furniture.
for u in [13.2,44.9]:
 for v in [-63,-53,-43,-32]:
  h=hallheight(u,v);box('marbleColumn',u,v,(7.1+h)/2,.75,.75,7.1-h)
  box('light',u,v,6.94,.88,.88,.08)
for u in [16,42]:
 for v in [-52,-47,-42]:
  h=hallheight(u,v);box('stone',u,v,h+.77,1.8,1.10,1.54);box('silverDark',u,v,h+1.64,1.7,.82,.18);box('darkGlass',u,v-.57,h+1.22,.98,.06,.47)
# Generic interior passage architrave and three broad openings towards rails.
for u in [10.7,23,35,47.7]:
 h=hallheight(u,-29);box('stone',u,-29,(6.65+h)/2,.8,.70,6.65-h)
box('stone',29.2,-29,5.4,37.7,.65,2.3)
# Glass roof interior grid (architectural visual, not a lighting simulation).
for u in range(13,46,2):
 box('steel',u,-55,9.95,.07,50,.08)
for v in range(-79,-33,2):
 box('steel',29.3,v,9.94,33.1,.07,.07)
# Real platform slabs with vertical exposed edges and narrow yellow warning lines.
for r in D['heads']+D['links']:
 surface(r,.632,'platform')
for q in D['platforms']:
 for r in q['polygons']:
  surface(r,.633,'platform')
  for a,b in zip(r[0],r[0][1:]+r[0][:1]):
   face('skirt',[p(*a,.02),p(*b,.02),p(*b,.633),p(*a,.633)])
   flatband('edge',a,b,.13,.648)
 for edge in q['edges']:
  for a,b in zip(edge,edge[1:]):
   cu=(a[0]+b[0])/2;cv=(a[1]+b[1])/2
   du,dv=b[0]-a[0],b[1]-a[1];L=math.hypot(du,dv)
   if L<.005:continue
   # Offset towards slab centre by .33m; continuous yellow and tactile strip.
   cc=min(q['center'],key=lambda p:abs(p[1]-cv));sign=1 if cc[0]>cu else -1
   aa=(a[0]+sign*.34,a[1]);bb=(b[0]+sign*.34,b[1])
   flatband('yellow',aa,bb,.095,.654)
   flatband('tactile',(aa[0]+sign*.14,aa[1]),(bb[0]+sign*.14,bb[1]),.11,.654)
   # Thin joints in rectangular paving mark the length without giant flat slabs.
 for u,v in q['center'][::max(1,int(len(q['center'])/45))]:
  if q['peripheral']:continue
  # A single seam across a metre of centre slab gives a subtle concrete rhythm.
  box('joint',u,v,.644,1.5,.022,.01)
# Mapped railway. Standard gauge 1.435m; low-lying stones, timber/concrete
# sleepers, two individually modeled metal rails and upper polished rail heads.
# Short geometry elements are batched, not thousands of separate scene objects.
railLength=0;sleeperCount=0
for rail in D['rails']:
 pts=rail['points']
 for a,b in zip(pts,pts[1:]):
  du,dv=b[0]-a[0],b[1]-a[1];L=math.hypot(du,dv)
  if L<.02:continue
  railLength+=L
  nx,nv=dv/L,-du/L
  seg('ballast',a,b,3.15,.024,.04)
  count=int(L/(.63 if rail['terminal'] else 1.18))
  for j in range(count):
   d=(j+.5)*L/max(1,count);u=a[0]+du/L*d;v=a[1]+dv/L*d
   sleeper('sleep' if j%5 else 'ballast2',u,v,math.atan2(-du,dv));sleeperCount+=1
   if j%5==0 and rail['terminal']:
    for side in [-1,1]:
     off=side*random.uniform(1.19,1.43);q=(u+nx*off,v+nv*off);flatband('ballast2' if j%2 else 'ballast3',q,(q[0]+.12*du/L,q[1]+.12*dv/L),.18,.048)
  for side in [-1,1]:
   off=side*.7175;aa=(a[0]+nx*off,a[1]+nv*off);bb=(b[0]+nx*off,b[1]+nv*off)
   seg('iron',aa,bb,.105,.145,.132);seg('railHead',aa,bb,.075,.214,.023)
  if rail['terminal']:
   seg('wire',a,b,.023,5.18,.026)
# Track number signs: original Blender vector/mesh lettering, not branded art.
labels=[]
def text(k,body,u,v,h,size=.5,facev=-1):
 font=bpy.data.curves.new('SMN lettering','FONT');font.body=str(body);font.align_x='CENTER';font.align_y='CENTER';font.size=size;font.extrude=0;font.resolution_u=3;font.render_resolution_u=3
 obj=bpy.data.objects.new('SMN '+str(body),font);col.objects.link(obj);obj.location=p(u,v,h)
 # Local +X faces world transverse U, local +Y is height; outward normal -V.
 x=U if facev==-1 else (-U[0],-U[1]);normal=(-V[0],-V[1])if facev==-1 else V
 obj.rotation_euler=Matrix(((x[0],0,normal[0]),(x[1],0,normal[1]),(0,1,0))).to_euler()
 font.materials.append(M[k]);labels.append(obj)
# Track buffer stops and green inclined end-of-track number boards.
for rail in D['rails']:
 if not rail['terminal']:continue
 u,v=min(rail['points'],key=lambda p:p[1]);vv=v+.45
 for off in [-.73,.73]:
  box('green',u+off,vv,.66,.26,.39,1.22)
  box('iron',u+off,vv+.21,.80,.25,.57,.21)
 box('green',u,vv,.90,2.15,.45,.32)
 box('boardBlue',u,vv-.55,.96,1.64,.25,1.20)
 text('warning',rail['ref'],u,vv-.691,.96,.73)
 # Small planter motifs away from the actual public walking platform.
 if rail['ref'] in ('6','9','12','15'):
  box('green',u,vv+1.55,.27,.78,1.38,.52)
  for s in [-.24,.04,.26]:cyl('leaf',u+s,vv+1.55,.67,.29,.45,steps=8)
# Hanging displays, bins and seat rows at representative locations clear of edges.
def pick(q,v):return min(q['center'],key=lambda p:abs(p[1]-v))
for q in D['platforms']:
 if q['peripheral']:continue
 for v in [q['v0']+9,80,158,235]:
  if v<q['v0']+2 or v>q['v1']-4:continue
  u,vv=pick(q,v)
  box('post',u,vv,.65+1.58,.14,.15,3.16)
  box('board',u,vv,3.80,1.55,.22,.71)
  text('warning','BINARI '+q['ref'],u,vv-.119,3.99,.20)
  text('amber','INFORMAZIONI',u,vv-.121,3.69,.14)
  box('boardBlue',u,vv+1.6,3.42,2.38,.16,.48);text('warning','Firenze SMN',u,vv+1.51,3.43,.26)
  cyl('post',u-.5,vv+2.3,1.00,.23,.72,steps=10)
  box('wood',u+.45,vv+5.0,1.11,.58,1.73,.12)
  box('wood',u+.69,vv+5.0,1.50,.12,1.73,.48)
  for off in [-.62,.62]:box('iron',u+.45,vv+5+off,.86,.22,.14,.52)
# Main hall's notice board: explicitly informational, no fabricated departure times.
box('board',29.25,-29.43,5.36,11.5,.26,1.70);text('amber','PARTENZE     ARRIVI',29.25,-29.574,5.64,.47)
text('warning','BINARI  •  TRAIN PLATFORMS',29.25,-29.575,5.00,.33)
text('warning','BINARI  /  PLATFORMS',29.25,-15,3.5,.38)
box('boardBlue',29.25,-14.85,3.50,7.6,.24,.68)
# Representative Italian passenger trains: four parked sets on actual mapped
# rail centerlines, distinct streamlined and regional body shapes. No timetable.
main={r['ref']:r['points']for r in D['rails']if r['terminal']}
def trackU(ref,v):
 a=main[ref]
 if v<=a[0][1]:return a[0][0]
 for p0,p1 in zip(a,a[1:]):
  if p0[1]<=v<=p1[1]:
   f=(v-p0[1])/max(.00001,p1[1]-p0[1]);return p0[0]+(p1[0]-p0[0])*f
 return a[-1][0]
def tp(ref,cross,v,h):return p(trackU(ref,v)+cross,v,h)
def tsurf(k,ref,cross,s0,s1,h0,h1):
 face(k,[tp(ref,cross,s0,h0),tp(ref,cross,s1,h0),tp(ref,cross,s1,h1),tp(ref,cross,s0,h1)])
def ring(ref,s,width,h):
 # Side, beveled shoulder, flat rounded roof, underframe.
 w=width/2
 return [tp(ref,x,s,y)for x,y in[(-w*.88,.38),(-w,.72),(-w,h*.71),(-w*.90,h*.91),(-w*.49,h), (w*.49,h),(w*.90,h*.91),(w,h*.71),(w,.72),(w*.88,.38)]]
def shell(ref,s0,s1,typ,nose0,nose1):
 h=3.95 if typ=='freccia'else 4.06;w=2.87
 if typ=='freccia':
  ends=[(0,.64,.98),(1.0,1.65,1.44),(2.7,2.42,2.48),(4.7,2.80,3.36),(6.5,w,h)]
 else:ends=[(0,1.94,3.08),(1.1,2.66,3.67),(2.6,w,h)]
 L=s1-s0
 profiles=[(s0+v,ww,hh)for v,ww,hh in ends]if nose0 else[(s0,w,h)]
 profiles+=[(s1-v,ww,hh)for v,ww,hh in reversed(ends)]if nose1 else[(s1,w,h)]
 profiles.sort(key=lambda z:z[0])
 rings=[ring(ref,*q)for q in profiles]
 lower='silver'if typ=='freccia'else'regionalWhite';roof='red'if typ=='freccia'else'regionalBlue'
 face(roof,rings[0][::-1]);face(roof,rings[-1])
 for i,(a,b)in enumerate(zip(rings,rings[1:])):
  d=(profiles[i][0]+profiles[i+1][0])/2
  nose=(nose0 and d-s0<(6.5 if typ=='freccia'else 2.6))or(nose1 and s1-d<(6.5 if typ=='freccia'else 2.6))
  windshield=(nose0 and (2.5<d-s0<5.9 if typ=='freccia'else .4<d-s0<2.4))or(nose1 and (2.5<s1-d<5.9 if typ=='freccia'else .4<s1-d<2.4))
  for j in range(len(a)):
   k=(j+1)%len(a)
   material='wheel'if j in[0,8,9]else(roof if nose or j in[2,3,4,5,6]else lower)
   if windshield and j in (3,4,5):material='darkGlass'
   face(material,[a[j],a[k],b[k],b[j]])
 # Clearly modeled dark glazing band, individual windows and framed doors.
 lo=s0+(7.1 if nose0 and typ=='freccia'else 3.1 if nose0 else .3)
 hi=s1-(7.1 if nose1 and typ=='freccia'else 3.1 if nose1 else .3)
 for side in[-1,1]:
  x=side*(w/2+.012)
  tsurf('window',ref,x,lo+.05,hi-.05,1.61,2.81)
  for n in range(max(1,int((hi-lo-3)/2.15))):
   ss=lo+1.55+n*2.12
   if ss+1.30>hi-1.0:break
   tsurf('windowBlue',ref,x+side*.006,ss,ss+1.23,1.73,2.66)
   tsurf('light',ref,x+side*.01,ss+.10,ss+1.12,2.63,2.65)
  for ss in [lo+.10,hi-1.20]:
   tsurf('redDark'if typ=='freccia'else'door',ref,x+side*.02,ss,ss+1.05,.75,2.92)
   tsurf('darkGlass',ref,x+side*.027,ss+.18,ss+.87,1.80,2.56)
  tsurf('redBright'if typ=='freccia'else'regionalTeal',ref,x+side*.014,lo,hi,1.17,1.42)
 for s in [s0+2.4,s0+4.0,s1-4,s1-2.4]:
  u=trackU(ref,s);box('wheel',u,s,.61,1.72,.56,.33)
  for off in [-.79,.79]:
   cyl('wheel',u+off,s,.56,.38,.18,'u',12);cyl('steel',u+off+(.055 if off>0 else -.055),s,.56,.16,.20,'u',9)
 # Front/rear lamp pairs: practical visual recognition, no exact manufacturer model.
 for s,front in [(s0,nose0),(s1,nose1)]:
  if not front:continue
  frontV=s+(-.028 if s==s0 else .028)
  if typ=='regional':
   face('darkGlass',[tp(ref,-.72,frontV,1.62),tp(ref,.72,frontV,1.62),tp(ref,.61,frontV,2.58),tp(ref,-.61,frontV,2.58)])
   face('silverDark',[tp(ref,-.034,frontV+(-.005 if s==s0 else .005),1.62),tp(ref,.034,frontV+(-.005 if s==s0 else .005),1.62),tp(ref,.034,frontV+(-.005 if s==s0 else .005),2.58),tp(ref,-.034,frontV+(-.005 if s==s0 else .005),2.58)])
  for off in [-.23,.23]:
   cyl('light',trackU(ref,s)+off,s+(-.024 if s==s0 else .024),.91,.075,.035,'v',10)
for tr in D['trains']:
 ref=tr['ref'];typ=tr['type'];start=tr['start'];n=tr['cars'];L=tr['length']/n
 for i in range(n):
  s=start+i*L+.15;e=start+(i+1)*L-.15
  shell(ref,s,e,typ,i==0,i==n-1)
  if i<n-1:box('rubber',trackU(ref,e),e+.15,2.03,2.43,.25,2.95)
  if i in [2,5]:
   u=trackU(ref,(s+e)/2);v=(s+e)/2
   box('iron',u,v,4.08,1.18,1.55,.16)
   # The compact roof detail is a visual pantograph-like silhouette.
   face('iron',[p(u-.49,v-.3,4.13),p(u+.49,v-.3,4.13),p(u+.22,v+.35,4.62),p(u-.22,v+.35,4.62)])
   box('wire',u,v+.35,4.66,1.1,.10,.08)
# Combine material geometry and convert vector labels for an efficient asset.
labelCount=len(labels)
for label in labels:
 bpy.ops.object.select_all(action='DESELECT');label.select_set(True);bpy.context.view_layer.objects.active=label;bpy.ops.object.convert(target='MESH');ob=bpy.context.object
 material=ob.data.materials[0];k=next(x for x,m in M.items()if m==material)
 for poly in ob.data.polygons:face(k,[ob.matrix_world @ ob.data.vertices[i].co for i in poly.vertices])
 bpy.data.objects.remove(ob,do_unlink=True)
created=[];triCount=0
for k,(verts,fs)in G.items():
 if not fs:continue
 mesh=bpy.data.meshes.new('SMN terminal | '+k);mesh.from_pydata(verts,[],fs);mesh.update();mesh.materials.append(M[k])
 if k in ('platform','floor'):
  uvLayer=mesh.uv_layers.new(name='Original paving UV')
  for loop in mesh.loops:
   q=mesh.vertices[loop.vertex_index].co;dx=q.x-O[0];dy=q.y-O[1]
   uvLayer.data[loop.index].uv=((dx*U[0]+dy*U[1])/3,(dx*V[0]+dy*V[1])/3)
 ob=bpy.data.objects.new(mesh.name,mesh);col.objects.link(ob);created.append(ob);mesh.calc_loop_triangles();triCount+=len(mesh.loop_triangles)
bpy.ops.object.select_all(action='DESELECT')
for ob in created:ob.select_set(True)
bpy.context.view_layer.objects.active=created[0]
glb=WEB/'florence-smn-terminal.glb';blend=OUT/'florence-smn-terminal.blend'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
manifest={'glb':glb.name,'bytes':glb.stat().st_size,'triangleCount':triCount,'materialBatches':len(G),'labels':labelCount,'rails':len(D['rails']),'mainTracks':len(main),'platforms':len(D['platforms']),'trainSets':len(D['trains']),'trainCars':sum(x['cars']for x in D['trains']),'railLengthM':round(railLength,1),'sleepers':sleeperCount,'meshoptPositionPrecisionBits':24,'sources':D['sources'],'limitations':D['notes']}
(OUT/'smn-terminal-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8');print('SMN_TERMINAL',json.dumps(manifest))