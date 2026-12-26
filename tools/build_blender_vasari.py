from pathlib import Path
import json,math,random,bpy
from mathutils import Vector
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/blender';WEB=ROOT/'public/models'
D=json.loads((OUT/'vasari-scene-data.json').read_text(encoding='utf8'));M=json.loads((ROOT/'src/content/vasari-interior.json').read_text(encoding='utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene['source']='Uffizi Galleries and OpenStreetMap contributors (ODbL); representative reconstructed interiors, not surveyed.'
bpy.context.preferences.filepaths.save_version=0
def coll(name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
IND=coll('01 Playable corridor · original architecture');EXT=coll('02 Approximate elevated window views');SIG=coll('03 Educational wayfinding');CAM=coll('04 QA cameras')
def lin(h):
    c=h/255;return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
mats={}
def mat(name,hexcode,emission=0,rough=.82):
    m=bpy.data.materials.new(name);m.use_nodes=True
    rgb=tuple(lin(int(hexcode[i:i+2],16)) for i in (0,2,4))+(1,)
    m.diffuse_color=rgb;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=rgb;p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=rgb;p.inputs['Emission Strength'].default_value=emission
    mats[name]=m;return m
for name,c in {'Corridor limewash ivory':'eadfc9','Ceiling lime':'f2ede0','Pietra serena':'8d8980','Arch reveal':'d2c4ad',
 'Floor grout mortar':'88614e','Floor tile 0':'bc8465','Floor tile 1':'b57a5f','Floor tile 2':'c28c6d','Floor tile 3':'bd8969','Floor tile 4':'ab7359',
 'Timber walnut':'684b37','Timber inner':'977052','Door panel':'7b5b42','Brass':'b6a078','Slate plaque':'544e45','Black iron':'3b3d38',
 'Garden paving':'c7b8a2','Garden wall':'b8a793','Tree trunk':'80684a','Tree leaf':'667e4c','Water':'6c9da3','Water glint':'9fbdc1','Ground':'cbbd9e','Bridge stone':'ae9d87',
 'Bridge shop pale':'e3cbb0','Bridge shop warm':'d9b795','Bridge roof':'a66045','Bridge arch dark':'8d7d66','Facade lime':'dfc8a7','Facade ochre':'cfaa78','Facade rose':'cba28c','Facade cream':'e3d4bb','Facade sandy':'c2af90','Facade stone':'ad9e84','Roof dark':'91604e','Roof red':'ac6445','Roof warm':'b77551','Distant glass':'676c67','Distant trim':'a69c84'}.items():mat(name,c)
mat('Warm lamp','f4e7bd',1.1,.4)
mat('Letter ivory','f7ead0',.1)
rng=random.Random(19)
class Batch:
    def __init__(self,col):
        self.col=col;self.v=defaultdict(list);self.f=defaultdict(list)
    def face(self,m,verts):
        if len(verts)<3:return
        idx=len(self.v[m]);self.v[m].extend(verts);self.f[m].append(tuple(range(idx,idx+len(verts))))
    def box(self,m,center,axes,size):
        x,y,z=center;u,v=axes;w,d,h=size
        p=[(x+s*u[0]*w/2+t*v[0]*d/2,y+s*u[1]*w/2+t*v[1]*d/2,z+k*h/2) for k in [-1,1] for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        for q in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:self.face(m,[p[i] for i in q])
    def finish(self):
        out=[]
        for m,verts in self.v.items():
            mesh=bpy.data.meshes.new(m);mesh.from_pydata(verts,[],self.f[m]);mesh.validate();mesh.update()
            o=bpy.data.objects.new(m,mesh);self.col.objects.link(o);o.data.materials.append(mats[m]);out.append(o)
        return out
I=Batch(IND);E=Batch(EXT)
P=D['path'];R=D['floor'];Z=3.8
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def seg(a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy);return L,(dx/L,dy/L)
def pos(a,u,n,t,d,z):return (a[0]+u[0]*t+n[0]*d,a[1]+u[1]*t+n[1]*d,z)
def amid(a,b):return ((a[0]+b[0])/2,(a[1]+b[1])/2)
def nearest(p):
    best=(1e6,0,None,0,None);cum=0
    for i,(a,b) in enumerate(zip(P,P[1:])):
        L,u=seg(a,b);t=max(0,min(L,(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]));q=(a[0]+t*u[0],a[1]+t*u[1]);dist=math.dist(p,q)
        if dist<best[0]:best=(dist,cum+t,u,i,q)
        cum+=L
    return best
def in_ring(p,r):
    x,y=p;inside=False
    for a,b in zip(r,r[1:]+r[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return inside
def poly_at(r,z):
    q=[(x,y,z) for x,y in r]
    return q if area(r)>0 else list(reversed(q))
# Main joined interior floor and plaster ceiling; original terracotta tiles
# generated as geometric inset panels, not photographic textures.
for t in D['floorTriangles']:
    I.face('Floor grout mortar',poly_at(t,0.0))
    c=(sum(p[0] for p in t)/3,sum(p[1] for p in t)/3)
    if not in_ring(c,D['garden']):I.face('Ceiling lime',list(reversed(poly_at(t,Z))))
for t in D['gardenTriangles']:I.face('Garden paving',poly_at(t,.025))
for tile in D['floorTiles']:
    I.face('Floor tile '+str(tile['color']),poly_at(tile['ring'],.012))
# Walkway has genuinely open window apertures. Pick 73 representative windows,
# favoring the riverside and bridge sectors; no claim of exact measured placement.
sgn=1 if area(R)>0 else -1
edges=[];candidates=[]
for i,(a,b) in enumerate(zip(R,R[1:]+R[:1])):
    L,u=seg(a,b)
    if L<.04:continue
    n=(u[1]*sgn,-u[0]*sgn);mid=amid(a,b);_,d,pathu,_,q=nearest(mid)
    edges.append((i,a,b,L,u,n))
    if L<3.3:continue
    num=max(1,int(L/5.4))
    for j in range(num):
        t=(j+.5)*L/num;point=pos(a,u,n,t,0,0);_,d,pu,pi,q=nearest(point[:2])
        if d<9 or d>D['length']-4:continue
        side=n[0]*(-pu[1])+n[1]*pu[0]
        # River side of the quay, both sides on Ponte Vecchio, then intermittent viewing bays.
        river_side=(140<d<301 and n[1]<0)
        bridge=(302<d<391)
        if 140<d<301 and not river_side:continue
        if d<140 or d>391:
            if side<.18:continue
        elif not bridge and not river_side:continue
        if t<1.0 or L-t<1.0:continue
        central=347<d<370 and n[0]<-.35
        candidates.append((i,t,d,central,bridge,river_side))
# Evenly distribute all regular windows; preserve representative central triplet.
forced=sorted([x for x in candidates if x[3]],key=lambda q:abs(q[2]-358))[:3]
regular=[q for q in candidates if q not in forced]
regular.sort(key=lambda q:q[2])
need=min(73-len(forced),len(regular))
chosen=forced+[regular[min(len(regular)-1,round(j*(len(regular)-1)/max(1,need-1)))] for j in range(need)] if need else forced
windows=defaultdict(list)
for i,t,d,central,bridge,river in chosen:windows[i].append((t,d,central))
# Physical 24cm walls. Window openings are real absent faces; edge reveals are solid.
def wallbox(a,u,n,t0,t1,z0,z1,material='Corridor limewash ivory',depth=.22,offset=0):
    if t1-t0<.005 or z1-z0<.005:return
    center=pos(a,u,n,(t0+t1)/2,offset+depth/2,(z0+z1)/2)
    I.box(material,center,(u,n),(t1-t0,depth,z1-z0))
for i,a,b,L,u,n in edges:
    mid=amid(a,b);is_garden=(mid[0]-P[-1][0])*D['endDir'][0]+(mid[1]-P[-1][1])*D['endDir'][1]>-1.5 and nearest(mid)[1]>D['length']-3
    if is_garden:
        wallbox(a,u,n,0,L,0,.78,'Garden wall',.23)
        wallbox(a,u,n,0,L,.78,.88,'Pietra serena',.34,-.055)
        continue
    cursor=0
    for t,d,central in sorted(windows[i]):
        hw=min(.96 if central else .60,t-.15,L-t-.15)
        if hw<.34:continue
        lo,hi=t-hw,t+hw;jamb=.88;top=3.10 if central else 2.78
        if lo<cursor+.08:continue
        wallbox(a,u,n,cursor,lo,0,Z)
        wallbox(a,u,n,lo,hi,0,jamb)
        wallbox(a,u,n,lo,hi,top,Z)
        # Deep reveals, projecting pietra serena sill and walnut frames.
        wallbox(a,u,n,lo-.09,hi+.09,jamb-.09,jamb+.01,'Pietra serena',.35,-.085)
        wallbox(a,u,n,lo-.065,lo+.075,jamb,top,'Timber walnut',.19,.015)
        wallbox(a,u,n,hi-.075,hi+.065,jamb,top,'Timber walnut',.19,.015)
        wallbox(a,u,n,lo,hi,top-.09,top+.035,'Timber walnut',.19,.015)
        wallbox(a,u,n,lo,hi,jamb+.015,jamb+.105,'Timber walnut',.19,.015)
        wallbox(a,u,n,t-.024,t+.024,jamb+.10,top-.09,'Timber inner',.14,.035)
        if central:wallbox(a,u,n,lo+.06,hi-.06,1.89,1.925,'Timber inner',.14,.035)
        # No opaque glass substitute; actual three-dimensional scenic proxies beyond.
        cursor=hi
    wallbox(a,u,n,cursor,L,0,Z)
    # Lightly projecting trim: useful depth cue at floor and ceiling.
    wallbox(a,u,n,0,L,.035,.13,'Pietra serena',.055,-.055)
    wallbox(a,u,n,0,L,Z-.17,Z-.105,'Arch reveal',.05,-.05)
# Repeated understated ceiling light fixtures, raised decorative transverse beams
# separated from walking area. Not a copy of actual installation.
for i,(a,b) in enumerate(zip(P,P[1:])):
    L,u=seg(a,b);n=(-u[1],u[0])
    if L<7:continue
    for t in range(5,int(L)-2,11):
        center=pos(a,u,n,t,0,Z-.13)
        I.box('Ceiling lime',center,(u,n),(.16,3.7,.23))
        I.box('Black iron',pos(a,u,n,t+.2,0,Z-.105),(u,n),(.46,.16,.11))
        I.box('Warm lamp',pos(a,u,n,t+.2,0,Z-.18),(u,n),(.32,.11,.04))
# D19 gallery: restrained monumental trim and blank stone niches rather than
# invented artwork. The actual room is not claimed to be surveyed.
A=P[0];u=D['startDir'];n=(-u[1],u[0])
for t in [-4.7,3.4]:
    for d in [-4.3,4.3]:
        I.box('Pietra serena',pos(A,u,n,t,d,.14),(u,n),(.65,.58,.28))
        I.box('Pietra serena',pos(A,u,n,t,d,1.91),(u,n),(.40,.38,3.30))
        I.box('Pietra serena',pos(A,u,n,t,d,3.59),(u,n),(.64,.57,.17))
# Garden landing hedges, potted plants and raised portal threshold.
A=P[-1];u=D['endDir'];n=(-u[1],u[0])
for t in (3.5,9.3):
    for d in (-3.30,3.30):
        I.box('Garden wall',pos(A,u,n,t,d,.24),(u,n),(.75,.74,.48))
        center=pos(A,u,n,t,d,1.01)
        # Low-poly rounded shrubs, not placeholder cubes.
        rows=7;cols=12
        vs=[]
        for row in range(rows+1):
            phi=math.pi*row/rows
            vs.append([(center[0]+.35*math.sin(phi)*math.cos(2*math.pi*j/cols),center[1]+.35*math.sin(phi)*math.sin(2*math.pi*j/cols),center[2]+.60*math.cos(phi)) for j in range(cols)])
        for row in range(rows):
            for j in range(cols):
                I.face('Tree leaf',[vs[row][j],vs[row+1][j],vs[row+1][(j+1)%cols],vs[row][(j+1)%cols]])
I.box('Pietra serena',pos(A,u,n,10.6,0,.045),(u,n),(.25,6.9,.09))
# Original garden exit marker, inspired by Florentine pietra-serena arches;
# not purported to reproduce the Grotto's elaborate actual façade.
for side in (-1,1):
    I.box('Pietra serena',pos(A,u,n,10.50,1.87*side,.17),(u,n),(.56,.68,.34))
    I.box('Garden wall',pos(A,u,n,10.50,1.87*side,1.02),(u,n),(.43,.47,1.42))
    I.box('Pietra serena',pos(A,u,n,10.50,1.87*side,1.78),(u,n),(.56,.64,.20))
for idx in range(18):
    a0=math.pi*idx/18;a1=math.pi*(idx+1)/18
    def av(angle,r,t):
        return pos(A,u,n,t,math.cos(angle)*r,1.77+math.sin(angle)*r)
    r0,r1=1.61,2.11
    v=[av(a0,r0,10.25),av(a1,r0,10.25),av(a1,r1,10.25),av(a0,r1,10.25),av(a0,r0,10.75),av(a1,r0,10.75),av(a1,r1,10.75),av(a0,r1,10.75)]
    for f in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(3,2,6,7),(0,3,7,4),(1,5,6,2)]:
        I.face('Pietra serena' if idx%2 else 'Garden wall',[v[i] for i in f])
# Terrain/river at lower elevations. No photographs/imagery are projected.
for t in D['groundTriangles']:E.face('Ground',poly_at(t,-10.8))
for t in D['waterTriangles']:E.face('Water',poly_at(t,-12.6))
for ring in D.get('waterRings',[]):
    for a,b in zip(ring,ring[1:]+ring[:1]):
        E.face('Bridge stone',[(a[0],a[1],-12.6),(b[0],b[1],-12.6),(b[0],b[1],-10.8),(a[0],a[1],-10.8)])
for b in D['buildings']:
    h=min(29,b['height']);base=-10.82;top=base+h
    r=b['rings'][0];fac=['Facade lime','Facade ochre','Facade rose','Facade cream','Facade sandy','Facade stone'][sum(ord(ch) for ch in b['id'])%6]
    roof=['Roof dark','Roof red','Roof warm'][sum(ord(ch) for ch in b['id'])%3]
    for t in b['triangles']:E.face(roof,poly_at(t,top))
    for ring in b['rings']:
        orientation=1 if area(ring)>0 else -1
        for a,c in zip(ring,ring[1:]+ring[:1]):
            L,u=seg(a,c);n=(u[1]*orientation,-u[0]*orientation)
            if L<.02:continue
            E.face(fac,[(a[0],a[1],base),(c[0],c[1],base),(c[0],c[1],top),(a[0],a[1],top)])
            if L<2.7 or b.get('distanceM',0)>135:continue
            count=max(1,min(15,round(L/3.1)));step=L/count;floors=min(8,max(1,round(h/3.3)))
            for j in range(count):
                t=(j+.5)*step;w=min(.69,step*.28)
                for level in range(floors):
                    y0=base+level*h/floors+.8;y1=min(top-.25,y0+min(1.6,h/floors*.53))
                    if y1<y0+.25:continue
                    E.face('Distant trim',[pos(a,u,n,t-w-.08,.047,y0-.07),pos(a,u,n,t+w+.08,.047,y0-.07),pos(a,u,n,t+w+.08,.047,y1+.07),pos(a,u,n,t-w-.08,.047,y1+.07)])
                    E.face('Distant glass',[pos(a,u,n,t-w,.065,y0),pos(a,u,n,t+w,.065,y0),pos(a,u,n,t+w,.065,y1),pos(a,u,n,t-w,.065,y1)])
# Bridge decks from public mapped surface. Original approximation of recognizable
# arches, Ponte Vecchio's roofed shops and neighboring river bridges.
for bd in D['bridges']:
    for t in bd['triangles']:E.face('Bridge stone',poly_at(t,-8.25))
    if len(bd['line'])<2:continue
    a,b=bd['line'][0],bd['line'][-1];L,u=seg(a,b);n=(-u[1],u[0]);old=bd['name']=='Ponte Vecchio'
    if L<10:continue
    width=18 if old else 12
    spans=3 if old or 'Trinita' in bd['name'] else 4;step=L/spans
    for side in (-1,1):
        d=side*width/2
        for j in range(spans):
            start=j*step;finish=(j+1)*step
            for k in range(12):
                t0=start+step*k/12;t1=start+step*(k+1)/12
                def arch(t):
                    f=(t-start)/step
                    return -12.7+3.8*math.sqrt(max(0,1-(2*f-1)**2))
                E.face('Bridge stone',[pos(a,u,n,t0,d,arch(t0)),pos(a,u,n,t1,d,arch(t1)),pos(a,u,n,t1,d,-8.25),pos(a,u,n,t0,d,-8.25)])
        E.box('Bridge stone',pos(a,u,n,L/2,d,-7.98),(u,n),(L,.42,.5))
    if old:
        for side in (-1,1):
            for j in range(12):
                if j in [5,6]:continue
                t=(j+.5)*L/12;w=L/12-.16
                d=side*7.3
                E.box('Bridge shop pale' if j%2 else 'Bridge shop warm',pos(a,u,n,t,d,-5.1),(u,n),(w,6.2,5.8))
                # Sloping terracotta roofs stay below the playable corridor.
                z0=-2.2;z1=-.7
                p=pos(a,u,n,t-w/2,d-3.13,z0);q=pos(a,u,n,t+w/2,d-3.13,z0);r=pos(a,u,n,t+w/2,d,z1);s=pos(a,u,n,t-w/2,d,z1)
                E.face('Bridge roof',[p,q,r,s]);p=pos(a,u,n,t-w/2,d+3.13,z0);q=pos(a,u,n,t+w/2,d+3.13,z0)
                E.face('Bridge roof',[s,r,q,p])
                # Facing the river; windows and stone bracket silhouette.
                for dz in (-.62,.72):
                    E.box('Distant glass',pos(a,u,n,t+dz,d+side*3.13,-4.3),(u,n),(.65,.06,1.15))
# Educational signs mounted on corridor walls. Labels are not historical plaques.
def add_text(label,point,tangent,normal,z=2.38,size=.20):
    # Blender text XY plane: local x along wall; local y up; local z faces inside.
    c=bpy.data.curves.new('Sign '+label,'FONT');c.body=label;c.align_x='CENTER';c.align_y='CENTER';c.size=size;c.extrude=.0015
    o=bpy.data.objects.new('Guide '+label,c);SIG.objects.link(o);o.data.materials.append(mats['Letter ivory'])
    from mathutils import Matrix
    v=Vector((tangent[0],tangent[1],0));w=Vector((0,0,1));normal=Vector((normal[0],normal[1],0))
    if v.cross(w).dot(normal)<0:v=-v
    o.matrix_world=Matrix((v,w,normal)).transposed().to_4x4();o.location=(point[0],point[1],z)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
    return bpy.context.object
signlabels=['UFFIZI   D19','1565   CORRIDOIO VASARIANO','LUNGARNO','PONTE VECCHIO','TORRE DEI MANNELLI','SANTA FELICITA','COLLEZIONI MEDICEE','BOBOLI / PALAZZO PITTI']
signs=[]
Aend=P[-1];eu=D['endDir'];en=(-eu[1],eu[0])
I.box('Slate plaque',pos(Aend,eu,en,10.1,0,3.54),(eu,en),(.14,1.98,.27))
signs.append(add_text('BOBOLI / PITTI',pos(Aend,eu,en,10.01,0,0),en,(-eu[0],-eu[1]),3.54,.17))
for d in [-1,1]:
    for t0 in [-3.2,.1]:
        center=pos(P[0],D['startDir'],(-D['startDir'][1],D['startDir'][0]),t0,4.57*d,2.13)
        ru=D['startDir'];rn=(-ru[1],ru[0])
        I.box('Timber walnut',center,(ru,rn),(1.35,.07,1.02))
        I.box('Arch reveal',pos(P[0],ru,rn,t0,(4.49)*d,2.13),(ru,rn),(1.24,.035,.91))
        I.box('Slate plaque',pos(P[0],ru,rn,t0,(4.453)*d,2.33),(ru,rn),(1.04,.022,.22))
        headings=['UFFIZI 1560','MEDICI 1565']
        signs.append(add_text(headings[0 if t0<0 else 1],pos(P[0],ru,rn,t0,(4.435)*d,0),ru,(-rn[0]*d,-rn[1]*d),2.33,.13))
        for k in range(3):
            I.box('Pietra serena',pos(P[0],ru,rn,t0,(4.46)*d,2.06-k*.13),(ru,rn),(.95-.10*k,.012,.028))
for h,label in zip(M['highlights'],signlabels):
    pt=(h['x'],-h['z']);_,d,u,_,q=nearest(pt)
    # Locate nearest actual wall segment, avoid placing plaque as a freestanding obstacle.
    best=None
    for i,a,b,L,eu,en in edges:
        t=max(.65,min(L-.65,(pt[0]-a[0])*eu[0]+(pt[1]-a[1])*eu[1]))
        p=pos(a,eu,en,t,0,0)
        if L<1.7:continue
        # Avoid window openings and end-garden low walls.
        if any(abs(t-w[0])<1.2 for w in windows[i]):continue
        if in_ring(p[:2],D['garden']):continue
        dis=math.dist(pt,p[:2])
        if best is None or dis<best[0]:best=(dis,p,eu,en,L,t,a)
    if best is None or best[0]>10:continue
    _,p,eu,en,L,t,a=best
    width=min(2.65,max(1.35,len(label)*.105))
    I.box('Slate plaque',pos(a,eu,en,t,-.055,2.37),(eu,en),(width,.045,.36))
    signs.append(add_text(label,pos(a,eu,en,t,-.083,0),eu,(-en[0],-en[1]),2.38,.16 if len(label)>20 else .19))
# Export geometry, including local visual context. All mesh vertices remain with
# 24-bit meshopt mantissa precision to avoid thin material layers collapsing.
objects=I.finish()+E.finish()+signs
def cam(name,point,direction):
    c=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,c);CAM.objects.link(o)
    o.location=point;o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler();c.lens=24;c.clip_end=700;return o
u=D['startDir'];c0=cam('D19 gallery',(0,0,1.67),(u[0],u[1],.025))
def pathcam(name,point,index,lookside=0):
    L,u=seg(P[index],P[index+1]);n=(-u[1],u[0]);dir=(u[0]+n[0]*lookside,u[1]+n[1]*lookside,0)
    return cam(name,(point[0],point[1],1.67),dir)
cr=pathcam('North-bank elevated corridor',amid(P[4],P[5]),4,.15)
cb=pathcam('Ponte Vecchio upper corridor',amid(P[6],P[7]),6,0)
cg=pathcam('Mannelli bend',amid(P[10],P[11]),10,0)
def windowcam(name,target,west=None):
    candidates=[]
    for i,a,b,L,u,n in edges:
        for t,d,central in windows[i]:
            if west is True and n[0]>-.15:continue
            if west is False and n[0]<.15:continue
            candidates.append((abs(target-d),i,a,u,n,t,d))
    if not candidates:return cb
    _,i,a,u,n,t,d=min(candidates,key=lambda q:q[0])
    p=pos(a,u,n,t,-.90,1.64)
    return cam(name,p,(n[0],n[1],-.08))
cv=windowcam('Ponte Vecchio western view',358,True)
ce=windowcam('Ponte Vecchio eastern view',357,False)
u=D['endDir'];cgarden=cam('Boboli landing',(P[-1][0]-u[0]*4,P[-1][1]-u[1]*4,1.67),(u[0],u[1],.02))
scene.camera=c0
for scr in bpy.data.screens:
    for a in scr.areas:
        if a.type=='VIEW_3D':a.spaces.active.overlay.show_overlays=False;a.spaces.active.shading.type='SOLID';a.spaces.active.shading.color_type='MATERIAL'
scene.render.resolution_x=1100;scene.render.resolution_y=640;scene.render.resolution_percentage=100
scene.render.engine='BLENDER_WORKBENCH';scene.render.threads_mode='FIXED';scene.render.threads=2
scene.display.shading.color_type='MATERIAL';scene.display.shading.light='STUDIO';scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH';scene.display.shading.background_type='WORLD'
scene.world=bpy.data.worlds.new('Window sky');scene.world.color=(.6,.72,.77)
# Save original generated Blender file and export.
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
blend=OUT/'florence-vasari-corridor.blend';glb=WEB/'florence-vasari-corridor.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
for camera,filename in [(c0,'qa-vasari-d19'),(cr,'qa-vasari-lungarno'),(cb,'qa-vasari-ponte'),(cg,'qa-vasari-mannelli'),(cv,'qa-vasari-panoramic-west'),(ce,'qa-vasari-panoramic-east'),(cgarden,'qa-vasari-boboli')]:
    scene.camera=camera;scene.render.filepath=str(ROOT/'assets'/f'{filename}.png');bpy.ops.render.render(write_still=True)
tri=sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects)
stats={'lengthM':D['length'],'mappedLengthWithinOneMeter':D['mappedLength'],'windowOpenings':sum(len(x) for x in windows.values()),'representativeWindowCountTarget':73,'triangleCount':tri,'meshCount':len(objects),'bytes':glb.stat().st_size,'floorVertices':len(R),'highlightCount':len(M['highlights']),'sourceUrls':[x['url'] for x in M['sources']],'accuracyNote':M['accuracyNote']}
(OUT/'vasari-corridor-manifest.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding='utf8')
print('VASARI_STATS',json.dumps(stats,ensure_ascii=False))

