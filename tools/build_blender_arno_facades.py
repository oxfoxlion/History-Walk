"""Individually documented river-front facade replacement. Existing footprints,
LiDAR-derived wall heights and roof model remain authoritative. No photos used
as textures; all forms generated as editable Blender geometry.
"""
import bpy,json,math
from pathlib import Path
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1]
C=ROOT/'src/content'; OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'
D=json.loads((C/'florence.json').read_text(encoding='utf8'))
S=json.loads((C/'arno-facades.json').read_text(encoding='utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene; scene.unit_settings.system='METRIC'
scene['source']='OSM footprints + Florence municipal LiDAR eaves; individually coded photo/inventory reference in arno-facades.json'
scene['accuracy']='Approximate interpretation of contemporary front elevations; rear elevations simplified; no photographic skins.'
def rgb(h):
    def srgb(n):
        n=n/255
        return n/12.92 if n<=.04045 else ((n+.055)/1.055)**2.4
    return tuple(srgb(int(h[i:i+2],16)) for i in (0,2,4))+(1,)
def shade(h,k):
    return ''.join(f'{min(255,max(0,round(int(h[i:i+2],16)*k))):02x}' for i in (0,2,4))
def ring(r):
    r=[tuple(p) for p in r]
    if r[0]==r[-1]:r.pop()
    return r
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def orient(r,want=True):
    return r if (area(r)>0)==want else r[::-1]
def inring(p,r):
    x,y=p;inside=False
    for a,b in zip(r,r[1:]+r[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return inside
grid=defaultdict(list)
for b in D['buildings']:
    for P in b['polygons']:
        R=[ring(r) for r in P];xy=R[0];box=(min(x for x,y in xy),min(y for x,y in xy),max(x for x,y in xy),max(y for x,y in xy))
        for ix in range(math.floor(box[0]/20),math.floor(box[2]/20)+1):
            for iy in range(math.floor(box[1]/20),math.floor(box[3]/20)+1):grid[ix,iy].append((b['id'],R,box))
def occupied(p,id):
    x,y=p
    return any(i!=id and bb[0]<=x<=bb[2] and bb[1]<=y<=bb[3] and inring(p,R[0]) and not any(inring(p,r) for r in R[1:]) for i,R,bb in grid.get((math.floor(x/20),math.floor(y/20)),[]))
class Batch:
    def __init__(self):self.v=[];self.f=[];self.c=[]
    def face(self,ps,color):
        if len(ps)<3:return
        n=len(self.v);self.v.extend(ps);self.f.append(tuple(range(n,n+len(ps))));self.c.extend(rgb(color) for _ in ps)
    def finish(self,name):
        m=bpy.data.meshes.new(name);m.from_pydata(self.v,[],self.f);m.update()
        c=m.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER');c.data.foreach_set('color',[x for rgba in self.c for x in rgba]);m.color_attributes.active_color=c
        ob=bpy.data.objects.new(name,m);scene.collection.objects.link(ob);m.materials.append(mat);return ob
mat=bpy.data.materials.new('Arno facade colors and original geometry');mat.use_nodes=True
node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
p=mat.node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.85;mat.node_tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
GLASS='40515c';DEEP='413a34';WOOD='63513c';IRON='4d504b'
SH={'gray':'657066','green':'526349','none':None}
class Wall:
    def __init__(self,batch,a,b,h,paint,trim):
        self.B=batch;self.a=a;self.h=h;self.paint=paint;self.trim=trim
        dx,dy=b[0]-a[0],b[1]-a[1];self.L=math.hypot(dx,dy);self.t=(dx/self.L,dy/self.L);self.n=(self.t[1],-self.t[0])
    def pos(self,u,z,o=0):return (self.a[0]+u*self.t[0]+o*self.n[0],self.a[1]+u*self.t[1]+o*self.n[1],z)
    def face(self,P,c,o):self.B.face([self.pos(u,z,o) for u,z in P],c)
    def quad(self,c,u0,u1,z0,z1,o):
        if u1>u0+.001 and z1>z0+.001:self.face([(u0,z0),(u1,z0),(u1,z1),(u0,z1)],c,o)
    def box(self,c,u0,u1,z0,z1,d0,d1):
        if u1<=u0 or z1<=z0:return
        A=self.pos(u0,z0,d0);B=self.pos(u1,z0,d0);C=self.pos(u1,z1,d0);D=self.pos(u0,z1,d0)
        E,F,G,H=[self.pos(u,z,d1) for u,z in [(u0,z0),(u1,z0),(u1,z1),(u0,z1)]]
        for ps,col in [([E,F,G,H],c),([A,E,H,D],shade(c,.91)),([F,B,C,G],shade(c,.91)),([D,H,G,C],shade(c,1.035)),([A,B,F,E],shade(c,.84))]:self.B.face(ps,col)
    def band(self,z,height=.13,depth=.12,c=None):
        self.box(c or self.trim,.02,self.L-.02,z,z+height,.018,depth)
    def arch(self,u,z,w,h,c,o,pointed=False):
        r=w/2; rise=min(h*.45,r*(1.35 if pointed else 1));base=z+h-rise
        pts=[(u-r,z),(u+r,z),(u+r,base)]
        for i in range(1,13):
            theta=math.pi*i/12;zz=base+rise*math.sin(theta)
            if pointed:zz=base+rise*(1-abs(math.cos(theta))**.65)
            pts.append((u+r*math.cos(theta),zz))
        self.face(pts,c,o)
    def sill(self,u,z,w):
        self.box(self.trim,u-w*.5-.11,u+w*.5+.11,z-.12,z-.02,.03,.21)
        self.box(shade(self.trim,.92),u-w*.5-.07,u+w*.5+.07,z-.19,z-.12,.04,.13)
    def window(self,u,z,w,h,form='rect',shutter=None,bar=False,balcony=False,door=False,frame=True,mullion=True):
        if w<.22 or h<.35:return
        a,b=u-w/2,u+w/2;arc=form in ('arch','gothic','bifora')
        if arc:
            if frame:self.arch(u,z-.09,w+.27,h+.21,self.trim,.055,form=='gothic')
            self.arch(u,z,w,h,DEEP,.085,form=='gothic')
            self.arch(u,z+.055,w-.14,h-.13,WOOD if door else GLASS,.106,form=='gothic')
        else:
            if frame:self.box(self.trim,a-.11,b+.11,z-.08,z+h+.11,.028,.067)
            self.quad(DEEP,a,b,z,z+h,.088);self.quad(WOOD if door else GLASS,a+.07,b-.07,z+.06,z+h-.06,.106)
        if not door:
            if mullion:self.quad(WOOD,u-.023,u+.023,z+.08,z+h*.78,.127)
            self.quad(WOOD,a+.08,b-.08,z+h*.46-.027,z+h*.46+.027,.128)
            if form=='bifora':
                self.box(self.trim,u-.045,u+.045,z,z+h*.76,.04,.21)
                for v in (u-w*.23,u+w*.23):self.arch(v,z+.04,w*.43,h*.86,GLASS,.134)
            if bar:
                for i in range(1,5):
                    xx=a+i*w/5;self.box(IRON,xx-.012,xx+.012,z+.1,z+h*.75,.12,.15)
                for f in (.27,.52):self.box(IRON,a+.06,b-.06,z+h*f-.012,z+h*f+.012,.12,.16)
            if shutter:
                sw=min(w*.49,.56)
                for lo,hi in [(a-sw-.045,a-.045),(b+.045,b+sw+.045)]:
                    self.box(shutter,lo,hi,z+.02,z+h*(.82 if arc else .99),.045,.139)
                    # individually modeled louver blades and frame rather than plain black rectangles
                    for i in range(1,8):
                        zz=z+(h*(.77 if arc else .93))*i/8
                        self.quad(shade(shutter,.75),lo+.04,hi-.04,zz,zz+.022,.15)
                    self.box(shade(shutter,.84),lo,lo+.035,z+.02,z+h*(.82 if arc else .99),.14,.17)
                    self.box(shade(shutter,.84),hi-.035,hi,z+.02,z+h*(.82 if arc else .99),.14,.17)
            self.sill(u,z,w)
        else:
            self.quad(shade(WOOD,.65),u-.022,u+.022,z+.11,z+h*.82,.132)
            for x in (u-.16,u+.16):self.box(shade(WOOD,1.3),x-.022,x+.022,z+.8,z+1.08,.12,.17)
        if form=='pediment':
            self.box(self.trim,a-.23,b+.23,z+h+.12,z+h+.23,.025,.20)
            self.face([(a-.23,z+h+.23),(b+.23,z+h+.23),(u,z+h+.48)],self.trim,.13)
            self.face([(a-.13,z+h+.27),(b+.13,z+h+.27),(u,z+h+.41)],shade(self.trim,.90),.15)
        if balcony:self.rail(u,z-.10,w+.66,.65)
    def rail(self,u,z,w,depth=.64,stone=False):
        c=self.trim if stone else IRON
        self.box(self.trim,u-w/2,u+w/2,z-.17,z,.015,depth+.08)
        for j in range(max(3,int(w/.21))+1):
            x=u-w/2+j*w/max(3,int(w/.21));self.box(c,x-.026,x+.026,z+.03,z+.83,depth-.022,depth+.022)
        self.box(c,u-w/2,u+w/2,z+.78,z+.87,depth-.035,depth+.035)
        for x in (u-w/2,u+w/2):self.box(c,x-.03,x+.03,z+.05,z+.87,.04,depth)
    def cylinder(self,u,o,z,h,r,c,segments=12,top=None):
        top=top or r
        for k in range(segments):
            a=2*math.pi*k/segments;b=2*math.pi*(k+1)/segments
            self.B.face([self.pos(u+r*math.cos(a),z,o+r*math.sin(a)),self.pos(u+r*math.cos(b),z,o+r*math.sin(b)),self.pos(u+top*math.cos(b),z+h,o+top*math.sin(b)),self.pos(u+top*math.cos(a),z+h,o+top*math.sin(a))],c)
        self.B.face([self.pos(u+top*math.cos(k*2*math.pi/segments),z+h,o+top*math.sin(k*2*math.pi/segments)) for k in range(segments)],c)
    def masonry(self,top,c,full=False):
        # Real raised ashlar / stone courses, subtle hand-patterned color geometry.
        z=0;course=.39 if full else .52
        while z<top-.05:
            hh=min(course,top-z);step=1.12 if full else 1.52
            start=-step*.49 if int(z/course)%2 else 0
            while start<self.L:
                u0=max(.02,start+.016);u1=min(self.L-.02,start+step-.014)
                if u1>u0:
                    ix=int(start/step+50);iy=int(z/course)
                    factor=[.94,1.02,.98,1.04,.96][(ix+iy*3)%5]
                    self.quad(shade(c,factor),u0,u1,z+.025,z+hh-.018,.026)
                start+=step
            z+=course
    def standard(self,s,floors,n,style,front):
        L,h=self.L,self.h;trim=self.trim;paint=self.paint;sh=SH[s['shutters']]
        if L<2.2:return
        n=max(1,min(n,max(1,int(L/1.4))));step=L/(n+.05)
        baseh=min(h*.25,4.0) if floors>=4 else min(h*.32,4.7)
        if style=='tempi':baseh=h*.28
        if style in ('capponi','galileo','hotel'):baseh=h/floors
        if s['base']!='plain':
            low=shade(trim,.98) if s['base']=='rustic' else shade(paint,.91)
            self.quad(low,.01,L-.01,.035,baseh,.014)
            if style!='galileo':self.masonry(baseh,low,s['base']=='stone')
        self.band(.08,.22,.065,shade(trim,.89));self.band(baseh-.10,.16,.13)
        self.band(h-.31,.20,.25);self.band(h-.11,.085,.36,shade(trim,.9))
        if style=='galileo':
            self.masonry(h-.4,shade(paint,.93),True)
        # If documented levels, use floor order, with high piano nobile and low top attic.
        remain=h-baseh-.46
        weights=[1.]*(floors-1)
        if floors>=4:weights[0]=1.18;weights[-1]=.70
        if style in ('tempi','torrigiani'):weights[-1]=.55
        weights=[x*remain/sum(weights) for x in weights] if weights else []
        z=baseh
        zones=[(0,baseh)]
        for bh in weights:zones.append((z,bh));z+=bh
        for i in range(n):
            u=(i+.5)*L/n
            if not front and occupied(self.pos(u,0,.35)[:2],s['id']):continue
            width=min(step*.54,1.55)
            if style=='capponi':width=min(step*.60,1.8)
            for f,(base,bh) in enumerate(zones):
                z=base+bh*.23;wh=bh*.56;ww=width;form='rect';ss=sh;bal=False;door=False;bar=False
                if f==0:
                    z=base+.20 if (i==n//2 or style in ('hotel','arcade','capponi','lowarc')) else base+bh*.23
                    wh=bh*.70;door=(i==n//2 or (style in ('hotel','arcade','capponi','lowarc') and i%2==0))
                    form='arch' if style in ('hotel','arcade','capponi','lowarc','galileo','alberti','torrigiani','tempi') else 'rect'
                    ww=min(step*.69,2.15) if form=='arch' else min(step*.56,1.5)
                    ss=None;bar=not door and s['base']!='plain'
                elif style=='tempi':
                    form='pediment' if f in (1,2) and i%2==0 else 'rect';ss=None;ww=min(step*.43,1.35)
                    if f==1 and i%2==0:bal=True
                    if f==floors-1:wh=bh*.43;z=base+bh*.34;ww*=.72
                elif style=='capponi':
                    form='arch';ss=None;wh=bh*.73;z=base+bh*.12
                elif style=='galileo':
                    form='arch';ss=None;ww*=.72;bar=f==1
                    if f==floors-1:ww=min(step*.84,2.8);wh=bh*.79;z=base+.13;form='rect'
                elif style=='hotel':
                    ss=None;form='arch' if f==floors-1 and 0<i<n-1 else 'rect'
                    if form=='arch':ww=min(step*.68,2.0)
                elif style=='alberti':
                    form='bifora' if front is False else ('arch' if f==1 else 'rect');ss=None
                elif style=='arcade':form='arch' if f in (1,floors-1) else 'rect'
                elif style=='pediment':form='pediment' if f==1 else 'rect'
                elif style=='balcony':bal=f in (1,2) and i%2==0
                elif style=='torrigiani':form='arch' if f in (1,2) else 'rect'
                elif style=='gothic':form='gothic';ss=None;ww*=.85
                elif style=='tower':ww*=.64;wh*=.75
                if f==floors-1 and style not in ('capponi','galileo','hotel'):ww*=.82
                if f==0 and style=='lowarc' and i%2: # characteristic blind arch with painted infill
                    self.arch(u,z,ww+.22,wh+.15,trim,.069);self.arch(u,z+.04,ww,wh,paint,.09);continue
                self.window(u,z,ww,wh,form,ss,bar,bal,door)
        if style in ('tempi','capponi','hotel','arcade','torrigiani','alberti','galileo'):
            for z,bh in zones[1:]:self.band(z-.07,.10,.14)
        if style=='capponi':
            for i in range(n+1):
                u=max(.11,min(L-.11,i*L/n));self.box(shade(trim,.91),u-.08,u+.08,baseh+.05,h-.45,.04,.13)
            self.rail(L*.5,zones[1][0]+.14,L-.45,.48,True)
        if style=='tempi':
            for i in range(n+1):
                if i in (0,n):continue
                u=i*L/n;self.box(shade(trim,.98),u-.025,u+.025,baseh,h-.6,.018,.051)
        if style in ('alberti','torrigiani','capponi'):
            # stone quoins, alternate lengths; deliberate raised geometry.
            for z in [i*.48 for i in range(int((h-.4)/.48))]:
                w=min(.56 if int(z/.48)%2 else .38,L*.08)
                for u in (0,L-w):self.box(shade(trim,.93),u+.021,u+w-.021,z+.025,z+.46,.021,.10)
    def borsa(self,s):
        L,h=self.L,self.h;trim=self.trim;paint=self.paint
        self.band(.1,.30,.11);self.band(h-.32,.22,.22);self.band(h-.11,.07,.31)
        tempw=L*.39;u0=(L-tempw)/2;u1=(L+tempw)/2
        for lo,hi in [(0,u0),(u1,L)]:
            n=4
            for i in range(n):
                u=lo+(i+.5)*(hi-lo)/n
                for k in range(3):
                    base=.28+k*(h-.7)/3;wh=3.15 if k==0 else 2.1 if k==1 else 1.65
                    self.window(u,base+(.9 if k else .27),1.62 if k==0 else 1.35,wh,'rect',None,k==0)
        # monumental classical center, genuine raised columns, bases and cornice
        z0=.72;top=h*.73;depth=.93
        self.box(trim,u0-.40,u1+.40,.08,z0,.02,1.10)
        self.quad(shade(paint,.78),u0,u1,z0,top,.03)
        for j in range(5):
            u=u0+(j+.5)*tempw/5;self.window(u,z0+.04,2.35,4.0,'rect',None,False,False,True)
        for i in range(6):
            u=u0+.95+(tempw-1.90)*i/5
            self.box(trim,u-.65,u+.65,z0,z0+.34,.18,1.54)
            self.cylinder(u,depth,z0+.33,top-z0-.85,.52,shade(trim,1.04),18,.41)
            self.cylinder(u,depth,top-.55,.22,.51,trim,18)
            self.box(trim,u-.66,u+.66,top-.33,top,.22,1.54)
        self.box(trim,u0-.52,u1+.52,top,top+.67,.02,1.45)
        self.box(shade(trim,.86),u0-.67,u1+.67,top+.67,top+.92,.02,1.56)
        self.face([(u0-.67,top+.92),(u1+.67,top+.92),(L/2,h-.25)],trim,1.50)
        self.face([(u0+1.1,top+1.05),(u1-1.1,top+1.05),(L/2,h-.70)],shade(trim,.92),1.52)
        for a,b in [(u0-.67,L/2),(L/2,u1+.67)]:
            za=top+.80 if a==u0-.67 else h-.25;zb=h-.25 if b==L/2 else top+.80
            self.face([(a,za),(b,zb),(b,zb+.18),(a,za+.18)],shade(trim,1.04),1.56)
        self.box(trim,u0-.50,u1+.50,top+.79,top+.94,.02,1.60)
        for side in (u0-1.5,u1+1.5):
            self.box(shade(trim,.85),side-.27,side+.27,top*.72,top*.72+.52,.05,.17)
    def oratorio(self,s):
        L,h=self.L,self.h;base=h*.51
        self.band(base,.17,.20);self.band(h-.30,.18,.27);self.band(h-.11,.08,.32)
        for i in range(5):
            u=(i+.5)*L/5;w=min(1.23,L/5*.55);self.window(u,base+.48,w,base*.58,'rect',SH['green'])
            if i in (1,3):
                self.arch(u,.26,w+.38,base*.77,self.trim,.055);self.arch(u,.31,w+.12,base*.75,self.paint,.088)
            elif i==2:
                self.window(u,.13,w+.17,base*.80,'pediment',None,False,False,True)
            else:self.window(u,.13,w+.15,base*.76,'arch',None,False,False,True)
stats=[]
records={b['id']:b for b in D['buildings']}
for s in S['buildings']:
    b=records[s['id']];h=float(b['height']);B=Batch();fronts=[]
    for poly in b['polygons']:
        rings=[orient(ring(r),i==0) for i,r in enumerate(poly)]
        for ri,r in enumerate(rings):
            for a,end in zip(r,r[1:]+r[:1]):
                if math.dist(a,end)<.025:continue
                w=Wall(B,a,end,h,s['paint'],s['trim'])
                nsign=-1 if s['bank']=='north' else 1
                front=w.n[1]*nsign>.65 and ri==0
                visible=not occupied(w.pos(w.L/2,0,.38)[:2],s['id'])
                style=s['style'];paint=s['paint'];tr=s['trim'];count=s['axes']
                if style=='galileo':
                    q=w.pos(w.L/2,0)
                    if q[1]<-260 and q[0]>43 and ri==0:
                        paint='b9a484';tr='8f7a5c';style='galileo';count=max(1,round(w.L/4.2))
                    else:paint='d4c7ad';tr='ac9e86';style='plain';count=max(1,round(w.L/3.1))
                    w.paint=paint;w.trim=tr
                # Full wall is exact outline and height; details remain outside with
                # finite stand-off. Party walls do not receive window detailing.
                w.quad(paint,0,w.L,0,h,0 if visible else -.055)
                if not visible:continue
                if w.L<1.3:continue
                if front:
                    fronts.append({'length':round(w.L,2),'centroid':list(w.pos(w.L/2,0)[:2]),'style':style})
                if style=='borsa' and front and w.L>40:w.borsa(s);continue
                if style=='oratorio' and front:w.oratorio(s);continue
                if style=='alberti' and w.n[0]>.77 and w.L>30:count=9;front=False # documented Benci nine axes
                elif style=='alberti' and front:count=7
                elif not front:count=max(1,round(w.L/3.5));style={'borsa':'plain','hotel':'hotel','oratorio':'plain','capponi':'arcade','galileo':'galileo'}.get(style,style)
                elif s['id']=='osmW306694378':count=max(1,round(w.L/3.1))
                elif s['id']=='osmW420789159':count=max(1,round(w.L/3.4))
                elif s['id']=='osmR4095222':count=max(1,round(w.L/3.65))
                elif style!='galileo' and w.L<5:count=1
                # Original street elevations join same polygon at corners; short walls
                # do not get overwide façade modules.
                w.standard(s,int(s['floors']),int(count),style,front)
    ob=B.finish(s['id']+' | '+s['name']);ob['record']=s['id'];ob['source']='; '.join(s['sources']);ob['detail']=s['evidence']
    stats.append({'id':s['id'],'name':s['name'],'height':h,'triangles':sum(max(1,len(f.vertices)-2) for f in ob.data.polygons),'fronts':fronts})
bpy.context.preferences.filepaths.save_version=0
blend=OUT/'florence-arno-facades.blend';bpy.ops.wm.save_as_mainfile(filepath=str(blend))
path=WEB/S['model'];bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
(OUT/'arno-facades-manifest.json').write_text(json.dumps({'count':len(stats),'bytes':path.stat().st_size,'triangles':sum(s['triangles'] for s in stats),'meshoptPrecisionBits':24,'records':stats},indent=2,ensure_ascii=False),encoding='utf8')
print('ARNO',len(stats),path.stat().st_size,sum(s['triangles'] for s in stats))
