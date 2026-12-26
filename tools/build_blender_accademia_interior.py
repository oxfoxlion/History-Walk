"""Public-reference Galleria dell'Accademia gallery. Original museum envelope,
floor, ornament & representative exhibits. No facade/interior photo skins.
Measured 8.70m Tribuna square from Miccinesi et al. (2021), room proportions
from museum 2024 plan; other dimensions approximate. David is separately
exported CC BY-SA from normalized Scan The World mesh, not bundled here.
"""
from pathlib import Path
import math, random, json, bpy
from mathutils import Vector, Matrix
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1]; OUT=R/'assets'/'blender'; WEB=R/'public'/'models'
rng=random.Random(1784)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.unit_settings.system='METRIC'
M={};B={}
def linear(h):
 a=[int(h.lstrip('#')[i:i+2],16)/255 for i in (0,2,4)];return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in a)+(1,)
def mat(n,c,metal=0,rough=.65,emit=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=linear(c);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emit:p.inputs['Emission Color'].default_value=linear(c);p.inputs['Emission Strength'].default_value=emit
 m.diffuse_color=linear(c);M[n]=m
for n,c,me,ro,em in [
 ('wall','#e8e2d3',0,.72,0),('vault','#eeeae1',0,.76,0),('cornice','#807d73',0,.65,0),('trim','#aca99e',0,.67,0),
 ('trim-light','#c9c4b8',0,.75,0),('deep','#343735',0,.8,0),('wainscot','#664332',0,.49,0),('wood-light','#89664a',0,.58,0),
 ('stone','#c8c3b8',0,.75,0),('marble','#e2daca',0,.61,0),('rough-marble','#cac0a9',0,.91,0),
 ('rock-light','#ded3bd',0,.88,0),('rock-shadow','#b8ad96',0,.88,0),('bronze','#5b4e3a',.35,.55,0),
 ('blackmetal','#242925',.15,.49,0),('gold','#b8954a',.45,.42,0),('gold-light','#dfbf68',.32,.39,.07),
 ('dome-glass','#d8e8f0',0,.42,.55),('dome-glass2','#c7dbe5',0,.46,.35),('pale-blue','#b0c3cc',0,.6,.12),
 ('floor-grey','#768782',0,.55,0),('floor-red','#af5a3f',0,.49,0),('floor-border','#9e8c74',0,.52,0),
 ('label','#e9e4d8',0,.78,0),('label-dark','#3e443e',0,.8,0),('painting','#50413d',0,.72,0),
 ('p-red','#a34b3a',0,.65,0),('p-blue','#42718a',0,.66,0),('p-olive','#727d58',0,.66,0),('p-skin','#b89b73',0,.67,0),
 ('p-dark','#443332',0,.7,0),('p-gold','#bda363',0,.65,0),('pedestal-red','#703e31',0,.56,0)
]:mat(n,c,me,ro,em)
for i,c in enumerate(['#9f5135','#a85b40','#985138','#ad5f43','#ae6446','#a35b42','#b16a4c','#a15a3c']):mat('tile'+str(i),c,0,.48)
def add(n,v,f):
 a,b=B.setdefault(n,([],[]));off=len(a);a.extend(v);b.extend(tuple(i+off for i in p) for p in f)
def poly(n,v):
 if len(v)>2:add(n,v,[tuple(range(len(v)))])
def box(n,x,y,z,w,d,h):
 v=[(x+sx*w/2,y+sy*d/2,z+sz*h/2) for sx,sy,sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 add(n,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def tube(n,a,b,r1,r2=None,nseg=16):
 va,vb=Vector(a),Vector(b);d=(vb-va).normalized();u=d.cross(Vector((0,0,1)))
 if u.length<.001:u=d.cross(Vector((1,0,0)))
 u.normalize();v=d.cross(u).normalized();r2=r1 if r2 is None else r2
 pts=[tuple(p+r*(math.cos(i*2*math.pi/nseg)*u+math.sin(i*2*math.pi/nseg)*v)) for p,r in [(va,r1),(vb,r2)] for i in range(nseg)]
 add(n,pts,[tuple(reversed(range(nseg))),tuple(range(nseg,2*nseg))]+[(i,(i+1)%nseg,(i+1)%nseg+nseg,i+nseg) for i in range(nseg)])
def ell(n,x,y,z,rx,ry,rz,N=18,H=12):
 pts=[(x+rx*math.sin(math.pi*j/H)*math.cos(2*math.pi*i/N),y+ry*math.sin(math.pi*j/H)*math.sin(2*math.pi*i/N),z+rz*math.cos(math.pi*j/H)) for j in range(H+1) for i in range(N)]
 add(n,pts,[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(H) for i in range(N)])
def mould(n,x,y,z,w,d,h):box(n,x,y,z,w,d,h)
def ring_xy(n,x,y,z,r0,r1,h=.035,N=64):
 for i in range(N):
  a=i*2*math.pi/N;b=(i+1)*2*math.pi/N
  poly(n,[(x+rr*math.cos(t),y+rr*math.sin(t),z) for rr,t in [(r0,a),(r1,a),(r1,b),(r0,b)]])
def arch(n,axis,cross,ybase,span,base,thick=.25,depth=.4,N=36):
 # The arch's cross-section is perpendicular to corridor axis.
 # axis Y = cross is y; axis X = cross is x.
 def p(a,r,t):
  u=r*math.cos(t);z=base+r*math.sin(t)
  return (ybase+u,cross+a,z) if axis=='Y' else (cross+a,ybase+u,z)
 for i in range(N):
  t=i*math.pi/N;q=(i+1)*math.pi/N
  for a in(-depth/2,depth/2):poly(n,[p(a,r,k) for r,k in [(span,t),(span+thick,t),(span+thick,q),(span,q)]])
  for r in(span,span+thick):poly(n,[p(a,r,k) for a,k in [(-depth/2,t),(depth/2,t),(depth/2,q),(-depth/2,q)]])
def barrel(axis,a,b,center,r,base,N=40):
 for i in range(N):
  t=i*math.pi/N;q=(i+1)*math.pi/N
  def p(u,k):return (center+r*math.cos(k),u,base+r*math.sin(k)) if axis=='Y' else(u,center+r*math.cos(k),base+r*math.sin(k))
  poly('vault',[p(a,t),p(b,t),p(b,q),p(a,q)])
def pilaster(x,y,axis='Y',wide=.70,dep=.48):
 w,d=(wide,dep) if axis=='Y' else(dep,wide)
 for z,h,f,n in [(.14,.28,1.5,'cornice'),(.37,.18,1.32,'trim'),(2.74,4.60,1,'trim'),(5.17,.24,1.25,'trim'),(5.37,.16,1.35,'trim-light'),(5.52,.15,1.65,'cornice'),(5.67,.12,1.75,'trim-light')]:
  box(n,x,y,z,w*f,d*f,h)
def commit(prefix, smooth=('marble',)):
 result=[]
 for n,(v,f) in B.items():
  mesh=bpy.data.meshes.new(prefix+' | '+n);mesh.from_pydata(v,[],f);mesh.update()
  obj=bpy.data.objects.new(prefix+' | '+n,mesh);S.collection.objects.link(obj);obj.data.materials.append(M[n]);result.append(obj)
  if n in smooth:
   for p in mesh.polygons:p.use_smooth=True
 B.clear();return result
def export(obj,glb,blend):
 for o in S.objects:o.select_set(False)
 for o in obj:o.select_set(True)
 bpy.context.view_layer.objects.active=obj[0];bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(blend))
 bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_extras=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
# Public hall plan: 8.70m central square, Prisoners route and two transepts.
X=4.35; HALL=41.5; TOP=50.2; WINGL=-28.0; WINGR=14.6; CY=(HALL+TOP)/2
floor=[[-X,0],[X,0],[X,HALL],[WINGR,HALL],[WINGR,TOP],[X,TOP]]+[[X*math.cos(i*math.pi/32),TOP+X*math.sin(i*math.pi/32)] for i in range(1,33)]+[[WINGL,TOP],[WINGL,HALL],[-X,HALL]]
poly('floor-red',[(x,y,-.04) for x,y in floor])
# Gallery: terracotta square tiles, dark stone border.
for i in range(11):
 for j in range(56):
  x=-X+(i+.5)*2*X/11;y=(j+.5)*HALL/56
  box('tile'+str(rng.randrange(8)),x,y,-.018,2*X/11-.011,HALL/56-.01,.036)
for s in(-1,1):
 box('floor-border',s*(X-.27),HALL/2,.008,.18,HALL,.016)
# Tribuna/wing floor: terra and gray geometric bands, diamonds, circle.
box('floor-red',0,CY,-.012,2*X,TOP-HALL,.024)
for x0,x1 in[(WINGL,-X),(X,WINGR)]:
 box('floor-red',(x0+x1)/2,CY,-.014,x1-x0,8.7,.028)
 for i in range(math.floor((x0+1)/1.6),math.ceil((x1-1)/1.6)):
  xx=i*1.6
  if x0+.65<xx<x1-.65:
   for y in [CY-2.55,CY,CY+2.55]:poly('floor-grey',[(xx,y-.54,.007),(xx+.54,y,.007),(xx,y+.54,.007),(xx-.54,y,.007)])
 for yy in [HALL+.35,TOP-.35]:box('floor-grey',(x0+x1)/2,yy,.005,x1-x0,.22,.012)
for i in range(32):
 a=i*math.pi/32;b=(i+1)*math.pi/32
 poly('floor-red',[(0,TOP,-.012),(X*math.cos(a),TOP+X*math.sin(a),-.012),(X*math.cos(b),TOP+X*math.sin(b),-.012)])
for x in [-3.1,0,3.1]:
 for y in [HALL+1.55,CY,TOP-1.55]:
  poly('floor-grey',[(x,y-.82,.018),(x+.82,y,.018),(x,y+.82,.018),(x-.82,y,.018)])
for r0,r1 in [(2.75,2.90),(3.72,3.91)]:
 ring_xy('floor-grey',0,49.0,.020,r0,r1)
# Longway plaster / dark timber dado and upper grey stone entablature.
for s in(-1,1):
 box('wall',s*(X+.17),HALL/2,2.75,.34,HALL,5.5)
 box('wainscot',s*(X-.065),HALL/2,.69,.13,HALL,1.38)
 for y in [i*.9+.45 for i in range(46)]:
  box('wood-light',s*(X-.15),y,.67,.07,.055,1.14)
  box('wood-light',s*(X-.13),y,.60,.035,.68,.09)
 box('wood-light',s*(X-.145),HALL/2,1.42,.22,HALL,.12)
 box('cornice',s*(X-.12),HALL/2,5.30,.34,HALL,.23)
 box('trim',s*(X-.18),HALL/2,5.49,.44,HALL,.15)
 box('cornice',s*(X-.23),HALL/2,5.66,.54,HALL,.13)
 # Windows alternate with framed works (visual approximation).
 for y in [4.4,14.0,24.8,35.0]:
  xx=s*(X-.09);box('cornice',xx,y,3.82,.19,1.7,2.55)
  box('pale-blue',s*(X-.213),y,3.82,.06,1.39,2.2)
  for q in[-.72,.72]:box('trim-light',s*(X-.24),y+q,3.82,.22,.10,2.35)
  for z in [2.64,4.99]:box('trim-light',s*(X-.24),y,z,.22,1.69,.11)
  for q in [-.36,.36]:box('cornice',s*(X-.26),y+q,3.82,.11,.055,2.22)
  box('cornice',s*(X-.26),y,3.78,.10,1.5,.07)
# End south backwall and entrance portal. The hall itself is seamlessly walkable.
box('wall',0,-.18,3.18,8.7,.36,6.36)
box('deep',0,.045,1.98,2.55,.09,3.96)
for xx in(-1.44,1.44):box('cornice',xx,.16,2.13,.29,.55,4.26)
box('trim',0,.17,4.25,3.15,.59,.33)
box('wainscot',-3.0,.08,.65,2.45,.15,1.30);box('wainscot',3.0,.08,.65,2.45,.15,1.30)
barrel('Y',0,HALL,0,X,5.50)
for y in [1.0,14.2,27.8,41.0]:
 arch('cornice','Y',y,0,X-.10,5.48,.19,.22)
 for s in(-1,1):pilaster(s*(X-.36),y,'Y',.59,.65)
# Wing corridor and central room. Long barrel vaults on transept axis.
for x0,x1 in[(WINGL,-X),(X,WINGR)]:
 center=(x0+x1)/2
 for y in[HALL,TOP]:
  box('wall',center,y+(.15 if y==TOP else -.15),2.80,x1-x0,.30,5.60)
  box('wainscot',center,y+(-.075 if y==TOP else .075),.65,x1-x0,.13,1.30)
  box('cornice',center,y+(-.17 if y==TOP else .17),5.40,x1-x0,.34,.21)
 barrel('X',x0,x1,CY,4.35,5.42)
 for xx in[x0+.3,x1-.3]:
  arch('cornice','X',xx,CY,4.24,5.4,.20,.24)
 for xx in[x0+.6,x1-.6]:
  for yy in[HALL+.24,TOP-.24]:pilaster(xx,yy,'X',.54,.55)
for x in[WINGL,WINGR]:
 box('wall',x+(.18 if x>0 else -.18),CY,3.12,.36,8.7,6.24)
# Large pilasters between hall and crossing, all insets and layered capitals.
for x in[-3.87,3.87]:
 for y in[HALL+.31,TOP-.28]:pilaster(x,y,'Y',.72,.70)
arch('cornice','Y',HALL+.11,0,4.12,5.67,.35,.44);arch('trim-light','Y',HALL+.35,0,4.12,5.67,.12,.14)
for x in[-4.10,4.10]:
 arch('cornice','X',x,CY,4.09,5.68,.34,.42);arch('trim-light','X',x+(.22 if x<0 else -.22),CY,4.09,5.68,.10,.14)
# Curved apse: paneled grey wall behind David, classical cornices, wood dado.
for i in range(64):
 a=i*math.pi/64;b=(i+1)*math.pi/64
 def p(r,t,z):return(r*math.cos(t),TOP+r*math.sin(t),z)
 for z0,z1,r,n in[(0,5.75,X,'wall'),(.09,1.28,X-.095,'wainscot'),(1.28,1.45,X-.13,'wood-light'),(5.42,5.65,X-.14,'cornice'),(5.65,5.78,X-.19,'trim-light')]:
  poly(n,[p(r,a,z0),p(r,b,z0),p(r,b,z1),p(r,a,z1)])
for i in range(10):
 a=.13+(i+.5)*(math.pi-.26)/10
 # Vertically recessed panels with inset lighter surfaces and molded perimeter.
 for da in[-.095,.095]:
  aa=a+da; r=X-.045;t=TOP+r*math.sin(aa)
  tube('trim',(r*math.cos(aa),t,1.64),(r*math.cos(aa),t,5.22),.047,.047,8)
 for z in[1.64,5.22]:
  ar=a-.095; br=a+.095; r=X-.065
  tube('trim',(r*math.cos(ar),TOP+r*math.sin(ar),z),(r*math.cos(br),TOP+r*math.sin(br),z),.044,.044,8)
# Exedra half-dome and coffered radial contours; top circular skylight is separate.
for j in range(9):
 p0=j/9*math.pi/2;p1=(j+1)/9*math.pi/2
 for i in range(42):
  t0=i/42*math.pi;t1=(i+1)/42*math.pi
  def e(th,p):return(X*math.cos(p)*math.cos(th),TOP+X*math.cos(p)*math.sin(th),5.73+X*math.sin(p))
  poly('vault',[e(t0,p0),e(t1,p0),e(t1,p1),e(t0,p1)])
# Molded radial coffer borders perceived in the official photo as square-ish recesses.
for j in range(4):
 p0=.10+j*.26;p1=p0+.19
 for i in range(9):
  t=(i+.5)*math.pi/9;dr=.11;r=X-.028
  def e(th,p):return(r*math.cos(p)*math.cos(th),TOP+r*math.cos(p)*math.sin(th),5.73+r*math.sin(p)-.035)
  for k in[-dr,dr]:tube('trim-light',e(t+k,p0),e(t+k,p1),.047,.047,8)
  for p in[p0,p1]:tube('trim-light',e(t-dr,p),e(t+dr,p),.052,.052,8)
# Central circular glass skylight: circular glazed dome with 24 ribs and hoops.
# Close surrounding square-to-circle ceiling using triangular sectors.
DOMEY=46.1;DR=4.02;BASE=9.44;DH=2.75
for i in range(96):
 a=i*2*math.pi/96;b=(i+1)*2*math.pi/96
 def edge(t):
  ux,uy=math.cos(t),math.sin(t);k=X/max(abs(ux),abs(uy));return(ux*k,CY+uy*k,9.59)
 a0=edge(a);b0=edge(b);pa=(DR*math.cos(a),DOMEY+DR*math.sin(a),BASE);pb=(DR*math.cos(b),DOMEY+DR*math.sin(b),BASE)
 poly('vault',[a0,b0,pb,pa]);poly('trim-light',[(pa[0],pa[1],BASE-.12),(pb[0],pb[1],BASE-.12),((DR+.18)*math.cos(b),DOMEY+(DR+.18)*math.sin(b),BASE-.12),((DR+.18)*math.cos(a),DOMEY+(DR+.18)*math.sin(a),BASE-.12)])
for i in range(48):
 a=i*2*math.pi/48;b=(i+1)*2*math.pi/48
 for j in range(9):
  p0=j*math.pi/18;p1=(j+1)*math.pi/18
  def d(th,p):return(DR*math.cos(p)*math.cos(th),DOMEY+DR*math.cos(p)*math.sin(th),BASE+DH*math.sin(p))
  poly('dome-glass' if (i+j)%3 else 'dome-glass2',[d(a,p0),d(b,p0),d(b,p1),d(a,p1)])
  if i%2==0:tube('cornice',d(a,p0),d(a,p1),.035,.033,8)
  if j in[2,5,8]:tube('cornice',d(a,p0),d(b,p0),.025,.025,8)
ell('trim',0,DOMEY,BASE+DH,.10,.10,.06,12,5)
# David pedestal (independent architecture) and its modest visitor boundary.
DAVY=49.0
for z,w,d,h,n in[(.095,2.34,1.88,.19,'stone'),(.225,2.13,1.71,.14,'marble'),(.43,1.94,1.58,.29,'marble'),(1.02,1.68,1.35,.91,'marble'),(1.52,1.94,1.58,.14,'marble'),(1.65,2.07,1.68,.12,'marble'),(1.74,2.10,1.70,.10,'marble')]:
 box(n,0,DAVY,z,w,d,h)
box('pedestal-red',0,DAVY-.695,1.02,.79,.04,.49)
for z in[.80,1.24]:box('gold-light',0,DAVY-.724,z,.68,.012,.023)
# Thin protected perimeter modeled in black posts and two horizontal bars.
for i in range(8):
 a=i*math.pi/4;b=(i+1)*math.pi/4;r=2.12
 xx,yy=r*math.cos(a),DAVY+r*math.sin(a);x2,y2=r*math.cos(b),DAVY+r*math.sin(b)
 tube('blackmetal',(xx,yy,.04),(xx,yy,.96),.034,.028,10);box('blackmetal',xx,yy,.038,.17,.17,.072)
 tube('blackmetal',(xx,yy,.425),(x2,y2,.425),.013,.013,8);tube('blackmetal',(xx,yy,.89),(x2,y2,.89),.014,.014,8)
# Representative paintings: original painted geometric relief visualizations,
# not claims of faithfully reproducing specific museum artworks.
def picture(axis,face,along,z,w,h,index):
 def P(u,v,of):return(face+of,along+u,z+v) if axis=='X' else(along+u,face+of,z+v)
 # Axis X face is signed x boundary; Y face is signed y boundary.
 s=-1 if face>0 else 1
 if axis=='Y':s=-1 if face>CY else 1
 o=s*.13
 poly('p-dark',[P(-w/2,-h/2,o),P(w/2,-h/2,o),P(w/2,h/2,o),P(-w/2,h/2,o)])
 for gap,t,n in[(.04,.12,'wood-light'),(.075,.085,'gold'),(.09,.038,'gold-light')]:
  for a,b in[((-w/2-gap,-h/2-gap),(w/2+gap,-h/2-gap)),((-w/2-gap,h/2+gap),(w/2+gap,h/2+gap)),((-w/2-gap,-h/2-gap),(-w/2-gap,h/2+gap)),((w/2+gap,-h/2-gap),(w/2+gap,h/2+gap))]:tube(n,P(*a,s*(.14+gap)),P(*b,s*(.14+gap)),t,t,8)
 # A layered original altarpiece-like composition with small halos/drapery,
 # viewed as decorative interpretation, not a source image.
 depth=[.145]
 def art(n,l):
  depth[0]+=.003;poly(n,[P(u,v,s*depth[0]) for u,v in l])
 def disc(n,x,y,r,N=20):art(n,[(x+r*math.cos(i*2*math.pi/N),y+r*math.sin(i*2*math.pi/N)) for i in range(N)])
 art('p-blue',[(-w*.46,-h*.10),(w*.46,-h*.10),(w*.46,h*.44),(-w*.46,h*.44)])
 art('p-olive',[(-w*.46,-h*.43),(w*.46,-h*.43),(w*.46,-h*.10),(w*.12,.07*h),(-w*.2,-h*.07),(-w*.46,h*.01)])
 for k in range(3):
  xx=(-1+k)*w*.26;hz=h*.16 if k==1 else h*.04
  disc('p-gold',xx,hz,h*.115);disc('p-skin',xx,hz,h*.066)
  art(['p-red','p-blue','p-olive'][(index+k)%3],[(xx-w*.11,hz-h*.07),(xx+w*.11,hz-h*.07),(xx+w*.15,-h*.40),(xx-w*.15,-h*.40)])
  art('p-gold',[(xx-w*.055,hz-h*.08),(xx-w*.018,hz-h*.08),(xx-w*.08,-h*.39)])
for s in[-1,1]:
 for i,y in enumerate([8.8,19.9,30.8,38.3]):picture('X',s*X,y,3.9,1.50 if i%2==0 else 1.82,2.45,i+(s>0))
for yy in[HALL,TOP]:
 for x0,x1 in[(WINGL,-X),(X,WINGR)]:
  for i in range(int((x1-x0)/3.4)):
   xx=x0+(i+.7)*3.4
   if xx<x1-1.0:picture('Y',yy,xx,3.25,1.72,2.55,i)
# Original six representative modelled unfinished sculptures. Rough blocks,
# sculpted body volumes and different poses correspond to documented originals.
obstacles=[]
def statue(side,y,key,height):
 x=side*3.02; orient=side*math.pi/2; cz=math.cos(orient);sz=math.sin(orient)
 def tr(p):
  a,b,c=p
  return (x+cz*a-sz*b,y+sz*a+cz*b,c+.66)
 def E(n,a,b,c,rx,ry,rz):
  # build local ellipsoid directly in its rotated coordinate frame
  N,H=20,14
  pts=[tr((a+rx*math.sin(math.pi*j/H)*math.cos(i*2*math.pi/N),b+ry*math.sin(math.pi*j/H)*math.sin(i*2*math.pi/N),c+rz*math.cos(math.pi*j/H))) for j in range(H+1) for i in range(N)]
  add(n,pts,[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(H) for i in range(N)])
 def limb(a,b,r1,r2=None):tube('marble',tr(a),tr(b),r1,r2,18)
 h=height;scale=h/2.65
 # Chisel-marked back block, irregular vertices and triangulated facets.
 levels=36; sides=24;verts=[]
 for j in range(levels):
  z=h*j/(levels-1);width=(.48+.09*math.sin(j*.43)+.06*rng.random())*scale
  dep=(.28+.05*rng.random())*scale;front=(.02 if key in ['atlas','awakening'] else -.07)*scale
  for i in range(sides):
   t=i*2*math.pi/sides
   # angular stone front/back silhouette
   a=width*math.copysign(abs(math.cos(t))**.35,math.cos(t));b=dep*math.copysign(abs(math.sin(t))**.35,math.sin(t))-.25
   verts.append(tr((a+rng.uniform(-.018,.018),b+front+rng.uniform(-.026,.026),z+rng.uniform(-.010,.010))))
 for j in range(levels-1):
  for i in range(sides):
   a=j*sides+i;b=j*sides+(i+1)%sides;c=(j+1)*sides+(i+1)%sides;d=(j+1)*sides+i
   n=rng.choices(['rough-marble','rock-light','rock-shadow'],[.84,.11,.05])[0];poly(n,[verts[a],verts[b],verts[c]]);poly(n,[verts[a],verts[c],verts[d]])
 poly('rough-marble',verts[-sides:])
 # Smooth anatomy embedded in rough stone, not a facsimile scan.
 sx=.08*scale if key in ['young','bearded'] else -.07*scale
 if key=='pieta':
  E('marble',-.22,.20,h*.57,.31,.22,h*.36);E('marble',.26,.21,h*.61,.28,.22,h*.33)
  E('marble',-.22,.22,h*.92,.16,.14,.18);E('marble',.27,.25,h*.91,.15,.14,.17)
  limb((-.30,.37,h*.63),(.24,.47,h*.43),.21,.15);E('marble',.32,.45,h*.40,.16,.17,.19)
  limb((-.27,.4,h*.54),(-.47,.48,h*.25),.12,.10);limb((-.18,.42,h*.52),(.03,.48,h*.28),.13,.09)
  for k in range(5):limb((-.27+k*.12,.24,h*.55),(-.30+k*.14,.23,h*.12),.07,.05)
 else:
  E('marble',sx,.14*scale,h*.48,.29*scale,.18*scale,.30*scale)
  E('marble',sx-.05,.17*scale,h*.66,.39*scale,.24*scale,.43*scale)
  E('marble',sx-.08,.21*scale,h*.76,.21*scale,.18*scale,.18*scale)
  headz=h*(.87 if key!='atlas' else .80);hx=sx-.08 if key in ['young','matthew'] else sx
  E('marble',hx,.24*scale,headz,.17*scale,.17*scale,.23*scale)
  E('marble',hx,.404*scale,headz-.013*scale,.046*scale,.072*scale,.072*scale)
  E('marble',hx,.385*scale,headz-.13*scale,.065*scale,.024*scale,.040*scale)
  for j in range(8):E('marble',hx+.115*scale*math.cos(j*math.pi/4),.24*scale+.09*scale*math.sin(j*math.pi/4),headz+.155*scale,.066*scale,.073*scale,.075*scale)
  if key=='bearded':
   for k in range(10):E('marble',hx+.12*math.cos(k*math.pi/5),.35*scale,headz-.14+.04*math.sin(k*math.pi/5),.07,.07,.10)
  for j in[-1,1]:
   hip=(sx+j*.14*scale,.15,h*.47)
   knee=(sx+j*.24*scale,.28,h*(.22 if j<0 else .29))
   foot=(sx+j*.18*scale,.29,h*.055)
   limb(hip,knee,.155*scale,.105*scale);limb(knee,foot,.105*scale,.072*scale);E('marble',foot[0],foot[1]+.08,foot[2],.105,.17,.075)
  # Body variant: youthful hand raised, bearded hand on head, Atlas supports stone,
  # Awakening partly trapped, St Matthew is twisted with one arm and drapery.
  if key=='young':arms=[((sx-.32,.17,h*.72),(sx-.46,.35,h*.84),(hx,.35,h*.97)),((sx+.31,.09,h*.72),(sx+.36,-.15,h*.56),(sx+.10,-.17,h*.46))]
  elif key=='bearded':arms=[((sx-.30,.14,h*.73),(sx-.42,.20,h*.92),(hx-.04,.26,h*.98)),((sx+.32,.14,h*.73),(sx+.38,.25,h*.50),(sx+.05,.37,h*.59))]
  elif key=='atlas':arms=[((sx-.32,.15,h*.68),(sx-.47,.16,h*.87),(-.40,.03,h*.96)),((sx+.32,.15,h*.68),(sx+.48,.18,h*.87),(.38,.03,h*.96))]
  elif key=='awakening':arms=[((sx-.30,.12,h*.70),(sx-.48,.18,h*.62),(sx-.36,.22,h*.42)),((sx+.30,.14,h*.69),(sx+.40,.05,h*.82),(sx+.24,.10,h*.96))]
  else:arms=[((sx-.29,.16,h*.73),(sx-.45,.36,h*.53),(sx-.20,.40,h*.47)),((sx+.29,.16,h*.73),(sx+.45,.33,h*.68),(sx+.20,.39,h*.84))]
  for a,b,c in arms:
   limb(a,b,.115*scale,.083*scale);limb(b,c,.083*scale,.063*scale);E('marble',*c,.084*scale,.071*scale,.097*scale)
  if key=='atlas':E('rough-marble',0,-.10,h*.94,.53,.37,.14)
  if key=='matthew':
   for k in range(5):limb((sx-.28+k*.10,.25,h*.57),(sx-.22+k*.10,.28,h*.13),.075,.051)
 # Pedestal and protective posts/panel.
 for z,w,d,hh,n in[(.11,1.76,1.64,.22,'cornice'),(.40,1.53,1.42,.36,'stone'),(.625,1.74,1.62,.09,'trim-light')]:
  box(n,x,y,z,w,d,hh)
 # Stanchions marking visitors' buffer, matching collision.
 for xx in[x-.95,x+.95]:
  for yy in[y-1.0,y+1.0]:
   tube('blackmetal',(xx,yy,.035),(xx,yy,.93),.028,.024,8);box('blackmetal',xx,yy,.027,.14,.14,.055)
 for xx in[x-.95,x+.95]:
  tube('blackmetal',(xx,y-1,.87),(xx,y+1,.87),.012,.012,8)
 for yy in[y-1,y+1]:
  tube('blackmetal',(x-.95,yy,.87),(x+.95,yy,.87),.012,.012,8)
 # Public label slanted towards central aisle, geometric neutral label.
 bx=x-side*.91;box('label-dark',bx,y-.59,.46,.075,.36,.56);box('label',bx-side*.047,y-.59,.51,.068,.30,.26)
 obstacles.append({'x':x,'z':-y,'radius':1.27})
for side,y,k,h in[(-1,6.5,'awakening',2.67),(1,6.5,'young',2.56),(-1,17.2,'atlas',2.77),(1,17.2,'bearded',2.63),(-1,30,'matthew',2.71),(1,30,'pieta',2.51)]:statue(side,y,k,h)
obstacles.append({'x':0,'z':-DAVY,'radius':2.22})
# Protect all projecting wall pilasters at their scaled base footprints.
for x in [-3.99,3.99]:
 for y in [1.0,14.2,27.8,41.0]:obstacles.append({'x':x,'z':-y,'radius':.65})
for x in [-27.4,-4.95,4.95,14.0]:
 for y in [HALL+.24,TOP-.24]:obstacles.append({'x':x,'z':-y,'radius':.60})
# Crossing room pilasters.
for x in[-3.87,3.87]:
 for y in[HALL+.31,TOP-.28]:obstacles.append({'x':x,'z':-y,'radius':.43})
S['accuracy']='Official 2024 plan proportions and measured 8.70m central square. Representative surfaces, approximate decorative details, original interpreted art & sculpture, no architecture photo skin.'
obj=commit('Accademia interior')
inter=WEB/'florence-accademia-interior.glb';export(obj,inter,OUT/'florence-accademia-interior.blend')
spec={'floor':floor,'obstacles':obstacles,'dimensions':{'galleryWidth':8.7,'galleryLengthApprox':41.5,'tribunaSquare':8.7,'apseRadiusApprox':4.35},'interiorTriangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in obj),'interiorBytes':inter.stat().st_size}
(OUT/'accademia-interior-manifest.json').write_text(json.dumps(spec,indent=2),encoding='utf8')
# Save local David as separate CC BY-SA asset from established normalized mesh.
bpy.ops.wm.open_mainfile(filepath=str(OUT/'david-normalized.blend'))
david=next(o for o in bpy.context.scene.objects if o.type=='MESH')
david.rotation_euler=(0,0,0);david.location=(0,DAVY,1.79)
david.name='Accademia David | Scan the World CC BY-SA 4.0'
david['changes']='Decimated to 35000 triangles, scaled to 5.17m, oriented south and placed on independent museum pedestal.'
bpy.context.scene['license']='CC BY-SA 4.0; Scan the World @ MyMiniFactory; see separate credits JSON'
for o in bpy.context.scene.objects:o.select_set(False)
david.select_set(True);bpy.context.view_layer.objects.active=david
dpath=WEB/'florence-accademia-david.glb';bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'florence-accademia-david.blend'))
bpy.ops.export_scene.gltf(filepath=str(dpath),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
credits=json.loads((WEB/'florence-david-CREDITS.json').read_text())
credits.update({'title':'Michelangelo David, Accademia Tribuna virtual presentation','file':dpath.name,'bytes':dpath.stat().st_size,'adaptation':'Same public Scan the World mesh; decimated to 35000 triangles, normalized to 5.17m, matte marble, rotated toward Hall of Prisoners and placed on separate original virtual museum pedestal (1.79m). Model itself CC BY-SA 4.0; architecture is separate.','placementSource':'https://www.galleriaaccademiafirenze.it/wp-content/uploads/2024/07/GAF_mappa_2024_EN.pdf'})
(WEB/'florence-accademia-david-CREDITS.json').write_text(json.dumps(credits,indent=2),encoding='utf8')
# Believable standalone architecture preview with real scan, not baked texture.
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-accademia-interior.blend'))
S=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(dpath))
S.world=bpy.data.worlds.new('Preview daylight');S.world.use_nodes=True;S.world.node_tree.nodes['Background'].inputs[0].default_value=(.68,.73,.80,1);S.world.node_tree.nodes['Background'].inputs[1].default_value=.35
for yy in[5,17,30,43,49]:
 l=bpy.data.lights.new('Reference diffuse','AREA');l.energy=2400 if yy<40 else 3600;l.shape='DISK';l.size=6;ob=bpy.data.objects.new('Reference diffuse',l);S.collection.objects.link(ob);ob.location=(0,yy,8.3)
cam=bpy.data.cameras.new('Preview');ob=bpy.data.objects.new('Preview',cam);S.collection.objects.link(ob);S.camera=ob;cam.lens=21
S.render.engine='BLENDER_EEVEE';S.render.resolution_x=1100;S.render.resolution_y=690;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.threads_mode='FIXED';S.render.threads=2
S.view_settings.view_transform='AgX'
for name,at,look in [('corridor',(0,4,1.72),(0,48,4.2)),('tribuna',(0,43,1.75),(0,49,5.4)),('prisoner',(1.1,5.3,1.7),(3.02,6.5,2.1))]:
 ob.location=at;ob.rotation_euler=(Vector(look)-ob.location).to_track_quat('-Z','Y').to_euler();S.render.filepath=str(OUT/('accademia-'+name+'-preview.png'));bpy.ops.render.render(write_still=True)
print('ACCADEMIA',json.dumps({**spec,'davidBytes':dpath.stat().st_size}),flush=True)

