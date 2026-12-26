"""Orsanmichele, ground-floor church geometry, in local metres.
Ground floor plan and interior arrangement from Musei del Bargello's official 2024
brochure, architecture team proportions, and cultural-heritage catalogue. This is
an independent approximate model; every fresco, statue, pane and relief is geometry,
not a photographic texture, survey or claim to reproduce original artworks exactly.
Blender coordinates east/north/up; glTF exporter converts to east/up/south.
"""
from pathlib import Path
from collections import defaultdict
from math import sin,cos,pi,sqrt,hypot,tau
import json,math,bpy
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'; CONTENT=ROOT/'src/content'
SOURCES=[
 {'title':'Musei del Bargello 官方室內平面與文物導覽（2024，地面層第8頁）','url':'https://bargellomusei.it/wp-content/uploads/2024/01/ORS-brochure-1.pdf'},
 {'title':'Musei del Bargello 官方 Orsanmichele 館舍介紹','url':'https://bargellomusei.it/en/museum/orsanmichele'},
 {'title':'義大利文化部 Orsanmichele 古蹟登錄：市場、六個拱間與壁畫','url':'https://catalogo.beniculturali.it/CulturalInstituteOrSite/ICCD_CF_1178014154561'},
 {'title':'室內更新設計團隊 MAP Architetti / Natalini Architetti 的約略尺寸與入口配置','url':'https://www.archilovers.com/projects/324847/chiesa-e-museo-di-orsanmichele.html'},
 {'title':'Washington and Lee University：Florence As It Was，Orcagna 聖龕研究','url':'https://florenceasitwas.wlu.edu/art/orsanmichele-tabernacle'},
 {'title':'義大利文化部：Orcagna 聖龕聖母生平浮雕登錄','url':'https://catalogo.beniculturali.it/detail/HistoricOrArtisticProperty/0900281567-0'},
 {'title':'Orcagna 聖龕尺寸資料（10.42m 高、6.10m 寬）','url':'https://commons.wikimedia.org/wiki/Category:Orsanmichele%27s_tabernacle'},
 {'title':'義大利文化部 Sant’Anna 三人雕塑群（1526，215×120×73cm）','url':'https://catalogo.beniculturali.it/detail/HistoricOrArtisticProperty/0900291812'},
 {'title':'Musei del Bargello：聖安妮與1343年佛羅倫斯自由的節慶','url':'https://bargellomusei.it/venerdi-26-luglio-2024-firenze-rende-omaggio-a-santanna-protettrice-e-simbolo-della-liberta-riacquisita-dalla-citta/'},
 {'title':'Florence As It Was 的室內 LiDAR 資料（資料受限，僅列研究參考，未使用掃描）','url':'https://www.openheritage3d.org/project.php?id=D6DW27'},
]
NOTE='依官方公開一樓平面、室內資料、建築師約30×20公尺空間比例、來源中的約略聖龕尺寸與既有 GIS 外輪廓重建。地面層六個交叉肋拱、兩根中央柱、東南聖龕、東北聖安妮祭壇、北側柱卸糧孔與西側進出配置有公開資料可對照；室內高度約11.5 m，柱形、壁畫、文物細部、光線、座椅、彩窗與材質為原創近似，並非掃描或精確藝術品複製；不包含樓上雕塑館。'
bpy.ops.wm.read_factory_settings(use_empty=True); scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene['sources']=json.dumps(SOURCES,ensure_ascii=False);scene['accuracy']=NOTE
col=bpy.data.collections.new('Orsanmichele | six-bay church');scene.collection.children.link(col)
C={'stone':'b4a28a','stoneLight':'d6c5a6','stoneDark':'928574','plaster':'c3a17e','wallShade':'a78a6c','base':'6e6860','rib':'e0c4a3','ribRose':'b8876a','ribGold':'ccab72','vaultBlue':'647f89','vaultBlue2':'77929b','vaultRose':'d3b799','frescoCream':'d6be99','frescoClay':'9e6356','frescoOlive':'748479','frescoBlue':'526e84','frescoSkin':'c7a78e','gold':'cfaa57','marble':'eae1d4','marbleShade':'b3a99b','inlay':'354d51','inlayBlue':'417b92','inlayRed':'984f4f','wood':'614d39','woodLight':'806448','bronze':'726d50','dark':'48433a','glassBlue':'659bb6','glassCyan':'78b9ba','glassRuby':'ae6e6d','glassGold':'d4ae62','glassLead':'535958','door':'6e4b36','floor0':'a89e90','floor1':'b2a496','floor2':'9f9588','floor3':'b6aa9c','ivory':'e6d7bb','white':'e9e2d7','red':'974f45','blue':'284b79'}
M={};G=defaultdict(lambda:[[],[]]); OB=[]
def lin(v):v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
for k,c in C.items():
 m=bpy.data.materials.new('Orsanmichele | '+k);m.use_nodes=True;m.diffuse_color=tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,);p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.62 if k in ('gold','bronze','marble','marbleShade') else .86
 if k.startswith('glass') and k!='glassLead':p.inputs['Emission Color'].default_value=m.diffuse_color;p.inputs['Emission Strength'].default_value=.9
 if k=='gold':p.inputs['Metallic'].default_value=.25
 M[k]=m

def face(m,pts):
 if len(pts)<3:return
 v,f=G[m];k=len(v);v.extend(tuple(p) for p in pts);f.append(tuple(range(k,len(v))))
def box(m,x,y,z,w,d,h):
 if min(w,d,h)<.001:return
 P=[(x+sx*w/2,y+sy*d/2,z+sz*h/2) for sz in (-1,1) for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[P[i] for i in f])
