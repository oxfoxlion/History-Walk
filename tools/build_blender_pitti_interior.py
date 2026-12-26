"""Sala Bianca, Palazzo Pitti: representative playable interpretation.
Reference: Uffizi Galleries official room detail and first-floor plan (2018); scale
estimated from the OSM-derived 35.69 × 50.14 m Ammannati courtyard. Not a survey.
No photographs or paintings used as textures. All relief and furniture are original geometry.
"""
from pathlib import Path
from collections import defaultdict
from math import pi,sin,cos,sqrt
from mathutils import Vector
import bpy,json

ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
S.unit_settings.system='METRIC'
S['source']='Uffizi Galleries, Sala Bianca; Pitti first-floor plan, 2018'
S['accuracy']='Approximation of one room, dimensions inferred from published diagram and OSM courtyard, decoration inspired by museum reference'
C=defaultdict(lambda:[[],[]])
W,L,H=13.0,29.5,7.9
X=W/2
def col(a):
    def l(v):
        v=int(v,16)/255
        return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(l(a[i:i+2]) for i in (0,2,4))+(1,)
PALETTE={
 'wall':'eee6d7','pink':'e7d7ce','green':'d9dfd2','ochre':'eddfc2',
 'white':'fff8e9','shade':'f1e8d2','relief':'fbf0db','cornice':'ddceb5','floor':'d7c6a3','floorLine':'bbaa88',
 'marble':'866e5b','marbleLight':'b39a81','gold':'bc9742','bronze':'826b3b','wood':'70442b','woodInset':'8a5c39',
 'mirror':'958f87','mirrorLight':'cfcbbf','window':'a8c9cc','curtain':'fffbe9','curtainShadow':'e5dbcd',
 'crystal':'c4d3d3','facet':'f5faf3','candle':'eee7c6','bulb':'fff1c7'
}
def face(m,pts):
    if len(pts)<3:return
    v,f=C[m];n=len(v);v.extend(pts);f.append(tuple(range(n,n+len(pts))))
def box(m,c,d):
    x,y,z=c; a,b,h=[i/2 for i in d]
    p=[(x+i*a,y+j*b,z+k*h) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[p[i] for i in f])
def ell(m,c,r,n=10,rings=6):
    v=[]
    for i in range(rings+1):
        t=pi*i/rings
        v.append([(c[0]+r[0]*sin(t)*cos(2*pi*j/n),c[1]+r[1]*sin(t)*sin(2*pi*j/n),c[2]+r[2]*cos(t)) for j in range(n)])
    for i in range(rings):
        for j in range(n):face(m,[v[i][j],v[i+1][j],v[i+1][(j+1)%n],v[i][(j+1)%n]])
def tube(m,points,r=.035,n=7):
    if len(points)<2:return
    q=[Vector(p) for p in points];rings=[]
    for i,p in enumerate(q):
        vec=(q[min(len(q)-1,i+1)]-q[max(0,i-1)]).normalized()
        if vec.length<.01:vec=Vector((0,0,1))
        right=vec.cross(Vector((0,0,1)))
        if right.length<.01:right=vec.cross(Vector((0,1,0)))
        right.normalize();up=vec.cross(right).normalized()
        rings.append([tuple(p+r*(right*cos(2*pi*j/n)+up*sin(2*pi*j/n))) for j in range(n)])
    for i in range(len(rings)-1):
        for j in range(n):face(m,[rings[i][j],rings[i+1][j],rings[i+1][(j+1)%n],rings[i][(j+1)%n]])
    face(m,rings[0][::-1]);face(m,rings[-1])
def cyl(m,x,y,z,r,h,n=10,top=None):
    top=r if top is None else top
    b=[(x+r*cos(j*2*pi/n),y+r*sin(j*2*pi/n),z-h/2) for j in range(n)]
    t=[(x+top*cos(j*2*pi/n),y+top*sin(j*2*pi/n),z+h/2) for j in range(n)]
    face(m,b[::-1]);face(m,t)
    for j in range(n):face(m,[b[j],b[(j+1)%n],t[(j+1)%n],t[j]])
