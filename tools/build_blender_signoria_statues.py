"""Original interpretive geometry of Renaissance sculpture at Piazza della Signoria.
No downloaded geometry in this file; David CC BY-SA scan is a separate GLB.
Figures are dimensional artist interpretations rather than digital replicas."""
import bpy,bmesh,json,math,random
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi,atan2
R=Path(__file__).resolve().parents[1]; WEB=R/'public/models';OUT=R/'assets/blender'
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
scene.unit_settings.system='METRIC';random.seed(42)
SOURCES={'neptune':'https://www.visittuscany.com/en/attractions/neptunes-fountain-in-florence/','restoration':'https://www.comune.firenze.it/istruzione/istruzione/novita/area-stampa/comunicati-stampa/torna-allantico-splendore-la-fontana-del-nettuno-di-piazza','loggia':'https://www.uffizi.it/en/video/the-loggia-dei-lanzi','perseus':'https://shop.uffizi.it/en/products/perseus-with-the-head-of-medusa-marble-base/','sabine':'https://smarthistory.org/giambologna-abduction-of-a-sabine-woman/','hercules':'https://commons.wikimedia.org/wiki/Category:Heracles_and_Cacus_by_Baccio_Bandinelli_(Florence)','placement':'https://www.openstreetmap.org/way/43284457','osmLicense':'https://www.openstreetmap.org/copyright'}
scene['sources']=json.dumps(SOURCES)
M={}
for n,c,metal in [('marble',(.82,.79,.70),0),('stone',(.60,.55,.45),0),('bronze',(.103,.235,.187),.67),('bronzeDark',(.055,.107,.081),.74),('relief',(.22,.30,.26),.55),('gold',(.54,.43,.18),.55)]:
 m=bpy.data.materials.new('Signoria | '+n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=.8 if not metal else .61;M[n]=m
objects=[];groups={}
class Geo:
 def __init__(self):self.v=[];self.f=[]
 def face(self,pts):
  i=len(self.v);self.v.extend(map(tuple,pts));self.f.append(tuple(range(i,len(self.v))))
 def ell(self,c,r,rotation=None,res=16):
  c=Vector(c);rot=rotation or Matrix.Identity(3)
  def P(t,p):return c+rot@Vector((r[0]*sin(t)*cos(p),r[1]*sin(t)*sin(p),r[2]*cos(t)))
  rings=max(6,res//2)
  for j in range(rings):
   t0=pi*j/rings;t1=pi*(j+1)/rings
   for i in range(res):
    p0=2*pi*i/res;p1=2*pi*(i+1)/res
    if j==0:self.face([P(t0,p0),P(t1,p0),P(t1,p1)])
    elif j==rings-1:self.face([P(t0,p0),P(t1,p0),P(t0,p1)])
    else:self.face([P(t0,p0),P(t1,p0),P(t1,p1),P(t0,p1)])
 def muscle(self,a,b,w,d=None,k=.69):
  a,b=Vector(a),Vector(b);dv=b-a;rot=dv.to_track_quat('Z','Y').to_matrix()
  self.ell((a+b)/2,(w,d or w,dv.length*k),rot)
 def tube(self,path,radii,res=10):
  path=list(map(Vector,path));rs=[]
  for j,p in enumerate(path):
   d=path[min(j+1,len(path)-1)]-path[max(0,j-1)]
   if d.length<1e-6:d=Vector((0,0,1))
   q=d.to_track_quat('Z','Y').to_matrix()
   rx,ry=radii[j] if isinstance(radii[j],tuple) else (radii[j],radii[j])
   rs.append([p+q@Vector((rx*cos(i*2*pi/res),ry*sin(i*2*pi/res),0)) for i in range(res)])
  for j in range(len(rs)-1):
   for i in range(res):k=(i+1)%res;self.face([rs[j][i],rs[j][k],rs[j+1][k],rs[j+1][i]])
  self.face(rs[0][::-1]);self.face(rs[-1])
 def box(self,c,s):
  v=[(c[0]+a*s[0]/2,c[1]+b*s[1]/2,c[2]+d*s[2]/2) for a,b,d in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
  for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:self.face([v[i] for i in f])
 def build(self,n,mat,pos=(0,0,0),H=1,yaw=0,organic=False,maxtri=9000):
  mesh=bpy.data.meshes.new(n);mesh.from_pydata(self.v,[],self.f);mesh.update();o=bpy.data.objects.new(n,mesh);scene.collection.objects.link(o);mesh.materials.append(M[mat])
  # Merge disconnected duplicate vertices before the volumetric union.
  if organic:
   bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
   # Voxel union fuses overlapping muscle volumes into a continuous sculptural surface.
   bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00012);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free()
   o.data.remesh_voxel_size=.0062;bpy.ops.object.voxel_remesh()
   if len(o.data.polygons)>0:
    mod=o.modifiers.new('Stone form smoothing','SMOOTH');mod.factor=.48;mod.iterations=4;bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.calc_loop_triangles();tri=len(o.data.loop_triangles)
    if tri>maxtri:
     mod=o.modifiers.new('Realtime reduction','DECIMATE');mod.ratio=maxtri/tri;bpy.ops.object.modifier_apply(modifier=mod.name)
   o.data.materials.clear();o.data.materials.append(M[mat])
   for f in o.data.polygons:f.use_smooth=True
  o.data.validate(verbose=False,clean_customdata=False);o.data.update();o.scale=(H,H,H);o.rotation_euler.z=yaw;o.location=pos;objects.append(o)
  return o
def add(n,g,mat,pos=(0,0,0),H=1,yaw=0,organic=False,maxtri=9000):
 return g.build(n,mat,pos,H,yaw,organic,maxtri)
def pose(**kw):
 p={'pelvis':(0,0,.50),'waist':(0,.005,.60),'chest':(0,0,.73),'neck':(0,0,.85),'head':(0,-.012,.929),
 'shoulders':[(-.115,0,.78),(.115,0,.78)],'elbows':[(-.145,-.008,.615),(.145,-.008,.615)],'hands':[(-.145,-.035,.465),(.145,-.035,.465)],
 'hips':[(-.065,0,.485),(.065,0,.485)],'knees':[(-.067,-.018,.267),(.084,-.02,.25)],'feet':[(-.065,.017,.045),(.10,-.018,.045)]}
 p.update(kw);return p
def head(g,c,beard=False,yaw=0,hair=True):
 c=Vector(c);rot=Matrix.Rotation(yaw,3,'Z')
 def E(off,r,spin=None):g.ell(c+rot@Vector(off),r,rot if spin is None else rot@spin,12)
 E((0,0,0),(.066,.057,.080));E((0,-.018,-.039),(.055,.046,.047))
 # Facial ridge, cheekbones, nose, forehead and ears in stone relief.
 E((0,-.058,-.008),(.013,.020,.036))
 for s in [-1,1]:
  E((s*.062,0,0),(.014,.019,.029));E((s*.033,-.046,-.007),(.025,.014,.018));E((s*.025,-.051,.022),(.026,.013,.011));E((s*.022,-.057,.003),(.013,.009,.007))
 E((0,-.054,-.045),(.026,.010,.009));E((0,-.041,-.064),(.031,.03,.017))
 if hair:
  for i in range(15):
   a=2*pi*i/15;E((.057*cos(a),.049*sin(a),.065+.01*cos(3*a)),(.018,.019,.021))
  for i in range(8):
   a=2*pi*i/8;E((.036*cos(a),.033*sin(a),.086),(.022,.023,.016))
  for s in [-1,1]:
   for j in range(3):E((s*.057,.014+j*.006,.036-j*.021),(.017,.022,.027))
 if beard:
  for j in range(4):
   for i in range(4):
    x=(i-1.5)*.025*(1-j*.12);E((x,-.048-.012*(1-abs(x)/.05),-.044-j*.016),(.017,.019,.023))
 return c
def human(name,p,pos,H,yaw=0,mat='marble',beard=False,female=False,headyaw=0):
 g=Geo();pel,wa,ch,neck,hd=map(Vector,[p[k] for k in ['pelvis','waist','chest','neck','head']])
 # Continuous sculptural body envelope from pelvis through abdomen, chest and trapezius.
 # Samples follow a tilted or curved spine rather than visibly separate spheres.
 centers=[pel+Vector((0,0,-.079)),pel+Vector((0,0,-.04)),pel, pel.lerp(wa,.58),wa,wa.lerp(ch,.48),ch,ch.lerp(neck,.35),ch.lerp(neck,.70),neck,neck.lerp(hd,.47)]
 widths=[.036,.083,.105 if female else .093,.089,.078 if female else .085,.096,.105 if female else .122,.117 if not female else .111,.084,.041,.038]
 depths=[.035,.062,.071,.064,.058,.070,.072,.066,.049,.043,.040]
 rings=[]
 for c0,wi,di in zip(centers,widths,depths):rings.append([c0+Vector((wi*cos(2*pi*i/24),di*sin(2*pi*i/24),0)) for i in range(24)])
 for j in range(len(rings)-1):
  for i in range(24):
   k=(i+1)%24;g.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]])
 g.face(rings[0][::-1]);g.face(rings[-1])
 g.muscle(neck,hd,.039,.041,.62)
 for s in [-1,1]:
  g.ell(pel+Vector((s*.049,.045,-.015)),(.054,.045,.054))
  g.ell(ch+Vector((s*.044,-.047,.010)),(.061 if not female else .052,.031 if female else .027,.041))
  if not female:
   for j in range(3):g.ell(wa.lerp(ch,.15+j*.21)+Vector((s*.025,-.048,0)),(.032,.017,.035))
 for i in range(2):
  sh,el,ha=map(Vector,(p['shoulders'][i],p['elbows'][i],p['hands'][i]))
  g.ell(sh,(.044,.038,.050));g.muscle(sh,el,.034 if female else .043,.039,.72)
  g.ell(el,(.026,.027,.026));g.muscle(el,ha,.026 if female else .032,.025,.65)
  g.ell(ha,(.027,.021,.038));g.ell(ha+Vector((-.014 if i else .014,-.014,0)),(.012,.013,.029));g.ell(ha+Vector((0,-.009,-.030)),(.020,.014,.023))
  hip,kn,ft=map(Vector,(p['hips'][i],p['knees'][i],p['feet'][i]))
  g.muscle(hip,kn,.056 if female else .061,.060,.70);g.ell(kn,(.038,.035,.036))
  g.muscle(kn,ft,.041,.037,.59);g.ell(ft,(.031,.036,.033));g.ell(ft+Vector((0,-.039,-.015)),(.037,.063,.021))
 head(g,hd,beard,headyaw)
 return add(name,g,mat,pos,H,yaw,True,7900)