def cylinder(m,x,y,z0,z1,r0,r1,n=10,angle=0):
 lo=[(x+r0*cos(tau*i/n+angle),y+r0*sin(tau*i/n+angle),z0) for i in range(n)];hi=[(x+r1*cos(tau*i/n+angle),y+r1*sin(tau*i/n+angle),z1) for i in range(n)]
 for i in range(n):face(m,[lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]])
 face(m,hi);face(m,lo[::-1])
def chamfer(m,x,y,z0,z1,w,ch=.25):
 a=w/2;c=min(ch,a*.7);p=[(-a+c,-a),(a-c,-a),(a,-a+c),(a,a-c),(a-c,a),(-a+c,a),(-a,a-c),(-a,-a+c)]
 lo=[(x+u,y+v,z0)for u,v in p];hi=[(x+u,y+v,z1)for u,v in p]
 for i in range(8):face(m,[lo[i],lo[(i+1)%8],hi[(i+1)%8],hi[i]])
 face(m,hi);face(m,lo[::-1])
def tube(m,pts,r=.06,n=7):
 if len(pts)<2:return
 rings=[]
 for i,p in enumerate(pts):
  a=Vector(pts[max(0,i-1)]);b=Vector(pts[min(i+1,len(pts)-1)]);d=b-a
  if d.length<1e-6:continue
  d.normalize();v=d.cross(Vector((0,0,1)))
  if v.length<.001:v=d.cross(Vector((0,1,0)))
  v.normalize();w=d.cross(v).normalized();base=Vector(p);rings.append([tuple(base+r*(v*cos(j*tau/n)+w*sin(j*tau/n))) for j in range(n)])
 for a,b in zip(rings,rings[1:]):
  for j in range(n):face(m,[a[j],a[(j+1)%n],b[(j+1)%n],b[j]])
 if rings:face(m,rings[0][::-1]);face(m,rings[-1])
def ellipsoid(m,c,rx,ry,rz,n=10,k=7):
 rings=[]
 for j in range(k+1):
  phi=-pi/2+pi*j/k;rings.append([(c[0]+rx*cos(phi)*cos(tau*i/n),c[1]+ry*cos(phi)*sin(tau*i/n),c[2]+rz*sin(phi)) for i in range(n)])
 for a,b in zip(rings,rings[1:]):
  for i in range(n):face(m,[a[i],a[(i+1)%n],b[(i+1)%n],b[i]])
def obstacle(x,y,r):OB.append({'x':round(x,3),'z':round(-y,3),'radius':round(r,3)})

# Stone pavement with gently varied big slabs; no images. West x=0, east x=30.
box('floor1',15,0,-.09,30,20,.18)
for i in range(30):
 for j in range(20):
  m='floor'+str((i*37+j*23+i*j)%4);x=i+.5;y=j-9.5
  face(m,[(x-.493,y-.493,.008),(x+.493,y-.493,.008),(x+.493,y+.493,.008),(x-.493,y+.493,.008)])
# Four walls and layered horizontal stone footing. Window panels are luminous geometry on a solid backdrop.
for y in (-10.17,10.17):
 box('plaster',15,y,5.75,30.55,.34,11.50);box('base',15,y*.987,.37,30.2,.32,.74);box('stoneLight',15,y*.979,.75,30.2,.34,.13)
for x in (-.17,30.17):
 box('plaster',x,0,5.75,.34,20.55,11.50);box('base',x+( .13 if x<0 else -.13),0,.37,.32,20.20,.74);box('stoneLight',x+(.19 if x<0 else -.19),0,.75,.34,20.20,.13)

# Decorated panels in a wall plane. P(u,z,d) uses depth positively into the room.
def wall_plane(c,t,n):
 def p(u,z,d=0):return (c[0]+t[0]*u+n[0]*d,c[1]+t[1]*u+n[1]*d,z)
 return p

def disk(m,p,u,z,r,d=.06,n=18):face(m,[p(u+r*cos(tau*i/n),z+r*sin(tau*i/n),d) for i in range(n)])
def rect_panel(m,p,u,z,w,h,d):face(m,[p(u-w/2,z-h/2,d),p(u+w/2,z-h/2,d),p(u+w/2,z+h/2,d),p(u-w/2,z+h/2,d)])
def lancet_outline(u,w,bottom,top,n=18):
 # Gothic pointed silhouette with converging two curves.
 send=top-w*.58;left=[(u-w/2+((i/n)**1.45)*w/2,send+(i/n)*(top-send)) for i in range(n+1)];right=[(u+w/2-((i/n)**1.45)*w/2,send+(i/n)*(top-send)) for i in range(n+1)];return [(u-w/2,bottom)]+left+right[-2::-1]+[(u+w/2,bottom)]
def lancet(m,p,u,w,b,top,d):face(m,[p(x,y,d) for x,y in lancet_outline(u,w,b,top)])
def outline_rib(m,p,u,w,b,top,d,r):tube(m,[p(x,z,d) for x,z in lancet_outline(u,w,b,top)[1:-1]],r,6)

