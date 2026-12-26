"""Geometric, walkable interior study of Santa Maria del Fiore.
Derived from municipal cathedral footprint, official dimension anchors and
historical plan. Column positions, vault profiles and paving are approximations.
The actual fresco artwork is represented by an attributed ceiling projection,
not a copy of the university's LiDAR scan.
"""
from pathlib import Path
from collections import defaultdict
from math import sin, cos, pi, hypot, sqrt, atan2
import json
import sys
import bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24 # preserve centimetre-level facade separation in city coordinates
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/blender';WEB=ROOT/'public/models'
DATA=json.loads((ROOT/'src/content/florence.json').read_text())
cat=next(b for b in DATA['buildings'] if b['id']=='csEdiId_397')
# Same physical east-west orientation; local entrance at x=0, central nave y=0.
origin=(19.2,342.5);raw=cat['polygons'][0][0]
r=[(x-origin[0],y-origin[1]) for x,y in raw]
if r[0]==r[-1]:r.pop()
# Inset rough outline to interior face. Narrow features are decorative: this is
# an approximate interior wall line, not millimetric masonry survey.
center=(78,0)
# Keep the verified authored interior boundary stable if the outdoor map is
# later refined. Rebuilding furniture must not silently change cathedral art.
stored=ROOT/'src/content/duomo-interior.json'
ring=[tuple(p) for p in json.loads(stored.read_text(encoding='utf8'))['floor']] if stored.exists() else [(center[0]+(x-center[0])*.96,center[1]+(y-center[1])*.94) for x,y in r]
def area(poly):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))*.5
if area(ring)<0:ring.reverse()
def inside(x,y):
 c=False
 for a,b in zip(ring,ring[1:]+ring[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:c=not c
 return c
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC'
REFERENCES={
 'cathedral':'https://duomo.firenze.it/en/discover/cathedral/',
 'dome':'https://duomo.firenze.it/en/discover/dome',
 'clock':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/ingresso-storico/9065/paolo-uccello-affresco-quadrante-di-orologio-monumentale-tra-teste-di-carattere-1443',
 'pavement':'https://duomo.firenze.it/en/discover/cathedral/9425/pavimento-marmoreo',
 'choir':'https://duomo.firenze.it/en/opera-magazine/post/11098/the-marble-choir-of-the-florence-cathedral',
 'naveE':'https://commons.wikimedia.org/wiki/File:Firenze_Cattedrale_di_Santa_Maria_del_Fiore_Interno_Navata_Est_1.jpg',
 'naveW':'https://commons.wikimedia.org/wiki/File:Firenze_Cattedrale_di_Santa_Maria_del_Fiore_Interno_Navata_Ovest_3.jpg',
 'plan':'https://commons.wikimedia.org/wiki/File:LaspeyresFlorencePlan.jpg',
}
scene['reference']='Opera del Duomo official dimensions and artwork documentation; Zairon 2023 nave photographs (visual reference only); historical plan Paul Laspeyres (public domain).'
scene['reference_urls']=json.dumps(REFERENCES)
scene['accuracy']='Reference-based geometric study, not a surveyed replica. Floor motifs, window patterns, sculpted reliefs and furnishings are approximate, no photographic architectural skins.'
col=bpy.data.collections.new('Santa Maria del Fiore | interior model');scene.collection.children.link(col)
def lin(s):
 c=int(s,16)/255
 return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def mat(n,c):
 m=bpy.data.materials.new(n);m.use_nodes=True;m.diffuse_color=tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,)
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.8
 m.use_backface_culling=False
 return m
mats={n:mat(n,c) for n,c in {
 'Limestone':'cec6b8','Pale stone':'cfc2ab','Pietra serena':'6b6255','Dark green marble':'303a35','Pink marble':'a06e62',
 'Floor marble':'bdb3a3','White marble':'d3cab9','Porphyry':'8b4c37','Black marble':'30302c','Gold':'a9823d','Wood':'433323','Shadow':'3c352f',
 'Pier stone':'887665','Pier accent':'a28b73','Pier dark':'635446','Plinth stone':'9f8a72','Masonry joint':'776b5c','Bronze':'5e543b',
 'Glass blue':'3e69a4','Glass amber':'dca64b','Glass red':'b8493f','Glass green':'54796a','Glass ivory':'d1d9cb','Glass lead':'413d3b','Vault':'d9d2c3',
 'Clock blue':'29374d','Clock ivory':'d3c5ab','Clock red':'8b5445','Relief stone':'b6a78e','Marble breccia':'786b5e','Mosaic gold':'b48b46'
}.items()}
for n in ('Glass blue','Glass amber','Glass red','Glass green','Glass ivory'):
 p=mats[n].node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=mats[n].diffuse_color;p.inputs['Emission Strength'].default_value=.85
for n in ('Floor marble','White marble','Porphyry','Pink marble','Black marble','Dark green marble'):
 p=mats[n].node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.49
groups=defaultdict(lambda:[[],[]])
def face(m,v):
 if len(v)<3:return
 p,f=groups[m];n=len(p);p.extend(v);f.append(tuple(range(n,len(p))))
def box(m,x,y,z,dx,dy,dz):
 x0,x1=x-dx/2,x+dx/2;y0,y1=y-dy/2,y+dy/2;z0,z1=z-dz/2,z+dz/2
 v=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[v[i] for i in f])
def cylinder(m,x,y,z0,z1,r0,r1,n=12):
 for k in range(n):
  a=k*2*pi/n;b=(k+1)*2*pi/n
  face(m,[(x+r0*cos(a),y+r0*sin(a),z0),(x+r0*cos(b),y+r0*sin(b),z0),(x+r1*cos(b),y+r1*sin(b),z1),(x+r1*cos(a),y+r1*sin(a),z1)])
 face(m,[(x+r1*cos(k*2*pi/n),y+r1*sin(k*2*pi/n),z1) for k in range(n)])
def tube(m,a,b,r=.12,n=6):
 a=Vector(a);b=Vector(b);d=b-a
 if d.length<1e-5:return
 q=d.to_track_quat('Z','Y')
 for k in range(n):
  t=k*2*pi/n;u=(k+1)*2*pi/n
  x=q@Vector((r*cos(t),r*sin(t),0));y=q@Vector((r*cos(u),r*sin(u),0))
  face(m,[tuple(a+x),tuple(a+y),tuple(b+y),tuple(b+x)])
def disk(m,x,y,z,r,n=24):
 face(m,[(x+r*cos(k*2*pi/n),y+r*sin(k*2*pi/n),z) for k in range(n)])
def solid_floor(ring,z):
 for tri in tessellate_polygon([[Vector((x,y,z)) for x,y in ring]]):
  face('Floor marble',[(ring[v][0],ring[v][1],z) if isinstance(v,int) else tuple(v) for v in tri])