# Four wall coordinate systems: wall's tangential station u, height z, positive inward protrusion d.
def local(side,u,z,d):
    return {'west':(-X+d,u,z),'east':(X-d,u,z),'south':(u,d,z),'north':(u,L-d,z)}[side]
def wb(m,side,u,z,d,w,h,thick):
    p=[local(side,u+a*w/2,z+b*h/2,d+c*thick/2) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    # glTF double sided; recalc normals afterward.
    for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[p[i] for i in f])
def wt(m,side,uv,d,r=.027,n=7):
    tube(m,[local(side,u,z,d) for u,z in uv],r,n)
def walloval(m,side,u,z,d,a,b,rr=.028):
    wt(m,side,[(u+a*cos(j*2*pi/40),z+b*sin(j*2*pi/40)) for j in range(41)],d,rr)
def relief(m,side,u,z,d,ru,rz,rd=.045):
    p=local(side,u,z,d)
    ell(m,p,(rd,ru,rz) if side in ('west','east') else (ru,rd,rz),8,4)
def rosette(side,u,z,d,r=.16):
    relief('cornice',side,u,z,d,.55*r,.55*r,.05)
    for j in range(8):
        a=j*pi/4
        relief('white',side,u+sin(a)*r*.58,z+cos(a)*r*.58,d+.026,r*.36,r*.30,.06)
    relief('gold',side,u,z,d+.06,r*.21,r*.21,.045)
def foliage(side,u,z,d,width,height,flip=1):
    # Symmetric foliate plaster carving; stems and tapered leafy ribs, not photo projection.
    uv=[(u,z)]
    for j in range(1,15):
        a=j/14
        uv.append((u+flip*width*sin(a*pi*.85),z+height*a))
    wt('relief',side,uv,d,.038)
    for j in range(1,12):
        a=j/13; uu=u+flip*width*sin(a*pi*.85); zz=z+height*a
        relief('white',side,uu+flip*.075,zz+.06,d+.025,.13,.06,.05)
def pilaster(side,u):
    wb('marble',side,u,.27,.18,.80,.54,.35)
    wb('cornice',side,u,.60,.20,.76,.12,.38)
    wb('white',side,u,.78,.18,.69,.20,.31)
    wb('shade',side,u,3.74,.123,.55,5.72,.245)
    for k in range(7):
        p=u+(k-3)*.067
        wt('white',side,[(p,.94),(p,6.42)],.267,.027,7)
    for z,w,t in [(6.62,.65,.14),(6.78,.78,.13),(6.91,.91,.12)]:
        wb('white',side,u,z,.24,w,t,.43)
    for dx in (-.25,-.12,0,.12,.25):
        foliage(side,u+dx,6.37,.42,.11,.41,1 if dx>=0 else -1)
    for dx in (-.24,.24):
        walloval('relief',side,u+dx,6.79,.45,.115,.095,.044)
    wb('cornice',side,u,7.05,.20,.89,.13,.42)
def wall_finish(side,start,end,bays):
    center=(start+end)/2
    wb('wall',side,center,H/2,-.22,end-start+.38,H,.44)
    wb('marble',side,center,.24,.025,end-start,.48,.065)
    wb('marbleLight',side,center,.48,.03,end-start,.055,.075)
    for z,d,h in [(0.62,.08,.12),(7.17,.17,.16),(7.36,.27,.16),(7.57,.29,.18),(7.79,.32,.16)]:
        wb('white' if z!=7.57 else 'cornice',side,center,z,d,end-start,h,.15 if z<1 else .29)
    # Greek key band and dentil frieze; geometrically separate in depth.
    for i in range(round((end-start)/.26)):
        u=start+.13+i*.26
        wb('white',side,u,7.47,.46,.14,.10,.13)
        zz=7.68
        wt('relief',side,[(u-.11,zz-.045),(u-.11,zz+.05),(u+.075,zz+.05),(u+.075,zz-.013),(u-.025,zz-.013),(u-.025,zz+.015)],.47,.014,4)
    for u in bays:pilaster(side,u)
    # Interval stucco panels on pastel background above mirrors and openings.
    for a,b in zip(bays[:-1],bays[1:]):
        if b-a<2:continue
        u=(a+b)/2;width=b-a-.94
        wb('pink' if round(u)%3==0 else 'ochre',side,u,6.5,.03,width,1.00,.05)
        walloval('relief',side,u,6.52,.16,.44,.36,.036)
        rosette(side,u,6.52,.21,.20)
        for f in (-1,1):foliage(side,u+f*.48,6.28,.16,min(1.1,width/2-.47),.54,f)