def window(c,t,n):
 p=wall_plane(c,t,n)
 # Broad former loggia arch, three high stained glass lancets above solid lower wall.
 arc=[p(3.44*cos(pi*i/36),5.25+3.0*sin(pi*i/36),.045)for i in range(37)]
 tube('stoneLight',arc,.15,8);tube('ribRose',[p(3.25*cos(pi*i/36),5.25+2.82*sin(pi*i/36),.088)for i in range(37)],.053,6)
 for u in (-3.44,3.44):tube('stoneLight',[p(u,.84,.07),p(u,5.25,.07)],.12,8)
 # Brown stone lower infill matches the sanctuary photographs; the old arch reads as architecture.
 rect_panel('wallShade',p,0,2.65,6.34,3.56,.027)
 rect_panel('stoneLight',p,0,4.39,6.38,.12,.07)
 for u in (-1.87,0,1.87):
  top=7.18 if abs(u)<.1 else 6.63
  lancet('glassLead',p,u,1.52,4.49,top,.074)
  lancet('glassBlue',p,u,1.32,4.61,top-.12,.082)
  # Lead subdivisions and jewel-toned small diamonds, modelled as flat colored geometry.
  for row in range(3):
   zz=4.92+row*.49
   if zz+.22>top-.35:continue
   for off in (-.31,.31):
    cc=u+off;mat=('glassRuby','glassGold','glassCyan')[(row+(0 if off<0 else 1)+int(abs(u)))%3]
    face(mat,[p(cc,zz+.20,.095),p(cc+.24,zz,.095),p(cc,zz-.20,.095),p(cc-.24,zz,.095)])
  tube('glassLead',[p(u,4.55,.105),p(u,top-.03,.105)],.024,6)
  for zz in [5.04,5.51,5.99]:
   if zz<top-.45:tube('glassLead',[p(u-.63,zz,.108),p(u+.63,zz,.108)],.023,6)
  outline_rib('stoneLight',p,u,1.49,4.5,top,.12,.07)
  for k in (-1,1):tube('stoneLight',[p(u+k*.73,4.5,.11),p(u+k*.73,top-.88,.11)],.044,6)
 for u in (-.94,.94):tube('stoneLight',[p(u,4.48,.12),p(u,6.9,.12)],.09,8)
 # Circular tracery oculus above central lancet.
 disk('glassLead',p,0,7.50,.54,.079);disk('glassBlue',p,0,7.50,.43,.089)
 for j in range(6):
  a=tau*j/6;disk(('glassGold','glassRuby')[j%2],p,.24*cos(a),7.50+.24*sin(a),.105,.106,10)
 tube('stoneLight',[p(.54*cos(tau*i/24),7.50+.54*sin(tau*i/24),.13)for i in range(25)],.06,7)
for x in (5,15,25):
 window((x,-10),(1,0),(0,1));window((x,10),(-1,0),(0,-1))
for y in (-5,5):window((30,y),(0,1),(-1,0))

# West entry and exit each have a recognisable timber Gothic portal. Transparent vestibules
# are suggested by slender frames; nothing projects through the walkable door threshold.
for y in (-5,5):
 p=wall_plane((0,y),(0,1),(1,0));lancet('stoneDark',p,0,3.25,.05,5.6,.10);lancet('door',p,0,2.45,.12,4.65,.13)
 for u in (-1.36,1.36):tube('stoneLight',[p(u,.10,.16),p(u,4.55,.16)],.10,8)
 outline_rib('stoneLight',p,0,3.1,.08,5.57,.16,.12)
 for u in (-.62,.62):
  for z in (1.25,2.75):
   rect_panel('woodLight',p,u,z,.95,1.14,.155);rect_panel('door',p,u,z,.78,.96,.165)
 tube('bronze',[p(0,.18,.20),p(0,3.6,.20)],.025,6)
 for u in (-.16,.16):disk('bronze',p,u,1.12,.11,.23)
 # Open-frame inner vestibule, not a solid additional room.
 for yy in (-1.44,1.44):box('bronze',.55,y+yy,1.65,.07,.07,3.30)
 box('bronze',.55,y,3.30,.09,2.90,.10)

# Low-relief, geometric representations of painted saint panels on piers, with halos.
def painted_saint(p,u,z,w,h,depth=.10,mat='frescoBlue'):
 lancet('frescoClay',p,u,w,z,z+h,depth)
 lancet('frescoCream',p,u,w*.84,z+.045,z+h*.96,depth+.012)
 disk('gold',p,u,z+h*.72,w*.21,depth+.025,16)
 disk('frescoSkin',p,u,z+h*.72,w*.119,depth+.037,13)
 face(mat,[p(u-w*.26,z+h*.12,depth+.033),p(u+w*.26,z+h*.12,depth+.033),p(u+w*.18,z+h*.55,depth+.033),p(u+w*.10,z+h*.60,depth+.033),p(u-w*.10,z+h*.60,depth+.033),p(u-w*.18,z+h*.55,depth+.033)])
 tube('ribGold',[p(u-w*.32,z+h*.1,depth+.047),p(u-w*.32,z+h*.64,depth+.047)],.015,5)

# Muted decorative saint panels around the east sanctuary and on the long walls.
for y in (-5,5):
 p=wall_plane((30,y),(0,1),(-1,0))
 for u,k in [(-2.05,'frescoBlue'),(2.05,'frescoOlive')]:
  painted_saint(p,u,1.03,1.45,3.28,.061,k)
  for v in (-.79,.79):tube('ribGold',[p(u+v,1.03,.094),p(u+v,4.31,.094)],.027,6)
for x in (5,15,25):
 for y,n,t in [(-10,(0,1),(1,0)),(10,(0,-1),(-1,0))]:
  p=wall_plane((x,y),t,n)
  for u,k in [(-2.25,'frescoOlive'),(2.25,'frescoClay')]:painted_saint(p,u,1.06,1.10,2.95,.058,k)