def local(pos,H,yaw,pt):
 return (pos[0]+H*(pt[0]*cos(yaw)-pt[1]*sin(yaw)),pos[1]+H*(pt[0]*sin(yaw)+pt[1]*cos(yaw)),pos[2]+H*pt[2])
def pedestal(name,x,y,height,width,depth,yaw=0,base=0,decor=True,relief=True):
 g=Geo()
 for z,w,d,h in [(base+.08,width*1.14,depth*1.13,.16),(base+.23,width*1.06,depth*1.07,.15),(base+(height-.53)/2+.30,width*.84,depth*.82,height-.53),(base+height-.22,width,depth,.17),(base+height-.075,width*1.07,depth*1.07,.15)]:g.box((0,0,z),(w,d,h))
 o=add(name+' | pedestal',g,'marble',(x,y,0),1,yaw)
 if decor:
  g=Geo();g.box((0,-depth*.416,base+height*.51),(width*.65,.045,(height-base)*.59))
  for s in [-1,1]:
   g.box((s*width*.34,-depth*.425,base+height*.54),(.10,.075,(height-base)*.62))
  add(name+' | stone pedestal panels',g,'stone',(x,y,0),1,yaw)
  if relief:
   g=Geo()
   for i in range(5):
    x0=(i-2)*width*.11;g.ell((x0,-depth*.45,base+height*.58),(.075,.035,.075));g.ell((x0,-depth*.445,base+height*.45),(.09,.035,.12))
   add(name+' | carved panel figures',g,'marble',(x,y,0),1,yaw)
 # All pedestals modelled at their visual position; no collision edits.