def door(side,u):
    width=2.05
    # Tall timber paired panels, richly molded segmental pediment.
    wb('wood',side,u,1.93,.065,width,3.84,.09)
    for dx in (-.53,.53):
        wb('woodInset',side,u+dx,1.91,.135,.94,3.59,.05)
        for z,h in [(1.10,1.32),(2.55,1.28)]:
            wb('wood',side,u+dx,z,.168,.72,h,.06)
            wb('woodInset',side,u+dx,z,.21,.57,h-.15,.026)
        relief('gold',side,u+dx*.23,1.37,.251,.048,.075,.03)
    for dx in (-width/2-.11,width/2+.11):
        wb('white',side,u+dx,2.02,.20,.19,4.04,.36)
        wb('cornice',side,u+dx,.19,.25,.31,.24,.46)
        wt('relief',side,[(u+dx,0.3),(u+dx,3.97)],.403,.031)
    wb('white',side,u,3.99,.24,width+.52,.27,.47)
    # Filled and outlined segmental pediment; white stucco with central relief.
    path=[(u+width*.66*cos(a*pi/32),4.13+.73*sin(a*pi/32)) for a in range(33)]
    pp=[local(side,uu,zz,.17) for uu,zz in path]
    face('shade',pp+[local(side,u-width*.66,4.13,.17),local(side,u+width*.66,4.13,.17)])
    wt('white',side,path,.34,.095,9)
    wt('relief',side,[(uu,zz-.11) for uu,zz in path],.39,.045,7)
    rosette(side,u,4.43,.38,.19)
    for f in (-1,1):foliage(side,u+f*.19,4.14,.34,.47,.32,f)
def mirror(side,u):
    w=2.20
    wb('gold',side,u,2.96,.135,w+.20,4.82,.20)
    wb('bronze',side,u,2.96,.245,w,4.60,.10)
    wb('mirror',side,u,2.96,.30,w-.18,4.40,.03)
    # Subtle beveled highlights rather than pretending to simulate a historical photograph.
    wb('mirrorLight',side,u-w*.35,2.96,.326,.08,4.31,.008)
    wb('mirrorLight',side,u+w*.36,2.96,.328,.13,4.31,.008)
    for x in (u-w/2,u+w/2):
        wt('gold',side,[(x,.65),(x,5.23)],.34,.038)
        for j in range(16):relief('gold',side,x,.74+j*.29,.38,.035,.045,.025)
    walloval('relief',side,u,5.63,.15,.52,.31,.04)
    for f in (-1,1):foliage(side,u+f*.32,5.40,.18,.55,.36,f)
    # Gilded console below the historical mirror, held to the wall (walkable center clear).
    wb('gold',side,u,.87,.35,w*.86,.10,.35)
    wb('marbleLight',side,u,.96,.35,w*.88,.10,.35)
    for d in (-.72,.72):
        wt('gold',side,[(u+d,.13),(u+d*.82,.48),(u+d,.88)],.45,.055)
def window(side,u):
    # Tall curtain folds before light-colored glazing (room is separate, no exterior replica).
    w=2.70
    wb('white',side,u,3.38,.10,w+.35,5.91,.19)
    wb('window',side,u,3.38,.213,w,5.58,.04)
    for x in (-w*.32,0,w*.32):wb('mirrorLight',side,u+x,3.38,.26,.06,5.58,.05)
    for zz in (1.8,3.8,5.55):wb('mirrorLight',side,u,zz,.26,w,.07,.05)
    wt('gold',side,[(u-w*.58,6.37),(u+w*.58,6.37)],.40,.06)
    for sg in (-1,1):
        # Drapery: folded panels taper inward at the tieback.
        pts=[]
        for k in range(17):
            f=k/16; row=[]
            for j in range(9):
                t=j/8
                width=.66+.48*abs(f-.52)
                uu=u+sg*(w/2-width*t)
                d=.43+.087*cos(t*8*pi)+.09*sin(f*pi)
                row.append(local(side,uu,6.30-f*5.58,d))
            pts.append(row)
        for k in range(16):
            for j in range(8):face('curtain' if j%3 else 'curtainShadow',[pts[k][j],pts[k+1][j],pts[k+1][j+1],pts[k][j+1]])
        wt('gold',side,[(u+sg*w*.50,3.43),(u+sg*w*.34,3.37)],.54,.07)
    rosette(side,u,6.48,.30,.15)