def pier(x,y,full=True):
 w=1.23 if full else 1.38
 for z0,z1,b,m in [(0,.22,w+.42,'base'),(.22,.35,w+.32,'stoneLight'),(.35,.88,w+.15,'base'),(.88,.99,w+.27,'stoneLight'),(.99,5.62,w,'stone'),(5.62,5.77,w+.20,'stoneLight'),(5.77,6.03,w+.36,'stoneDark'),(6.03,6.15,w+.48,'rib')]:chamfer(m,x,y,z0,z1,b,.22)
 # Attached shafts on diagonals read as medieval Gothic clusters.
 for dx,dy in [(-.43,-.43),(-.43,.43),(.43,-.43),(.43,.43)]:cylinder('stoneLight',x+dx,y+dy,1.03,5.70,.115,.10,8)
 for i,(off,t,n) in enumerate([((w/2,0),(0,1),(1,0)),((-w/2,0),(0,-1),(-1,0)),((0,w/2),(-1,0),(0,1)),((0,-w/2),(1,0),(0,-1))]):
  p=wall_plane((x+off[0],y+off[1]),t,n);painted_saint(p,0,1.54,.67,2.65,.022,('frescoBlue','frescoClay','frescoOlive')[i%3]);disk('frescoCream',p,0,4.79,.34,.026);disk('ribGold',p,0,4.79,.17,.036)
 if full:obstacle(x,y,.86)
for x in (10,20):pier(x,0)
for x in (0,10,20,30):
 for y in (-10,10):pier(x,y,False)
for x in (0,30):pier(x,0,False)
# Boundary piers extend slightly into room and are covered by player collision.
for x in (10,20):
 for y in (-9.72,9.72):obstacle(x,y,.77)
for x in (.25,29.75):obstacle(x,0,.84)

# Six 10x10 m cross-ribbed vaults. The documented cycle covers biblical history; the
# colored web motifs below are symbolic original geometric decoration, not copied paintings.
spring=6.08;apex=11.50;rise=apex-spring

def vh(u,v):return spring+rise*sqrt(max(0,1-min(abs(2*u-1),abs(2*v-1))**2))

def vault(x0,y0,bay):
 def P(u,v,d=.0):return (x0+10*u,y0+10*v,vh(u,v)-d)
 N=30
 for j in range(N):
  for i in range(N):
   u=(i+.5)/N;v=(j+.5)/N
   m='vaultBlue' if bay%2 else 'vaultBlue2'
   q=[P(i/N,j/N),P((i+1)/N,j/N),P((i+1)/N,(j+1)/N),P(i/N,(j+1)/N)]
   # Split exactly along the geometric groin crease; no triangle crosses the fold.
   if i+j==N-1:
    face(m,[q[0],q[3],q[1]]);face(m,[q[1],q[3],q[2]])
   else:
    face(m,[q[0],q[2],q[1]]);face(m,[q[0],q[3],q[2]])
 # Curved decorative ribs below each web avoid any overlay coplanarity.
 # Broad rib, rose-colored inlay and ivory center; all occupy separate elevations.
 for idx,fn in enumerate([lambda t:(t,t),lambda t:(t,1-t)]):
  path=[P(*fn(i/36),.105)for i in range(37)];tube('rib',path,.145,8)
  tube('ribRose',[P(*fn(i/36),.227)for i in range(37)],.064,6);tube('ribGold',[P(*fn(i/36),.282)for i in range(37)],.026,5)
 # Transverse ribs are added once at shared boundaries, avoiding overlapping geometry.
 for guard,fn in [(x0==0,lambda t:(0,t)),(True,lambda t:(1,t)),(y0==-10,lambda t:(t,0)),(True,lambda t:(t,1))]:
  if not guard:continue
  tube('rib',[P(*fn(i/36),.105)for i in range(37)],.19,8)
  tube('ribRose',[P(*fn(i/36),.255)for i in range(37)],.052,6)
 # Four fresco-style ochre medallions, abstract saints and small stars in each vault.
 for su,sv in [( .50,.22),(.22,.50),(.50,.78),(.78,.50)]:
  def painted_disk(m,u,v,r,d):
   for k in range(16):face(m,[P(u,v,d),P(u+r*cos(tau*(k+1)/16),v+r*sin(tau*(k+1)/16),d),P(u+r*cos(tau*k/16),v+r*sin(tau*k/16),d)])
  painted_disk('frescoCream',su,sv,.066,.035);painted_disk('ribGold',su,sv+.013,.030,.048);painted_disk('frescoSkin',su,sv+.015,.018,.060)
  face(('frescoClay','frescoOlive','frescoBlue')[bay%3],[P(su-.027,sv-.037,.052),P(su+.027,sv-.037,.052),P(su+.016,sv+.002,.052),P(su-.016,sv+.002,.052)])
  for du,dv in [(.105,0),(-.105,0),(0,.108),(0,-.108)]:
   u,v=su+du,sv+dv
   if not(.07<u<.93 and .07<v<.93) or min(abs(u-v),abs(u+v-1))<.10:continue
   pts=[]
   for i in range(8):
    r=.013 if i%2==0 else .005;pts.append(P(u+r*cos(tau*i/8),v+r*sin(tau*i/8),.042))
   face('ribGold',pts)
 ellipsoid('ribGold',P(.5,.5,.28),.22,.22,.085,12,5)
for i,x in enumerate((0,10,20)):
 for j,y in enumerate((-10,0)):vault(x,y,i*2+j)