west=atan2(-.985,-.173);northeast=atan2(.36,-.93)
# David pedestal is independent original geometry. The downloaded scan is in its own CC BY-SA GLB.
pedestal('David',55.308,-85.444,2.18,2.24,1.78,west,decor=True,relief=False)
# Bandinelli's Hercules: club held low and left hand resting on defeated crouching Cacus.
x,y=53.578,-95.862;P=(x,y,2.28);H=5.18
pedestal('Hercules and Cacus',x,y,2.28,2.72,2.05,west)
hp=pose(hands=[(-.16,-.038,.465),(.13,-.075,.45)],elbows=[(-.16,-.015,.62),(.15,-.025,.61)],feet=[(-.067,.019,.045),(.105,-.023,.045)])
human('Hercules | standing, muscular bearded figure',hp,P,H,west,beard=True,headyaw=-.35)
# Club has taper and knotted head.
g=Geo();g.tube([(-.30,-.05,.46),(-.20,-.05,.47),(-.14,-.05,.47)],[.035,.028,.018]);g.ell((-.305,-.05,.46),(.048,.036,.031));add('Hercules | club',g,'marble',P,H,west)
cp=pose(pelvis=(.02,.0,.27),waist=(.035,-.02,.39),chest=(.02,-.03,.52),neck=(.01,-.045,.62),head=(.00,-.06,.70),shoulders=[(-.09,-.02,.55),(.13,-.025,.54)],elbows=[(-.12,-.08,.39),(.19,.01,.38)],hands=[(-.03,-.12,.27),(.15,.045,.21)],hips=[(-.045,0,.26),(.09,.015,.26)],knees=[(-.11,-.15,.21),(.12,-.12,.14)],feet=[(-.10,-.07,.045),(.12,.08,.045)])
C=local(P,H,west,(.12,-.16,.00));human('Cacus | crouching and turning upward',cp,C,3.11,west,beard=True,headyaw=-.7)
# Cellini's Perseus, facing plaza: winged helmet, raised (left) arm holding Medusa head,
# lowered curved sword, reclining bronze body on the marble pedestal.
x,y=41.15,-95.267;P=(x,y,2.54);H=2.82
pedestal('Perseus',x,y,2.20,1.94,1.78,northeast,.34,True,True)
pp=pose(hands=[(-.15,-.06,.47),(.26,-.045,1.07)],elbows=[(-.18,-.04,.62),(.247,-.025,.91)],shoulders=[(-.117,0,.78),(.117,0,.78)],knees=[(-.065,-.005,.27),(.08,-.03,.29)],feet=[(-.07,.015,.045),(.026,-.09,.075)])
Q=local(P,H,northeast,(0,0,.10));human('Perseus | raised arm, triumphant contrapposto',pp,Q,H,northeast,'bronze',headyaw=-.22)
g=Geo();g.ell((0,-.001,.984),(.079,.068,.046))
for s in [-1,1]:
 g.ell((s*.081,.013,.98),(.026,.025,.060),Matrix.Rotation(s*.47,3,'Y'))
 for i in range(4):g.ell((s*(.083+i*.008),.014+i*.009,.997+i*.009),(.014,.018,.039),Matrix.Rotation(s*.45,3,'Y'))
