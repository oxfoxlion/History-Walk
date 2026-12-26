"""Original shallow-relief scenes for Giotto's Campanile.
Subject order from Opera del Duomo (see docs). All sculpture is authored geometry,
not photo textures or a scan. It is an iconographically informed approximation."""
from math import pi,cos,sin,hypot,atan2
from mathutils import Vector
M='Relief ivory';D='Relief recess';L='Relief light';B='Blue majolica'
LOWER={
 2:['Creation of Adam','Creation of Eve','Work of Adam and Eve','Jabal shepherd','Jubal music','Tubalcain metalworking','Noah viticulture'],
 3:['Astrology','Building','Medicine','Horsemanship','Weaving','Legislation','Mechanics: Daedalus'],
 0:['Navigation','Social Justice: Hercules','Agriculture','Theatre',None,None,'Architecture'],
 1:['Sculpture','Painting','Grammar','Dialectics','Music: Orpheus','Geometry and Arithmetic','Astrology or Harmony']}
UPPER={
 2:['Moon','Mercury','Venus','Mars','Sun','Jupiter','Saturn'],
 3:['Faith','Charity','Hope','Prudence','Justice','Temperance','Fortitude'],
 0:['Astronomy','Music','Geometry','Grammar','Rhetoric','Logic','Arithmetic'],
 1:['Baptism','Reconciliation','Marriage','Holy Orders','Confirmation','Eucharist','Anointing of the Sick']}