# The documented grain chute at the north-side west/middle pier division.
# Dark mouth, aged timber lip and stone surround at approximately reachable height.
box('stoneDark',10,9.18,1.04,.76,.11,.78);box('dark',10,9.105,1.06,.52,.035,.47);box('wood',10,9.06,.77,.63,.17,.11)

# Orcagna's great free-standing marble tabernacle, southeast bay. Approximate 10.42 m
# high, balustrade ~6.1 m wide, based on documented overall dimensions and official plan.
TX,TY=24.9,-5.0
# Layered base with inset mosaic blocks, quatrefoil/relief-like motifs.
for z0,z1,w,m in [(0,.13,4.78,'marbleShade'),(.13,.26,4.64,'marble'),(.26,.39,4.45,'inlay'),(.39,1.46,4.26,'marble'),(1.46,1.63,4.47,'marbleShade'),(1.63,1.78,4.64,'marble')]:box(m,TX,TY,(z0+z1)/2,w,w,z1-z0)
for side in range(4):
 a=side*pi/2;nx,ny=cos(a),sin(a);tx,ty=-ny,nx
 p=wall_plane((TX+nx*2.133,TY+ny*2.133),(tx,ty),(nx,ny))
 for u in (-1.56,-.52,.52,1.56):
  rect_panel('inlay',p,u,.93,.90,.84,.019);rect_panel('marbleShade',p,u,.93,.76,.71,.035)
  # Approximate small sculptural reliefs in marble, not direct replicas of panels.
  disk('marble',p,u,.93,.30,.05,6);disk('inlayBlue',p,u,.93,.24,.065,6)
  for o in (0,.15,-.15):disk('marble',p,u+o,.96,.058,.084,9)
  face('marble',[p(u-.16,.77,.084),p(u+.16,.77,.084),p(u+.12,1.01,.084),p(u-.12,1.01,.084)])
 for j in range(10):rect_panel('ribGold',p,-1.97+j*.438,1.54,.19,.065,.047)
# Four decorated piers with spiral-like small marble shafts and mosaic stripes.
for dx in (-1.83,1.83):
 for dy in (-1.83,1.83):
  x,y=TX+dx,TY+dy
  chamfer('marbleShade',x,y,1.77,1.94,.62,.12);chamfer('marble',x,y,1.94,5.15,.45,.07)
  for a in (0,pi/2,pi,3*pi/2):
   xx=x+.20*cos(a);yy=y+.20*sin(a);cylinder('marble',xx,yy,2.0,5.10,.08,.073,9)
   pts=[(xx+.076*cos(tau*i/16),yy+.076*sin(tau*i/16),2.02+3.02*i/88)for i in range(89)];tube('inlayBlue',pts,.018,5)
  for z,w,m in [(5.11,.62,'marble'),(5.24,.72,'marbleShade'),(5.39,.84,'marble')]:chamfer(m,x,y,z-.055,z+.055,w,.10)
# Open round arches springing from the four corner piers. Gables carry carved decoration.
for side in range(4):
 a=side*pi/2;nx,ny=cos(a),sin(a);tx,ty=-ny,nx;p=wall_plane((TX+nx*1.84,TY+ny*1.84),(tx,ty),(nx,ny))
 path=[p(1.83*cos(pi*i/24),5.28+1.65*sin(pi*i/24),.0) for i in range(25)];tube('marble',path,.20,9);tube('inlay', [p(1.73*cos(pi*i/24),5.28+1.54*sin(pi*i/24),.17)for i in range(25)],.055,7)
 tri=[p(-1.97,6.37,.015),p(1.97,6.37,.015),p(0,8.02,.015)]
 # Fill only above the arch apex; preserve actual open view beneath canopy.
 for j in range(20):
  u0=-1.97+3.94*j/20;u1=-1.97+3.94*(j+1)/20
  def high(u):return 8.02-1.65*abs(u)/1.97
  def low(u):return max(6.37,5.28+1.68*sqrt(max(0,1-(u/1.83)**2)))
  if high(u0)>low(u0) and high(u1)>low(u1):face('marble',[p(u0,low(u0),.025),p(u1,low(u1),.025),p(u1,high(u1),.025),p(u0,high(u0),.025)])
 tube('marble',[p(-2.02,6.37,.14),p(0,8.06,.14),p(2.02,6.37,.14)],.105,7)
 tube('inlayBlue',[p(-1.78,6.51,.23),p(0,7.90,.23),p(1.78,6.51,.23)],.031,6)
 for u in (-1.18,-.59,0,.59,1.18):
  zz=7.12-.65*abs(u)
  disk('inlay',p,u,zz,.107,.155,10);disk('ribGold',p,u,zz,.057,.175,9)
 for u in (-1.86,1.86):
  for j in range(6):disk('ribGold',p,u,6.0+j*.19,.046,.19,7)
# Enshrined gold-ground icon, facing west: independent geometric Madonna-and-Child suggestion.
# Its proportions/pigments deliberately reference the documented lapis and gold, not the painting pixels.
p=wall_plane((TX+.60,TY),(0,1),(-1,0));rect_panel('inlay',p,0,3.57,2.47,2.94,.035)
rect_panel('gold',p,0,3.57,2.26,2.69,.053);lancet('ribGold',p,0,1.84,2.36,4.76,.071)
disk('gold',p,-.10,4.14,.43,.102);disk('frescoSkin',p,-.10,4.14,.24,.122)
face('blue',[p(-.78,2.53,.11),p(.68,2.53,.11),p(.46,3.76,.11),p(-.08,3.95,.11),p(-.54,3.64,.11)])
disk('gold',p,.42,3.76,.27,.136);disk('frescoSkin',p,.42,3.76,.16,.15)
face('ivory',[p(.21,3.08,.14),p(.67,3.08,.14),p(.57,3.58,.14),p(.39,3.65,.14),p(.25,3.50,.14)])
for u in (-.90,.90):
 for j in range(5):disk('marble',p,u,2.62+j*.41,.095,.118,9)