add('Perseus | winged bronze helmet',g,'bronzeDark',Q,H,northeast)
g=Geo();g.tube([(-.169,-.05,.47),(-.063,-.069,.47),(.10,-.078,.48),(.21,-.09,.515)],[.014,.014,.009,.001],8);g.box((-.17,-.05,.47),(.072,.025,.025));add('Perseus | curved sword',g,'bronzeDark',Q,H,northeast)
g=Geo();head(g,(.26,-.041,1.14),False,.05)
for i in range(6):
 a=i*pi/3;g.tube([(.26+.04*cos(a),-.041+.04*sin(a),1.18),(.26+.073*cos(a+.3),-.041+.07*sin(a+.3),1.20),(.26+.083*cos(a+.65),-.041+.083*sin(a+.64),1.15)],[.013,.012,.004],7)
add('Medusa | classical sculptural head with serpentine hair',g,'bronze',Q,H,northeast)
g=Geo();g.ell((0,-.03,.045),(.25,.13,.060));g.ell((-.13,-.04,.08),(.13,.07,.068));g.muscle((-.20,-.04,.03),(-.35,.02,.07),.044);g.muscle((.14,-.02,.07),(.28,-.08,.035),.04);g.muscle((.23,-.04,.06),(.25,-.11,-.14),.024);add('Medusa | recumbent bronze drapery silhouette',g,'bronze',P,H,northeast,True,2600)
# Giambologna's rising spiral: one crouching man, standing actor and elevated woman.
# Western entrance position interpreted from public photos, not survey.
x,y=18.9,-87.8;P=(x,y,2.43)
pedestal('Abduction of a Sabine Woman',x,y,2.09,1.70,1.66,northeast,.34,True,True)
squat=pose(pelvis=(0,0,.27),waist=(-.03,-.01,.40),chest=(-.08,-.032,.51),neck=(-.12,-.043,.60),head=(-.14,-.025,.68),shoulders=[(-.20,-.035,.53),(.03,-.028,.57)],elbows=[(-.25,-.12,.44),(.10,-.09,.72)],hands=[(-.15,-.13,.29),(-.07,-.09,.77)],hips=[(-.06,0,.25),(.06,.02,.25)],knees=[(-.13,-.14,.24),(.11,-.06,.16)],feet=[(-.07,-.03,.04),(.22,.06,.03)])
human('Sabine group | crouching elder',squat,P,2.24,northeast,beard=True,headyaw=-.6)
man=pose(pelvis=(.02,.035,.50),waist=(.04,.055,.60),chest=(.05,.055,.73),neck=(.04,.045,.85),head=(.02,.038,.925),hands=[(-.13,-.14,.89),(.09,-.16,.92)],elbows=[(-.18,-.035,.78),(.20,-.045,.78)],shoulders=[(-.07,.03,.78),(.17,.045,.78)],feet=[(-.06,.015,.045),(.16,.01,.06)],knees=[(-.067,-.005,.28),(.10,-.01,.29)])
human('Sabine group | standing twisting man',man,local(P,2.24,northeast,(.12,.10,.08)),2.85,northeast+pi*.83,headyaw=.5)
woman=pose(pelvis=(0,0,.50),waist=(-.02,-.02,.62),chest=(-.045,-.01,.74),neck=(-.08,-.01,.85),head=(-.10,-.015,.915),shoulders=[(-.14,-.01,.77),(.065,0,.79)],elbows=[(-.21,-.08,.66),(.22,-.03,.92)],hands=[(-.02,-.11,.60),(.285,-.04,1.06)],hips=[(-.05,0,.49),(.05,0,.49)],knees=[(-.10,.04,.28),(.12,-.08,.30)],feet=[(-.12,.05,.14),(.18,-.03,.10)])
human('Sabine group | elevated woman with raised open hand',woman,local(P,2.24,northeast,(-.05,0,.81)),2.23,northeast+.37,female=True,headyaw=-.6)
# Neptune statue and chariot horses. Existing basin/base in Landscape are retained.
P=(61.25,-52.1,2.35);H=5.6;nyaw=west-.15
np=pose(pelvis=(.008,0,.50),chest=(.007,0,.73),neck=(.01,.0,.85),head=(.015,-.012,.929),hands=[(-.16,-.085,.48),(.13,-.04,.445)],elbows=[(-.17,-.015,.625),(.162,-.01,.61)],knees=[(-.095,-.035,.27),(.073,.01,.25)],feet=[(-.09,-.04,.045),(.073,.02,.045)])
human('Neptune | monumental crown, beard, contrapposto',np,P,H,nyaw,beard=True,headyaw=.60)
g=Geo();g.tube([(-.205,-.138,.485),(-.164,-.085,.48),(-.13,-.034,.48)],[.022,.018,.019]);add('Neptune | short sceptre held low',g,'marble',P,H,nyaw)
g=Geo()
for i in range(20):
 a=2*pi*i/20;g.ell((.014+.068*cos(a),-.012+.057*sin(a),1.009),(.018,.011,.009),Matrix.Rotation(a+pi/2,3,'Z'))
 if i%3==0:g.tube([(.014+.066*cos(a),-.012+.055*sin(a),1.01),(.014+.073*cos(a),-.012+.061*sin(a),1.036)],[.006,.0017],6)
