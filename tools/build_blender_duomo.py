"""Landmark prototype: Santa Maria del Fiore and Piazza del Duomo.
Exact municipal footprint for cathedral and baptistery; dimensional anchors
from Opera del Duomo. Architectural ornament is manually authored, approximate
until verified against measured elevations and photographs. No third-party scan.
"""
from pathlib import Path
from collections import defaultdict
from math import pi, sin, cos, hypot
import json
import bpy
import os
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from giotto_portal_geometry import giotto_portal
from giotto_relief_geometry import tower_reliefs,sources as relief_sources
from giotto_base_overlap_cleanup import clean_giotto_base
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))
OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC'
scene['source']='Comune di Firenze, Antropico - Cassone Edilizio CC BY 4.0'
scene['measurements']='https://duomo.firenze.it/en/discover/cathedral ; https://duomo.firenze.it/en/discover/dome ; https://duomo.firenze.it/en/58/giotto-s-bell-tower'
scene['status']='Dimension-anchored exterior prototype; individual ornament and detailed elevations are approximate. Interior not yet built.'
col=bpy.data.collections.new('Duomo - exterior dimension study');scene.collection.children.link(col)
def lin(c):
    c=int(c,16)/255
    return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def make_mat(name,color):
    m=bpy.data.materials.new(name);m.use_nodes=True
    c=tuple(lin(color[i:i+2]) for i in (0,2,4))+(1,)
    m.diffuse_color=c
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=c;p.inputs['Roughness'].default_value=.85
    m.use_backface_culling=False
    return m
mats={n:make_mat(n,c) for n,c in {
 'Carrara marble':'ebe3d4','Prato green':'4b6252','Pink marble':'cfa99e',
 'Shadowed stone':'8c887d','Terracotta':'ac5436','Terracotta light':'b96644',
 'Terracotta dark':'94503c','Dark window':'28383e','Bronze portal':'65533c',
 'Gold':'d6ad55','Roof lead':'81918b','Piazza stone':'b7ac99',
 'Relief ivory':'d7cfc1','Relief light':'e8deca','Relief recess':'a79b8c','Blue majolica':'426a83'
}.items()}
groups=defaultdict(lambda:[[],[]])
def face(m,pts):
    if len(pts)<3:return
    v,f=groups[m];n=len(v);v.extend(pts);f.append(tuple(range(n,len(v))))
def box(m,x,y,z,dx,dy,dz):
    x0,x1=x-dx/2,x+dx/2;y0,y1=y-dy/2,y+dy/2;z0,z1=z-dz/2,z+dz/2
    v=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    for fs in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[v[i] for i in fs])
def poly_mirror(points):
    return list(reversed(points)) if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(points,points[1:]+points[:1]))<0 else points
def prism_on_footprint(b,h,kind):
    r=[tuple(v) for v in b['polygons'][0][0]]
    if r[0]==r[-1]:r.pop()
    r=poly_mirror(r)
    for a,b in zip(r,r[1:]+r[:1]):
        dx,dy=b[0]-a[0],b[1]-a[1];L=hypot(dx,dy)
        if L<.01:continue
        nx,ny=dy/L,-dx/L
        def v(u,z,d):return (a[0]+dx*u+nx*d,a[1]+dy*u+ny*d,z)
        def panel(m,u0,u1,z0,z1,d):face(m,[v(u0,z0,d),v(u1,z0,d),v(u1,z1,d),v(u0,z1,d)])
        panel('Carrara marble',0,1,0,h,0)
        for z in ([1.1,4.5,8.1,13,17.2,20.5,24.6,28.8] if kind=='cathedral' else [1,4,8,12,16,19.5]):
            if z+.4<h:panel('Prato green',0,1,z,z+.45,.055)
        for z in [3.6,10.1,16.2,23.2]:
            if z+.32<h:panel('Pink marble',0,1,z,z+.32,.065)
        if L>3.8:
            n=max(1,int(L/4.6))
            for i in range(n):
                mid=(i+.5)/n;half=min(.17,1.35/L)
                panel('Prato green',mid-half,mid+half,4.8,min(h-1,7.6),.08)
                panel('Carrara marble',mid-half+.08/L,mid+half-.08/L,5.1,min(h-1.3,7.3),.087)
                if kind=='cathedral' and h>22:
                    # Tall Gothic lancet opening in decorative marble surround.
                    def gothic(m,w,z0,z1,o):
                        w=w/L;half=w/2
                        pts=[v(mid-half,z0,o),v(mid+half,z0,o),v(mid+half,z1-w*L*.75,o),v(mid,z1,o),v(mid-half,z1-w*L*.75,o)]
                        face(m,pts)
                    gothic('Prato green',2.2,11,21,.09)
                    gothic('Dark window',1.6,11.5,20.3,.12)
                    panel('Carrara marble',mid-.045/L,mid+.045/L,11.5,19.4,.13)
    for tri in tessellate_polygon([[Vector((x,y,h)) for x,y in r]]):
        face('Roof lead',[(r[v][0],r[v][1],h) if isinstance(v,int) else tuple(v) for v in tri])