# Low-relief hands, facial marks, draped folds and throne decoration in gold ground.
for uu,zz,rr in [(-.10,4.14,.24),(.42,3.76,.16)]:
 for dx in (-rr*.33,rr*.33):disk('dark',p,uu+dx,zz+.035,rr*.055,.174,8)
 face('frescoClay',[p(uu,zz+.012,.174),p(uu-rr*.07,zz-rr*.16,.174),p(uu+rr*.04,zz-rr*.16,.174)])
 tube('frescoClay',[p(uu-rr*.18,zz-rr*.34,.175),p(uu+rr*.13,zz-rr*.35,.175)],.011,5)
for u,z in [(.12,3.25),(.54,3.18)]:disk('frescoSkin',p,u,z,.075,.172,12)
for offs in (-.35,-.13,.13,.35):tube('ribGold',[p(offs,2.64,.151),p(offs*.74,3.11,.151),p(offs*.65,3.55,.151)],.017,5)
for u in (-1.04,1.04):
 for z in [2.48+j*.17 for j in range(13)]:rect_panel('inlayRed',p,u,z,.07,.07,.094)
# Marble-backed structure facing east with relief-like silhouettes.
q=wall_plane((TX+.67,TY),(0,-1),(1,0));rect_panel('marbleShade',q,0,3.72,2.64,3.02,.042);rect_panel('marble',q,0,3.72,2.48,2.86,.067)
for u in (-.78,-.39,0,.39,.78):disk('marbleShade',q,u,3.62,.13,.086,9);rect_panel('marbleShade',q,u,3.32,.24,.52,.084)
# Four ornamental corner pinnacles and central tall canopy/spire under the crossing.
for dx in (-1.84,1.84):
 for dy in (-1.84,1.84):
  x,y=TX+dx,TY+dy;cylinder('marble',x,y,6.20,7.36,.20,.17,8);cylinder('marbleShade',x,y,7.33,7.51,.27,.21,8);cylinder('marble',x,y,7.51,8.64,.24,.025,8);ellipsoid('ribGold',(x,y,8.67),.075,.075,.09,8,5)
# Octagonal stepped canopy visible above gables.
cylinder('marbleShade',TX,TY,6.85,7.12,2.14,1.86,8,pi/8);cylinder('marble',TX,TY,7.12,8.50,1.88,.24,8,pi/8)
for j in range(8):
 a=tau*j/8+pi/8;tube('inlayBlue',[(TX+1.9*cos(a),TY+1.9*sin(a),7.15),(TX+.32*cos(a),TY+.32*sin(a),8.49)],.047,6)
cylinder('marble',TX,TY,8.46,9.18,.33,.27,8);cylinder('marbleShade',TX,TY,9.18,9.37,.43,.34,8);cylinder('marble',TX,TY,9.37,10.24,.40,.035,8);ellipsoid('gold',(TX,TY,10.28),.08,.08,.105,9,5)
# Bronze balustrade around shrine. Gate model is not a playable opening.
for offset in (-3.05,3.05):
 box('marbleShade',TX,TY+offset,.16,6.10,.21,.32);box('marble',TX+offset,TY,.16,.21,6.10,.32)
 box('bronze',TX,TY+offset,1.32,6.1,.09,.13);box('bronze',TX+offset,TY,1.32,.09,6.1,.13)
 for i in range(20):
  u=-2.93+i*5.86/19
  cylinder('bronze',TX+u,TY+offset,.32,1.25,.034,.034,7);cylinder('bronze',TX+offset,TY+u,.32,1.25,.034,.034,7)
  if i%2==0:
   tube('bronze',[(TX+u+.11*cos(tau*k/12),TY+offset,.83+.12*sin(tau*k/12))for k in range(13)],.018,6)
   tube('bronze',[(TX+offset,TY+u+.11*cos(tau*k/12),.83+.12*sin(tau*k/12))for k in range(13)],.018,6)
 for i in range(13):
  u=-3.04+i*6.08/12;obstacle(TX+u,TY+offset,.26);obstacle(TX+offset,TY+u,.26)
obstacle(TX,TY,2.98)

# Saint Anne altar in opposite, northeast bay, an original stylised three-generation
# marble silhouette based on the documented subject—not a copy of the sculpture.
AX,AY=25.5,5.0
for z0,z1,w,d,m in [(0,.17,3.30,4.0,'marbleShade'),(.17,.32,3.0,3.75,'marble'),(.32,.45,2.63,3.35,'marbleShade'),(.45,1.44,1.55,2.58,'marble'),(1.44,1.61,1.78,2.90,'marbleShade'),(1.61,1.77,1.95,3.10,'marble')]:box(m,AX,AY,(z0+z1)/2,w,d,z1-z0)
# Catalogue measures white marble group 2.15m high, 1.20m wide, .73m deep.
# Both women are seated and the infant sits forward in their embrace; detailed rounded
# folds and limbs give a readable original silhouette, not a statue scan.
Z=1.77
box('marbleShade',AX,AY,Z+.14,.72,1.18,.28)
box('marble',AX+.13,AY,Z+.38,.43,1.15,.43)
def robe(m,x,y,z,profiles,n=26):
 rings=[]
 for i,(ox,oy,h,rx,ry) in enumerate(profiles):
  r=[]
  for k in range(n):
   a=tau*k/n;f=1+.065*sin(7*a+i*.83)+.038*cos(11*a+i*.33)
   r.append((x+ox+rx*f*cos(a),y+oy+ry*f*sin(a),z+h))
  rings.append(r)
 for a,b in zip(rings,rings[1:]):
  for i in range(n):face(m,[a[i],a[(i+1)%n],b[(i+1)%n],b[i]])
 face(m,rings[0][::-1]);face(m,rings[-1])