# The pavement is a single substrate with disjoint planar inlays; raising the
# substrate beneath the decoration prevents distant grazing-angle z-fighting.
solid_floor(ring,-.025)
FLOOR_Z=.005
def floorpoly(m,points,z=FLOOR_Z):face(m,[(x,y,z) for x,y in points])
def floorrect(m,x0,y0,x1,y1):
 if x1>x0 and y1>y0:floorpoly(m,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)])
def frame(m,x0,y0,x1,y1,w):
 floorrect(m,x0,y0,x1,y0+w);floorrect(m,x0,y1-w,x1,y1)
 floorrect(m,x0,y0+w,x0+w,y1-w);floorrect(m,x1-w,y0+w,x1,y1-w)
def annulus(m,x,y,r0,r1,a0=0,a1=2*pi,n=64):
 for i in range(n):
  a=a0+(a1-a0)*i/n;b=a0+(a1-a0)*(i+1)/n
  if r0<1e-5:floorpoly(m,[(x,y),(x+r1*cos(a),y+r1*sin(a)),(x+r1*cos(b),y+r1*sin(b))])
  else:floorpoly(m,[(x+r0*cos(a),y+r0*sin(a)),(x+r1*cos(a),y+r1*sin(a)),(x+r1*cos(b),y+r1*sin(b)),(x+r0*cos(b),y+r0*sin(b))])
def radpanel(x,y,r,n=16,style=0):
 # Concentric Renaissance rosettes: broad black/white/red marble borders,
 # individual radial shaped panels, then a petalled inner star.
 annulus('Black marble',x,y,r*.94,r);annulus('White marble',x,y,r*.87,r*.94)
 annulus('Porphyry',x,y,r*.83,r*.87);annulus('White marble',x,y,r*.79,r*.83)
 for i in range(n):
  a=i*2*pi/n;b=(i+1)*2*pi/n
  annulus('Black marble',x,y,r*.562,r*.788,a,a+.08,3)
  annulus('Pink marble' if (i+style)%2 else 'White marble',x,y,r*.562,r*.788,a+.08,b,6)
  # A diamond in each radial panel, with a real gap around its boundaries.
  # Inner sections use separate angular patches, not overlapping disks.
  t=(a+b)/2;aa=a+.08;bb=b-.035
  motif=[(x+r*.49*cos(t),y+r*.49*sin(t)),(x+r*.42*cos(aa),y+r*.42*sin(aa)),(x+r*.27*cos(t),y+r*.27*sin(t)),(x+r*.42*cos(bb),y+r*.42*sin(bb))]
  cx,cy=sum(v[0] for v in motif)/4,sum(v[1] for v in motif)/4
  inset=[(cx+(a-cx)*.64,cy+(b-cy)*.64) for a,b in motif]
  for k in range(4):floorpoly('Black marble',[motif[k],motif[(k+1)%4],inset[(k+1)%4],inset[k]])
  floorpoly('Dark green marble' if i%3 else 'Porphyry',inset)
 annulus('Black marble',x,y,r*.52,r*.56);annulus('White marble',x,y,r*.49,r*.52)
 annulus('Porphyry',x,y,r*.205,r*.245);annulus('Black marble',x,y,r*.17,r*.205);annulus('White marble',x,y,r*.06,r*.17)
 annulus('Dark green marble',x,y,0,r*.06,n=24)
# Four monumental nave bay medallions and a different western vestibule.
for i,x in enumerate([16.7,36.9,57.0,76.7]):
 x0,x1=x-9.15,x+9.15;y0,y1=-9.12,9.12
 frame('Black marble',x0,y0,x1,y1,.28)
 frame('Porphyry',x0+.38,y0+.38,x1-.38,y1-.38,.31)
 frame('White marble',x0+.79,y0+.79,x1-.79,y1-.79,.20)
 radpanel(x,0,7.62,16 if i%2==0 else 12,i)
 for sx in (-1,1):
  for sy in (-1,1):
   qx=x+sx*7.12;qy=sy*7.12
   floorpoly('Black marble',[(qx-.48,qy),(qx,qy+.55),(qx+.48,qy),(qx,qy-.55)])
# Small rectangular inlay strips fill side aisles and remain clear of piers.
for side in (-1,1):
 for x in range(9,88,3):
  for y in (side*13.5,side*16.5):
   if not all(inside(x+dx,y+dy) for dx,dy in [(-1.38,-1.18),(-1.38,1.18),(1.38,-1.18),(1.38,1.18)]):continue
   frame('Black marble',x-1.38,y-1.18,x+1.38,y+1.18,.13)
   for offset in (-.75,0,.75):
    floorrect('Porphyry' if int(x+offset)%2 else 'Dark green marble',x+offset-.18,y-.8,x+offset+.18,y+.8)
# Radial nave crossing and chapel mosaics. Exact surviving motifs vary; these
# are carefully constructed period-appropriate geometric approximations.
radpanel(107.2,0,13.55,24,1)
# Additional octagonal moulding in the broad pavement surrounding the choir.
for r0,r1,m in ((15.0,15.30,'Black marble'),(15.40,15.62,'Porphyry'),(16.0,16.31,'White marble'),(17.45,17.78,'Black marble'),(18.3,18.75,'Porphyry'),(19.02,19.32,'Dark green marble'),(20.1,20.38,'Black marble')):
 for i in range(8):
  a=pi/8+i*pi/4;b=a+pi/4
  floorpoly(m,[(107.2+r0*cos(a),r0*sin(a)),(107.2+r1*cos(a),r1*sin(a)),(107.2+r1*cos(b),r1*sin(b)),(107.2+r0*cos(b),r0*sin(b))])
for i in range(16):
 a=i*pi/8
 floorpoly('Porphyry' if i%2 else 'Dark green marble',[(107.2+17.05*cos(a),17.05*sin(a)),(107.2+16.75*cos(a-.035),16.75*sin(a-.035)),(107.2+16.5*cos(a),16.5*sin(a)),(107.2+16.75*cos(a+.035),16.75*sin(a+.035))])
for cx,cy in [(106.5,31.5),(106.5,-31.5),(141.0,0)]:
 if all(inside(cx+6*cos(k*pi/6),cy+6*sin(k*pi/6)) for k in range(12)):radpanel(cx,cy,6,12,0)
# Dark edge strips delineate the broad central walk.
for y in (-9.65,9.65):floorrect('Black marble',7.5,y-.13,85.5,y+.13)
# Wall openings and mouldings are geometric, not projected photograph skins.
# The perimeter comes from the municipal cathedral outline. Broad ochre stone
# plinths beneath plain pale plaster preserve the actual restrained interior.
def wall_frame(cx,cy,tx,ty,nx,ny):
 def p(u,z,d=0):return (cx+tx*u+nx*d,cy+ty*u+ny*d,z)
 return p
