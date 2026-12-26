"""Original representative Mercato Centrale di San Lorenzo. Exterior OSM-derived
size/rotation; historic 1869 municipal plan establishes four zones and cross aisle.
Archea 2014 section and official market photos inform hall trusses, stalls and seating.
No photo textures, actual vendor names or surveyed interior plan claimed.
"""
from pathlib import Path
from collections import defaultdict
from math import sin,cos,pi,hypot,sqrt
from mathutils import Vector
import bpy,json,random,textwrap,sys

ROOT=Path(__file__).resolve().parents[1]
rng=random.Random(1874)
# Precise OSM-derived rectangle reference corners west/south/east etc.
W,L=70.268,82.666
X=W/2
A=(-189.659,667.073); B=(-132.15,707.475); D=(-237.402,734.566)
ux=(B[0]-A[0])/W; uy=(B[1]-A[1])/W
vx=-uy; vy=ux
origin=((A[0]+B[0])/2,(A[1]+B[1])/2)
PALETTE={
'stone':'ae9e87','stone2':'b2a48f','stone3':'a69988','trim':'d1c3ab','shadow':'756a5d',
'rediron':'85494a','darkiron':'513a36','iron':'534b46','green':'567169','glass':'a3c6c5','deepglass':'829d96',
'roof':'8a9d99','roofWarm':'cbc09d','innerwall':'eee3d2','floor':'b4b2a9','joint':'9d9992','base':'8e887f',
'wood':'926c4c','woodLight':'c8a375','darkWood':'6e523b','steel':'7f9294','white':'e3dbcd',
'cream':'e6d4ab','black':'403c37','red':'b94b3a','orange':'e69248','yellow':'d7b747','apple':'b75844',
'leaf':'66864f','darkleaf':'496644','fish':'9baeb2','meat':'ae5049','fat':'eed8c4','bread':'c58c48',
'cheese':'e2bd6f','olive':'58663b','wine':'703f3f','light':'fff0bc','blue':'718daf','sign':'8a3c38','greenSign':'476d59',
'wicker':'ac8d56','wineglass':'d6d4bb','tile':'d9d1bd','coffee':'654d3a','frame':'6a6b69'
}
def rgb(hexcode):
    def linear(n):
        n=int(n,16)/255
        return n/12.92 if n<=.04045 else ((n+.055)/1.055)**2.4
    return tuple(linear(hexcode[i:i+2]) for i in (0,2,4))+(1,)
C=defaultdict(lambda:[[],[]]);LABELS=[];OB=[]
def reset_geo():
    C.clear();LABELS.clear();OB.clear()
def face(m,pts):
    if len(pts)<3:return
    v,f=C[m];i=len(v);v.extend(pts);f.append(tuple(range(i,i+len(pts))))
def box(m,c,d):
    x,y,z=c;a,b,h=[q/2 for q in d]
    p=[(x+i*a,y+j*b,z+k*h) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    for j in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[p[k] for k in j])
def ell(m,c,r,n=8,rings=5):
    vs=[]
    for i in range(rings+1):
        t=pi*i/rings
        vs.append([(c[0]+r[0]*sin(t)*cos(2*pi*j/n),c[1]+r[1]*sin(t)*sin(2*pi*j/n),c[2]+r[2]*cos(t)) for j in range(n)])
    for i in range(rings):
        for j in range(n):face(m,[vs[i][j],vs[i+1][j],vs[i+1][(j+1)%n],vs[i][(j+1)%n]])
def beam(m,a,b,w=.12):
    a,b=Vector(a),Vector(b);d=(b-a).normalized()
    u=d.cross(Vector((0,0,1)))
    if u.length<.01:u=d.cross(Vector((0,1,0)))
    u.normalize();v=d.cross(u).normalized()
    p=[tuple(q+(u*i+v*j)*w/2) for q in (a,b) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[p[i] for i in f])
def cyl(m,c,r,h,n=10,top=None):
    x,y,z=c;top=r if top is None else top
    q=[(x+r*cos(j*2*pi/n),y+r*sin(j*2*pi/n),z-h/2) for j in range(n)]
    p=[(x+top*cos(j*2*pi/n),y+top*sin(j*2*pi/n),z+h/2) for j in range(n)]
    face(m,q[::-1]);face(m,p)
    for j in range(n):face(m,[q[j],q[(j+1)%n],p[(j+1)%n],p[j]])
def lathe(m,c,rings,n=16):
    x,y,z=c;p=[[(x+r*cos(2*pi*j/n),y+r*sin(2*pi*j/n),z+h) for j in range(n)] for h,r in rings]
    for i in range(len(p)-1):
        for j in range(n):face(m,[p[i][j],p[i][(j+1)%n],p[i+1][(j+1)%n],p[i+1][j]])
def label(text,m,center,width,height,normal='south'):
    LABELS.append((text,m,center,width,height,normal))
def wallp(side,u,z,d,spanX=X,spanL=L):
    # u tangent local; positive d outward, local north=y
    return {'east':(spanX+d,u,z),'west':(-spanX-d,u,z),'south':(u,-d,z),'north':(u,spanL+d,z)}[side]