for i,y in enumerate((AY+.255,AY-.255)):
 # Bent knees protrude west and folds tumble down over the seated legs.
 robe('marble',AX,y,Z,[(.02,0,.28,.30,.265),(-.05,0,.40,.29,.26),(-.07,0,.57,.26,.25),(-.12,.015,.73,.23,.27),(.045,0,.97,.22,.23),(.11,0,1.19,.17,.17)])
 robe('marble',AX+.105,y,Z,[(0,0,1.12,.16,.17),(0,0,1.34,.17,.20),(0,0,1.57,.15,.22),(.015,0,1.68,.11,.13)],20)
 # Neck, lifelike head volume, raised nose/chin, hood/curls and shoulders.
 ellipsoid('marble',(AX+.12,y,Z+1.70),.10,.085,.14,14,9)
 ellipsoid('marble',(AX+.10,y+(i-.5)*.022,Z+1.88),.12,.115,.178,18,12)
 ellipsoid('marble',(AX-.007,y+(i-.5)*.022,Z+1.89),.032,.035,.050,10,6)
 ellipsoid('marble',(AX+.004,y+(i-.5)*.022,Z+1.803),.037,.055,.034,12,7)
 for yy in (y-.052,y+.052):ellipsoid('marbleShade',(AX-.008,yy,Z+1.928),.009,.027,.012,10,6)
 if i==0:
  for j in range(11):
   a=tau*j/11;ellipsoid('marble',(AX+.105+.103*cos(a),y+.104*sin(a),Z+1.994+.025*sin(a)),.043,.044,.047,10,7)
 else:
  robe('marbleShade',AX+.13,y,Z,[(.04,0,1.57,.10,.15),(.04,0,1.83,.13,.15),(.0,0,2.01,.112,.115),(.0,0,2.057,.075,.078)],18)
  for side in (-1,1):tube('marble',[(AX+.02,y+side*.095,Z+2.01),(AX+.006,y+side*.143,Z+1.82),(AX+.02,y+side*.17,Z+1.63)],.032,9)
 # Rounded, posed arms; one hand supports the child, one holds an open book.
 for sign in (-1,1):
  yy=y+sign*.188;way=[(AX+.12,yy,Z+1.56),(AX+.01,yy+sign*.025,Z+1.32),(AX-.22,yy-sign*.08,Z+1.21)]
  tube('marble',way,.071,12);ellipsoid('marble',(AX-.235,yy-sign*.08,Z+1.22),.07,.054,.06,12,8)
 for yy in (y-.105,y+.105):ellipsoid('marble',(AX-.24,yy,Z+.35),.12,.085,.06,12,7)
# Infant in front of the two women, with articulated limbs and curled hair.
CC=(AX-.19,AY-.015,Z+1.29);ellipsoid('marble',CC,.116,.102,.21,14,10);ellipsoid('marble',(AX-.205,AY-.025,Z+1.575),.105,.103,.131,16,10)
ellipsoid('marble',(AX-.302,AY-.025,Z+1.575),.024,.032,.035,10,6)
for sy in (-1,1):
 tube('marble',[(AX-.18,AY+sy*.075,Z+1.40),(AX-.24,AY+sy*.15,Z+1.29),(AX-.29,AY+sy*.14,Z+1.45)],.040,10)
 tube('marble',[(AX-.20,AY+sy*.055,Z+1.12),(AX-.30,AY+sy*.08,Z+1.02),(AX-.26,AY+sy*.10,Z+.91)],.047,10)
 ellipsoid('marble',(AX-.30,AY+sy*.10,Z+.90),.060,.032,.033,10,7)
for j in range(8):
 a=tau*j/8;ellipsoid('marble',(AX-.2+.080*cos(a),AY-.025+.078*sin(a),Z+1.66),.031,.031,.036,9,6)
# Open book held by the northern figure; two shallow leaves meet at the spine.
y=AY+.43
face('marbleShade',[(AX-.32,y-.12,Z+1.25),(AX-.27,y,Z+1.28),(AX-.30,y,Z+1.53),(AX-.36,y-.15,Z+1.49)])
face('marble',[(AX-.27,y,Z+1.28),(AX-.30,y+.12,Z+1.25),(AX-.33,y+.15,Z+1.49),(AX-.30,y,Z+1.53)])
# Decorative altar front and white cloth, with painted marble inlay suggested in geometry.
p=wall_plane((AX-.78,AY),(0,1),(-1,0));rect_panel('marbleShade',p,0,.92,2.28,.70,.04);rect_panel('inlayRed',p,0,.92,2.08,.53,.055);disk('marble',p,0,.92,.22,.075,16)
for yy in (-.83,.83):rect_panel('ribGold',p,yy,.92,.23,.46,.071)
box('ivory',AX-.98,AY,1.64,.025,2.90,.22)
for i in range(15):
 y=AY-1.35+i*.193;ellipsoid('ivory',(AX-.995,y,1.53),.020,.09,.045,8,5)