geo=json.loads((ROOT/'src/content/giotto-footprints.json').read_text())
cat=dict(next(b for b in DATA['buildings'] if b['id']=='csEdiId_397'))
cat['polygons']=[[geo['cathedralRing']]]
bapt=next(b for b in DATA['buildings'] if b['id']=='csEdiId_362')
prism_on_footprint(cat,30.5,'cathedral')
prism_on_footprint(bapt,22,'baptistery')
# The cathedral nave runs east-west, with the documented transept and octagonal crossing.
CY=342.5;DX=126.4
# Central nave rises above side aisles; high Roman/Gothic roof silhouette.
box('Carrara marble',61.2,CY,34.5,79.8,23.0,8.0)
for z in (31.5,36.2,38.0):
    box('Prato green',61.2,CY,z,80.0,23.18,.35)
# Gabled lead/tile nave roof with eaves and one central ridge.
for x0,x1 in [(21.2,101.1)]:
    face('Roof lead',[(x0,CY-11.8,38.5),(x1,CY-11.8,38.5),(x1,CY,44.5),(x0,CY,44.5)])
    face('Roof lead',[(x0,CY,44.5),(x1,CY,44.5),(x1,CY+11.8,38.5),(x0,CY+11.8,38.5)])
# Clerestory windows running down the nave.
for x in [30,45,60,75,90]:
    for side in (-1,1):
        yy=CY+side*11.57
        face('Prato green',[(x-1.6,yy,32.2),(x+1.6,yy,32.2),(x+1.6,yy,36),(x,yy,37.8),(x-1.6,yy,36)])
        yy+=side*.06
        face('Dark window',[(x-1.15,yy,32.6),(x+1.15,yy,32.6),(x+1.15,yy,35.9),(x,yy,37.1),(x-1.15,yy,35.9)])
# Octagonal drum and dome: 55m exterior diameter, base of lantern ~90m.
def octp(side,t,r,z,cx=DX,cy=CY):
    a=pi/8+side*pi/4;b=a+pi/4
    return (cx+r*((1-t)*cos(a)+t*cos(b)),cy+r*((1-t)*sin(a)+t*sin(b)),z)
def octband(m,r0,r1,z0,z1,cx=DX,cy=CY):
    for k in range(8):face(m,[octp(k,0,r0,z0,cx,cy),octp(k,1,r0,z0,cx,cy),octp(k,1,r1,z1,cx,cy),octp(k,0,r1,z1,cx,cy)])
octband('Carrara marble',29,29,30.3,52.5)
for zz in [32,38,43,51.8]:octband('Prato green',29.15,29.15,zz,zz+.65)
octband('Carrara marble',29.65,28.2,52.5,54)
# Circular oculi, one on each flat face of the drum.
for k in range(8):
    a=pi/8+(k+.5)*pi/4;nx,ny=cos(a),sin(a);tx,ty=-ny,nx
    x=DX+29*cos(pi/8)*nx;y=CY+29*cos(pi/8)*ny
    def disk(m,r,d,z=45.5):
        pts=[(x+nx*d+tx*r*cos(i*2*pi/32),y+ny*d+ty*r*cos(i*2*pi/32),z+r*sin(i*2*pi/32)) for i in range(32)]
        face(m,pts)
    disk('Prato green',4.0,.07);disk('Carrara marble',3.5,.12);disk('Dark window',2.75,.18)
    for j in range(8):
        u=cos(j*pi/4)*2.65;v=sin(j*pi/4)*2.65
        face('Shadowed stone',[(x+nx*.23,y+ny*.23,45.45),(x+nx*.23+tx*u,y+ny*.23+ty*u,45.5+v),(x+nx*.23+tx*u,y+ny*.23+ty*u,45.58+v),(x+nx*.23,y+ny*.23,45.55)])
