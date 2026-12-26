"""Palazzo Vecchio / Salone dei Cinquecento dimensional interior.
Official municipal plan 52.4 x 22.3 x 18 m. Geometry (including all
architecture) original and approximate. Individual PD art photographs are
only used on their corresponding canvases; other paintings are original
illustrative compositions, not reconstructions.
"""
from pathlib import Path
import bpy, math, random, json, numpy as np
from mathutils import Vector
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1]; OUT=R/'assets'/'blender'; WEB=R/'public'/'models'; ART=OUT/'vecchio-art'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['source']='Comune di Firenze, Salone dei Cinquecento official technical sheet; MUS.E museum historical documentation'
scene['accuracy']='Measured internal envelope, approximate décor, artworks separately credited. Not a survey or complete museum.'
rng=random.Random(494)
materials={}
def rgba(h):
    a=[int(h.lstrip('#')[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in a)+(1,)
def mat(name,hexcol,metal=0,rough=.65,emission=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgba(hexcol);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=rgba(hexcol);p.inputs['Emission Strength'].default_value=emission
    m.diffuse_color=rgba(hexcol); materials[name]=m;return name
for k,c,me,ro,em in [
 ('plaster','#e2cdb0',0,.7,0),('stone','#b9aa8a',0,.75,0),('stone-light','#e9dfc7',0,.7,0),
 ('stone-dark','#514835',0,.7,0),('wood','#684332',0,.65,0),('walnut','#4a2f24',0,.54,0),
 ('gold','#d9ad48',.42,.38,.08),('gold-light','#e4c46a',.32,.42,.11),('gold-shadow','#8e5d24',.25,.46,0),
 ('red','#7e3032',0,.65,0),('ceiling','#3d302f',0,.8,0),('shadow','#292320',0,.8,0),
 ('marble','#e8e1d1',0,.55,0),('marble-dark','#6c6152',0,.7,0),('sky','#b9d9e7',0,.62,.33),
 ('sky-light','#e2edf0',0,.65,.55),('window-frame','#726e65',0,.73,0),('olive','#565544',0,.65,0),
 ('floor-border','#6d4c35',0,.7,0),('veined','#b3956e',0,.6,0),('sign','#b19054',.15,.5,.10)
]:mat(k,c,me,ro,em)
for i,c in enumerate(['#956344','#9e6d50','#a37250','#996547','#ab7955','#9f704b','#a87351','#946143']):mat('tile'+str(i),c,0,.74)
B={}
def add(key,pts,faces):
    v,f=B.setdefault(key,([],[]));base=len(v);v.extend(pts);f.extend(tuple(base+i for i in a) for a in faces)
def box(key,x,y,z,w,d,h):
    v=[(x+sx*w/2,y+sy*d/2,z+sz*h/2) for sx,sy,sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    add(key,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def poly(key,pts):
    if len(pts)>=3:add(key,pts,[tuple(range(len(pts)))])
def tube(key,a,b,r1,r2=None,n=16):
    va=Vector(a);vb=Vector(b);axis=(vb-va).normalized();u=axis.cross(Vector((0,0,1)))
    if u.length<.001:u=axis.cross(Vector((1,0,0)))
    u.normalize();v=axis.cross(u).normalized();r2=r1 if r2 is None else r2
    pts=[tuple(p+rad*(math.cos(i*2*math.pi/n)*u+math.sin(i*2*math.pi/n)*v)) for p,rad in [(va,r1),(vb,r2)] for i in range(n)]
    add(key,pts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def ellipsoid(key,x,y,z,rx,ry,rz,segments=12,rings=8):
    pts=[(x+rx*math.sin(math.pi*j/rings)*math.cos(2*math.pi*i/segments),y+ry*math.sin(math.pi*j/rings)*math.sin(2*math.pi*i/segments),z+rz*math.cos(math.pi*j/rings)) for j in range(rings+1) for i in range(segments)]
    add(key,pts,[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,(j+1)*segments+i) for j in range(rings) for i in range(segments)])
def rosette(x,y,z,r,down=True):
    # Geometrical gilded flower, layered on wood.
    for i in range(8):
        a=i*math.pi/4; ellipsoid('gold-light',x+math.cos(a)*r*.53,y+math.sin(a)*r*.53,z,r*.32,r*.32,r*.09,8,4)
    ellipsoid('gold-shadow',x,y,z-.06,r*.35,r*.35,r*.15,10,5)
    ellipsoid('gold-light',x,y,z-.10,r*.16,r*.16,r*.10,10,5)
def frame_wall(side,y,z,w,h):
    # Wall normal toward hall; every layer physically offset.
    x=side*11.13
    for offset,width,key in [(0.06,.36,'walnut'),(.14,.23,'gold-shadow'),(.23,.13,'gold-light'),(.29,.055,'gold')]:
        # Nest the molding slightly out from the artwork.
        border=width; xx=x-side*offset
        for yy in (y-w/2-border/2,y+w/2+border/2):box(key,xx,yy,z,offset*.3+.08,border,h+2*border)
        for zz in (z-h/2-border/2,z+h/2+border/2):box(key,xx,y,zz,offset*.3+.08,w+2*border,border)
def frame_ceiling(x,y,w,d):
    for z,gap,t,key in [(17.89,.11,.28,'walnut'),(17.74,.09,.20,'gold-shadow'),(17.61,.055,.115,'gold-light'),(17.53,.025,.065,'gold')]:
        for xx in [x-w/2-gap,x+w/2+gap]:box(key,xx,y,z,t,d+2*gap+t,.12)
        for yy in [y-d/2-gap,y+d/2+gap]:box(key,x,yy,z,w+2*gap+t,t,.12)
def textured_material(name,img):
    m=bpy.data.materials.new('Art | '+name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.82
    tx=m.node_tree.nodes.new('ShaderNodeTexImage');tx.image=img;tx.interpolation='Linear'
    m.node_tree.links.new(tx.outputs['Color'],p.inputs['Base Color']);m.node_tree.links.new(tx.outputs['Color'],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=.16
    return m
# Procedural painterly panel textures for artworks not downloaded. They are
# intentionally original illustrative scenes, not passed off as facsimiles.
def illustrative(key,seed,wide=True,ceiling=False):
    r=random.Random(seed); W,H=(720,480) if wide else (480,640)
    im=np.zeros((H,W,4),dtype=np.float32);im[:,:,3]=1
    # y measured down on the virtual picture
    for yy in range(H):
        t=yy/H
        if ceiling: c=np.array([.39,.30,.24])*(1-t)+np.array([.63,.48,.37])*t
        elif t<.46:c=np.array([.57,.63,.60])*(1-t/.46)+np.array([.83,.75,.57])*(t/.46)
        else:c=np.array([.50,.43,.29])*(1-(t-.46)/.54)+np.array([.36,.28,.18])*(t-.46)/.54
        im[yy,:,:3]=c
    def fill(poly,col):
        ys=[q[1] for q in poly];y0=max(0,int(min(ys)));y1=min(H-1,int(max(ys))+1); color=np.array(col)
        for yy in range(y0,y1+1):
            hits=[]
            for a,b in zip(poly,poly[1:]+poly[:1]):
                if (a[1]>yy)!=(b[1]>yy):hits.append(a[0]+(yy-a[1])*(b[0]-a[0])/(b[1]-a[1]))
            hits.sort()
            for j in range(0,len(hits)-1,2):
                x0=max(0,int(hits[j]));x1=min(W,int(hits[j+1])+1)
                if x1>x0:im[yy,x0:x1,:3]=color
    def ellipse(x,y,rx,ry,col):
        if rx<1 or ry<1:return
        for yy in range(max(0,int(y-ry)),min(H,int(y+ry+1))):
            d=1-((yy-y)/ry)**2
            if d>=0:
                dx=rx*math.sqrt(d);a=max(0,int(x-dx));b=min(W,int(x+dx)+1);im[yy,a:b,:3]=col
    def line(a,b,thick,col):
        dx=b[0]-a[0];dy=b[1]-a[1];l=math.hypot(dx,dy)
        if l<.001:return
        u=-dy/l*thick/2;v=dx/l*thick/2
        fill([(a[0]+u,a[1]+v),(b[0]+u,b[1]+v),(b[0]-u,b[1]-v),(a[0]-u,a[1]-v)],col)
    clouds=[(.68,.67,.59),(.76,.72,.61),(.54,.54,.50)]
    for _ in range(45):
        x=r.uniform(0,W);y=r.uniform(.015,.30)*H;ellipse(x,y,r.uniform(12,85)*W/720,r.uniform(4,20),r.choice(clouds))
    for ix in range(8):
        x=(ix/7)*W; peak=r.uniform(.27,.43)*H
        fill([(x-W*.25,H*.54),(x-W*.09,peak+H*.085),(x,peak),(x+W*.13,peak+H*.08),(x+W*.22,H*.55)],(.38+.04*r.random(),.43+.06*r.random(),.38+.04*r.random()))
    # architecture of the distant landscape
    for ix in range(15):
        x=r.uniform(.03,.97)*W;y=r.uniform(.34,.47)*H;ww=r.uniform(9,23);hh=r.uniform(15,65)
        fill([(x,y-hh),(x+ww,y-hh),(x+ww,y),(x,y)],r.choice([(.63,.54,.39),(.75,.64,.46),(.48,.45,.35)]))
        fill([(x-2,y-hh),(x+ww/2,y-hh-ww*.3),(x+ww+2,y-hh)],(.49,.31,.25))
    cloth=[(.62,.26,.20),(.29,.38,.45),(.68,.57,.34),(.49,.33,.22),(.51,.51,.35),(.69,.63,.50),(.33,.30,.27)]
    for i in range(80 if not ceiling else 28):
        # Crowd with silhouettes, varied drapery, shadows, helmet highlights.
        t=i/(79 if not ceiling else 27);y=H*(.49+.46*t)+r.uniform(-H*.08,H*.04); x=r.uniform(.03,.97)*W;sh=(H*.025+H*.085*t)*r.uniform(.7,1.25);w=sh*.33
        shadow=(.22,.22,.17);body=r.choice(cloth);skin=(.72,.58,.41);light=tuple(min(1,v*1.22) for v in body)
        ellipse(x,y+sh*.12,w*1.2,sh*.08,shadow)
        line((x-w*.25,y-sh*.34),(x-w*.47,y),sh*.09,shadow)
        line((x+w*.28,y-sh*.34),(x+w*.64,y),sh*.09,shadow)
        fill([(x-w*.65,y-sh*.62),(x+w*.50,y-sh*.69),(x+w*.82,y-sh*.18),(x-w*.82,y-sh*.18)],body)
        line((x-w*.45,y-sh*.51),(x-w*.35,y-sh*.20),sh*.035,light)
        ellipse(x,y-sh*.82,w*.35,sh*.12,skin)
        ellipse(x,y-sh*.89,w*.45,sh*.072,r.choice([(.34,.31,.28),(.58,.51,.36),(.43,.40,.30)]))
        line((x+w*.45,y-sh*.57),(x+w*1.18,y-sh*.37),sh*.06,skin)
        if i%7==0:
            line((x+w*1.1,y-sh*.18),(x+w*1.2,y-sh*1.57),sh*.027,(.35,.27,.19))
            fill([(x+w*1.2,y-sh*1.57),(x+w*2.85,y-sh*1.48),(x+w*1.23,y-sh*1.12)],r.choice(cloth))
    # central symbolic medallion for ceiling studies
    if ceiling:
        cx,cy=W*.5,H*.47;ellipse(cx,cy,W*.23,H*.28,(.43,.31,.20));ellipse(cx,cy,W*.213,H*.261,(.72,.55,.29))
        for i in range(11):
            a=i*2*math.pi/11;ellipse(cx+math.cos(a)*W*.16,cy+math.sin(a)*H*.2,W*.023,H*.035,(.77,.69,.45))
        ellipse(cx,cy-H*.07,W*.065,H*.08,(.78,.64,.45));fill([(cx-W*.07,cy+H*.03),(cx+W*.06,cy-H*.01),(cx+W*.12,cy+H*.20),(cx-W*.12,cy+H*.20)],(.45,.17,.18))
    noise=np.random.default_rng(seed).normal(0,.016,(H,W,1));im[:,:,:3]=np.clip(im[:,:,:3]+noise,0,1)
    img=bpy.data.images.new('Original illustrative painting | '+key,width=W,height=H);img.pixels.foreach_set(np.flip(im,axis=0).ravel());img.update();img.pack()
    return img
artm={}
def art(key,seed,wide=True,ceiling=False):
    if key in artm:return artm[key]
    p=ART/(key+'.jpg')
    if p.exists():
        img=bpy.data.images.load(str(p));img.pack()
    else:img=illustrative(key,seed,wide,ceiling)
    m=textured_material(key,img);artm[key]=m;return m
def paint(name,key,points,seed,wide=True,ceiling=False):
    mesh=bpy.data.meshes.new('Painting | '+name);mesh.from_pydata(points,[],[(0,1,2,3)]);mesh.update()
    uv=mesh.uv_layers.new(name='Artwork UV')
    for i,co in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=co
    ob=bpy.data.objects.new('Painting | '+name,mesh);scene.collection.objects.link(ob);ob.data.materials.append(art(key,seed,wide,ceiling))
# Floor large warm pavers with slight edge bevel represented by gaps.
W,L,H=22.3,52.4,18.; X,Y=W/2,L/2
box('floor-border',0,0,-.095,W+.45,L+.45,.16)
for j in range(58):
    yy=-Y+(j+.5)*L/58
    for i in range(25):
        xx=-X+(i+.5)*W/25
        box('tile'+str(rng.randrange(8)),xx,yy,-.017,W/25-.013,L/58-.013,.034)
# Thin perimeter floor border.
for side in (-1,1):
    box('veined',side*(X-.35),0,.012,.13,L,.025)
    box('veined',0,side*(Y-.35),.012,W-.5,.13,.025)
# Geometry of long walls: lower dado, enormous fresco register, clerestory.
for s in (-1,1):
    box('plaster',s*(X+.16),0,H/2,.32,L+.4,H)
    box('stone-dark',s*(X-.06),0,.22,.16,L,.44)
    box('stone',s*(X-.025),0,1.0,.12,L,1.56)
    box('stone-light',s*(X-.11),0,2.04,.11,L,.20)
    for z,h,key,depth in [(4.28,.22,'stone',.24),(4.46,.13,'gold-shadow',.32),(4.58,.12,'gold',.29),(13.86,.24,'stone-light',.22),(14.12,.17,'gold-shadow',.31),(14.27,.12,'gold-light',.34),(16.92,.23,'stone',.30),(17.16,.16,'gold-shadow',.39),(17.35,.12,'gold-light',.40)]:
        box(key,s*(X-depth/2),0,z,depth,L,h)
    # Actual documented west/east thematic programs; visual layout approximate.
    names=['pisa1','pisa2','pisa3'] if s<0 else ['siena1','siena2','siena3']
    for j,key in enumerate(names):
        yy=-17.15+j*16.6;ww=15.15;hh=8.47;zz=9.12
        x=s*(X-.075)
        # u positive north on west wall, south on east wall to avoid mirror.
        sy=-s
        paint(key,key,[(x,yy-sy*ww/2,zz-hh/2),(x,yy+sy*ww/2,zz-hh/2),(x,yy+sy*ww/2,zz+hh/2),(x,yy-sy*ww/2,zz+hh/2)],210+j+(s+1)*30)
        frame_wall(s,yy,zz,ww,hh)
    # Vertical ornamental pilasters punctuate the divisions.
    for yy in [-25.3,-8.85,7.75,24.8]:
        box('stone-light',s*(X-.11),yy,9.25,.26,.64,9.12)
        for z in (4.85,13.55):
            box('stone',s*(X-.23),yy,z,.43,.91,.34)
            box('gold-shadow',s*(X-.26),yy,z+.20,.43,.83,.08)
    # High rectangular windows seen on museum's photo. Shallow glazing and tracery.
    for yy in np.linspace(-22.5,22.5,10):
        x=s*(X-.105);box('stone-dark',x,yy,15.79,.15,2.3,1.88)
        box('sky',s*(X-.24),yy,15.79,.06,1.80,1.47)
        for dy in(-.94,.94):box('stone-light',s*(X-.29),yy+dy,15.79,.22,.13,1.76)
        for z in (15.02,16.56):box('stone-light',s*(X-.30),yy,z,.22,2.04,.14)
        for dy in (-.32,.32):box('window-frame',s*(X-.27),yy+dy,15.79,.16,.077,1.51)
        box('window-frame',s*(X-.27),yy,15.79,.16,1.83,.085)
# End wall, stepped throne platform north; south wall arched windows and four niches.
for s in (-1,1):
    box('plaster',0,s*(Y+.15),H/2,W+.4,.30,H)
    box('stone-dark',0,s*(Y-.08),.23,W,.18,.46)
    # Upper three arched windows, recessed geometry and layered real curve shapes.
    def arched(x,z,ww,hh):
        rad=ww/2;y=s*(Y-.07)
        pts=[(x-ww/2,y,z),(x+ww/2,y,z),(x+ww/2,y,z+hh-rad)]
        pts.extend((x+rad*math.cos(i*math.pi/24),y,z+hh-rad+rad*math.sin(i*math.pi/24)) for i in range(1,25))
        poly('shadow',pts)
        for i in range(24):
            a=i*math.pi/24;b=(i+1)*math.pi/24
            q=[(x+rr*math.cos(t),y-s*.1,z+hh-rad+rr*math.sin(t)) for rr,t in [(rad+.13,a),(rad+.13,b),(rad-.04,b),(rad-.04,a)]]
            poly('stone-light',q)
        for xx in (-ww/2,ww/2):box('stone-light',x+xx,y-s*.11,z+(hh-rad)/2,.16,.24,hh-rad)
        # Highlight inside opening, smaller flat geometry bounded by the arch.
        pts2=[(x-rad+.12,y-s*.19,z+.11),(x+rad-.12,y-s*.19,z+.11),(x+rad-.12,y-s*.19,z+hh-rad)]
        pts2.extend((x+(rad-.12)*math.cos(i*math.pi/24),y-s*.19,z+hh-rad+(rad-.12)*math.sin(i*math.pi/24)) for i in range(1,25))
        poly('sky-light',pts2)
        for xx in(-ww*.24,0,ww*.24):box('window-frame',x+xx,y-s*.24,z+(hh-rad)/2,.075,.09,hh-rad+.35)
        box('window-frame',x,y-s*.24,z+(hh-rad)*.57,ww-.23,.09,.08)
    for xx in (-6.6,0,6.6):arched(xx,12.35,3.45,4.10)
    for z,h,key in [(10.75,.20,'stone'),(11.05,.13,'gold-shadow'),(11.22,.14,'gold-light'),(16.93,.24,'stone'),(17.25,.14,'gold-light')]:
        box(key,0,s*(Y-.12),z,W,.28,h)
    if s<0:
        # South wall doors and niche architecture, a neutral gallery exit.
        for xx in (-7.2,7.2):arched(xx,1.1,3.0,6.4)
        for xx in(-4.1,-1.4,1.4,4.1):
            box('stone-dark',xx,s*(Y-.07),3.45,1.9,.18,4.2);box('stone-light',xx,s*(Y-.38),1.08,1.75,.75,.72)
        box('walnut',0,s*(Y-.23),2.05,2.9,.12,4.10)
        for xx in(-1.49,1.49):box('stone-light',xx,s*(Y-.4),2.05,.26,.42,4.28)
        box('stone-light',0,s*(Y-.4),4.2,3.23,.42,.24)
        for xx in(-.62,.62):box('gold',xx,s*(Y-.35),1.72,.085,.065,.20)
    else:
        # Udienza northern architectural façade with six sculptural niches.
        for xx in [-8.6,-5.75,-2.85,0,2.85,5.75,8.6]:
            box('stone-light',xx,Y-.24,5.35,.39,.60,8.7);box('stone',xx,Y-.44,1.2,.66,.82,.63)
            box('gold-shadow',xx,Y-.49,9.52,.60,.82,.27)
        for xx in [-7.18,-4.30,-1.42,1.42,4.30,7.18]:
            box('stone-dark',xx,Y-.05,5.3,2.18,.11,6.3)
            box('stone-light',xx,Y-.38,2.15,2.20,.68,.4)
        box('stone-light',0,Y-1.7,.48,W-1.2,3.38,.92)
        for j in range(4):
            box('stone',0,Y-4.5+j*.51,.10+j*.11,W-1.0,1.0,.20+j*.22)
        box('stone-light',0,Y-1.85,1.05,7.4,2.1,.3)
        box('red',0,Y-1.65,1.25,4.5,1.5,.16)
# Upper wooden ceiling: 3 x 13 coffers, three additional heraldic panels.
box('ceiling',0,0,18.04,W+.25,L+.25,.28)
ceiling_keys=['foundation','triumph-pisa','triumph-siena','arezzo','pistoia','chianti','cortona','volterra','giacomini','siena-plan']
for c in range(3):
    for row in range(13):
        xx=(c-1)*6.8;yy=(row-6)*3.82;ww=5.82;dd=3.15
        key='cosimo' if (c==1 and row==6) else ceiling_keys[(row+c*4)%len(ceiling_keys)]
        # Emblem panel construction, all geometry; representative illustrative
        # panels use separate illustrative patterns, not claimed authentic.
        frame_ceiling(xx,yy,ww,dd)
        paint('Coffer %d,%d'%(c,row),key,[(xx-ww/2,yy+dd/2,17.83),(xx+ww/2,yy+dd/2,17.83),(xx+ww/2,yy-dd/2,17.83),(xx-ww/2,yy-dd/2,17.83)],500+row+c*13,True,True)
        for dx,dy in [(-ww/2-.19,-dd/2-.16),(ww/2+.19,-dd/2-.16),(-ww/2-.19,dd/2+.16),(ww/2+.19,dd/2+.16)]:
            rosette(xx+dx,yy+dy,17.51,.14)
for xx in np.linspace(-10.35,10.35,4):
    box('walnut',xx,0,17.34,.43,L,.50)
    box('gold-shadow',xx,0,17.06,.30,L,.13)
    box('gold-light',xx,0,16.94,.11,L,.095)
for yy in [-Y+.5,Y-.5]:
    box('walnut',0,yy,17.3,W,.44,.64);box('gold-light',0,yy,16.94,W,.17,.10)
for xx in [-6.8,0,6.8]:rosette(xx,-25.5,17.3,.40)
# Simplified freestanding sculpture groups with shaped bodies and plinths.
obstacles=[]
def figure(x,y,z,scale=1.0,pose=0):
    # A small neutral sculptural placeholder in Carrara marble.
    sc=scale; legw=.17*sc; h=2.0*sc
    ellipsoid('marble',x,y,z+1.01*sc,.31*sc,.22*sc,.32*sc)
    ellipsoid('marble',x,y,z+1.43*sc,.36*sc,.22*sc,.44*sc)
    ellipsoid('marble',x,y,z+1.99*sc,.20*sc,.19*sc,.25*sc)
    tube('marble',(x,y,z+1.70*sc),(x,y,z+1.84*sc),.11*sc,.13*sc,12)
    for s in (-1,1):
        k=(x+s*.14*sc,y,z+1.02*sc)
        knee=(x+s*.19*sc,y+(.07 if s==pose else -.03)*sc,z+.50*sc)
        foot=(x+s*.19*sc,y+.06*sc,z+.12*sc)
        tube('marble',k,knee,.14*sc,.095*sc,12);tube('marble',knee,foot,.095*sc,.075*sc,12);ellipsoid('marble',foot[0],foot[1]+.07*sc,foot[2],.12*sc,.22*sc,.075*sc)
        a=(x+s*.33*sc,y,z+1.60*sc);b=(x+s*.49*sc,y+.12*sc,z+(1.21 if s!=pose else 1.69)*sc);c=(x+s*.40*sc,y+.22*sc,z+(.98 if s!=pose else 1.83)*sc)
        tube('marble',a,b,.10*sc,.077*sc,12);tube('marble',b,c,.077*sc,.063*sc,12);ellipsoid('marble',*c,.085*sc,.065*sc,.10*sc)
    # Mantle loosely twisted; clearly interpretive, screen-sized detail.
    for j in range(6):
        ellipsoid('marble',x-.15*sc+j*.055*sc,y+.16*sc,z+.92*sc,.075*sc,.08*sc,.26*sc,8,6)
for s in(-1,1):
    for i,yy in enumerate([-18.5,-7.6,7.6,18.5]):
        x=s*9.7
        box('stone-dark',x,yy,.17,2.05,2.05,.34)
        box('stone',x,yy,.62,1.58,1.55,.66)
        box('stone-light',x,yy,.98,1.82,1.82,.14)
        figure(x,yy,1.06,.99 if i!=2 else 1.13,1 if i%2 else -1)
        obstacles.append({'x':x,'z':-yy,'radius':1.18})
for xx in [-7.18,-4.30,-1.42,1.42,4.30,7.18]:figure(xx,Y-.76,2.42,1.22,1)
for xx in(-4.1,-1.4,1.4,4.1):figure(xx,-Y+.72,1.45,.91,-1)
# Add low bronze/case uprights with discreet barrier ropes to signal museum display.
for s in (-1,1):
    for yy in(-18.5,-7.6,7.6,18.5):
        for d in(-1.13,1.13):tube('gold-shadow',(s*8.51,yy+d,.06),(s*8.51,yy+d,.96),.04,.035,10)
        tube('red',(s*8.51,yy-1.13,.78),(s*8.51,yy+1.13,.78),.033,.033,10)
# Commit batched solid meshes.
for key,(v,f) in B.items():
    mesh=bpy.data.meshes.new('Salone | '+key);mesh.from_pydata(v,[],f);mesh.update()
    ob=bpy.data.objects.new('Salone | '+key,mesh);scene.collection.objects.link(ob);ob.data.materials.append(materials[key])
# Export neutral light; parent runtime supplies scene lighting.
for o in list(scene.objects):o.select_set(o.type=='MESH')
bpy.context.preferences.filepaths.save_version=0
blend=OUT/'florence-palazzo-vecchio-interior.blend';glb=WEB/'florence-palazzo-vecchio-interior.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_image_format='JPEG',export_jpeg_quality=85,export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
# Camera render after export; show near-human-eye viewpoint along the grand hall.
world=bpy.data.worlds.new('Preview world');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.50,.56,.66,1);world.node_tree.nodes['Background'].inputs[1].default_value=.45;scene.world=world
for y in (-20,-7,7,20):
    for x in (-6,6):
        l=bpy.data.lights.new('Preview area','AREA');l.energy=2300;l.shape='DISK';l.size=8;ob=bpy.data.objects.new('Preview area',l);scene.collection.objects.link(ob);ob.location=(x,y,15.6)
cam=bpy.data.cameras.new('Human view');ob=bpy.data.objects.new('Human view',cam);scene.collection.objects.link(ob);ob.location=(0,-23,1.72);ob.rotation_euler=(Vector((0,12,8))-ob.location).to_track_quat('-Z','Y').to_euler();cam.lens=17;scene.camera=ob
scene.render.engine='BLENDER_EEVEE';scene.render.resolution_x=1000;scene.render.resolution_y=640;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'vecchio-interior-preview.png');scene.render.threads_mode='FIXED';scene.render.threads=2
scene.view_settings.view_transform='AgX'
stats={'vertices':sum(len(o.data.vertices) for o in scene.objects if o.type=='MESH'),'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in scene.objects if o.type=='MESH'),'meshCount':sum(1 for o in scene.objects if o.type=='MESH'),'glbBytes':glb.stat().st_size,'dimensions':[L,W,H],'obstacles':obstacles,'publicDomainArt':['pisa1','pisa2'],'otherPaintingNote':'Original procedural illustrative compositions; not copies or photographs of architecture.'}
(OUT/'vecchio-interior-manifest.json').write_text(json.dumps(stats,indent=2),encoding='utf8'); print('VECCHIO_STATS',json.dumps(stats),flush=True)
bpy.ops.render.render(write_still=True)