def nearest_wall(x,y):
 best=1e30;ans=None
 for a,b in zip(ring,ring[1:]+ring[:1]):
  dx,dy=b[0]-a[0],b[1]-a[1];l=hypot(dx,dy)
  if l<.08:continue
  t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(l*l)))
  px,py=a[0]+dx*t,a[1]+dy*t;dd=(x-px)**2+(y-py)**2
  if dd<best:best=dd;ans=(px,py,dx/l,dy/l,-dy/l,dx/l)
 return wall_frame(*ans)
def pquad(m,p,u0,u1,z0,z1,d):face(m,[p(u0,z0,d),p(u1,z0,d),p(u1,z1,d),p(u0,z1,d)])
def pointed(t,l,rise):
 # Two intersecting circular arcs meet at the crown, with real Gothic point.
 a=l*.5;x=min(t,1-t)*l;c=(a*a+rise*rise)/(2*a)
 return sqrt(max(0,c*c-(x-c)**2))
def arch_outline(w,bottom,h,rise,n=20):
 return [(-w/2,bottom),(w/2,bottom),(w/2,bottom+h-rise)]+[(w/2-w*i/n,bottom+h-rise+pointed(i/n,w,rise)) for i in range(1,n+1)]
def pane_shape(m,p,points,d):face(m,[p(u,z,d) for u,z in points])
def plane_ring(m,p,cy,cz,r0,r1,d,a0=0,a1=2*pi,n=48):
 for i in range(n):
  a=a0+(a1-a0)*i/n;b=a0+(a1-a0)*(i+1)/n
  if r0<1e-5:face(m,[p(cy,cz,d),p(cy+r1*cos(a),cz+r1*sin(a),d),p(cy+r1*cos(b),cz+r1*sin(b),d)])
  else:face(m,[p(cy+r0*cos(a),cz+r0*sin(a),d),p(cy+r1*cos(a),cz+r1*sin(a),d),p(cy+r1*cos(b),cz+r1*sin(b),d),p(cy+r0*cos(b),cz+r0*sin(b),d)])
def plane_line(m,p,a,b,d=.2,r=.045):tube(m,p(a[0],a[1],d),p(b[0],b[1],d),r,6)
PALETTE_GLASS=('Glass blue','Glass amber','Glass red','Glass ivory','Glass green','Glass ivory','Glass blue','Glass amber')
def rose(p,z,r,d=.15,seed=0):
 plane_ring('Pier dark',p,0,z,0,r*1.20,d)
 plane_ring('Pale stone',p,0,z,r*.99,r*1.14,d+.045)
 plane_ring('Glass lead',p,0,z,0,r,d+.07)
 for j,(r0,r1) in enumerate(((.08,.32),(.35,.62),(.65,.96))):
  n=12 if j==0 else 16
  for i in range(n):
   a=i*2*pi/n+.04;b=(i+1)*2*pi/n-.04
   plane_ring(PALETTE_GLASS[(min(i,n-i)+j+seed)%len(PALETTE_GLASS)],p,0,z,r*r0,r*r1,d+.085,a,b,4)
 plane_ring('Glass amber',p,0,z,0,r*.075,d+.09,n=20)
 plane_ring('Pier accent',p,0,z,r*.965,r*1.015,d+.10)
 plane_ring('Glass lead',p,0,z,r*.31,r*.35,d+.11)
 plane_ring('Glass lead',p,0,z,r*.61,r*.65,d+.11)
 for i in range(16):
  a=i*pi/8
  plane_line('Glass lead',p,(r*.64*cos(a),z+r*.64*sin(a)),(r*.97*cos(a),z+r*.97*sin(a)),d+.12,.027)