# Pointed eight-sail terracotta dome, white radial ribs. A smooth low-poly
# silhouette is anchored to real measurements; profile is a dimensional approximation.
levels=26;sections=12
def rad(t):return 3.65+23.85*(max(0,cos(t*pi/2))**.56)*(1-.23*t)
for i in range(levels):
    t0=i/levels;t1=(i+1)/levels;r0,r1=rad(t0),rad(t1);z0,z1=54+36*t0,54+36*t1
    for k in range(8):
        for j in range(sections):
            a=j/sections;b=(j+1)/sections
            m=['Terracotta','Terracotta light','Terracotta dark'][(i+j//5+k)%3] if i%7==0 else 'Terracotta'
            if j==0 or j==sections-1:m='Carrara marble'
            face(m,[octp(k,a,r0,z0),octp(k,b,r0,z0),octp(k,b,r1,z1),octp(k,a,r1,z1)])
# Marble lantern: stepped octagonal base, eight dark openings, tapered roof, orb and cross.
octband('Carrara marble',4.8,4.8,89.6,92.2)
octband('Prato green',4.9,4.9,91.5,92.05)
octband('Carrara marble',3.6,3.6,92.2,105.2)
for k in range(8):
    face('Dark window',[octp(k,.17,3.69,94),octp(k,.83,3.69,94),octp(k,.83,3.69,101.5),octp(k,.5,3.69,102.8),octp(k,.17,3.69,101.5)])
    for f in (.12,.88):face('Carrara marble',[octp(k,f-.04,3.80,93),octp(k,f+.04,3.80,93),octp(k,f+.04,3.80,104),octp(k,f-.04,3.80,104)])
octband('Carrara marble',4.2,4.2,104.8,106.0)
octband('Carrara marble',4.2,.8,106.0,112.5)
octband('Gold',.8,.65,112.5,114.0)
box('Gold',DX,CY,114.8,.43,.43,2.4);box('Gold',DX,CY,115.1,2,.4,.4)

# Main western Gothic facade. Original modeled panel ornament, not a texture.
FX=19.0
def front(m,u0,u1,z0,z1,depth=.0):
    x=FX-depth;face(m,[(x,CY+u1,z0),(x,CY+u0,z0),(x,CY+u0,z1),(x,CY+u1,z1)])
def frontpoly(m,pts,depth):face(m,[(FX-depth,CY+y,z) for y,z in pts])
def arch(m,center,width,bottom,top,depth):
    r=width/2;shoulder=top-width*.7
    frontpoly(m,[(center-r,bottom),(center+r,bottom),(center+r,shoulder),(center+r*.65,shoulder+(top-shoulder)*.48),(center,top),(center-r*.65,shoulder+(top-shoulder)*.48),(center-r,shoulder)],depth)
front('Carrara marble',-20.7,20.7,0,28.5,.04)
frontpoly('Carrara marble',[(-10.6,28.5),(10.6,28.5),(10.6,43),(6.5,43),(0,45.0),(-6.5,43),(-10.6,43)],.04)
for z in [1,4.1,9.2,15.2,20.1,24.2,28.3]:
    front('Prato green',-20.5,20.5,z,z+.45,.13)
    front('Pink marble',-20.5,20.5,z+.55,z+.8,.13)
for u in [-20.2,-12,-7,7,12,20.2]:
    front('Prato green',u-.18,u+.18,.5,30.5,.17)
    front('Carrara marble',u-.07,u+.07,.5,30.5,.2)
for center,width,height in [(-13.8,5.2,11.0),(0,7.4,15.0),(13.8,5.2,11.0)]:
    arch('Prato green',center,width+1.4,.15,height+1.7,.22)
    arch('Pink marble',center,width+.7,.17,height+.8,.26)
    arch('Carrara marble',center,width+.25,.18,height+.35,.30)
    arch('Bronze portal',center,width,.24,height,.35)
    front('Shadowed stone',center-.035,center+.035,.27,height-width*.75,.39)
    # Triangular gable over each portal.
    frontpoly('Prato green',[(center-width*.75,height+1.3),(center+width*.75,height+1.3),(center,height+5.0)],.28)
    frontpoly('Carrara marble',[(center-width*.54,height+1.75),(center+width*.54,height+1.75),(center,height+4.2)],.30)
# Rose window and smaller nave aisle roses with radial tracery.
def rose(u,z,r):
    def disk(m,rr,d):frontpoly(m,[(u+rr*cos(i*2*pi/48),z+rr*sin(i*2*pi/48)) for i in range(48)],d)
    disk('Prato green',r+.6,.32);disk('Pink marble',r+.35,.35);disk('Carrara marble',r,.38);disk('Dark window',r-.35,.43)
    for i in range(12):
        t=2*pi*i/12;dt=.015
        frontpoly('Carrara marble',[(u,z),(u+(r-.35)*cos(t-dt),z+(r-.35)*sin(t-dt)),(u+(r-.35)*cos(t+dt),z+(r-.35)*sin(t+dt))],.46)
    disk('Carrara marble',r*.16,.47)
rose(0,31,5.1);rose(-15.7,24.2,2.25);rose(15.7,24.2,2.25)
# Bell tower measured 15m square / 84.7m tall; municipal coordinate from
# Wikimedia object location converted with QGIS EPSG:4326 -> EPSG:3003.
tower_start={m:len(fs) for m,(vs,fs) in groups.items()}
TX,TY=geo['center']
U=geo['door'][1]-TY; W=6.55
# Actual tower is separate from cathedral. Outer corner piers reach ~15 m;
# the main shaft is recessed, with a genuinely open rectangular east doorway.
box('Carrara marble',TX,TY,44.95,2*W,2*W,78.1)
for sx in (-1,1):
 for sy in (-1,1):box('Carrara marble',TX+sx*6.70,TY+sy*6.70,42.0,1.50,1.50,84)
box('Carrara marble',TX-W+.70,TY,2.95,1.4,2*W,5.9)
for sy in (-1,1):box('Carrara marble',TX,TY+sy*(W-.7),2.95,2*W,1.4,5.9)
for a,b in [(-W,U-.81),(U+.81,W)]:
 box('Carrara marble',TX+W-.70,TY+(a+b)/2,2.95,1.4,b-a,5.9)
box('Carrara marble',TX+W-.70,TY+U,4.45,1.4,1.62,2.9)
box('Shadowed stone',TX,TY,2.52,.18,2*W,5.04)
# East portal floor ties the opening to the public piazza.
box('Piazza stone',TX+W-1,TY+U,.02,2.6,1.62,.04)
# Local Three-coordinate portal converted to world Blender coordinates.
def pf(m,pts):face(m,[(TX+x,TY-z,y) for x,y,z in pts])
def pb(m,x,y,z,dx,dy,dz):box(m,TX+x,TY-z,y,dx,dz,dy)
giotto_portal(pf,pb,-U,W)
for z,w,h in [(1.1,15.5,1.3),(16,15.35,1.25),(27.0,15.4,1.1),(43,15.55,1.3),(59,15.55,1.2),(75,15.6,1.25),(83.9,16.5,1.6)]:
    if z<3:
        # Base moulding follows walls rather than sealing the east door.
        for m,zz,hh,ww in [('Prato green',z,h*.5,w),('Carrara marble',z+h*.3,h*.45,w+.2)]:
            box(m,TX-ww/2+.3,TY,zz,.6,ww,hh)
            for sy in (-1,1):box(m,TX,TY+sy*(ww/2-.3),zz,ww,.6,hh)
            for a,b in [(-ww/2,U-.81),(U+.81,ww/2)]:box(m,TX+W+.05,TY+(a+b)/2,zz,.62,b-a,hh)
    else:
        box('Prato green',TX,TY,z,w,w,h*.5);box('Carrara marble',TX,TY,z+h*.3,w+.20,w+.20,h*.45)
for side in range(4):
    a=side*pi/2;nx,ny=cos(a),sin(a);tx,ty=-ny,nx
    def tpos(u,z,d):return(TX+nx*(W+d)+tx*u,TY+ny*(W+d)+ty*u,z)
    def tquad(m,u0,u1,z0,z1,d):
        face(m,[tpos(u0,z0,d),tpos(u1,z0,d),tpos(u1,z1,d),tpos(u0,z1,d)])
    def tarch(m,u,w,z0,z1,d):
        face(m,[tpos(u-w/2,z0,d),tpos(u+w/2,z0,d),tpos(u+w/2,z1-w*.65,d),tpos(u,z1,d),tpos(u-w/2,z1-w*.65,d)])
    for u in (-6.75,6.75):tquad('Prato green',u-.32,u+.32,0,83.1,.08)
    for z in [5,11,19,23,30,39,47,55,63,72,78]:
        tquad('Prato green',-7.2,7.2,z,z+.33,.065)
        tquad('Pink marble',-7.0,7.0,z+.44,z+.72,.075)
    for z in [19,29]:
        for u in [-4.5,0,4.5]:
            if side==0 and z==3 and abs(u-U)<2.6:continue
            tquad('Prato green',u-1.3,u+1.3,z,z+2.9,.085)
            tquad('Pink marble',u-1.1,u+1.1,z+.2,z+2.7,.11)
    for z0,z1,count in [(33,41,2),(46,57,2),(62,73,2),(76.5,82.5,3)]:
        for j in range(count):
            u=-4.8+9.6*(j+.5)/count
            ww=8.8/count
            tarch('Prato green',u,ww,z0,z1,.13)
            tarch('Carrara marble',u,ww-.45,z0+.5,z1-.65,.17)
            tarch('Dark window',u,ww-.85,z0+.8,z1-1.1,.22)
            tquad('Carrara marble',u-.12,u+.12,z0+.8,z1-1.5,.26)
reliefs=tower_reliefs(face,TX,TY,W,U)
assert len(reliefs)==54
base_cleanup=clean_giotto_base(groups,tower_start,TX,TY)
print('GIOTTO_BASE_CLEANUP',json.dumps(base_cleanup),flush=True)
# Baptistery octagonal cap follows the GIS footprint; decorative roof and marble.
BX,BY=-26.9,341.55
octband('Roof lead',17.5,3.2,22.0,29.5,BX,BY)
octband('Carrara marble',3.2,2.8,29.5,31.0,BX,BY)
octband('Roof lead',2.8,.6,31,33,BX,BY)

objs=[]
for m,(vs,fs) in groups.items():
    mesh=bpy.data.meshes.new('Duomo | '+m);mesh.from_pydata(vs,[],fs);mesh.update()
    o=bpy.data.objects.new('Duomo | '+m,mesh);col.objects.link(o);o.data.materials.append(mats[m]);objs.append(o)
for o in objs:o.select_set(True)
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.context.view_layer.objects.active=objs[0]
for s in bpy.data.screens:
    for a in s.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.shading.type='SOLID';a.spaces.active.shading.color_type='MATERIAL'
            a.spaces.active.region_3d.view_location=(80,342,36);a.spaces.active.region_3d.view_distance=220
            a.spaces.active.region_3d.view_rotation=Vector((.4,.7,1)).to_track_quat('Z','Y')
bpy.context.preferences.filepaths.save_version=0
stage=os.getenv('GIOTTO_STAGE')=='1'
blend=OUT/('florence-duomo-exterior.giotto-staged.blend' if stage else 'florence-duomo-exterior.blend')
glb=(OUT/'florence-duomo-exterior.giotto-staged.glb' if stage else WEB/'florence-duomo-exterior.glb')
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False)
manifest={'cathedralFootprintId':cat['id'],'baptisteryFootprintId':bapt['id'],'domeExternalDiameterM':55,'domeLanternBaseM':90,'totalDomeHeightM':116,'bellTowerHeightM':84.7,'bellTowerBaseM':15,'approximateDetails':True,'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objs),'glbBytes':glb.stat().st_size}
manifest['giottoReliefs']={'hexagonal':26,'lozenge':28,'approximateOriginalGeometry':True,'sources':relief_sources,'baseCleanup':base_cleanup}
(OUT/('duomo-manifest.giotto-staged.json' if stage else 'duomo-manifest.json')).write_text(json.dumps(manifest,indent=2),encoding='utf8')
(OUT/'giotto-relief-panels.json').write_text(json.dumps({'panels':reliefs,'sources':relief_sources,'note':'Reconstructed iconographic subjects and order; not surveyed or scanned. Originals in Opera Museum, exterior replicas.'},indent=2),encoding='utf8')
print('DUOMO_STATS '+json.dumps(manifest))