add('Neptune | laurel-like crown',g,'bronzeDark',P,H,nyaw)
# Four chariot horse heads and raised forequarters, in paired pale marble at the center.
for i in range(4):
 a=i*pi/2+pi/4;cx=P[0]+1.25*cos(a);cy=P[1]+1.25*sin(a);g=Geo()
 # Local horse chest, neck, long head and muzzle, ears, mane, bent forelegs.
 g.ell((0,0,.24),(.29,.37,.33));g.muscle((0,.01,.29),(0,-.14,.78),.22,.24,.77)
 g.ell((0,-.20,.80),(.17,.24,.175),Matrix.Rotation(-.28,3,'X'));g.muscle((0,-.20,.80),(0,-.42,.69),.11,.105,.94)
 g.ell((0,-.44,.68),(.13,.115,.089))
 for s in [-1,1]:
  g.ell((s*.11,-.13,.99),(.047,.048,.13),Matrix.Rotation(s*.17,3,'Y'));g.ell((s*.14,-.14,.84),(.024,.028,.022))
  g.muscle((s*.16,-.12,.37),(s*.22,-.40,.54),.057,.055,.71);g.muscle((s*.22,-.40,.54),(s*.23,-.58,.29),.044,.045,.67);g.ell((s*.23,-.59,.29),(.058,.081,.059))
 for j in range(6):g.ell((0,.117-j*.026,.39+j*.09),(.068,.12,.102))
 add('Neptune chariot | marble sea horse '+str(i+1),g,'marble',(cx,cy,.78),2.22,a+pi/2,True,4000)