# Ground and walls
box('floor',(0,L/2,-.105),(W+.15,L+.15,.21))
for x in (-X+.52,X-.52):box('floorLine',(x,L/2,.002),(.052,L-.9,.004))
for y in (.52,L-.52):box('floorLine',(0,y,.002),(W-.98,.052,.004))
# Subtle herringbone-like fine inlay perimeter; open middle remains uncluttered.
for side in ('west','east','south','north'):
    long=side in ('west','east');a,b=(0,L) if long else (-X,X)
    for j in range(int((b-a)/.55)):
        u=a+.28+.55*j
        p=local(side,u,0.006,.55)
        box('marbleLight',(p[0],p[1],p[2]),(.15,.055,.007) if long else (.055,.15,.007))
bays=[.5,6.2,11.9,17.6,23.3,29.0]
for side in ('west','east'):wall_finish(side,0,L,bays)
for side in ('south','north'):wall_finish(side,-X,X,[-6.03,-2.04,2.04,6.03])
for u in (3.35,9.05,14.75,20.45,26.15):
    window('west',u)
for i,u in enumerate((3.35,9.05,14.75,20.45,26.15)):
    if i%2==0:mirror('east',u)
    else:door('east',u)
for side in ('south','north'):
    mirror(side,0);door(side,-4.05);door(side,4.05)
# Coved ceiling: flattened central panel at 10.1m plus sloping carved perimeter.
A,B=2.25,2.2;Z=10.15
box('shade',(0,L/2,Z+.12),(W-2*A,L-2*B,.24))
# slopes as true planar surfaces, matching corners without gaps.
for side in ('west','east'):
    x=-X if side=='west' else X; x2=x+ (A if side=='west' else -A)
    face('pink',[(x,0,H),(x,L,H),(x2,L-B,Z),(x2,B,Z)])
for side in ('south','north'):
    y=0 if side=='south' else L; y2=y+(B if side=='south' else -B)
    face('ochre',[(-X,y,H),(X,y,H),(X-A,y2,Z),(-X+A,y2,Z)])
def ceilpoint(x,y,depth=.0):
    # elevation at this plan point; relief hangs toward interior with positive depth
    u=min(1,(X-abs(x))/A,y/B,(L-y)/B)
    return (x,y,H+(Z-H)*u-depth)
def ct(m,vs,dep=.05,r=.035):
    tube(m,[ceilpoint(x,y,dep) for x,y in vs],r,6)
def rectceil(a,b,c,d,dep,r,m):
    ct(m,[(a,b),(c,b),(c,d),(a,d),(a,b)],dep,r)
def cmed(x,y,r=0.30):
    zz=ceilpoint(x,y,.12)[2]
    ell('relief',(x,y,zz),(r*.80,r*.80,.075),12,5)
    for j in range(10):
        t=j*2*pi/10
        ell('white',(x+cos(t)*r*.69,y+sin(t)*r*.69,zz-.044),(r*.37,r*.24,.07),8,4)
    ell('gold',(x,y,zz-.10),(r*.19,r*.19,.053),8,4)
# Architectonic ceiling divisions, perimeter moldings and smaller stucco garlands.
for i in range(3):
    a=X-A+i*.13;b=B-i*.11
    rectceil(-a,b,a,L-b,.09+i*.015,.045,'white')