def lancet(p,w,z,h,seed=0):
 rise=w*.92
 pane_shape('Pier dark',p,arch_outline(w+.36,z-.20,h+.45,rise+.22),.11)
 pane_shape('Pier accent',p,arch_outline(w+.12,z-.06,h+.13,rise+.08),.16)
 pane_shape('Glass lead',p,arch_outline(w,z,h,rise),.19)
 # Dozens of disjoint coloured glass pieces model the complex leadwork.
 nx=max(4,int(w/.36));ny=max(12,int(h/.45));du=w/nx;dz=h/ny
 def in_window(u,v):
  if abs(u)>w*.498 or v<z or v>z+h:return False
  return v<=z+h-rise+pointed((u+w/2)/w,w,rise)
 for i in range(nx):
  for j in range(ny):
   u0=-w/2+i*du+.024;u1=-w/2+(i+1)*du-.024;z0=z+j*dz+.025;z1=z+(j+1)*dz-.025
   if not all(in_window(u,v) for u,v in ((u0,z0),(u1,z0),(u1,z1),(u0,z1))):continue
   mi=min(i,nx-1-i);k=(j//3+mi+seed)%len(PALETTE_GLASS)
   if mi==0:k=1 if j%3==0 else 3
   if j%4==2 and mi>0:
    pquad('Glass blue',p,u0,u1,z0,z1,.205)
    pane_shape(PALETTE_GLASS[k],p,[((u0+u1)/2,z0+.04),(u1-.04,(z0+z1)/2),((u0+u1)/2,z1-.04),(u0+.04,(z0+z1)/2)],.22)
   else:pquad(PALETTE_GLASS[k],p,u0,u1,z0,z1,.205)
 pquad('Pier dark',p,-.038,.038,z,z+h-rise*.28,.24)
 for v in [z+h*.29,z+h*.57,z+h*.76]:pquad('Glass lead',p,-w*.5,w*.5,v-.03,v+.03,.242)
 # A dark, molded, arched facing with a visible beveled edge.
 pts=arch_outline(w,z,h,rise)
 for a,b in zip(pts,pts[1:]+pts[:1]):plane_line('Pier accent',p,a,b,.225,.075)
for a,b in zip(ring,ring[1:]+ring[:1]):
 dx,dy=b[0]-a[0],b[1]-a[1];l=hypot(dx,dy)
 if l<.03:continue
 nx,ny=-dy/l,dx/l
 def wp(u,z,d=0):return (a[0]+dx*u+nx*d,a[1]+dy*u+ny*d,z)
 pquad('Limestone',wp,0,1,4.35,30,0)
 # Distinct warm stone base: no large overlapping plane at its surface.
 pquad('Plinth stone',wp,0,1,0,4.35,0)
 for z in (.35,1.48,2.62,3.83):pquad('Masonry joint',wp,0,1,z,z+.027,.08)
 for row in range(3):
  n=max(1,int(l/1.6))
  for i in range(1,n):
   u=(i+(row%2)*.45)/n
   if u>=.995:continue
   pquad('Masonry joint',wp,u-.016/l,u+.016/l,.37+row*1.14,1.46+row*1.14,.085)
 for z,w,d,m in ((4.30,.16,.095,'Pier dark'),(4.46,.13,.14,'Pale stone'),(4.59,.17,.105,'Pier accent'),(17.8,.13,.065,'Pietra serena'),(26.75,.28,.12,'Pier dark')):pquad(m,wp,0,1,z,z+w,d)
# Four tall leaded windows on each nave side, located within the actual bay rhythm.
for side in (-1,1):
 for i,x in enumerate((17.0,37.0,57.0,76.6)):
  p=nearest_wall(x,side*20.0);lancet(p,2.7,8.0,13.4,i+(side>0)*2)
# Five radial chapel windows per tribune, on the corresponding outer walls.
for direction in (0,pi/2,-pi/2):
 ccx=107.2+24*cos(direction);ccy=24*sin(direction)
 for i in range(5):
  a=direction+(i-2)*pi/7;tx=ccx+18.5*cos(a);ty=ccy+18.5*sin(a)
  p=nearest_wall(tx,ty);lancet(p,2.35,8.6,11.0,i+2)
# Tall clustered piers in brown/grey stone. Profile rings deliberately meet
# end-to-end (no coincident large caps) and eight attached moulded shafts carry
# the arches and vault ribs. The existing centre locations are preserved.
pillars=[]
def profile(m,x,y,levels,n=16,angle=pi/16):
 for (z0,r0),(z1,r1) in zip(levels,levels[1:]):
  for k in range(n):
   a=k*2*pi/n+angle;b=(k+1)*2*pi/n+angle
   face(m,[(x+r0*cos(a),y+r0*sin(a),z0),(x+r0*cos(b),y+r0*sin(b),z0),(x+r1*cos(b),y+r1*sin(b),z1),(x+r1*cos(a),y+r1*sin(a),z1)])
def pier(x,y,r=1.65,h=20.5):
 # The broad base/collar radius is included in collision accounting.
 pillars.append([x,y,r*1.18])
 profile('Pier dark',x,y,[(0,r*1.18),(.22,r*1.18),(.35,r*1.12)],12)
 profile('Pier accent',x,y,[(.35,r*1.12),(.54,r*1.12),(.72,r*1.03),(.90,r*1.03)],12)
 # One continuous fluted cross-section, not intersecting round cylinders.
 # Eight broad engaged fillets stand proud of darker recessed channels.
 n=80
 for i in range(n):
  a=i*2*pi/n;b=(i+1)*2*pi/n
  def shape(t):return r*(.90+.22*((1+cos(8*t))/2)**1.4)
  ra,rb=shape(a),shape(b)
  stone='Pier accent' if cos(8*(a+b)/2)>.76 else 'Pier stone' if cos(8*(a+b)/2)>-.74 else 'Pier dark'
  face(stone,[(x+ra*cos(a),y+ra*sin(a),.9),(x+rb*cos(b),y+rb*sin(b),.9),(x+rb*cos(b),y+rb*sin(b),h-1.40),(x+ra*cos(a),y+ra*sin(a),h-1.40)])
 for k in range(8):
  a=k*pi/4;xx=x+cos(a)*r*.86;yy=y+sin(a)*r*.86
  # Capitals have sculpted leaf-like lobes beneath the bold, stepped cornice.
  for tier in (0,1):
   z=h-1.44+.38*tier
   profile('Pier stone',xx,yy,[(z,r*.22),(z+.18,r*.35),(z+.32,r*.25)],6,a)
 profile('Pier dark',x,y,[(h-1.42,r*1.02),(h-1.24,r*1.13),(h-1.07,r*1.13)],12)
 profile('Pier accent',x,y,[(h-1.07,r*1.13),(h-.89,r*1.19),(h-.69,r*1.19)],12)
 profile('Pier dark',x,y,[(h-.69,r*1.19),(h-.51,r*1.12),(h-.39,r*1.26)],12)
 profile('Pier accent',x,y,[(h-.39,r*1.26),(h-.16,r*1.26),(h,r*1.20)],12)
for x in [7,27,47,67,86]:
 for y in [-10.4,10.4]:pier(x,y,1.55,19.1)
# Each arch consists of two circular curves, stone voussoirs and three-dimensional
# mouldings. Continuous spandrel masonry carries the corbelled gallery above.
def arch(m,a,b,spring,rise,width=.75,thickness=.90,fillTo=None):
 dx,dy=b[0]-a[0],b[1]-a[1];length=hypot(dx,dy);nx,ny=-dy/length,dx/length
 def point(t,off,zadd):
  z=spring+pointed(t,length,rise)+zadd
  return (a[0]+dx*t+nx*off,a[1]+dy*t+ny*off,z)
 n=32
 for i in range(n):
  u=i/n;v=(i+1)/n;stone=m if i%4 else 'Pier accent'
  for side in [-1,1]:
   edge=width*.5*side
   face(stone,[point(u,edge,0),point(v,edge,0),point(v,edge,thickness),point(u,edge,thickness)])
   if fillTo is not None:
    pa=point(u,edge,thickness);pb=point(v,edge,thickness)
    face('Limestone',[pa,pb,(pb[0],pb[1],fillTo),(pa[0],pa[1],fillTo)])
  face('Pier stone',[point(u,-width*.5,0),point(v,-width*.5,0),point(v,width*.5,0),point(u,width*.5,0)])
  for side in [-1,1]:
   tube('Pier dark',point(u,side*width*.53,-.04),point(v,side*width*.53,-.04),.105)
   tube('Pier accent',point(u,side*width*.54,thickness*.75),point(v,side*width*.54,thickness*.75),.065)
def edge_prism(m,a,b,z0,z1,depth):
 dx,dy=b[0]-a[0],b[1]-a[1];l=hypot(dx,dy)
 if l<.001:return
 nx,ny=-dy/l*depth/2,dx/l*depth/2
 v=[(a[0]+nx,a[1]+ny,z0),(b[0]+nx,b[1]+ny,z0),(b[0]-nx,b[1]-ny,z0),(a[0]-nx,a[1]-ny,z0),(a[0]+nx,a[1]+ny,z1),(b[0]+nx,b[1]+ny,z1),(b[0]-nx,b[1]-ny,z1),(a[0]-nx,a[1]-ny,z1)]
 for f in ((0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)):face(m,[v[i] for i in f])
def gallery(a,b,z):
 # Stone gallery above the main nave and below the octagonal drum windows:
 # projecting cornices, repeating corbels and pierced quatrefoil-like balusters.
 dx,dy=b[0]-a[0],b[1]-a[1];l=hypot(dx,dy);tx,ty=dx/l,dy/l;nx,ny=-ty,tx
 def xy(t,d=0):return (a[0]+dx*t+nx*d,a[1]+dy*t+ny*d)
 for lo,hi,w,m in ((-.62,-.44,.48,'Pier dark'),(-.44,-.25,.72,'Pier accent'),(-.25,.02,.94,'Pier dark'),(.02,.19,1.12,'Pale stone'),(.91,1.05,.95,'Pier accent'),(1.05,1.18,1.10,'Pier dark')):
  edge_prism(m,a,b,z+lo,z+hi,w)
 n=max(2,int(l/.90))
 for i in range(n+1):
  t=i/n;cx,cy=xy(t)
  for side in (-1,1):
   # Shaped brackets step outwards as they rise toward the gallery.
   pp,qq=xy(t,side*.35),xy(t,side*.65)
   edge_prism('Pier stone',(pp[0]-tx*.10,pp[1]-ty*.10),(qq[0]-tx*.10,qq[1]-ty*.10),z-.64,z-.30,.22)
  profile('Pier accent',cx,cy,[(z+.19,.12),(z+.33,.16),(z+.59,.095),(z+.78,.15),(z+.91,.13)],8)
  if i<n:
   x,y=xy((i+.5)/n);profile('Pier dark',x,y,[(z+.19,.065),(z+.5,.13),(z+.91,.065)],6)
for a,b in zip([7,27,47,67],[27,47,67,86]):
 for y in [-10.4,10.4]:
  arch('Pier stone',(a,y),(b,y),18.4,11.0,1.5,1.16,32.2)
  gallery((a,y),(b,y),31.3)
  # Full clerestory wall closes the bay above the gallery to its vault profile.
  faceY=y-(.78 if y>0 else -.78)
  for j in range(26):
   u=j/26;v=(j+1)/26;xa=a+(b-a)*u;xb=a+(b-a)*v
   face('Limestone',[(xa,faceY,32.2),(xb,faceY,32.2),(xb,faceY,32+pointed(v,b-a,11.7)),(xa,faceY,32+pointed(u,b-a,11.7))])
  # A pilaster above the capital runs up to the nave gallery and rib spring.
  for x in [a]:
   side=-1 if y>0 else 1
   box('Pier stone',x,y+side*.30,25.1,1.14,.82,12.0)
   box('Pier accent',x,y+side*.78,25.1,.22,.25,12.0)
 # Dark lateral arches toward the outer side aisle vaults.
 for side in (-1,1):arch('Pier dark',(a,side*10.4),(a,side*18.65),18.4,5.7,.65,.47)
for x in [7,27,47,67,86]:arch('Pier stone',(x,-10.4),(x,10.4),32.0,11.7,.95,.72)
# Four cross-vaulted bays. The rib crest is a Gothic circular profile, while
# each smooth pale sail is faceted into a light, batched web.
def vault(x0,x1,y0,y1,base,rise,n=18):
 def v(u,t):return (x0+(x1-x0)*u,y0+(y1-y0)*t,base+max(pointed(u,x1-x0,rise),pointed(t,y1-y0,rise)))
 for i in range(n):
  for j in range(n):
   a=i/n;b=(i+1)/n;c=j/n;d=(j+1)/n
   face('Vault',[v(a,c),v(b,c),v(b,d),v(a,d)])
 for flip in (False,True):
  for i in range(n*2):
   u=i/(n*2);b=(i+1)/(n*2);p=v(u,1-u if flip else u);q=v(b,1-b if flip else b)
   tube('Pier stone',(p[0],p[1],p[2]-.20),(q[0],q[1],q[2]-.20),.20)
   tube('Pier accent',(p[0],p[1],p[2]-.37),(q[0],q[1],q[2]-.37),.10)
 # At the apex, a compact sculpted boss marks the meeting of ribs.
 c=v(.5,.5);profile('Pier accent',c[0],c[1],[(c[2]-.48,.18),(c[2]-.34,.44),(c[2]-.16,.48),(c[2]+.03,.30)],12)
for a,b in [(7,27),(27,47),(47,67),(67,86)]:
 vault(a,b,-10.4,10.4,32.0,11.7,18)
 vault(a,b,10.4,18.65,18.4,5.7,12)
 vault(a,b,-18.65,-10.4,18.4,5.7,12)
 # The dark iron tie rods visible high across the nave.
 tube('Bronze',(a+1.0,-10.4,30.2),(a+1.0,10.4,30.2),.045,8)
# Counter-façade gallery and pointed gable behind the clock and rose window.
# No inaccessible floating openings; the central entrance and spawn stay clear.
p=wall_frame(5.80,0,0,1,1,0)
pane_shape('Limestone',p,arch_outline(21.2,7.3,36.2,11.9),.0)
gallery((5.80,-10.4),(5.80,10.4),31.25)
rose(p,37.2,3.15,.23,3)
# The flanking side aisles also have round stained-glass windows near the west.
for side in (-1,1):
 q=nearest_wall(3.8,side*15.2);rose(q,18.5,1.6,.18,2)
vault(3.5,7,-10.4,10.4,31.9,11.6,12)
vault(3.5,7,10.4,18.7,18.4,5.7,8);vault(3.5,7,-18.7,-10.4,18.4,5.7,8)
# Clerestory oculi: the actual nave side wall is higher than the outer aisles.
# These are colored geometric representations, and not exact window tracings.
for side in (-1,1):
 for i,x in enumerate((17,37,57,76.5)):
  # Window faces on the inner arcade wall above the aisle roofs.
  q=wall_frame(x,side*10.4,1,0,0,-side)
  # The circular clerestory window sits above the projecting gallery.
  rose(q,36.6,1.77,.89,i+side)
# Crossing and drum. Interior diameter 45.5m; apex approx 90m above floor.
CX=107.2;R=22.75
def octp(k,t,r,z):
 a=pi/8+k*pi/4;b=a+pi/4
 return (CX+r*((1-t)*cos(a)+t*cos(b)),r*((1-t)*sin(a)+t*sin(b)),z)
for k in range(8):
 a=pi/8+k*pi/4;x=CX+R*cos(a);y=R*sin(a);pier(x,y,2.15,32)
 a0=octp(k,0,R,0);b0=octp(k,1,R,0)
 arch('Pier dark',a0[:2],b0[:2],31,10.6,1.85,1.15,43.1)
 face('Limestone',[octp(k,0,R,43.1),octp(k,1,R,43.1),octp(k,1,R,54),octp(k,0,R,54)])
 gallery(a0[:2],b0[:2],43.15)
 upperA=octp(k,0,R-.05,0);upperB=octp(k,1,R-.05,0)
 gallery(upperA[:2],upperB[:2],53.0)
 # Eight round drum windows, modeled leaded coloured panes and stone moldings.
 a=pi/8+(k+.5)*pi/4;nx,ny=cos(a),sin(a);tx,ty=-ny,nx
 xx=CX+R*cos(pi/8)*nx;yy=R*cos(pi/8)*ny
 p=wall_frame(xx,yy,tx,ty,-nx,-ny);rose(p,48.4,2.83,.12,k)
# Three radial tribune vaults form a continuous ceiling from the octagonal
# crossing arches to the actual perimeter. Their inner edge follows the arch
# crown; no uncovered gray sky/background can leak through beside the dome.
def ray_to_ring(dx,dy):
 best=1e9
 for a,b in zip(ring,ring[1:]+ring[:1]):
  sx,sy=b[0]-a[0],b[1]-a[1];den=dx*sy-dy*sx
  if abs(den)<1e-7:continue
  ax,ay=a[0]-CX,a[1]
  t=(ax*sy-ay*sx)/den;u=(ax*dy-ay*dx)/den
  if t>0 and -.0001<=u<=1.0001:best=min(best,t)
 if dx<-.001:best=min(best,(86.0-CX)/dx)
 return best
def tribune_v(k,t,u):
 ix,iy,_=octp(k,t,R,0);dx,dy=ix-CX,iy;ir=hypot(dx,dy);dx/=ir;dy/=ir
 radial=max(ir+.02,ray_to_ring(dx,dy));length=2*R*sin(pi/8)
 zin=31+pointed(t,length,10.6)+.70
 # West meets the nave roof profile at a short, high joining seam.
 ox,oy=CX+dx*radial,dy*radial
 zout=30.01
 if abs(ox-86.0)<.03 and abs(oy)<10.4:zout=32+pointed((oy+10.4)/20.8,20.8,11.7)
 if abs(ox-86.0)<.03 and 10.4<=abs(oy)<18.65:zout=18.4+pointed((abs(oy)-10.4)/8.25,8.25,5.7)
 rr=ir+(radial-ir)*u;z=(1-u)*zin+u*zout+3.8*sin(pi*u)
 return (CX+dx*rr,dy*rr,z)
for k in range(8):
 for i in range(32):
  for j in range(14):
   a=i/32;b=(i+1)/32;c=j/14;d=(j+1)/14
   face('Vault',[tribune_v(k,a,c),tribune_v(k,b,c),tribune_v(k,b,d),tribune_v(k,a,d)])
 if k!=3:
  for t in (.13,.50,.87):
   for j in range(22):
    p=tribune_v(k,t,j/22);q=tribune_v(k,t,(j+1)/22)
    tube('Pier stone',(p[0],p[1],p[2]-.20),(q[0],q[1],q[2]-.20),.18,8)
# Sculpted, entirely geometric counter-façade study. Uccello's original 1443
# clock is precisely 6.7m square; the star hand here is a static study rather
# than a working reconstruction of the historical astronomical mechanism.
p=wall_frame(5.80,0,0,1,1,0)
pquad('Pier stone',p,-4.30,4.30,0,12.8,.08)
pquad('Pier dark',p,-2.45,2.45,.05,6.45,.18)
pquad('Wood',p,-2.12,2.12,.10,6.14,.24)
for u in (-1.96,-1.03,-.08,.86,1.80):pquad('Pier dark',p,u,u+.075,.15,6.08,.28)
for z in (1.65,3.65,5.65):pquad('Pier stone',p,-2.2,2.2,z,z+.075,.29)
for u in (-2.92,2.69):pquad('Pier accent',p,u,u+.23,.2,7.1,.30)
for z in (6.45,6.68,7.1,12.62):pquad('Pier dark',p,-4.3,4.3,z,z+.18,.34)
# Gold-toned lunette above the main portal with simplified mosaic tesserae.
pane_shape('Mosaic gold',p,arch_outline(5.0,7.1,4.55,3.40),.31)
for j in range(12):
 z0=7.18+j*.31;z1=z0+.24
 for i in range(15):
  u0=-2.36+i*.314;u1=u0+.25
  if min(z0,z1)>7.1+4.55-3.4+pointed((abs(u1)+2.5)/5,5,3.4):continue
  if abs((u0+u1)/2)>2.20:continue
  pquad('Gold' if (i*3+j)%5 else 'Clock red',p,u0,u1,z0,z1,.335)
# Symbolic figures evoke the framing mosaic, not a copy of its artwork.
def relief_figure(p,u,z,h,d,m='Relief stone'):
 # Torso/robe, folded sleeves and head with shallow relief depth.
 w=h*.20
 pane_shape(m,p,[(u-w*.55,z),(u+w*.55,z),(u+w*.30,z+h*.55),(u+w*.19,z+h*.72),(u-w*.19,z+h*.72),(u-w*.30,z+h*.55)],d)
 plane_line(m,p,(u-w*.25,z+h*.57),(u-w*.60,z+h*.30),d+.037,h*.035)
 plane_line(m,p,(u+w*.23,z+h*.58),(u+w*.54,z+h*.37),d+.037,h*.035)
 plane_ring(m,p,u,z+h*.83,0,h*.115,d+.045,n=16)
 plane_line('Pier accent',p,(u-w*.10,z+h*.05),(u-w*.09,z+h*.47),d+.03,h*.016)
for u in (-1.45,0,1.45):relief_figure(p,u,7.26,2.33,.38,'Relief stone')
# Geometric counter-clockwise 24-hour dial with Roman numeral petals.
clockZ=17.0;half=3.35
pquad('Pier dark',p,-3.60,3.60,clockZ-3.60,clockZ+3.60,.24)
pquad('Pale stone',p,-3.48,3.48,clockZ-3.48,clockZ+3.48,.30)
pquad('Clock red',p,-half,half,clockZ-half,clockZ+half,.35)
plane_ring('Dark green marble',p,0,clockZ,0,3.23,.39)
plane_ring('Clock ivory',p,0,clockZ,3.04,3.16,.43)
plane_ring('Clock blue',p,0,clockZ,0,1.63,.43)
for i in range(24):
 a=i*pi/12+.013;b=(i+1)*pi/12-.013
 plane_ring('Clock ivory',p,0,clockZ,1.70,3.01,.445,a,b,6)
plane_ring('Gold',p,0,clockZ,1.61,1.69,.47)
for u in (-2.68,2.68):
 for z in (clockZ-2.68,clockZ+2.68):
  plane_ring('Gold',p,u,z,0,.51,.48,n=24)
  plane_ring('Clock blue',p,u,z,0,.40,.505,n=24)
  # Four haloed heads, abstracted as small sculptural silhouettes.
  plane_ring('Relief stone',p,u,z+.045,0,.21,.53,n=16)
  pane_shape('Relief stone',p,[(u-.23,z-.26),(u+.23,z-.26),(u+.13,z-.05),(u-.13,z-.05)],.54)
# Hand-cut stroke numerals remain actual geometry, readable from the nave.
GLYPHS={'I':[((0,0),(0,1))],'V':[((-.32,1),(0,0)),((0,0),(.32,1))],'X':[((-.32,0),(.32,1)),((-.32,1),(.32,0))]}
def roman(n):
 out=''
 for val,letter in [(10,'X'),(5,'V'),(1,'I')]:
  out+=letter*(n//val);n%=val
 return out
def plane_stroke(m,p,a,b,d,width):
 dx,dy=b[0]-a[0],b[1]-a[1];l=hypot(dx,dy)
 if l<1e-5:return
 nx,ny=-dy/l*width*.5,dx/l*width*.5
 face(m,[p(a[0]+nx,a[1]+ny,d),p(b[0]+nx,b[1]+ny,d),p(b[0]-nx,b[1]-ny,d),p(a[0]-nx,a[1]-ny,d)])
def clock_number(n):
 a=n*pi/12;u=2.43*sin(a);z=clockZ-2.43*cos(a);letters=roman(n);spacing=.095;h=.43
 # Numerals lie along the radial petal and face the centre consistently.
 # Rotate top as the radial outward direction and keep each stroke in the wall plane.
 tx,tz=cos(a),sin(a);rx,rz=sin(a),-cos(a)
 for j,c in enumerate(letters):
  off=(j-(len(letters)-1)/2)*spacing
  for pa,pb in GLYPHS[c]:
   x0,y0=off+pa[0]*.11,(pa[1]-.5)*h;x1,y1=off+pb[0]*.11,(pb[1]-.5)*h
   plane_stroke('Clock blue',p,(u+tx*x0+rx*y0,z+tz*x0+rz*y0),(u+tx*x1+rx*y1,z+tz*x1+rz*y1),.55,.042)
for n in range(1,25):clock_number(n)
# One gold star-shaped pointer; its longest ray shows an illustrative hour.
ang=19*pi/12;first=-pi/2+ang;star=[]
for i in range(16):
 a=first+i*pi/8;rad=1.50 if i==0 else .72 if i%2==0 else .12
 star.append((rad*cos(a),clockZ+rad*sin(a)))
pane_shape('Gold',p,star,.52)
plane_ring('Gold',p,0,clockZ,0,.18,.56,n=16)
# Lower nave side-wall aedicules are distinct geometric stone structures.
for side in (-1,1):
 for i,x in enumerate((26,46,66,82)):
  q=nearest_wall(x,side*20)
  pquad('Pier dark',q,-1.36,1.36,1.18,4.95,.12)
  pquad('Plinth stone',q,-1.51,1.51,.93,1.28,.22)
  pquad('Pier accent',q,-1.49,1.49,4.95,5.13,.25)
  pane_shape('Pier dark',q,[(-1.57,5.13),(1.57,5.13),(0,6.08)],.19)
  for u in (-1.13,1.13):
   plane_line('Pale stone',q,(u,1.31),(u,4.88),.29,.14)
   pquad('Pier accent',q,u-.21,u+.21,1.22,1.42,.32)
   pquad('Pier accent',q,u-.23,u+.23,4.71,4.95,.32)
  relief_figure(q,0,1.50,2.92,.28,'Relief stone')
# Present-day octagonal choir, with low marble parapet (upper colonnade was
# removed in the nineteenth century); relief panels are original abstractions,
# not scans/photos of Bandinelli's sculptures. The open western gate keeps the
# nave-to-dome walkable path; small circles along the walls supply collision.
CHOIR_R=15.45
for k in range(8):
 a0=octp(k,0,CHOIR_R,0);b0=octp(k,1,CHOIR_R,0)
 a=a0[:2];b=b0[:2];dx,dy=b[0]-a[0],b[1]-a[1];l=hypot(dx,dy);tx,ty=dx/l,dy/l
 # In CCW octagon, outside is right of tangent.
 nx,ny=ty,-tx
 gate=4.85 if k==3 else 3.25 if k in (1,5,7) else 0
 spans=[(0,1)] if gate==0 else [(0,.5-gate/(2*l)),(.5+gate/(2*l),1)]
 for lo,hi in spans:
  A=(a[0]+dx*lo,a[1]+dy*lo);B=(a[0]+dx*hi,a[1]+dy*hi);ll=(hi-lo)*l
  edge_prism('Marble breccia',A,B,.05,.22,.70)
  edge_prism('Pale stone',A,B,.22,.35,.64)
  edge_prism('White marble',A,B,.35,1.26,.55)
  edge_prism('Pier accent',A,B,1.26,1.39,.69)
  edge_prism('White marble',A,B,1.39,1.50,.76)
  # Recessed marble mirrors and stone relief figures on the external face.
  n=max(1,int(ll/1.55))
  for i in range(n):
   t=lo+(i+.5)*(hi-lo)/n;cx,cy=a[0]+dx*t,a[1]+dy*t;p=wall_frame(cx,cy,tx,ty,nx,ny)
   panelW=min(.65,ll/n*.42)
   pquad('Pier accent',p,-panelW,panelW,.43,1.21,.36)
   pquad('Marble breccia',p,-panelW+.065,panelW-.065,.48,1.16,.42)
   for u in (-panelW+.14,panelW-.14):pquad('Pink marble',p,u-.045,u+.045,.52,1.11,.48)
   relief_figure(p,0,.52,.61,.52,'Relief stone')
  # Round collision zones overlap along the parapet; gaps remain unobstructed.
  n=max(1,int(ll/.72))
  for i in range(n+1):
   t=lo+(hi-lo)*i/n;pillars.append([a[0]+dx*t,a[1]+dy*t,.33])
# A low stepped marble dais and freestanding altar, backed by cross and reredos.
for z,x,w,dy in ((.07,119.5,8.6,6.8),(.21,120.0,7.3,6.1),(.35,120.5,6.1,5.4)):
 box('Pale stone',x,0,z,w,dy,.14)
box('Marble breccia',120.0,0,.95,2.1,4.8,1.0)
box('White marble',120.0,0,1.54,2.55,5.3,.22)
for y in (-1.9,-.95,0,.95,1.9):
 profile('Pale stone',118.90,y,[(.42,.16),(.57,.22),(1.29,.16),(1.42,.24)],12)
# Low wall-backed tabernacle and slender candlesticks around the high altar.
box('Pier accent',125.8,0,.97,1.20,5.1,1.35)
box('White marble',125.2,0,1.75,1.5,5.4,.22)
box('Wood',125.9,0,5.1,.23,.28,6.2);box('Wood',125.89,0,6.98,.24,3.5,.26)
# Small, respectful figurative sculptural study on the crucifix, not a scan.
profile('Relief stone',125.65,0,[(4.78,.16),(5.05,.23),(5.60,.34),(6.17,.39),(6.51,.27),(6.72,.15)],12)
tube('Relief stone',(125.64,-.20,6.4),(125.62,-1.42,6.91),.09,10);tube('Relief stone',(125.64,.20,6.4),(125.62,1.42,6.91),.09,10)
tube('Relief stone',(125.65,-.12,4.91),(125.56,-.10,4.23),.09,10);tube('Relief stone',(125.65,.12,4.91),(125.56,.10,4.23),.09,10)
profile('Relief stone',125.64,0,[(6.55,.12),(6.65,.22),(6.86,.24),(7.02,.18),(7.09,.03)],12)
for x in (123.6,125.2):
 for y in (-2.15,-1.38,1.38,2.15):
  profile('Gold',x,y,[(1.8,.18),(1.94,.13),(2.2,.08),(2.92,.055),(3.02,.17)],10)
  profile('White marble',x,y,[(3.02,.055),(3.70,.055)],8)
  profile('Glass amber',x,y,[(3.70,.05),(3.82,.008)],8)
pillars.append([120,0,2.9]);pillars.append([125.8,0,2.8])
# Individual dark wooden nave pew sections, facing the main altar at x=120
# (east/+X); place the backs on the western/-X side. Preserve collision rows.
for x in range(15,77,4):
 for y in [-5.7,5.7]:
  for j in range(5):
   cy=y+(j-2)*.88
   box('Wood',x,cy,.47,.94,.81,.12);box('Wood',x-.39,cy,.92,.12,.81,.75)
   box('Pier dark',x-.32,cy,1.26,.16,.83,.12)
   for t in (-.31,.31):box('Wood',x+t,cy,.24,.12,.12,.46)
  # One low continuous foot rail holds the row together but leaves the aisle open.
  box('Wood',x-.15,y,.16,.14,4.35,.10)
# Build all materials in relatively small batches.
objects=[]
for name,(v,f) in groups.items():
 mesh=bpy.data.meshes.new('Interior | '+name);mesh.from_pydata(v,[],f);mesh.update()
 o=bpy.data.objects.new('Interior | '+name,mesh);col.objects.link(o);mesh.materials.append(mats[name]);objects.append(o)
# Map the licensed artwork photo onto the eight curved sails, using the
# projected radius from an observer directly below. This is a texture of the
# original 16th-century painting, rather than a photograph of architecture.
img=bpy.data.images.load(str(ROOT/'public/textures/duomo-dome-fresco.jpg'),check_existing=True);img.pack()
fm=mat('Last Judgment fresco | Livioandronico2013 CC BY-SA 4.0','ffffff')
p=fm.node_tree.nodes.get('Principled BSDF');tex=fm.node_tree.nodes.new('ShaderNodeTexImage');tex.image=img
fm.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
fm.node_tree.links.new(tex.outputs['Color'],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=.45
# UV corners observed on the inner octagon of the actual overhead photograph.
corners=[(.832,.30),(.650,.047),(.350,.047),(.161,.30),(.161,.70),(.350,.953),(.650,.953),(.832,.70)]
mid=(.497,.479);vs=[];fs=[];uvs=[]
def dv(k,t,h):
 rr=1.6+(R-1.6)*max(0,cos(h*pi/2))**.6*(1-.24*h)
 z=54+36*h
 p=octp(k,t,rr,z)
 a,b=corners[k],corners[(k+1)%8];f=(rr/R)*(54/z)
 uu=mid[0]+((1-t)*a[0]+t*b[0]-mid[0])*f
 vv=mid[1]+((1-t)*a[1]+t*b[1]-mid[1])*f
 return p,(uu,1-vv)
for k in range(8):
 for i in range(24):
  for j in range(16):
   v=[dv(k,j/16,i/24),dv(k,(j+1)/16,i/24),dv(k,(j+1)/16,(i+1)/24),dv(k,j/16,(i+1)/24)]
   n=len(vs);vs.extend(p for p,uv in v);uvs.extend(uv for p,uv in v);fs.append(tuple(range(n,n+4)))
mesh=bpy.data.meshes.new('Inner dome fresco');mesh.from_pydata(vs,[],fs);mesh.update()
uv=mesh.uv_layers.new(name='Fresco projection')
for loop in mesh.loops:uv.data[loop.index].uv=uvs[loop.vertex_index]
dome=bpy.data.objects.new('Eight inner dome sails and Last Judgment',mesh);col.objects.link(dome);mesh.materials.append(fm);objects.append(dome)
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
for s in bpy.data.screens:
 for a in s.areas:
  if a.type=='VIEW_3D':
   sp=a.spaces.active;sp.shading.type='SOLID';sp.shading.color_type='MATERIAL'
   sp.region_3d.view_location=(75,0,23);sp.region_3d.view_distance=150
   sp.region_3d.view_rotation=Vector((.55,.8,.5)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version=0
blend=OUT/'florence-duomo-interior.blend';glb=WEB/'florence-duomo-interior.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
if '--source-only' in sys.argv:
 print('DUOMO_SOURCE_ONLY triangles',sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects))
 sys.exit(0)
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
# The collision layer is separate from interior render geometry. Allow visitors
# to pass through the nave aisles and view the dome without clipping walls.
walk={'floor':ring,'pillars':pillars,'spawn':[8,0],'origin':origin,'domeCenter':[CX,0],'status':scene['accuracy']}
(ROOT/'src/content/duomo-interior.json').write_text(json.dumps(walk,separators=(',',':')),encoding='utf8')
stats={'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects),'bytes':glb.stat().st_size,'pillars':18,'collisionZones':len(pillars),'structuralPiers':18,'materials':len(objects),'source':scene['reference'],'referenceUrls':REFERENCES,'geometryNotes':['Original geometry with site-specific details from visual references, not image skin or surveyed reconstruction','Bay-scale polychrome marble inlays with disjoint faces','Clustered piers, pointed nave vaults and gallery corbels','Individual windows and lead tracery, approximate patterns','6.7 m 1443 Uccello clock with 24 Roman hours and static gilded star in counter-clockwise order','Octagonal modern marble choir, reliefs and altar with walkable gates'],'fresco':'Livioandronico2013, CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:Dome_of_Cattedrale_di_Santa_Maria_del_Fiore_(Florence).jpg'}
(OUT/'duomo-interior-manifest.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
print('INTERIOR_STATS '+json.dumps(stats))