def wallbox(m,side,u,z,d,w,h,t,spanX=X,spanL=L):
    p=[wallp(side,u+a*w/2,z+b*h/2,d+c*t/2,spanX,spanL) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(m,[p[i] for i in f])
def arc_band(m,side,u,spring,r,w,d,spanX=X,spanL=L):
    for j in range(16):
        t0=pi*j/16;t1=pi*(j+1)/16
        pts=[wallp(side,u+rr*cos(t),spring+rr*sin(t),d,spanX,spanL) for rr,t in ((r,t0),(r,t1),(r+w,t1),(r+w,t0))]
        face(m,pts)
def arch_face(m,side,u,spring,r,bottom,d,spanX=X,spanL=L):
    pts=[wallp(side,u-r,bottom,d,spanX,spanL),wallp(side,u+r,bottom,d,spanX,spanL)]
    pts += [wallp(side,u+r*cos(pi*j/24),spring+r*sin(pi*j/24),d,spanX,spanL) for j in range(25)]
    face(m,pts)
def wallline(m,side,a,b,d,w=.10,spanX=X,spanL=L):
    beam(m,wallp(side,a[0],a[1],d,spanX,spanL),wallp(side,b[0],b[1],d,spanX,spanL),w)
def arch_window(side,u,entry=False):
    r=2.20;s=4.7;bot=.25 if entry else .85
    arch_face('shadow',side,u,s,r,bot,.025)
    arch_face('green' if not entry else 'deepglass',side,u,s-.10,r-.11,bot+.06,.077)
    # Cast iron lattice clerestory, painted green shutters/aperture rails
    for j in range(-4,5):
        dx=j*.43;top=s+sqrt(max(0,(r-.12)**2-dx*dx))-.06
        wallline('darkiron',side,(u+dx,bot+.13),(u+dx,top),.115,.05)
    for h in [1.3,2.45,3.55,4.62,5.35]:
        if h<bot:continue
        width=r-.15 if h<s else sqrt(max(0,(r-.15)**2-(h-s)**2))
        wallline('darkiron',side,(u-width,h),(u+width,h),.127,.055)
    for v in (-1,1):
        wallbox('trim',side,u+v*(r+.18),(s+bot)/2,.17,.33,s-bot,.34)
        wallbox('stone2',side,u+v*(r+.44),(s+bot)/2,.05,.18,s-bot,.10)
    arc_band('trim',side,u,s,r,.36,.34)
    arc_band('stone2',side,u,s,r+.36,.18,.21)
    # Decorative keystone and masonry projecting edge.
    wallbox('trim',side,u,s+r+.25,.22,.44,.50,.34)
    if not entry:wallbox('trim',side,u,bot-.14,.17,4.9,.24,.35)
    if entry:
        wallbox('rediron',side,u,3.4,.19,4.1,.52,.22)
        wallbox('cream',side,u,3.4,.31,4.0,.43,.025)
        n='east' if side=='east' else 'west' if side=='west' else side
        label('MERCATO CENTRALE','black',wallp(side,u,3.40,.34),3.75,.31,n)
        # steel door frames and a threshold
        wallbox('rediron',side,u,1.83,.14,4.03,.16,.15)
        wallline('rediron',side,(u,0.35),(u,3.14),.16,.10)
        wallbox('stone2',side,u,.10,.45,4.7,.20,.91)
def roof_panel(m,x0,x1,z0,z1,y0=0,y1=L):
    face(m,[(x0,y0,z0),(x1,y0,z1),(x1,y1,z1),(x0,y1,z0)])
def exterior():
    # Lower stone wall shell proportions, rusticated masonry around repeated arches.
    for side,n,length,start in [('east',13,L,0),('west',13,L,0),('north',11,W,-X),('south',11,W,-X)]:
        mid=start+length/2
        wallbox('stone',side,mid,3.83,-.18,length,7.66,.36)
        for z in [.25,.63,7.14,7.40,7.71,7.95]:
            wallbox('trim' if z>7 else 'stone2',side,mid,z,.15,length+.6,.16 if z>7 else .20,.32)
        step=length/n
        for j in range(n):
            u=start+step*(j+.5);arch_window(side,u,j==n//2)
            edge=u-step/2
            # Quoins and staggered stone courses between arch openings.
            for k in range(10):
                z=.48+k*.66
                wallbox('stone2' if k%3 else 'stone3',side,edge,z,.12,.64 if k%2 else .92,.60,.23)
    # Side aisle roofs and raised clerestory, center hall iron+glass.
    for sx in [-1,1]:
        roof_panel('roof',sx*X,sx*18,8.05,11.75,-.4,L+.4)
        for j in range(15):
            y=(j+0.5)*L/15
            # Upper green/glazed iron bays.
            side='east' if sx>0 else 'west'
            wallbox('deepglass',side,y,14.22,.0,L/15-.10,5.0,.12,18,L)
            wallbox('rediron',side,y-L/30,14.25,.09,.13,5.38,.18,18,L)
            for k in (-1,0,1):
                wallline('rediron',side,(y+k*L/60,11.70),(y+k*L/60,16.78),.11,.07,18,L)
            for z in (12.9,14.3,15.65,16.78):
                wallline('rediron',side,(y-L/30,z),(y+L/30,z),.12,.10,18,L)
            # scalloped historic ornamental top ironwork
            for q in range(3):
                u=y+(q-1)*L/45
                arc_band('rediron',side,u,16.10,.65,.07,.135,18,L)
        # two low roof monitor bands, approximations
        for y in [L*.25,L*.70]:
            box('green',(sx*26,y,10.15),(10.7,17.0,.20))
            for yy in (y-8.5,y+8.5):
                box('deepglass',(sx*26,yy,10.39),(10.7,.12,.38))
    roof_panel('roof',-18.6,0,16.9,20.4,-.65,L+.65)
    roof_panel('roof',0,18.6,20.4,16.9,-.65,L+.65)
    for side in ['south','north']:
        # Central gabled glazed facade recognisable in historic photos.
        pts=[wallp(side,u,z,.03,18,L) for u,z in [(-18,8),(18,8),(18,16.9),(0,20.1),(-18,16.9)]]
        face('green',pts)
        for j in range(9):
            x=-16+j*4;top=20.1-abs(x)*3.2/18
            # Tall glass panes separated by red riveted structural ribs.
            wallbox('deepglass',side,x,12.55,.10,3.52,8.1,.09,18,L)
            # upper triangular pane below sloped gable
            face('glass',[wallp(side,x-1.7,16.58,.15,18,L),wallp(side,x+1.7,16.58,.15,18,L),
                wallp(side,x+1.7,max(16.62,20.1-abs(x+1.7)*3.2/18),.15,18,L),wallp(side,x-1.7,max(16.62,20.1-abs(x-1.7)*3.2/18),.15,18,L)])
            for k in (-1,0,1):
                wallline('rediron',side,(x+k*1.1,8.3),(x+k*1.1,20.1-abs(x+k*1.1)*3.2/18),.20,.10,18,L)
            wallline('rediron',side,(x-2,8),(x-2,top),.26,.23,18,L)
            for z in (10.15,12.0,13.9,15.7,16.6):wallline('rediron',side,(x-2,z),(x+2,z),.23,.13,18,L)
            arc_band('rediron',side,x,16,1.45,.10,.27,18,L)
        for a,b in [((-18,16.9),(0,20.1)),((0,20.1),(18,16.9)),((-18,8),(18,8))]:
            wallline('rediron',side,a,b,.28,.27,18,L)
def obstacle(x,y,r):
    # Three local z is -north.
    OB.append({'x':round(x,3),'z':round(-y,3),'radius':round(r,3)})
def rect_ob(x,y,w,d,r=1.4):
    nx=max(1,int(w/(r*1.15)));ny=max(1,int(d/(r*1.15)))
    for i in range(nx):
        for j in range(ny):
            obstacle(x+(i+.5)*w/nx-w/2,y+(j+.5)*d/ny-d/2,r)
def floor_base(fw,fl,y0):
    box('floor',(0,y0+fl/2,-.10),(fw,fl,.20))
    # Low-contrast square tile joints, less than 12mm wide, no photos.
    x=-fw/2+.85
    while x<fw/2:box('joint',(x,y0+fl/2,.002),(.012,fl,.004));x+=1.7
    y=y0+.85
    while y<y0+fl:box('joint',(0,y,.002),(fw,.012,.004));y+=1.7
def pillar(x,y,h=6):
    cyl('darkiron',(x,y,.17),.30,.34,12,.25)
    cyl('rediron',(x,y,h/2),.19,h-.26,12,.17)
    cyl('rediron',(x,y,h-.18),.31,.34,12,.25)
    cyl('darkiron',(x,y,h-.02),.37,.12,12)
    obstacle(x,y,.34)
def produce(kind,x,y,z):
    gun={'FRUTTA':('orange','apple','yellow','leaf'),'VERDURA':('leaf','darkleaf','yellow'),
        'PANE':('bread','cream'),'MACELLERIA':('meat','fat'),'PESCE':('fish','steel'),
        'FORMAGGI':('cheese','cream'),'SALUMI':('meat','fat'),'OLIO':('olive','green'),
        'PASTA':('cream','yellow'),'PIZZA':('bread','red','cheese'),'DOLCI':('bread','cream','coffee'),
        'CAFFE':('coffee','cream'),'VINO':('wine','green'),'LAMPREDOTTO':('bread','cream','meat'),
        'GELATO':('pink' if 'pink' in PALETTE else 'cream','white','yellow','red')}.get(kind,('red','leaf','cream'))
    m=gun[rng.randrange(len(gun))]
    if kind in ['FRUTTA','VERDURA']:
        ell(m,(x,y,z),(.13+rng.random()*.045,.13,.10+rng.random()*.07),8,4)
        if kind=='VERDURA':ell('darkleaf',(x+.04,y-.03,z+.12),(.11,.07,.04),6,3)
    elif kind in ['PANE','LAMPREDOTTO','DOLCI']:
        ell(m,(x,y,z),(.26,.11,.10),8,4)
        if kind=='PANE':box('cream',(x,y,z+.09),(.16,.018,.015))
    elif kind=='PESCE':
        ell('fish',(x,y,z),(.30,.075,.075),8,4)
        face('steel',[(x-.22,y,z),(x-.39,y-.11,z),(x-.39,y+.11,z)])
    elif kind in ['FORMAGGI','PIZZA']:
        cyl(m,(x,y,z),.21,.10 if kind=='PIZZA' else .15,12)
        if kind=='PIZZA':
            for i in range(3):cyl('red',(x+.12*cos(i*2*pi/3),y+.12*sin(i*2*pi/3),z+.058),.039,.018,7)
    elif kind in ['OLIO','VINO']:
        cyl(m,(x,y,z+.13),.078,.34,8,.06);cyl('darkiron',(x,y,z+.33),.037,.09,8)
        box('cream',(x,y-.08,z+.16),(.084,.009,.12))
    elif kind=='GELATO':
        cyl('cream',(x,y,z),.10,.17,10,.13);ell(m,(x,y,z+.13),(.12,.12,.11),8,4)
    elif kind in ['MACELLERIA','SALUMI']:
        ell(m,(x,y,z),(.24,.16,.11),8,4)
        if kind=='MACELLERIA':ell('fat',(x+.12,y,z+.055),(.08,.14,.05),6,3)
    else:
        box(m,(x,y,z),(.24,.17,.14))
def booth(x,y,kind,upper=False,faceSign='south'):
    w=6.8 if not upper else 7.25;d=4.3 if not upper else 4.7
    # Main wooden/cement counter, back wall and open preparation surfaces
    front=-1 if faceSign=='south' else 1
    yfront=y+front*d/2; yback=y-front*d/2
    shade=['rediron','greenSign','wood','darkWood','black'][rng.randrange(5)]
    box('base',(x,y,.045),(w,d,.09))
    box('darkWood',(x,yfront-front*.40,.56),(w,.78,1.12))
    box('woodLight' if upper else 'white',(x,yfront-front*.40,1.13),(w+.12,.86,.10))
    # Glass display case rendered as transparent-looking geometric framing; goods remain visible.
    for xx in [x-w/2+.18,x+w/2-.18,x-w/6,x+w/6]:
        box('frame',(xx,yfront+.02*front,1.40),(.045,.035,.55))
    box('frame',(x,yfront+.02*front,1.69),(w-.25,.055,.045))
    box(shade,(x,yback,1.54),(w,.20,3.08))
    for z in [1.1,1.77,2.44]:
        box('woodLight',(x,yback+front*.28,z),(w-.28,.55,.07))
        for j in range(10):
            if kind in ['OLIO','VINO'] or upper:
                produce(kind,x-w/2+.42+j*.65,yback+front*.30,z+.08)
    # Red-green iron stall canopy columns and a clear readable category sign.
    for xx in [x-w/2+.09,x+w/2-.09]:
        box('iron',(xx,yfront-.13*front,2.05),(.10,.10,2.05))
    box(shade,(x,yfront-.14*front,3.0),(w,.18,.72))
    box('sign' if shade!='rediron' else 'greenSign',(x,yfront+.01*front,3.0),(w-.22,.06,.47))
    label(kind,'cream',(x,yfront+.055*front,3.01),w-.5,.41,faceSign)
    box('light',(x,yfront-.38*front,2.63),(w-.40,.12,.055))
    # Multiple counter trays/cases. Produce is separately modelled, not a bitmap.
    for k in range(5):
        tx=x-w/2+.60+k*(w-1.2)/4
        box('wood' if not upper else 'steel',(tx,yfront-front*.37,1.20),(1.05,.62,.10))
        for i in range(3):
            for j in range(2):
                produce(kind,tx-.32+i*.30,yfront-front*(.20+j*.26),1.32)
    rect_ob(x,y,w,d,1.52)
def stairs(upper=False):
    x=21.0;y0=43.6
    if not upper:
        for i in range(15):
            y=y0+i*.34;h=(i+1)*.29
            box('base',(x,y,h/2),(3.35,.34,h))
            box('trim',(x,y,h+.035),(3.4,.32,.07))
        for x1 in (x-1.70,x+1.70):
            for i in range(6):
                y=y0+i*.92;z=.29+i*.92*.85
                beam('rediron',(x1,y,z),(x1,y,z+1.05),.10)
            beam('rediron',(x1,y0,1.18),(x1,y0+5.15,5.60),.12)
    else:
        # A recessed-looking blocked stairwell and rails. Portal is deliberate
        # single-level scene transfer, not an inaccurately simulated stair slope.
        box('darkiron',(x,46.1,.035),(3.35,5.2,.07))
        for j in range(12):
            box('base',(x,y0+j*.42,.075),(3.24,.04,.05))
        for x1 in (x-1.72,x+1.72):
            beam('rediron',(x1,y0,1.00),(x1,y0+5.20,1.00),.10)
            for yy in (y0,y0+1.72,y0+3.44,y0+5.15):beam('rediron',(x1,yy,0),(x1,yy,1.00),.08)
        beam('rediron',(x-1.72,y0+5.20,1),(x+1.72,y0+5.20,1),.10)
    box('greenSign',(x,43.02,2.82),(3.55,.13,.67))
    label('PIANO TERRA  ↓' if upper else 'PIANO 1  ↑','cream',(x,42.93,2.82),3.26,.39,'south')
    rect_ob(x,46.1,3.5,5.05,1.30)
# Interior finishes: entirely original geometry based on the historical market's
# grey plaster/stone shell, arched green louvers and recessed fanlights visible in
# public ground-floor photographs. Dimensions within existing floor limits.
PALETTE.update({'marketPlaster':'cbc7ba','marketPlasterDark':'b4b0a4','windowStone':'a8a297','windowTrim':'d1cabc','marketTile':'e1ddd0','marketTile2':'d4d0c4','marketGrout':'aaa69a','marketSkirt':'777a75','marketLouver':'3e675c','marketLouverShade':'304c48','marketFanlight':'bbd2d0','marketDoorGlass':'93b1ac','marketCeiling':'b2b0a4','marketRoof':'a5a29a','marketDuct':'9a9b95','marketSteel':'a1a6a3','marketPipe':'796b62'})

def iwpoint(side,u,z,d):
    # Positive depth is inward; inner wall face is d=.35. The outer surfaces
    # are outside the existing indoorWalkable floor polygon and cannot block it.
    return {'east':(34.25-d,u,z),'west':(-34.25+d,u,z),'south':(u,.65+d,z),'north':(u,L-.65-d,z)}[side]

def iwprism(m,side,poly,d0,d1):
    a=[iwpoint(side,u,z,d0) for u,z in poly]; b=[iwpoint(side,u,z,d1) for u,z in poly]
    face(m,a[::-1]);face(m,b)
    for i in range(len(a)):
        j=(i+1)%len(a);face(m,[a[i],a[j],b[j],b[i]])

def iwbox(m,side,u,z,d,w,h,t):
    if w<=0 or h<=0:return
    iwprism(m,side,[(u-w/2,z-h/2),(u+w/2,z-h/2),(u+w/2,z+h/2),(u-w/2,z+h/2)],d-t/2,d+t/2)

def iwface(m,side,u,z,d,w,h):
    pts=[iwpoint(side,u-w/2,z-h/2,d),iwpoint(side,u+w/2,z-h/2,d),iwpoint(side,u+w/2,z+h/2,d),iwpoint(side,u-w/2,z+h/2,d)]
    face(m,pts[::-1] if side in ('east','south') else pts)

def iwline(m,side,a,b,d,w):
    beam(m,iwpoint(side,*a,d),iwpoint(side,*b,d),w)

def iwfan(side,u,spring,r,d,color):
    p=[(u-r,spring),(u+r,spring)]+[(u+r*cos(pi*i/24),spring+r*sin(pi*i/24)) for i in range(1,24)]
    iwprism(color,side,p,d-.025,d+.025)

def iwarch(m,side,u,s,r,w,d0,d1):
    for i in range(28):
        a=i*pi/28;b=(i+1)*pi/28
        iwprism(m,side,[(u+r*cos(a),s+r*sin(a)),(u+(r+w)*cos(a),s+(r+w)*sin(a)),(u+(r+w)*cos(b),s+(r+w)*sin(b)),(u+r*cos(b),s+r*sin(b))],d0,d1)

def market_dado(side,u,w,bottom):
    # Serviceable lower zone: grey stone skirting, matte ivory ceramic tiles,
    # subtle joints and a sill cap. The tiles are individual surfaces, not photos.
    iwbox('marketSkirt',side,u,.22,.405,w,.44,.10)
    h=min(1.42,max(.0,bottom-.60))
    if h<.2:return
    iwbox('marketGrout',side,u,.48+h/2,.411,w,h,.075)
    rows=6; cols=max(1,round(w/.47));tw=w/cols;th=h/rows
    for iy in range(rows):
        for ix in range(cols):
            m='marketTile2' if (ix*3+iy*7)%19==0 else 'marketTile'
            iwface(m,side,u-w/2+(ix+.5)*tw,.48+(iy+.5)*th,.481,tw-.008,th-.008)
    iwbox('windowStone',side,u,.48+h+.055,.44,w,.11,.13)

def market_arch_bay(side,u,w,entry=False,active=False):
    r=2.15;s=5.96;top=8.58;bot=.08 if entry else 3.05
    # A genuine deep arched opening is framed by solid lower wall, two thick
    # side masonry panels, and a segmented spandrel above the curve.
    if bot>.15:iwbox('marketPlaster',side,u,bot/2,0,w,bot,.70)
    jamb=(w-2*r)/2
    for sign in (-1,1):
        if jamb>.01:iwbox('marketPlaster',side,u+sign*(r+jamb/2),(s+bot)/2,0,jamb,s-bot,.70)
        if jamb>.01:iwbox('marketPlaster',side,u+sign*(r+jamb/2),(top+s)/2,0,jamb,top-s,.70)
        iwbox('windowStone',side,u+sign*(r+.13),(bot+s)/2,.42,.26,s-bot,.18)
        iwbox('windowTrim',side,u+sign*(r+.245),(bot+s)/2,.39,.10,s-bot,.10)
    for i in range(28):
        a=pi-pi*i/28;b=pi-pi*(i+1)/28
        x0=u+r*cos(a);x1=u+r*cos(b);z0=s+r*sin(a);z1=s+r*sin(b)
        iwprism('marketPlaster',side,[(x0,z0),(x1,z1),(x1,top),(x0,top)],-.35,.35)
    iwarch('windowStone',side,u,s,r,.25,.31,.475)
    iwarch('windowTrim',side,u,s,r+.25,.075,.34,.43)
    iwbox('windowTrim',side,u,s+r+.12,.49,.34,.30,.08)
    # Recessed fanlight and a delicate historic cast-iron fan pattern.
    iwfan(side,u,s,r-.09,-.06,'marketFanlight')
    iwline('green',side,(u-r+.10,s),(u+r-.10,s),.04,.12)
    for n in range(1,8):
        a=pi*n/8; end=(u+(r-.11)*cos(a),s+(r-.11)*sin(a))
        iwline('green',side,(u,s+.02),end,.05,.047)
    # A horizontal band reinforces the traditional fanlight reading.
    rr=r-.10;h=s+rr*.50;half=sqrt(rr*rr-(h-s)**2)
    iwline('green',side,(u-half,h),(u+half,h),.062,.048)
    if entry:
        # A central glazed entrance door and green shutters above. No detached
        # outdoor sky/background gap, and the existing East Enter portal remains.
        glassTop=2.97
        for sign in (-1,1):
            iwbox('marketDoorGlass',side,u+sign*1.02,(glassTop+bot)/2,-.05,1.92,glassTop-bot,.075)
            iwbox('marketLouverShade',side,u+sign*1.02,(s+glassTop)/2,-.08,1.92,s-glassTop,.07)
            for j in range(17):iwbox('marketLouver',side,u+sign*1.02,glassTop+.11+j*(s-glassTop-.20)/16,.02,1.84,.125,.055)
            iwbox('green',side,u+sign*.075,(bot+s)/2,.05,.12,s-bot,.12)
            iwbox('green',side,u+sign*1.99,(bot+s)/2,.04,.13,s-bot,.12)
            iwbox('green',side,u+sign*1.04,.34,.07,1.92,.48,.14)
            iwbox('iron',side,u+sign*.28,1.18,.16,.05,.26,.15)
        for z in (.58,1.55,2.94,s-.03):iwbox('green',side,u,z,.055,4.12,.11,.13)
        iwbox('windowStone',side,u,.06,.40,4.42,.12,.49)
        if active:
            iwbox('greenSign',side,u,3.24,.38,3.70,.52,.15)
            pos=iwpoint(side,u,3.24,.48)
            label('USCITA / ENTRATA','cream',pos,3.50,.36,'west' if side=='east' else 'east' if side=='west' else 'north' if side=='south' else 'south')
            iwbox('greenSign',side,u+2.72,1.64,.39,.32,.32,.07)
    else:
        # Four louvered green panels, individual slats with depth and shadow.
        iwbox('marketLouverShade',side,u,(bot+s)/2,-.08,2*r-.14,s-bot,.07)
        cols=4;pw=(2*r-.16)/cols
        for k in range(cols):
            x=u-r+.08+(k+.5)*pw
            for j in range(17):
                zz=bot+.115+j*(s-bot-.21)/16
                iwbox('marketLouver',side,x,zz,.025,pw-.055,.128,.055)
        for i in range(cols+1):iwbox('green',side,u-r+.08+i*pw,(bot+s)/2,.06,.095,s-bot,.11)
        iwbox('windowStone',side,u,bot-.10,.44,2*r+.45,.20,.32)
        market_dado(side,u,w-.055,bot)

    # A band of solid stone trim with pilaster-like deep reveals between bays.
    for sign in (-1,1):
        qu=u+sign*(w/2-.13)
        iwbox('marketPlasterDark',side,qu,4.27,.378,.22,8.54,.055)
    iwbox('windowStone',side,u,8.48,.40,w,.20,.19)
    if entry:
        if jamb>.44:
            market_dado(side,u-(r+jamb/2),jamb-.06,3.05)
            market_dado(side,u+(r+jamb/2),jamb-.06,3.05)

def market_lower_shell():
    # Long sides contain 13 historic bays, ends 11; center bay has the door.
    # Source photos indicate side aisles are taller than the ground-floor
    # central suspended floor. Keep four circulation arms free.
    for side,n,length,start in [('east',13,L-1.30,.65),('west',13,L-1.30,.65),('north',11,68.50,-34.25),('south',11,68.50,-34.25)]:
        w=length/n
        for j in range(n):market_arch_bay(side,start+w*(j+.5),w,entry=j==n//2,active=side=='east' and j==n//2)
    # Central lower stores underneath the first-floor public hall; outside its
    # edge, taller perimeter aisles expose the metal roof/trusses and fanlights.
    box('marketCeiling',(0,L/2,5.82),(46.5,81.15,.24))
    for sx in (-1,1):
        roof_panel('marketRoof',sx*34.22,sx*23.22,8.55,9.7,.7,L-.7)
        box('marketPlasterDark',(sx*23.26,L/2,7.75),(.14,81.1,3.9))
        for yy in [.76,L-.76]:
            face('marketPlaster',[(sx*34.20,yy,8.54),(sx*23.22,yy,8.54),(sx*23.22,yy,9.70)])
        beam('darkiron',(sx*23.02,.8,5.62),(sx*23.02,L-.8,5.62),.23)
        for yy in [2.9+6.21*i for i in range(13)]:
            beam('iron',(sx*34.02,yy,8.35),(sx*23.10,yy,9.57),.22)
            beam('iron',(sx*34.02,yy,8.35),(sx*23.10,yy,7.04),.18)
            for k in range(5):
                u0=k/5;u1=(k+1)/5;x0=sx*(34.02-10.92*u0);x1=sx*(34.02-10.92*u1)
                beam('iron',(x0,yy,8.35+1.22*u0),(x1,yy,8.35-1.31*u1),.10)
        for xx in [sx*26.0,sx*30.2]:
            z=9.7-abs(xx-sx*23.22)*1.15/11
            beam('darkiron',(xx,.9,z-.13),(xx,L-.9,z-.13),.11)
        # Industrial duct and electrical conduit under the side roof are
        # visually characteristic of the nineteenth-century market in use.
        xx=sx*29.8;zz=5.82
        beam('marketDuct',(xx,1.2,zz),(xx,L-1.2,zz),.35)
        beam('marketPipe',(xx+sx*.42,1.2,zz+.16),(xx+sx*.42,L-1.2,zz+.16),.10)
        for yy in [4.5+i*6.6 for i in range(12)]:
            beam('iron',(xx,yy,zz),(xx,yy,8.3),.055)
            box('marketSteel',(xx,yy,zz-.22),(.18,3.0,.11))
            box('light',(xx,yy,zz-.30),(.15,2.78,.06))
    for yy in [5.4+9*i for i in range(9)]:
        beam('rediron',(-23.1,yy,5.37),(23.1,yy,5.37),.34)
        for xx in [-16,-8,0,8,16]:box('light',(xx,yy,5.13),(4.7,.12,.10))
    for xx in [-13,-6,6,13]:
        beam('darkiron',(xx,.8,5.58),(xx,L-.8,5.58),.095)

# Hygiene panels and short returns stand inside the pre-existing booth box and
# its obstacle envelope. They never reduce the central cross aisle or door paths.
def refine_booth_wall(x,y,kind,front,w=6.8,d=4.3):
    back=y-front*d/2;inward=front
    if kind in ['PESCE','MACELLERIA','SALUMI','FORMAGGI','PANE']:
        # Rear tiled prep wall, individual joints at a restrained 35 cm pitch.
        sz=.34;cols=19;rows=7
        box('marketGrout',(x,back+inward*.126,1.34),(w-.13,.055,2.43))
        for i in range(cols):
            for j in range(rows):
                tw=(w-.18)/cols;th=2.38/rows
                xc=x-w/2+.09+(i+.5)*tw;zc=.15+(j+.5)*th;yy=back+inward*.186;hx=(tw-.007)/2;hz=(th-.007)/2
                pts=[(xc-hx,yy,zc-hz),(xc+hx,yy,zc-hz),(xc+hx,yy,zc+hz),(xc-hx,yy,zc+hz)]
                face('marketTile2' if (i*7+j*3)%29==0 else 'marketTile',pts if front<0 else pts[::-1])
        for s in (-1,1):
            xx=x+s*(w/2-.10)
            box('marketTile2',(xx,back+inward*.60,1.18),(.13,1.10,2.36))
            box('marketSteel',(xx,back+inward*.60,2.39),(.19,1.14,.075))
        # Stainless steel preparation ledge close to existing back wall.
        box('marketSteel',(x,back+inward*.58,1.00),(w-.43,.70,.10))
        if kind in ['MACELLERIA','SALUMI']:
            beam('iron',(x-w/2+.38,back+inward*.45,2.72),(x+w/2-.38,back+inward*.45,2.72),.055)
            for j in range(7):
                xx=x-w/2+.69+j*.86;beam('iron',(xx,back+inward*.45,2.72),(xx,back+inward*.45,2.52),.023)
                ell('meat',(xx,back+inward*.45,2.27),(.16,.13,.26),9,5)
    else:
        # Timber/painted rear panels and an understated structural cap.
        for i in range(9):box('darkWood',(x-w/2+.36+i*.75,back+inward*.144,1.45),(.035,.052,2.66))
    box('marketSteel',(x,back+inward*.12,3.09),(w,.28,.09))


def lower():
    floor_base(68.8,81.2,.55)
    market_lower_shell()
    for xx in [-17.5,17.5]:
        for yy in [5.2+9.1*i for i in range(9)]:
            if abs(yy-41.33)>4.1:pillar(xx,yy,5.27)
    types=['FRUTTA','VERDURA','PANE','FORMAGGI','MACELLERIA','PESCE','SALUMI','OLIO']
    for i,xx in enumerate([-26,-11,11,26]):
        for j,yy in enumerate([10,20,30,52,62,72]):
            kind=types[(i*3+j)%len(types)];front=-1 if j%2==0 else 1
            booth(xx,yy,kind,False,'south' if front<0 else 'north')
            refine_booth_wall(xx,yy,kind,front)
    stairs(False)
    box('greenSign',(0,40.4,4.32),(6.6,.18,.80));label('MERCATO  /  PIANO TERRA','cream',(0,40.29,4.32),6.3,.48,'south')
    # Keep the four open circulation arms and the original stall obstacle layout.
def upper_roof():
    # Food court occupies the public central hall and representative side aisles.
    for sx in (-1,1):
        box('innerwall',(sx*23.2,L/2,1.38),(.25,75,2.76))
        roof_panel('roofWarm',sx*23.3,sx*17.8,3.15,5.9,3.7,L-3.7)
        side='east' if sx>0 else 'west'
        for i in range(14):
            y=6+i*5.43
            wallbox('glass',side,y,8.25,.04,5.25,4.9,.09,17.8,L)
            wallbox('green',side,y,6.18,.10,5.25,.67,.09,17.8,L)
            for v in (-2,-1,0,1,2):wallline('rediron',side,(y+v*.88,5.9),(y+v*.88,10.7),-.07,.07,17.8,L)
            for z in (6.5,8.1,9.75,10.68):wallline('rediron',side,(y-2.66,z),(y+2.66,z),-.06,.09,17.8,L)
            arc_band('rediron',side,y,9.6,1.0,.09,-.12,17.8,L)
        beam('rediron',(sx*17.8,3.7,5.85),(sx*17.8,L-3.7,5.85),.34)
        beam('rediron',(sx*17.8,3.7,10.70),(sx*17.8,L-3.7,10.70),.34)
    roof_panel('roofWarm',-18.0,0,10.74,14.1,3.6,L-3.6)
    roof_panel('roofWarm',0,18.0,14.1,10.74,3.6,L-3.6)
    # Tall arched end glazing, complex cast-iron triangular trusses.
    for y in (3.65,L-3.65):
        side='south' if y<10 else 'north'
        d=-3.65
        pts=[(-18,y,0),(18,y,0),(18,y,10.74),(0,y,14.1),(-18,y,10.74)]
        face('green',pts)
        box('innerwall',(0,y+(0.12 if y<10 else -.12),1.42),(46.5,.22,2.84))
        for a in range(-4,5):
            xx=a*4;top=14.1-abs(xx)*3.36/18
            box('glass',(xx,y+(.16 if y<10 else -.16),6.25),(3.65,.09,6.8))
            # Glazed clerestory shaped to each gable panel.
            face('glass',[(xx-1.75,y+(.16 if y<10 else -.16),9.7),(xx+1.75,y+(.16 if y<10 else -.16),9.7),
                (xx+1.75,y+(.16 if y<10 else -.16),max(9.8,14.1-abs(xx+1.75)*3.36/18)),
                (xx-1.75,y+(.16 if y<10 else -.16),max(9.8,14.1-abs(xx-1.75)*3.36/18))])
            for x in [xx-1.35,xx,xx+1.35]:
                beam('rediron',(x,y+(.24 if y<10 else -.24),2.84),(x,y+(.24 if y<10 else -.24),14.1-abs(x)*3.36/18),.09)
        for z in (3.1,5.8,8.2,10.1):
            beam('rediron',(-17.8,y+(.22 if y<10 else -.22),z),(17.8,y+(.22 if y<10 else -.22),z),.17)
    for yy in [4.1+8.25*i for i in range(10)]:
        for xx in (-17.7,17.7):pillar(xx,yy,10.73)
        # Wrought iron open web and ornamental scroll loops rather than a solid strip.
        beam('rediron',(-17.8,yy,10.35),(17.8,yy,10.35),.21)
        beam('rediron',(-17.8,yy,10.74),(0,yy,14.1),.25)
        beam('rediron',(0,yy,14.1),(17.8,yy,10.74),.25)
        for i in range(12):
            x0=-17.8+i*35.6/12;x1=-17.8+(i+1)*35.6/12
            high0=14.1-abs(x0)*3.36/18;high1=14.1-abs(x1)*3.36/18
            beam('rediron',(x0,yy,10.4),(x1,yy,high1),.10)
            beam('rediron',(x0,yy,high0),(x1,yy,10.4),.10)
            if i%2==0:
                cx=(x0+x1)/2;cz=10.75+max(0,(high0+high1)/2-10.75)*.45
                r=min(.35,max(.10,(high0+high1-21.2)*.19))
                for j in range(10):
                    a=j*2*pi/10;b=(j+1)*2*pi/10
                    beam('rediron',(cx+r*cos(a),yy,cz+r*sin(a)),(cx+r*cos(b),yy,cz+r*sin(b)),.055)
        for sx in (-1,1):
            beam('rediron',(sx*17.8,yy,5.88),(sx*23.1,yy,3.15),.24)
        # Central lengthwise roof purlins along roof panels added below.
    for xx in [-15,-10,-5,0,5,10,15]:
        z=14.1-abs(xx)*3.36/18-.09
        beam('darkiron',(xx,3.65,z),(xx,L-3.65,z),.13)
def lamp(x,y,drop=6.6):
    beam('iron',(x,y,drop+1.5),(x,y,13.5),.025)
    lathe('wicker',(x,y,drop),[(0,.62),(.2,.57),(.55,.43),(.87,.28),(1.15,.13)],20)
    # braided rings imitate wicker edge from original geometry not texture
    for i in range(5):
        z=drop+i*.18;r=.62-.095*i
        lathe('woodLight',(x,y,z),[(0,r),(.025,r+.01)],18)
    ell('light',(x,y,drop+.13),(.20,.20,.11),10,5)
def communal_table(x,y):
    # Furniture arranged in orderly central rows; aisles remain between rows.
    box('woodLight',(x,y,.85),(4.25,1.65,.10))
    for xx in [-1.82,1.82]:
        for yy in [-.62,.62]:box('iron',(x+xx,y+yy,.39),(.10,.11,.77))
    for a in range(4):
        xx=x-1.56+a*1.04
        for f in (-1,1):
            yy=y+f*1.30
            box('wood',(xx,yy,.48),(.52,.52,.09))
            for xq in (-.20,.20):
                for yq in (-.21,.21):box('darkWood',(xx+xq,yy+yq,.22),(.055,.055,.44))
            box('woodLight',(xx,yy+f*.23,.80),(.51,.065,.45))
            for k in (-1,1):box('darkWood',(xx+k*.20,yy+f*.23,.63),(.05,.05,.32))
        # Place settings with geometric dishes, mugs and bottles.
        for f in (-1,1):
            cyl('cream',(xx,y+f*.58,.91),.19,.021,12)
            cyl('wineglass',(xx+.28,y+f*.57,.97),.051,.09,9)
    rect_ob(x,y,4.28,3.12,1.14)
def upper():
    # Representative usable 46m × 75m hall, close to the documented 3,000-3,250m² including service areas.
    floor_base(46.0,75.0,3.83)
    upper_roof()
    choices=['PIZZA','PASTA','LAMPREDOTTO','DOLCI','FORMAGGI','CAFFE','VINO','GELATO']
    # Botteghe to the sides; open middle tables have real geometry and collision.
    for i,x in enumerate((-17.5,17.5)):
        for j,y in enumerate([11,22,32,53,63,73]):
            # Shift inward/outward 3m to leave columns outside the booth if needed.
            booth(x+(-2.0 if x<0 else 2.0),y,choices[(i*4+j)%len(choices)],True)
    for xx in (-9.8,-3.2,3.2,9.8):
        for yy in [12,23,33,52.5,63,73]:communal_table(xx,yy)
    for yy in [9.0,23.7,38.2,52.8,67.5,76]:
        for xx in [-9.5,9.5]:lamp(xx,yy)
    stairs(True)
    box('greenSign',(0,41.6,4.48),(8.2,.16,.85))
    label('MERCATO CENTRALE  •  FOOD HALL','cream',(0,41.49,4.49),7.7,.48,'south')
def world_transform(p):return (origin[0]+ux*p[0]+vx*p[1],origin[1]+uy*p[0]+vy*p[1],p[2])
def build(name,fn,world=False):
    bpy.ops.wm.read_factory_settings(use_empty=True);reset_geo();fn()
    S=bpy.context.scene;S.unit_settings.system='METRIC';S['source']='Comune di Firenze historic plan, Archea 2014, Mercato Centrale official and existing OSM'
    mats={}
    for key in {m for m in C}|{l[1] for l in LABELS}:
        color=PALETTE[key];m=bpy.data.materials.new('MC | '+key);m.diffuse_color=rgb(color);m.use_nodes=True
        node=m.node_tree.nodes.get('Principled BSDF');node.inputs['Base Color'].default_value=rgb(color);node.inputs['Roughness'].default_value=.73
        if key=='light':node.inputs['Emission Color'].default_value=rgb(color);node.inputs['Emission Strength'].default_value=.7
        if key=='glass':node.inputs['Emission Color'].default_value=rgb(color);node.inputs['Emission Strength'].default_value=.30
        if key in ['steel','rediron','iron','frame']:node.inputs['Metallic'].default_value=.18
        mats[key]=m
    # Font meshes generated from original words and batched by material; no textures.
    for text,m,pos,w,h,norm in LABELS:
        curve=bpy.data.curves.new('sign font','FONT');curve.body=text.replace('↑','/').replace('↓','/');curve.align_x='CENTER';curve.align_y='CENTER'
        ob=bpy.data.objects.new('temp sign',curve);S.collection.objects.link(ob);bpy.context.view_layer.update()
        ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=ev.to_mesh()
        if mesh and mesh.vertices:
            vs=[v.co[:] for v in mesh.vertices];a=min(v[0] for v in vs);b=max(v[0] for v in vs);cc=min(v[1] for v in vs);dd=max(v[1] for v in vs)
            scale=min(w/max(.01,b-a),h/max(.01,dd-cc))
            p=[]
            for x,y,_ in vs:
                u=(x-(a+b)/2)*scale;z=(y-(cc+dd)/2)*scale
                if norm=='south':q=(pos[0]+u,pos[1],pos[2]+z)
                elif norm=='north':q=(pos[0]-u,pos[1],pos[2]+z)
                elif norm=='east':q=(pos[0],pos[1]+u,pos[2]+z)
                else:q=(pos[0],pos[1]-u,pos[2]+z)
                p.append(q)
            for poly in mesh.polygons:face(m,[p[i] for i in poly.vertices])
        ev.to_mesh_clear();bpy.data.objects.remove(ob,do_unlink=True);bpy.data.curves.remove(curve)
    objs=[]
    for key,(v,f) in C.items():
        mesh=bpy.data.meshes.new('MC geometry | '+key);mesh.from_pydata([world_transform(p) for p in v] if world else v,[],f);mesh.update()
        o=bpy.data.objects.new('Mercato | '+key,mesh);S.collection.objects.link(o);o.data.materials.append(mats[key]);objs.append(o)
    bpy.context.preferences.filepaths.save_version=0
    for o in bpy.context.selected_objects:o.select_set(False)
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    path=ROOT/'public/models'/('florence-'+name+'.glb')
    from io_scene_gltf2.io.exp import meshopt
    meshopt.EXP_FILTER_BITS=24
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    # Save Blender source with convenient preview camera.
    camdata=bpy.data.cameras.new('Market preview');cam=bpy.data.objects.new('Market preview',camdata);S.collection.objects.link(cam)
    if world:
        camera=(53,12,22);target=(0,40,7)
        cam.location=world_transform(camera);look=Vector(world_transform(target))
    else:
        if name.endswith('lower'):
            cam.location=(30.7,7.2,1.72);look=Vector((31.5,49,4.10))
        else:
            cam.location=(0,6,1.72);look=Vector((0,45,4.5))
    cam.rotation_euler=(look-cam.location).to_track_quat('-Z','Y').to_euler();camdata.lens=21;S.camera=cam
    S.render.resolution_x=1000;S.render.resolution_y=700;S.render.resolution_percentage=100;S.render.threads_mode='FIXED';S.render.threads=2
    S.render.engine='BLENDER_WORKBENCH';sh=S.display.shading;sh.color_type='MATERIAL';sh.light='STUDIO';sh.show_cavity=True;sh.cavity_type='BOTH';sh.show_shadows=False
    S.render.filepath=str(ROOT/'assets'/('qa-'+name+'.png'))
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender'/('florence-'+name+'.blend')))
    bpy.ops.render.render(write_still=True)
    return {'name':name,'meshes':len(objs),'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objs),'bytes':path.stat().st_size,'obstacles':list(OB)}
# Optional targeted build: blender ... --python tools/build_blender_mercato_centrale.py -- lower
# Existing unrelated exterior/upper assets and navigation JSON remain untouched.
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
selected=set(args or ('exterior','lower','upper'))
specs=[('exterior','mercato-centrale',exterior,True,None),('lower','mercato-centrale-lower',lower,False,'market-interior.json'),('upper','mercato-centrale-upper',upper,False,'market-upper-interior.json')]
mp=ROOT/'assets/blender/mercato-centrale-manifest.json'
manifest=json.loads(mp.read_text(encoding='utf-8-sig')) if mp.exists() else {}
for key,name,fn,world,filename in specs:
    if key not in selected:continue
    stat=build(name,fn,world);manifest[key]=stat
    if filename:
        p=ROOT/'src/content'/filename;data=json.loads(p.read_text(encoding='utf-8-sig'))
        if data['obstacles']!=stat['obstacles']:
            print('Obstacle geometry changed:',key,len(data['obstacles']),len(stat['obstacles']),flush=True)
            data['obstacles']=stat['obstacles'];p.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
        else:print('Obstacle array identical; navigation metadata unchanged:',key,len(stat['obstacles']),flush=True)
    print(stat['name'],{k:v for k,v in stat.items() if k!='obstacles'},'obstacles',len(stat['obstacles']),flush=True)
mp.write_text(json.dumps(manifest,indent=2),encoding='utf8')