for seg in range(5):
    y0=B+(L-2*B)*seg/5; y1=B+(L-2*B)*(seg+1)/5
    rectceil(-X+A+.13,y0+.13,X-A-.13,y1-.13,.07,.055,'relief')
    rectceil(-X+A+.32,y0+.32,X-A-.32,y1-.32,.09,.025,'cornice')
    cy=(y0+y1)/2
    # narrow ring in center panel, acanthus variation, original medallion geometry
    ct('white',[(1.62*cos(t*pi/24),cy+1.44*sin(t*pi/24)) for t in range(49)],.12,.068)
    ct('cornice',[(1.47*cos(t*pi/24),cy+1.30*sin(t*pi/24)) for t in range(49)],.125,.024)
    if seg in (0,2,4):cmed(0,cy,.55)
    for x in (-X+A+.5,X-A-.5):
        for y in (y0+.50,y1-.5):cmed(x,y,.23)
    for sg in (-1,1):
        x0=sg*(X-A+.31);x1=sg*(X-.33)
        for dep,r in [(.06,.053),(.16,.021)]:
            ct('white',[(x0,y0+.12),(x1,y0+.12),(x1,y1-.12),(x0,y1-.12),(x0,y0+.12)],dep,r)
        # relief medallion and leaf wreath on each sloping field
        cx=(x0+x1)/2
        ct('relief',[(cx+.50*cos(t*pi/24),cy+1.30*sin(t*pi/24)) for t in range(49)],.12,.041)
        for j in range(16):
            a=j*2*pi/16
            x=cx+.48*cos(a);y=cy+1.23*sin(a)
            z=ceilpoint(x,y,.17)[2]
            ell('white',(x,y,z),(.10,.23,.10),8,4)
        cmed(cx,cy,.32)
# Additional ornament along short-end coves.
for y in (1.10,L-1.10):
    for x in (-3.0,0,3.0):
        ct('relief',[(x+.80*cos(t*pi/24),y+.45*sin(t*pi/24)) for t in range(49)],.12,.044)
        cmed(x,y,.30)
# Crystal chandeliers: 1 large central plus 10 perimeter fixtures.
# Original decorative geometry with arching glass arms, faceted pendant drops and warm candles.
def drop(x,y,z,s=.1):
    # octagonal tapered crystal pendant, two material facets
    p0=(x,y,z+s*.94);p1=(x,y,z-s*1.10)
    ring=[(x+s*.43*cos(j*pi/4),y+s*.43*sin(j*pi/4),z) for j in range(8)]
    for j in range(8):
        face('facet' if j%2 else 'crystal',[p0,ring[j],ring[(j+1)%8]])
        face('crystal' if j%2 else 'facet',[p1,ring[(j+1)%8],ring[j]])
def lamp(x,y,s=1):
    ceiling=ceilpoint(x,y,.13)[2]
    z=5.38 if s>1 else 5.85
    cyl('gold',x,y,ceiling-.08,.18*s,.16,12,.26*s)
    tube('bronze',[(x,y,z+1.25*s),(x,y,ceiling-.13)],.028*s,8)
    for k,(r,h,hh) in enumerate([(.18,.31,.22),(.27,.53,.22),(.20,.81,.18),(.34,.02,.15)]):
        cyl('gold',x,y,z+h*s,r*s,hh*s,12,r*.62*s)
    ell('crystal',(x,y,z-.24*s),(.14*s,.14*s,.26*s),10,6)
    drop(x,y,z-.58*s,.18*s)
    for tier in range(2):
        num=12 if s>1 else (8 if tier==0 else 6)
        base=z+tier*.50*s
        rr=(.75 if tier==0 else .56)*s
        for j in range(num):
            a=j*2*pi/num+tier*pi/num;dx=cos(a);dy=sin(a)
            ro=[.14*s,.35*s,.59*s,rr,.97*rr]
            zz=[base+.34*s,base+.12*s,base-.03*s,base+.03*s,base+.29*s]
            tube('crystal',[(x+r*dx,y+r*dy,h) for r,h in zip(ro,zz)],.033*s,7)
            qx=x+rr*dx;qy=y+rr*dy;cz=base+.40*s
            cyl('gold',qx,qy,cz-.085*s,.11*s,.055*s,9,.085*s)
            cyl('candle',qx,qy,cz+.14*s,.035*s,.32*s,8)
            ell('bulb',(qx,qy,cz+.34*s),(.040*s,.040*s,.085*s),8,5)
            for k in range(2):
                r=(rr-.13*s*k)
                drop(x+r*dx,y+r*dy,base-.18*s-.12*s*k,.082*s)
            # light crystal garland linking neighboring arms
            a2=a+2*pi/num
            gar=[(x+rr*.80*cos(a+(a2-a)*k/8),y+rr*.80*sin(a+(a2-a)*k/8),base-.19*s*sin(pi*k/8)) for k in range(9)]
            tube('facet',gar,.015*s,5)
    # chandelier strings along central body
    for j in range(10):
        a=j*2*pi/10
        tube('facet',[(x+.10*s*cos(a),y+.10*s*sin(a),z+1.11*s),
                      (x+.25*s*cos(a),y+.25*s*sin(a),z+.72*s),
                      (x+.34*s*cos(a),y+.34*s*sin(a),z+.05*s)],.012*s,5)