# Bronze marine divinities: seated turning figures with raised, varied arms.
for i in range(4):
 a=i*pi/2+pi/4;cx=P[0]+3.56*cos(a);cy=P[1]+3.56*sin(a)
 p=pose(pelvis=(0,0,.36),waist=(0,.012,.48),chest=(.035,.03,.61),neck=(.049,.03,.72),head=(.06,.015,.80),shoulders=[(-.08,.025,.66),(.155,.027,.66)],elbows=[(-.15,-.013,.50),(.24,-.02,.76)],hands=[(-.10,-.07,.40),(.25,-.03,.91 if i%2 else .65)],hips=[(-.06,.01,.35),(.06,.01,.35)],knees=[(-.16,-.20,.29),(.12,-.15,.22)],feet=[(-.13,-.35,.08),(.18,-.31,.05)])
 human('Neptune basin | bronze sea deity '+str(i+1),p,(cx,cy,.75),1.88,a+pi/2,'bronze',beard=i%2==0,female=i%2==1,headyaw=(i%2-.5)*.6)
# Smaller marble Tritons around Neptune.
for i in range(3):
 a=i*2*pi/3;cx=P[0]+.70*cos(a);cy=P[1]+.70*sin(a)
 p=pose(hands=[(-.18,-.03,.90),(.19,-.01,.97)],elbows=[(-.17,-.04,.79),(.17,0,.80)])
 human('Neptune chariot | small triton '+str(i+1),p,(cx,cy,2.25),1.65,a+pi/2,'marble',headyaw=.2)