for yy in (AY-1.02,AY+1.02):cylinder('bronze',AX-.22,yy,1.77,2.08,.09,.035,9);cylinder('ivory',AX-.22,yy,2.08,2.34,.037,.035,10)
for yy in (AY-.90,AY,AY+.90):obstacle(AX,yy,1.36)
# Wood benches in the first and central bays, leaving broad paths either side.
for x in (6.1,7.8,12.0,13.7,15.4):
 for y in (-5.0,5.0):
  w=2.72;box('wood',x,y,.54,.46,w,.11);box('woodLight',x-.18,y,.90,.12,w,.54);box('wood',x-.20,y,1.19,.18,w+.05,.12)
  for yy in (y-w/2+.19,y+w/2-.19):
   box('wood',x,yy,.29,.47,.17,.56);box('wood',x-.18,yy,.81,.16,.16,.77)
  for yy in [y-1.15,y-.58,y,y+.58,y+1.15]:obstacle(x,yy,.35)
# A few understated side-table votives in the eastern nave, all within non-walkable precinct.
for x,y in [(22.3,-8.6),(27.2,8.75)]:
 box('wood',x,y,.56,.66,1.38,1.12);box('woodLight',x,y,1.14,.78,1.54,.12)
 for i in range(5):cylinder('ivory',x,y-.52+i*.26,1.2,1.45,.035,.033,8)
 for yy in (y-.40,y+.40):obstacle(x,yy,.44)

# Export one mesh per material, no textures. Same local coordinate convention as other interiors.
objects=[]
for name,(vertices,faces) in G.items():
 if not vertices:continue
 mesh=bpy.data.meshes.new('Orsanmichele | '+name);mesh.from_pydata(vertices,[],faces);mesh.update();obj=bpy.data.objects.new('Orsanmichele | '+name,mesh);col.objects.link(obj);mesh.materials.append(M[name]);objects.append(obj)
# Select and export only authored geometry. 24-bit Meshopt precision required for small reliefs.
OUT.mkdir(parents=True,exist_ok=True);WEB.mkdir(parents=True,exist_ok=True)
blend=OUT/'florence-orsanmichele-interior.blend';glb=WEB/'florence-orsanmichele-interior.glb'
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_apply=True,export_draco_mesh_compression_enable=False,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
source0=SOURCES[0]['url'];source1=SOURCES[1]['url'];source2=SOURCES[2]['url']
config={'id':'orsanmichele','name':'聖米迦勒教堂（Orsanmichele）','model':glb.name,'entrance':{'x':-39.3,'z':-64.0,'radius':2.4},'spawn':[2.1,5.0],'exit':[1.7,-5.0],'yaw':-pi/2,'floor':[[0,-10],[30,-10],[30,10],[0,10]],'obstacles':OB,'highlights':[
 {'id':'grain-chute','name':'柱中的卸糧孔','x':8.8,'z':-8.0,'radius':2.4,'story':'這裡原是佛羅倫斯的穀物市場。共和國把穀物儲存在樓上，再透過柱內滑槽卸到地面層。教堂化之後仍保留卸糧孔，見證為城市儲備糧食、避免饑荒的原本用途。請比較北側柱腳的小開口與旁邊的宗教裝飾。','source':source0},
 {'id':'vault-paintings','name':'六個交叉拱頂與公會壁畫','x':15.0,'z':0,'radius':3.1,'story':'市場拱廊在十四世紀後期被封閉成為教堂，約1389至1400年間的拱頂壁畫描繪聖經歷史中的人物；柱上的聖人則是各行業公會的守護者。抬頭看六個交叉肋拱與藍金色裝飾，本模型以抽象幾何示意而非複製壁畫。','source':source2},
 {'id':'orcagna-tabernacle','name':'奧卡尼亞的聖母龕','x':20.6,'z':5.0,'radius':2.5,'story':'這座大理石哥德式聖龕由安德烈亞・迪喬內（Orcagna）完成於1359年前後，包圍貝爾納多・達迪約1347年創作的聖母子畫。四柱、鑲嵌石材、雕刻與欄杆使它像教堂中的小教堂；背面另有聖母安眠與升天浮雕，並留有藝術家自畫像。此處的藍金畫面與雕刻是原創幾何近似。','source':source0},
 {'id':'santanna','name':'聖安妮祭壇','x':21.9,'z':-5.0,'radius':2.5,'story':'北側祭壇奉獻給聖安妮。1343年7月26日聖安妮瞻禮那天，佛羅倫斯市民推翻雅典公爵的統治，聖安妮因此也成為城邦重獲自由的象徵。弗朗切斯科・達・桑加洛約1526年完成的聖安妮、聖母與聖嬰白色大理石群像高約2.15公尺；這裡依比例作原創幾何近似。','source':SOURCES[7]['url']}
 ],'sources':SOURCES,'accuracyNote':NOTE}
(CONTENT/'orsanmichele-interior.json').write_text(json.dumps(config,separators=(',',':'),ensure_ascii=False),encoding='utf8')
tris=sum(sum(max(0,len(p.vertices)-2)for p in o.data.polygons)for o in objects);manifest={'model':glb.name,'bytes':glb.stat().st_size,'triangles':tris,'materials':len(objects),'obstacles':len(OB),'meshoptPositionPrecisionBits':24,'accuracy':NOTE,'sources':SOURCES}
(OUT/'orsanmichele-interior-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8');print('ORSANMICHELE_INTERIOR',json.dumps({k:v for k,v in manifest.items()if k not in ('accuracy','sources')}))