lamp(0,L/2,1.33)
for x in (-3.5,3.5):
    for y in (4.1,10.5,19.0,25.4):lamp(x,y,.91)
lamp(0,3.05,.91);lamp(0,L-3.05,.91)
# Each material is one mesh (low draw-call overhead), recalculate normals with bmesh.
import bmesh
materials={}
for key,hexcode in PALETTE.items():
    m=bpy.data.materials.new(key);m.diffuse_color=col(hexcode);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=col(hexcode)
    p.inputs['Roughness'].default_value=.76
    if key in ('gold','bronze'):p.inputs['Metallic'].default_value=.58;p.inputs['Roughness'].default_value=.32
    if key in ('crystal','facet','mirror','mirrorLight'):p.inputs['Metallic'].default_value=.32;p.inputs['Roughness'].default_value=.24
    if key=='bulb':p.inputs['Emission Color'].default_value=col(hexcode);p.inputs['Emission Strength'].default_value=2.5
    if key=='window':p.inputs['Emission Color'].default_value=col(hexcode);p.inputs['Emission Strength'].default_value=.25
    materials[key]=m
objects=[]
for m,(v,f) in C.items():
    mesh=bpy.data.meshes.new('Sala Bianca | '+m)
    mesh.from_pydata(v,[],f);mesh.update()
    ob=bpy.data.objects.new('Sala Bianca | '+m,mesh);S.collection.objects.link(ob)
    ob.data.materials.append(materials[m]);objects.append(ob)
# Camera in room, render actual geometry. Workbench interior studio light.
camdata=bpy.data.cameras.new('White Hall interior preview');cam=bpy.data.objects.new('White Hall interior preview',camdata);S.collection.objects.link(cam)
cam.location=(0,2.7,1.78);cam.rotation_euler=(Vector((0,19,4.5))-cam.location).to_track_quat('-Z','Y').to_euler();camdata.lens=19;S.camera=cam
S.render.resolution_x=1180;S.render.resolution_y=840;S.render.resolution_percentage=100
S.render.threads_mode='FIXED';S.render.threads=2
S.render.engine='BLENDER_WORKBENCH'
sh=S.display.shading;sh.color_type='MATERIAL';sh.light='STUDIO';sh.show_cavity=True;sh.cavity_type='BOTH';sh.curvature_ridge_factor=1.15;sh.curvature_valley_factor=.8;sh.show_shadows=False
S.render.filepath=str(ROOT/'assets/qa-pitti-interior.png')
for o in bpy.context.selected_objects:o.select_set(False)
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
for s in bpy.data.screens:
    for a in s.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.shading.color_type='MATERIAL'
            a.spaces.active.region_3d.view_perspective='CAMERA'
bpy.context.preferences.filepaths.save_version=0
blend=ROOT/'assets/blender/florence-pitti-interior.blend';glb=ROOT/'public/models/florence-pitti-interior.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
stats={'name':'Sala Bianca','widthM':W,'lengthM':L,'wallHeightM':H,'ceilingHeightM':Z,'heightStatus':'visual estimate','dimensionsStatus':'estimated from published first-floor plan using OSM courtyard for reference scale','chandeliers':11,'meshCount':len(objects),'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects),'glbBytes':glb.stat().st_size,'noTextureProjection':True}
(ROOT/'assets/blender/pitti-interior-manifest.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
print('PITTI_INTERIOR_STATS',json.dumps(stats),flush=True)
bpy.ops.render.render(write_still=True)