# Marzocco heraldic lion near the northern Palazzo Vecchio terrace.
x,y=58.764,-64.187;pedestal('Marzocco',x,y,1.23,1.22,1.32,west,decor=False)
g=Geo();g.ell((0,.04,.48),(.28,.32,.45));g.ell((0,-.015,.83),(.30,.27,.30));g.ell((0,-.17,.91),(.21,.19,.22));g.ell((0,-.30,.85),(.135,.16,.10));g.ell((0,-.447,.89),(.074,.029,.043));g.ell((0,-.39,.79),(.105,.055,.040))
for side in [-1,1]:
 g.ell((side*.085,-.313,.962),(.042,.032,.024));g.ell((side*.08,-.33,.970),(.045,.025,.016));g.ell((side*.075,-.36,.963),(.018,.021,.014))
for s in [-1,1]:
 g.ell((s*.17,-.06,1.03),(.066,.065,.09));g.ell((s*.17,.025,.20),(.12,.21,.23));g.muscle((s*.18,-.03,.55),(s*.16,-.22,.08),.08,.075,.59);g.ell((s*.16,-.25,.09),(.093,.121,.062))
for i in range(14):
 a=i*2*pi/14;g.ell((.255*cos(a),.035,.81+.235*sin(a)),(.087,.16,.095))
g.tube([(0,.22,.10),(.28,.23,.07),(.40,.10,.05),(.36,-.07,.09)],[.07,.065,.045,.028])
add('Marzocco | seated heraldic lion',g,'marble',(x,y,1.23),1.65,west,True,3600)
g=Geo();g.ell((.22,-.255,.43),(.25,.055,.34),res=24);add('Marzocco | shield',g,'stone',(x,y,1.23),1.65,west)
# Lily on shield, traditional Florentine fleur-de-lis in raised relief.
g=Geo();g.tube([(.22,-.311,.22),(.22,-.311,.56),(.22,-.311,.65)],[.018,.025,.008],8)
for s in [-1,1]:g.tube([(.22,-.312,.38),(.22+s*.11,-.315,.47),(.22+s*.066,-.313,.57)],[.018,.025,.006],7)
add('Marzocco | Florence lily relief',g,'marble',(x,y,1.23),1.65,west)
# All original figures/export are separate from CC BY-SA David mesh.
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
scene['status']='Original pose-based interpretive surfaces; OSM survey positions for David, Hercules, Perseus, Marzocco; Sabine group near western Loggia entrance inferred'
p=WEB/'florence-signoria-statues.glb'
bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
tri=0
for o in objects:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
# Render individual monument views with orthographic camera.
cam=bpy.data.objects.new('Statue review',bpy.data.cameras.new('Statue review'));scene.collection.objects.link(cam);scene.camera=cam;cam.data.type='ORTHO'
scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='STUDIO';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH';scene.render.resolution_x=750;scene.render.resolution_y=850;scene.render.resolution_percentage=100
for n,x,y,z,yaw,L in [('neptune',61.25,-52.1,4.4,nyaw,9.8),('hercules',53.578,-95.862,3.8,west,8.9),('perseus',41.15,-95.267,2.8,northeast,6.7),('sabine',18.9,-87.8,3.0,northeast,6.7),('marzocco',58.764,-64.187,1.5,west,4.3)]:
 cam.location=(x+sin(yaw)*15,y-cos(yaw)*15,z+2.6);cam.rotation_euler=(Vector((x,y,z))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=L;scene.render.filepath=str(OUT/f'statue-{n}-preview.png');bpy.ops.render.render(write_still=True)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'florence-signoria-statues.blend'))
manifest={'file':p.name,'triangles':tri,'bytes':p.stat().st_size,'originalGeometry':True,'meshoptPositionPrecisionBits':24,'status':scene['status'],'sources':SOURCES,'statues':['Neptune and sea horses/tritons/bronze deities','Hercules and Cacus','Perseus with the Head of Medusa','Abduction of a Sabine Woman','Marzocco','David pedestal (separate scanned David model)'],'osmNodes':{'David':1280727034,'Hercules':3659169577,'Perseus':3391028129,'Marzocco':3659169569},'separateDavid':'florence-david.glb','licenseCredits':'florence-david-CREDITS.json'}
(OUT/'signoria-statues-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8');print('SIGNORIA COMPLETE',json.dumps(manifest),flush=True)