sources={
 'cycles':'https://duomo.firenze.it/en/opera-magazine/post/4803/why-you-should-know-the-panel-cycle-of-giotto-s-bell-tower',
 'west':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9207/andrea-pisano-e-aiuto-formelle-esagonali-dal-lato-ovest-del-campanile-di-giotto-1334-1348',
 'south':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9203/andrea-pisano-formelle-dal-lato-sud-del-campanile',
 'east':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9208/andrea-pisano-formelle-dal-lato-est-del-campanile',
 'north':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9204/andrea-pisano-e-luca-della-robbia-formelle-dal-lato-nord-del-campanile',
 'planets':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9205/bottega-di-andrea-pisano-i-pianeti',
 'liberal':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9200/bottega-di-andrea-pisano-le-arti-liberali',
 'sacraments':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9197/bottega-di-andrea-pisano-i-sette-sacramenti'}
class Carve:
 def __init__(self,face,transform):self.face=face;self.T=transform
 def poly(self,pts,depth=.045,mat=M):
  # A very shallow closed relief slab, front tilted subtly for carving shadows.
  p=[self.T(x,z,depth) for x,z in pts];base=[self.T(x,z,.006) for x,z in pts]
  self.face(mat,p)
  for a,b,c,d in zip(base,base[1:]+base[:1],p[1:]+p[:1],p):self.face(mat,[a,b,c,d])
 def oval(self,x,z,rx,rz,dep=.045,mat=M,rot=0):
  # Two low relief rings plus a true summit: 24 triangles rather than
  # redundant near-zero pole quads. Tiny motifs remain clean in close view.
  rings=[]
  for a in (0,pi/4):
   q=cos(a);y=.008+dep*sin(a)
   rings.append([self.T(x+q*(rx*cos(t)*cos(rot)-rz*sin(t)*sin(rot)),z+q*(rx*cos(t)*sin(rot)+rz*sin(t)*cos(rot)),y) for t in [2*pi*k/8 for k in range(8)]])
  tip=self.T(x,z,.008+dep)
  for i in range(8):
   j=(i+1)%8;self.face(mat,[rings[0][i],rings[0][j],rings[1][j],rings[1][i]])
   self.face(mat,[rings[1][i],rings[1][j],tip])
 def bar(self,a,b,w=.045,dep=.05,mat=M):
  dx=b[0]-a[0];dz=b[1]-a[1];l=hypot(dx,dz)
  if l<1e-6:return
  # A single shallow rounded capsule, not three intersecting ellipsoids.
  ux,uz=dx/l,dz/l;nx,nz=-uz,ux;r=w/2
  pts=[(a[0]+r*(ux*cos(t)+nx*sin(t)),a[1]+r*(uz*cos(t)+nz*sin(t))) for t in [pi/2,3*pi/4,pi,5*pi/4,3*pi/2]]
  pts+=[(b[0]+r*(ux*cos(t)+nx*sin(t)),b[1]+r*(uz*cos(t)+nz*sin(t))) for t in [-pi/2,-pi/4,0,pi/4,pi/2]]
  self.poly(pts,dep,mat)
 def rect(self,x,z,w,h,dep=.045,mat=M):self.poly([(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)],dep,mat)
 def disk(self,x,z,r,dep=.04,mat=M):self.oval(x,z,r,r,dep,mat)
 def ring(self,x,z,r,w=.025,dep=.05,mat=M):
  # Thin raised annulus, shared exact edges rather than overlapping capsules.
  lo=max(.003,r-w/2);hi=r+w/2
  for i in range(16):
   a=i*pi/8;b=(i+1)*pi/8
   self.face(mat,[self.T(x+lo*cos(a),z+lo*sin(a),dep),self.T(x+hi*cos(a),z+hi*sin(a),dep),self.T(x+hi*cos(b),z+hi*sin(b),dep),self.T(x+lo*cos(b),z+lo*sin(b),dep)])
   self.face(mat,[self.T(x+hi*cos(a),z+hi*sin(a),.012),self.T(x+hi*cos(b),z+hi*sin(b),.012),self.T(x+hi*cos(b),z+hi*sin(b),dep),self.T(x+hi*cos(a),z+hi*sin(a),dep)])
 def human(self,x,z,h=.55,pose='stand',arms=None,halo=False,nude=False,profile=1):
  # local ground z; body mass, drapery, neck and head in relief. Arms retain
  # different working gestures, with panels using individually chosen props.
  head=(x+profile*.025*h,z+.87*h);sh=z+.70*h;wa=z+.44*h
  if pose=='sit':
   head=(x+profile*.028*h,z+.89*h);sh=z+.72*h;wa=z+.49*h
   self.rect(x-.07*profile,z+.15*h,.14*h,.29*h,.028,D)
   self.oval(x+.08*profile,wa,.14*h,.115*h,.038,M)
   self.bar((x+.12*profile,wa),(x+.24*profile,z+.10*h),.09*h,.048)
  elif pose=='kneel':
   head=(x+.06*profile,z+.78*h);sh=z+.62*h;wa=z+.36*h
   self.bar((x,z+.27*h),(x+.20*profile,z+.10*h),.12*h,.044)
   self.bar((x+.20*profile,z+.10*h),(x-.04*profile,z+.05*h),.10*h,.044)
  else:
   self.bar((x-.065*h,z+.13*h),(x-.07*h,z+.02*h),.08*h,.045)
   self.bar((x+.065*h,z+.13*h),(x+.10*h,z+.02*h),.08*h,.048)
  if halo:self.ring(head[0],head[1],.16*h,.026*h,.025,L)
  self.oval(head[0],head[1],.085*h,.105*h,.06,L)
  self.oval(head[0]+profile*.05*h,head[1]-.01*h,.028*h,.045*h,.066)
  self.oval(x,sh-.04*h,.16*h,.13*h,.052)
  if nude:
   self.oval(x,wa,.10*h,.19*h,.053)
   self.bar((x-.06*h,wa-.01*h),(x-.07*h,z+.08*h),.105*h,.052)
   self.bar((x+.06*h,wa-.01*h),(x+.08*h,z+.08*h),.105*h,.053)
  else:
   self.poly([(x-.12*h,sh-.035*h),(x+.13*h,sh-.035*h),(x+.08*h,wa),(x+.18*h,z+.10*h),(x-.18*h,z+.10*h),(x-.08*h,wa)],.05)
   for j in (-1,0,1):self.bar((x+j*.045*h,wa),(x+j*.095*h,z+.14*h),.014*h,.057,L)
  self.oval(x,sh,.08*h,.037*h,.061)
  if arms is None:arms=[(-.22,.44),(.22,.44)]
  for i,(ax,az) in enumerate(arms):
   sign=(-1,1)[i];start=(x+sign*.13*h,sh);end=(x+ax*h,z+az*h);mid=((start[0]+end[0])*.5+sign*.025*h,(start[1]+end[1])*.5-.035*h)
   self.bar(start,mid,.075*h,.057);self.bar(mid,end,.06*h,.06,L);self.oval(*end,.035*h,.045*h,.064)
 def animal(self,x,z,w=.26,h=.20,kind='sheep',direction=1):
  self.oval(x,z+h*.40,w*.39,h*.29,.047)
  hx=x+direction*w*.40;self.bar((x+direction*w*.18,z+h*.49),(hx,z+h*.67),h*.27,.055)
  self.oval(hx,z+h*.68,h*.20,h*.15,.056,L)
  for dx in (-.25,.20):
   self.bar((x+w*dx,z+h*.29),(x+w*dx+direction*.015,z),h*.09,.058)
  self.bar((x-direction*w*.37,z+h*.46),(x-direction*w*.46,z+h*.60),h*.08,.048)
  if kind=='ox':self.bar((hx-direction*.025,z+h*.78),(hx-direction*.085,z+h*.95),.018,.052);self.bar((hx+direction*.025,z+h*.78),(hx+direction*.07,z+h*.95),.018,.055)
  if kind=='horse':self.bar((hx,z+h*.79),(hx-direction*.018,z+h*.93),.02,.053)
  if kind=='sheep':
   for j in (-1,0,1):self.oval(x+j*w*.18,z+h*.46,w*.12,h*.15,.060,L)
 def book(self,x,z,w=.14):
  self.rect(x,z,w,.10,.046,D);self.rect(x-w*.24,z,w*.43,.082,.057,L);self.rect(x+w*.24,z,w*.43,.082,.059,L)
 def sphere(self,x,z,r=.11):
  self.ring(x,z,r,.018,.055);self.bar((x-r,z),(x+r,z),.015,.054);self.bar((x,z-r),(x,z+r),.015,.052)
 def cross(self,x,z,h=.19):
  self.bar((x,z-h*.5),(x,z+h*.5),.024,.058);self.bar((x-h*.29,z+h*.18),(x+h*.29,z+h*.18),.024,.058)
 def cup(self,x,z,h=.14):
  self.poly([(x-.045,z+h*.38),(x+.045,z+h*.38),(x+.027,z),(x-.027,z)],.051);self.bar((x,z),(x,z-h*.38),.019,.058);self.bar((x-.04,z-h*.4),(x+.04,z-h*.4),.020,.058)
 def compass(self,x,z,h=.19):
  self.bar((x,z+h*.40),(x-.065,z-h*.52),.016,.061);self.bar((x,z+h*.40),(x+.065,z-h*.52),.019,.058);self.disk(x,z+h*.42,.022,.062)
 def lyre(self,x,z):
  self.bar((x-.07,z+.075),(x-.035,z-.065),.022,.055);self.bar((x+.07,z+.075),(x+.035,z-.065),.022,.055);self.bar((x-.07,z+.075),(x+.07,z+.075),.019,.054);self.oval(x,z-.065,.052,.040,.052)
  for i in (-1,0,1):self.bar((x+i*.021,z-.04),(x+i*.028,z+.07),.009,.062)
 def wheel(self,x,z,r=.075):
  self.ring(x,z,r,.020,.054);self.disk(x,z,.018,.056)
  for i in range(4):self.bar((x,z),(x+r*cos(i*pi/2),z+r*sin(i*pi/2)),.013,.052)
 def tree(self,x,z,h=.32):
  self.bar((x,z),(x,z+h*.78),.025,.047)
  for dx in (-.07,.06):self.bar((x,z+h*.40),(x+dx,z+h*.72),.017,.045);self.oval(x+dx,z+h*.78,.058,.055,.035,L)
  self.oval(x,z+h*.92,.07,.055,.047)
 def desk(self,x,z,w=.20):
  self.rect(x,z+.065,w,.03,.044);self.bar((x-w*.40,z+.06),(x-w*.40,z-.075),.022,.055);self.bar((x+w*.40,z+.06),(x+w*.40,z-.075),.022,.055)
 def house(self,x,z,w=.23,h=.29):
  self.rect(x,z+h*.43,w,h*.80,.039,D);self.poly([(x-w*.58,z+h*.83),(x,z+h),(x+w*.58,z+h*.83)],.049,L)
  self.rect(x,z+h*.19,.055,h*.30,.050);self.rect(x-w*.24,z+h*.55,.040,.064,.054);self.rect(x+w*.25,z+h*.55,.040,.064,.054)
 def grapes(self,x,z):
  for rows in range(3):
   for j in range(3-rows):self.disk(x+(j-(2-rows)/2)*.038,z-rows*.037,.025,.058)
  self.bar((x,z+.04),(x+.02,z+.10),.015,.057)
 def ship(self,x,z):
  self.poly([(x-.22,z+.08),(x+.22,z+.08),(x+.15,z-.04),(x-.15,z-.04)],.056)
  self.bar((x-.21,z+.09),(x+.21,z+.09),.016,.060)
  self.bar((x,z+.08),(x,z+.28),.019,.049)
  self.poly([(x+.01,z+.26),(x+.01,z+.10),(x+.15,z+.10)],.042,L)
 def libra(self,x,z):
  self.bar((x,z-.09),(x,z+.10),.017,.054);self.bar((x-.10,z+.07),(x+.10,z+.07),.016,.056)
  for s in (-1,1):
   self.bar((x+s*.10,z+.07),(x+s*.13,z-.03),.011,.051);self.bar((x+s*.10,z+.07),(x+s*.07,z-.03),.011,.051);self.oval(x+s*.10,z-.04,.045,.014,.047)
 def loom(self,x,z):
  for sx in (-1,1):self.bar((x+sx*.11,z-.14),(x+sx*.11,z+.15),.025,.054)
  self.bar((x-.12,z+.14),(x+.12,z+.14),.024,.048);self.bar((x-.12,z-.12),(x+.12,z-.12),.024,.048)
  for dx in (-.075,-.037,0,.037,.075):self.bar((x+dx,z-.11),(x+dx,z+.13),.008,.061)
  self.rect(x,z-.018,.20,.09,.062,L)
 def wings(self,x,z):
  for s in (-1,1):
   self.poly([(x,z),(x+s*.19,z+.15),(x+s*.16,z-.03),(x+s*.07,z-.12)],.05)
   for j in (0,1,2):self.bar((x+s*.02,z),(x+s*(.10+.03*j),z+.11-.07*j),.012,.057,L)
 def scales(self,x,z):self.libra(x,z)
def lower_scene(c,k):
 h=c.human
 if k=='Creation of Adam':h(-.15,-.25,.55,arms=[(-.10,.65),(.47,.67)],halo=True);h(.19,-.22,.44,'kneel',nude=True,profile=-1,arms=[(-.41,.55),(.03,.43)]);c.tree(.19,-.18,.30)
 elif k=='Creation of Eve':h(-.16,-.25,.55,arms=[(-.13,.52),(.40,.70)],halo=True);h(.19,-.17,.47,'kneel',nude=True,profile=-1);c.oval(.02,-.20,.13,.065,.05);c.tree(.24,-.23,.31)
 elif k=='Work of Adam and Eve':h(-.17,-.25,.52,nude=False,arms=[(-.09,.4),(.35,.37)]);h(.18,-.25,.51,pose='sit',arms=[(-.31,.65),(.19,.49)]);c.bar((-.01,.03),(-.11,-.23),.025,.06);c.bar((-.11,-.23),(-.22,-.25),.03,.052);c.bar((.10,.02),(.12,-.17),.015,.06)
 elif k=='Jabal shepherd':h(-.10,-.25,.54,arms=[(-.29,.63),(.1,.48)]);c.bar((-.24,-.25),(-.24,.10),.023,.055);c.animal(.13,-.26,.23,.17,'sheep');c.animal(.23,-.13,.17,.13,'sheep')
 elif k=='Jubal music':h(-.14,-.24,.55,pose='sit',arms=[(-.1,.61),(.39,.51)]);c.lyre(.10,.03);c.bar((.19,-.12),(.19,.19),.02,.051)
 elif k=='Tubalcain metalworking':h(-.14,-.25,.53,arms=[(-.18,.72),(.32,.49)]);c.bar((-.24,.13),(-.12,.16),.05,.06);c.rect(.12,-.13,.16,.08,.05);c.rect(.12,-.19,.08,.08,.05);c.house(.23,-.22,.12,.35)
 elif k=='Noah viticulture':h(-.15,-.24,.52,pose='sit',arms=[(-.17,.45),(.36,.59)]);c.tree(.20,-.23,.46);c.grapes(.12,.14);c.cup(.03,.05)
 elif k=='Astrology':h(-.14,-.25,.52,arms=[(-.06,.53),(.35,.78)]);c.sphere(.14,.10,.13);c.disk(.26,.21,.028,.05,L)
 elif k=='Building':h(-.15,-.25,.52,arms=[(-.1,.52),(.42,.62)]);c.house(.15,-.24,.24,.41);c.bar((-.01,.08),(.10,.15),.025,.06);c.bar((.10,.13),(.10,.19),.045,.054)
 elif k=='Medicine':h(-.14,-.25,.49,pose='sit',arms=[(-.12,.56),(.43,.50)]);h(.17,-.25,.48,pose='sit',profile=-1,arms=[(-.36,.5),(.1,.43)]);c.desk(.02,-.11,.18);c.cup(.04,.01)
 elif k=='Horsemanship':c.animal(0,-.25,.45,.33,'horse');h(-.05,-.08,.35,pose='sit',arms=[(-.2,.65),(.45,.55)]);c.bar((.08,.07),(.22,-.11),.015,.055)
 elif k=='Weaving':h(-.20,-.25,.51,pose='sit',arms=[(-.14,.54),(.47,.53)]);c.loom(.12,-.02)
 elif k=='Legislation':h(-.15,-.24,.52,pose='sit',arms=[(-.11,.52),(.37,.61)]);h(.18,-.25,.46,profile=-1,arms=[(-.33,.67),(.2,.44)]);c.book(.01,.02)
 elif k=='Mechanics: Daedalus':h(-.16,-.25,.54,arms=[(-.11,.47),(.42,.65)]);h(.17,-.24,.44,arms=[(-.35,.66),(.36,.62)]);c.wings(.17,.04)
 elif k=='Navigation':c.ship(0,-.21);h(-.12,-.12,.33,'sit',arms=[(-.3,.54),(.35,.45)]);h(.10,-.12,.33,'sit',profile=-1,arms=[(-.4,.45),(.29,.52)]);c.bar((-.24,-.22),(.00,.04),.018,.064);c.bar((.19,-.21),(.02,.04),.019,.064)
 elif k=='Social Justice: Hercules':h(-.13,-.25,.55,arms=[(-.20,.51),(.35,.40)]);c.bar((-.24,.00),(-.12,.06),.05,.06);h(.17,-.23,.41,'kneel',profile=-1);c.poly([(0,-.22),(.24,-.22),(.28,-.12),(.11,-.08)],.03,D)
 elif k=='Agriculture':c.animal(.10,-.24,.29,.23,'ox');c.animal(-.11,-.25,.23,.20,'ox');h(-.19,-.12,.41,arms=[(-.09,.5),(.42,.42)]);c.bar((-.19,-.07),(.19,-.15),.018,.061)
 elif k=='Theatre':c.animal(.12,-.18,.30,.24,'horse');c.animal(.03,-.25,.24,.19,'horse');c.rect(-.16,-.07,.16,.15,.045);c.wheel(-.20,-.19,.06);c.wheel(-.11,-.20,.06);h(-.17,.0,.29,'sit')
 elif k=='Architecture':h(-.12,-.24,.56,'sit',arms=[(-.10,.52),(.38,.62)]);c.desk(.13,-.07,.22);c.compass(.13,.09);c.book(.19,.01)
 elif k=='Sculpture':h(-.15,-.24,.55,arms=[(-.1,.72),(.42,.57)]);h(.16,-.16,.37,arms=[(-.18,.45),(.18,.45)]);c.rect(.15,-.24,.16,.14,.038,D);c.bar((-.21,.17),(-.09,.12),.035,.065);c.bar((.07,.10),(.17,.04),.015,.064)
 elif k=='Painting':h(-.16,-.25,.53,pose='sit',arms=[(-.1,.48),(.40,.67)]);c.rect(.14,.04,.19,.24,.034,D);c.rect(.14,.04,.15,.20,.055,L);c.disk(.14,.08,.045,.065);c.bar((.04,.03),(.13,.10),.014,.064)
 elif k=='Grammar':h(-.16,-.24,.56,pose='sit',arms=[(-.1,.48),(.42,.60)]);h(.17,-.24,.41,pose='sit',profile=-1);c.book(.04,-.02);c.desk(.04,-.11,.16)
 elif k=='Dialectics':h(-.15,-.24,.54,'sit',arms=[(-.1,.5),(.40,.74)]);h(.15,-.24,.54,'sit',profile=-1,arms=[(-.39,.73),(.1,.47)]);c.book(0,-.02)
 elif k=='Music: Orpheus':h(-.03,-.24,.55,pose='sit',arms=[(-.35,.54),(.35,.56)]);c.lyre(.02,.03);c.animal(-.20,-.25,.17,.12);c.animal(.22,-.25,.17,.13)
 elif k=='Geometry and Arithmetic':h(-.15,-.24,.52,pose='sit',arms=[(-.1,.42),(.39,.60)]);h(.16,-.24,.52,pose='sit',profile=-1,arms=[(-.40,.61),(.1,.45)]);c.compass(0,.01);c.book(.09,-.07)
 elif k=='Astrology or Harmony':h(-.13,-.24,.56,pose='sit',arms=[(-.1,.47),(.4,.7)]);c.sphere(.16,.10,.125);c.book(.17,-.13)
 else:raise ValueError(k)
def upper_scene(c,k):
 h=c.human
 if k in ('Moon','Mercury','Venus','Mars','Sun','Jupiter','Saturn'):
  h(-.015,-.26,.53,pose='sit',arms=[(-.3,.62),(.34,.70)])
  if k=='Moon':c.ring(.17,.10,.095,.022,.06);c.oval(.19,.125,.057,.068,.059,B)
  elif k=='Mercury':c.bar((.17,-.14),(.17,.17),.018,.059);c.ring(.17,.11,.048,.014,.063);c.bar((.11,.15),(.23,.15),.022,.06)
  elif k=='Venus':c.disk(.17,.09,.068,.06,L);c.bar((.17,.03),(.17,-.13),.016,.06);c.ring(.17,.09,.074,.018,.058)
  elif k=='Mars':c.bar((.17,-.13),(.17,.19),.023,.064);c.bar((.12,-.02),(.22,-.02),.02,.06);c.oval(-.19,-.04,.06,.095,.047,L)
  elif k=='Sun':
   c.disk(.17,.09,.067,.06,L)
   for i in range(8):c.bar((.17+.070*cos(i*pi/4),.09+.070*sin(i*pi/4)),(.17+.105*cos(i*pi/4),.09+.105*sin(i*pi/4)),.013,.06)
  elif k=='Jupiter':c.cup(.16,.04);c.cross(-.17,.08,.18)
  elif k=='Saturn':c.bar((.17,-.13),(.17,.14),.017,.06);c.bar((.17,.14),(.23,.18),.023,.06);c.bar((.23,.18),(.25,.12),.02,.06)
 elif k in ('Faith','Charity','Hope','Prudence','Justice','Temperance','Fortitude'):
  h(-.015,-.26,.55,pose='sit',arms=[(-.31,.60),(.34,.70)],halo=True)
  if k=='Faith':c.cross(.17,.07,.19);c.cup(-.16,.02)
  elif k=='Charity':h(.17,-.12,.24,arms=[(-.2,.46),(.2,.46)]);c.disk(.18,.12,.043,.055,L)
  elif k=='Hope':c.bar((.17,-.12),(.17,.15),.023,.058);c.bar((.09,.04),(.24,.04),.017,.06);c.ring(.17,-.06,.067,.019,.055)
  elif k=='Prudence':c.disk(.17,.09,.072,.057,L);c.bar((.17,.03),(.17,-.12),.016,.061)
  elif k=='Justice':c.scales(.16,.04);c.bar((-.16,-.12),(-.16,.19),.026,.062)
  elif k=='Temperance':c.cup(.15,.02);c.cup(-.16,.13);c.bar((-.11,.10),(.10,.03),.012,.063)
  elif k=='Fortitude':c.oval(-.18,-.03,.07,.105,.061,L);c.bar((.17,-.13),(.17,.15),.045,.057);c.oval(.17,.15,.045,.04,.062)
 elif k in ('Astronomy','Music','Geometry','Grammar','Rhetoric','Logic','Arithmetic'):
  h(-.035,-.25,.55,pose='sit',arms=[(-.25,.54),(.38,.64)])
  if k=='Astronomy':c.sphere(.17,.09,.095)
  elif k=='Music':c.lyre(.16,.03)
  elif k=='Geometry':c.compass(.17,.05);c.poly([(-.18,-.02),(-.09,-.02),(-.18,.07)],.057,L)
  elif k=='Grammar':c.book(.15,.03);c.bar((-.19,-.12),(-.19,.14),.013,.06)
  elif k=='Rhetoric':c.oval(-.18,-.03,.06,.095,.051,L);c.bar((.17,-.12),(.17,.16),.024,.061)
  elif k=='Logic':c.ring(.12,.03,.032,.016,.058);c.ring(.20,.03,.032,.015,.057);c.bar((.12,.07),(.20,.17),.017,.062);c.bar((.20,.07),(.12,.17),.017,.063)
  elif k=='Arithmetic':c.rect(.15,.02,.13,.17,.041,D)
  if k=='Arithmetic':
   for y in (-.04,.02,.08):
    c.bar((.09,y),(.21,y),.012,.060)
    for x in (.12,.18):c.disk(x,y,.018,.066,L)
 elif k=='Baptism':h(-.15,-.22,.47,arms=[(-.1,.47),(.43,.70)]);h(.16,-.12,.27,nude=True);c.cup(.05,.13);c.oval(.13,-.12,.095,.038,.059);c.rect(.13,-.18,.13,.10,.049)
 elif k=='Reconciliation':h(-.14,-.22,.49,'sit',arms=[(-.1,.5),(.4,.62)]);h(.14,-.21,.40,'kneel',profile=-1);c.cross(.00,.16,.15)
 elif k=='Marriage':h(-.16,-.22,.44,arms=[(-.1,.46),(.39,.58)]);h(.16,-.22,.44,profile=-1,arms=[(-.4,.58),(.1,.46)]);h(0,-.11,.44,halo=True);c.ring(0,.04,.022,.013,.061)
 elif k=='Holy Orders':h(-.13,-.24,.53,arms=[(-.1,.45),(.4,.75)],halo=True);h(.15,-.23,.38,'kneel',profile=-1);c.book(-.04,.06)
 elif k=='Confirmation':h(-.15,-.23,.53,arms=[(-.1,.45),(.40,.69)],halo=True);h(.16,-.23,.42,profile=-1);h(.035,-.15,.23,arms=[(-.2,.5),(.2,.5)])
 elif k=='Eucharist':h(-.14,-.23,.53,arms=[(-.1,.47),(.39,.74)],halo=True);c.desk(.16,-.12,.20);c.cup(.16,.015);c.disk(.05,.16,.043,.06,L)
 elif k=='Anointing of the Sick':h(-.15,-.23,.49,arms=[(-.1,.45),(.40,.44)]);c.rect(.13,-.15,.29,.12,.037,D);c.oval(.18,-.07,.12,.047,.055);c.oval(.02,-.045,.063,.055,.057,L);c.cup(-.01,.09)
 else:raise ValueError(k)
def tower_reliefs(face,TX,TY,W,door_u):
 """54 historically ordered reliefs on the four actual faces, no photo."""
 result=[];slots=[-5.25,-3.50,-1.75,0,1.75,3.50,5.25]
 for side in (0,1,2,3):
  a=side*pi/2;nx,ny=round(cos(a)),round(sin(a));tx,ty=-ny,nx
  def P(u,z,d):return(TX+nx*(W+d)+tx*u,TY+ny*(W+d)+ty*u,z)
  def poly(m,u0,z0,pts,d):face(m,[P(u0+x,z0+y,d) for x,y in pts])
  def rect(m,u0,u1,z0,z1,d):face(m,[P(u0,z0,d),P(u1,z0,d),P(u1,z1,d),P(u0,z1,d)])
  # Continuous field is interrupted around the real eastern portal. Lower
  # register green stone sits behind individual rectilinear pink marble plaques.
  spans=[(-6.40,6.40)] if side!=0 else [(-6.40,door_u-1.65),(door_u+1.65,6.40)]
  for lo,hi in spans:rect('Prato green',lo,hi,2.50,5.78,.112)
  rect('Prato green',-6.40,6.40,7.20,10.52,.112)
  # Decorative white/pink/green narrow geometric mosaic bands; each layer has
  # its own stand-off. East door kept clear up through the pointed tympanum.
  for z in (2.23,6.00,6.28,6.77,10.72):
   for lo,hi in (spans if side==0 and z<6.45 else [(-6.48,6.48)]):
    rect('Carrara marble',lo,hi,z,z+.12,.18)
    rect('Pink marble',lo,hi,z+.125,z+.32,.155)
    rect('Prato green',lo,hi,z+.335,z+.50,.14)
    for i in range(max(0,int((hi-lo)/.30))):
     u=lo+.15+i*.30
     if u+.11>hi:continue
     poly('Carrara marble',u,z+.418,[(0,.068),(.085,0),(0,-.068),(-.085,0)],.168)
  # Corner piers in photographs carry narrow, non-narrative polychrome panels.
  # Stylised geometric florets only (no invented heraldic attribution).
  for corner in (-6.70,6.70):
   for cy in (4.12,8.84):
    rect('Carrara marble',corner-.61,corner+.61,cy-1.37,cy+1.37,.934)
    rect('Pink marble',corner-.46,corner+.46,cy-1.23,cy+1.23,.955)
    poly('Prato green',corner,cy,[(0,.43),(.31,.14),(.31,-.14),(0,-.43),(-.31,-.14),(-.31,.14)],.979)
    for j in range(4):
     theta=j*pi/2;pts=[(0,0),(.15*cos(theta-.37),.15*sin(theta-.37)),(.21*cos(theta),.21*sin(theta)),(.15*cos(theta+.37),.15*sin(theta+.37))]
     poly('Carrara marble',corner,cy,pts,.996)
  for row,subjects in enumerate((LOWER[side],UPPER[side])):
   center=4.12 if row==0 else 8.84
   for i,k in enumerate(subjects):
    if k is None:continue
    u=slots[i]
    # East doorway interrupts lower fourth/fifth spaces; the nearest panel
    # ends clear of the authored portal mouldings.
    if side==0 and row==0 and i==3:u=-.30
    # White framed long pink slab, white relief/blue majolica field inset.
    rect('Carrara marble',u-.67,u+.67,center-1.39,center+1.39,.154)
    rect('Pink marble',u-.54,u+.54,center-1.24,center+1.24,.169)
    if row==0:
     outline=[(0,.57),(.48,.30),(.48,-.30),(0,-.57),(-.48,-.30),(-.48,.30)]
     inner=[(0,.44),(.39,.22),(.39,-.22),(0,-.44),(-.39,-.22),(-.39,.22)]
    else:
     outline=[(0,.59),(.53,0),(0,-.59),(-.53,0)]
     inner=[(0,.47),(.40,0),(0,-.47),(-.40,0)]
    poly('Carrara marble',u,center,outline,.205)
    poly(D if row==0 else B,u,center,inner,.224)
    # 0.80×0.70m museum-sized scene. Diamond scenes narrow and taper
    # toward the upper/lower corners; local motifs occupy the inner space.
    def transform(x,z,d,xx=u,zz=center,rr=row):
     return P(xx+x*(1 if rr==0 else .84),zz+z*(1 if rr==0 else .88),.226+d)
    c=Carve(face,transform)
    if row==0:lower_scene(c,k)
    else:upper_scene(c,k)
    result.append({'side':('east','north','west','south')[side],'register':'hexagonal' if row==0 else 'lozenge','slot':i+1,'subject':k,'center':[TX+nx*(W+.226)+tx*u,TY+ny*(W+.226)+ty*u,center]})
 return result
