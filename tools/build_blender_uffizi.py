"""Original geometry of the real OSM Uffizi horseshoe, open porticoes,
Doric repeating tripartite modules and river Serliana. No photographic skins."""
from pathlib import Path
from collections import defaultdict
import json,math,random,bpy,sys
from mathutils import Vector,Matrix
from mathutils.geometry import delaunay_2d_cdt
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/blender';WEB=ROOT/'public/models'
D=json.loads((ROOT/'src/content/uffizi-exterior.json').read_text(encoding='utf8'))
F=D['frame'];A=F['origin'];U=F['u'];V=F['v'];L=F['courtLength'];H=F['eaves']
rng=random.Random(23)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene['source']=json.dumps(D['sources']);scene['accuracy']=D['accuracyNote']
bpy.context.preferences.filepaths.save_version=0
def col(name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
ARCH=col('01 Vasari architecture');ANNEX=col('02 Preserved adjacent buildings');PAVE=col('03 Piazzale stone pavement');ART=col('04 Architectural niche sculptures — interpretive');CAM=col('05 QA')
def lin(n):n=int(n,16)/255;return n/12.92 if n<=.04045 else ((n+.055)/1.055)**2.4
palette={'Ivory limewash':'d8d0bf','Ivory bright':'e3dac8','Ivory shadow':'c8beac','Pietra serena':'96938a','Pietra dark':'77776e','Pietra light':'b6afa1','Stone base':'a29b8c','Arch shadow':'ada79b','Glass slate':'575a54','Glass blue':'667a7b','Window timber':'856344','Door walnut':'5d4433','Marble statue':'ded6c7','Marble shadow':'c0b8aa','Roof terra':'b26846','Roof red':'a85f40','Roof weathered':'aa7b60','Eave wood':'5a4736','Paving base':'777777','Paving 0':'94908a','Paving 1':'a49e94','Paving 2':'8d8b84','Paving 3':'999792','Portico paving':'8d8981','Annex yellow':'d2bc95','Annex ochre':'d4b494','Annex cream':'d8cdb6','Annex stone':'baa891','Plaque dark':'4c4a43','Plaque letters':'eee8d9','Flag red':'a93237','Flag green':'347448','Flag white':'e6e0d3','Flag blue':'375a8b'}
mats={}
for name,c in palette.items():
    m=bpy.data.materials.new(name);m.use_nodes=True;rgb=tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,)
    m.diffuse_color=rgb;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=rgb;p.inputs['Roughness'].default_value=.82;mats[name]=m
class Batch:
    def __init__(self,collection):self.c=collection;self.v=defaultdict(list);self.f=defaultdict(list)
    def face(self,m,verts):
        if len(verts)<3:return
        i=len(self.v[m]);self.v[m].extend(verts);self.f[m].append(tuple(range(i,i+len(verts))))
    def box(self,m,center,u,n,size):
        x,y,z=center;w,d,h=size
        p=[(x+u[0]*s*w/2+n[0]*t*d/2,y+u[1]*s*w/2+n[1]*t*d/2,z+k*h/2) for k in (-1,1) for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        for a in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:self.face(m,[p[j] for j in a])
    def cyl(self,m,x,y,z0,z1,r0,r1,n=20):
        p0=[(x+r0*math.cos(i*2*math.pi/n),y+r0*math.sin(i*2*math.pi/n),z0) for i in range(n)]
        p1=[(x+r1*math.cos(i*2*math.pi/n),y+r1*math.sin(i*2*math.pi/n),z1) for i in range(n)]
        for i in range(n):self.face(m,[p0[i],p0[(i+1)%n],p1[(i+1)%n],p1[i]])
        self.face(m,p1);self.face(m,p0[::-1])
    def sphere(self,m,center,axes,sz,rows=7,cols=12):
        u,n=axes;x,y,z=center;rx,ry,rz=sz;v=[]
        for i in range(rows+1):
            a=math.pi*i/rows
            v.append([(x+u[0]*rx*math.sin(a)*math.cos(2*math.pi*j/cols)+n[0]*ry*math.sin(a)*math.sin(2*math.pi*j/cols),y+u[1]*rx*math.sin(a)*math.cos(2*math.pi*j/cols)+n[1]*ry*math.sin(a)*math.sin(2*math.pi*j/cols),z+rz*math.cos(a)) for j in range(cols)])
        for i in range(rows):
            for j in range(cols):self.face(m,[v[i][j],v[i+1][j],v[i+1][(j+1)%cols],v[i][(j+1)%cols]])
    def finish(self):
        ans=[]
        for m,v in self.v.items():
            me=bpy.data.meshes.new(m);me.from_pydata(v,[],self.f[m]);me.validate();me.update()
            obj=bpy.data.objects.new(m,me);self.c.objects.link(obj);me.materials.append(mats[m]);ans.append(obj)
        return ans
G=Batch(ARCH);B=Batch(ANNEX);P=Batch(PAVE);S=Batch(ART)
def xyz(t,d,z=0):return (A[0]+U[0]*t+V[0]*d,A[1]+U[1]*t+V[1]*d,z)
def td(p):return ((p[0]-A[0])*U[0]+(p[1]-A[1])*U[1],(p[0]-A[0])*V[0]+(p[1]-A[1])*V[1])
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def inring(p,r):
    x,y=p;yes=False
    for a,b in zip(r,r[1:]+r[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
    return yes
def inside(p,rings):return inring(p,rings[0]) and not any(inring(p,r) for r in rings[1:])
def dist_seg(p,a,b):
    dx=b[0]-a[0];dy=b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/max(1e-9,dx*dx+dy*dy)));return math.dist(p,(a[0]+t*dx,a[1]+t*dy))
def unit(a,b):
    r=math.dist(a,b);return ((b[0]-a[0])/r,(b[1]-a[1])/r),r
class Wall:
    def __init__(self,batch,a,b,out=None):
        self.g=batch;self.a=a;self.u,self.L=unit(a,b);self.n=out or (self.u[1],-self.u[0])
    def p(self,s,z,d=0):return (self.a[0]+self.u[0]*s+self.n[0]*d,self.a[1]+self.u[1]*s+self.n[1]*d,z)
    def panel(self,m,s0,s1,z0,z1,d=0):
        if s1<=s0 or z1<=z0:return
        self.g.face(m,[self.p(s0,z0,d),self.p(s1,z0,d),self.p(s1,z1,d),self.p(s0,z1,d)])
    def block(self,m,s,z,w,h,depth=.13,stand=.06):
        if w<=0 or h<=0:return
        self.g.box(m,self.p(s,z,stand),self.u,self.n,(w,depth,h))
    def strip(self,m,z,h,d=.30):self.block(m,self.L/2,z,self.L,h,d,d*.45)
    def archpanel(self,m,s,w,b,spring,top,d):
        r=w/2
        q=[self.p(s-r,b,d),self.p(s+r,b,d),self.p(s+r,spring,d)]
        q += [self.p(s+r*math.cos(math.pi*i/20),spring+(top-spring)*math.sin(math.pi*i/20),d) for i in range(1,21)]
        self.g.face(m,q)
    def archring(self,s,ri,ro,spring,rise,depth=.30,stand=.10,mat='Pietra serena'):
        for i in range(20):
            a=i*math.pi/20;b=(i+1)*math.pi/20
            def p(angle,r,side):return self.p(s+r*math.cos(angle),spring+rise*r/ri*math.sin(angle),stand+side*depth/2)
            pts=[p(a,ri,-1),p(b,ri,-1),p(b,ro,-1),p(a,ro,-1),p(a,ri,1),p(b,ri,1),p(b,ro,1),p(a,ro,1)]
            for f in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(3,2,6,7),(0,3,7,4),(1,5,6,2)]: self.g.face(mat,[pts[k] for k in f])
    def rectwindow(self,s,w,b,t,pediment=None,div=2,glass='Glass slate',balustrade=False):
        height=t-b
        self.block('Pietra serena',s,(b+t)/2,w+.37,height+.37,.16,.095)
        self.block('Pietra dark',s,(b+t)/2,w+.14,height+.14,.08,.205)
        self.panel(glass,s-w/2,s+w/2,b,t,.255)
        for x in [s-w/2+.045,s+w/2-.045]:self.block('Window timber',x,(b+t)/2,.09,height,.075,.290)
        for z in [b+.05,t-.05]:self.block('Window timber',s,z,w,.09,.075,.290)
        for k in range(1,div):self.block('Window timber',s-w/2+w*k/div,(b+t)/2,.068,height-.14,.06,.293)
        for z in (b+height*.42,b+height*.72):self.block('Window timber',s,z,w-.10,.063,.06,.300)
        self.block('Pietra light',s,b-.12,w+.59,.20,.36,.13)
        if pediment:
            self.block('Pietra dark',s,t+.23,w+.75,.13,.24,.12)
            if pediment=='tri':
                for y in [.14,.31]:
                    self.g.face('Pietra serena',[self.p(s-w*.65,t+.28,y),self.p(s+w*.65,t+.28,y),self.p(s,t+.82,y)])
                self.g.face('Pietra light',[self.p(s-w*.67,t+.29,.34),self.p(s,t+.86,.34),self.p(s+w*.67,t+.29,.34),self.p(s+w*.61,t+.35,.34),self.p(s,t+.76,.34),self.p(s-w*.61,t+.35,.34)])
            else:
                self.archring(s,w*.60,w*.68,t+.25,.48,.20,.20,'Pietra light')
        if balustrade:
            self.block('Pietra dark',s,b-.72,w+.38,.15,.36,.20)
            self.block('Pietra light',s,b-.16,w+.43,.15,.38,.23)
            for j in range(max(3,round(w/.25))):
                p=self.p(s-w*.45+w*.90*(j+.5)/max(3,round(w/.25)),b-.65,.35)
                self.g.cyl('Pietra serena',p[0],p[1],b-.65,b-.22,.067,.075,8)
    def framedPanel(self,s,w,b,t):
        self.block('Pietra serena',s,(b+t)/2,w+.26,t-b+.22,.13,.12)
        self.panel('Pietra light',s-w/2,s+w/2,b,t,.20)
        self.panel('Ivory shadow',s-w/2+.13,s+w/2-.13,b+.12,t-.12,.224)
# Detailed courtyard facade along actual public inside roof boundary.
def dline(f,t):return f['d0']+(f['d1']-f['d0'])*(t-f['t0'])/(f['t1']-f['t0'])
def colDoric(p,zbase=.18,zheight=7.35,r=.47):
    x,y=p[:2]
    G.box('Pietra dark',(x,y,zbase+.16),U,V,(r*2.45,r*2.45,.32))
    G.box('Pietra light',(x,y,zbase+.36),U,V,(r*2.12,r*2.12,.09))
    G.cyl('Pietra serena',x,y,zbase+.40,zbase+.63,r*1.03,r*.92,24)
    G.cyl('Pietra serena',x,y,zbase+.63,zheight-.50,r*.92,r*.74,24)
    G.cyl('Pietra light',x,y,zheight-.50,zheight-.24,r*.74,r*1.10,24)
    G.box('Pietra dark',(x,y,zheight-.12),U,V,(r*2.4,r*2.4,.24))
def human_statue(wall,s,base,index,scale=.93):
    # Original 3D study of robed human figures; not exact sculpture scans.
    n=wall.n;u=wall.u;g=S;root=wall.p(s,base,.26)
    x,y,z=root
    def q(a,b,c):return (x+u[0]*a*scale+n[0]*b*scale,y+u[1]*a*scale+n[1]*b*scale,z+c*scale)
    axes=(u,n)
    g.box('Marble shadow',q(0,0,.07),u,n,(.74*scale,.45*scale,.14*scale))
    g.sphere('Marble statue',q(-.17,.045,.27),axes,(.13*scale,.13*scale,.23*scale))
    g.sphere('Marble statue',q(.17,.02,.27),axes,(.13*scale,.12*scale,.23*scale))
    # Tapered tunic and folded cloak forms with tall, articulated silhouette.
    g.sphere('Marble statue',q(0,-.015,.73),axes,(.32*scale,.16*scale,.51*scale))
    g.sphere('Marble statue',q(0,0,1.19),axes,(.31*scale,.16*scale,.44*scale))
    g.sphere('Marble shadow',q(-.19,.08,.76),axes,(.10*scale,.09*scale,.47*scale))
    g.sphere('Marble statue',q(.19,.06,.83),axes,(.085*scale,.10*scale,.45*scale))
    for side in (-1,1):
        h=1.08 if (index+side)%3 else 1.26
        g.sphere('Marble statue',q(side*.31,0,1.28),axes,(.105*scale,.105*scale,.25*scale))
        g.sphere('Marble statue',q(side*.27,.10,h),axes,(.11*scale,.10*scale,.18*scale))
    g.sphere('Marble statue',q(0,0,1.62),axes,(.103*scale,.10*scale,.12*scale))
    g.sphere('Marble statue',q(0,.012,1.84),axes,(.15*scale,.125*scale,.19*scale),8,14)
    g.sphere('Marble shadow',q(0,-.025,1.91),axes,(.155*scale,.115*scale,.14*scale))
    g.sphere('Marble statue',q(0,.11,1.81),axes,(.047*scale,.041*scale,.055*scale),5,8)
    if index%3==0:g.box('Marble shadow',q(-.24,.17,1.13),u,n,(.32*scale,.12*scale,.36*scale))
def niche(wall,s,index,base=1.25):
    wall.block('Pietra light',s,base-.14,1.08,.17,.26,.18)
    wall.archpanel('Pietra light',s,1.05,base,base+1.80,base+2.33,.16)
    wall.archpanel('Arch shadow',s,.86,base+.11,base+1.73,base+2.19,.21)
    wall.archring(s,.43,.53,base+1.70,.49,.17,.22,'Pietra serena')
    wall.block('Pietra serena',s,base-.01,1.15,.19,.30,.27)
    human_statue(wall,s,base+.06,index,.99)
nicheCount=0
for f in D['modules']:
    side=f['side'];t0,t1=f['t0'],f['t1'];step=(t1-t0)/f['modules']
    a=xyz(t0,f['d0'])[:2];b=xyz(t1,f['d1'])[:2];front=Wall(G,a,b,(-V[0]*side,-V[1]*side));flen=front.L;mod=flen/f['modules']
    # The ground arcade is open: only columns and square statue-bearing piers.
    # Upper planes span above the porticoes.
    front.panel('Ivory limewash',0,flen,7.42,H)
    for z,h,d in [(7.50,.40,.64),(8.00,.24,.51),(8.46,.26,.40),(11.42,.34,.38),(18.02,.38,.43),(19.03,.37,.46),(25.56,.26,.47),(26.02,.32,1.24)]:
        front.strip('Pietra serena' if z<25.7 else 'Eave wood',z,h,d)
    # continuous dark beam ends under Tuscan roof eaves.
    for j in range(max(1,int(flen/.72))):
        s=(j+.5)*flen/max(1,int(flen/.72));front.block('Eave wood',s,25.89,.14,.19,.98,.44)
    for i in range(f['modules']+1):
        t=t0+i*step;d=dline(f,t)+side*.54;g=xyz(t,d)
        G.box('Pietra serena',xyz(t,d,.36),U,V,(1.48,1.25,.45))
        G.box('Pietra serena',xyz(t,d,3.96),U,V,(1.26,1.08,7.0))
        G.box('Pietra light',xyz(t,d,7.37),U,V,(1.52,1.37,.42))
        # statue faces court on every repeating boundary pier.
        ns=front.L*i/f['modules'];niche(front,ns,nicheCount,1.31);nicheCount+=1
        front.block('Pietra serena',ns,14.71,1.04,6.40,.23,.12)
        front.block('Pietra light',ns,11.67,1.36,.24,.32,.16)
        front.block('Pietra serena',ns,22.28,.91,5.8,.22,.10)
        front.block('Pietra light',ns,24.98,1.16,.28,.36,.18)
        if i==f['modules']:continue
        for j in (1,2):
            t=t0+i*step+j*step/3;d=dline(f,t)+side*.56;colDoric(xyz(t,d))
        # Three arches implied by the vault and Doric intercolumniation.
        for k in range(3):
            s=(i+(k+.5)/3)*mod;w=min(2.36,mod/3*.62)
            front.framedPanel(s,w*.88,9.12,10.82)
            front.rectwindow(s,w,12.42,16.70,'tri' if (i+k)%2==0 else 'round',2,'Glass slate',True)
            front.rectwindow(s,w*1.03,20.50,24.56,None,3,'Glass blue',False)
            # narrow pilaster between individual loggia panes.
            if k<2:
                ss=(i+(k+1)/3)*mod;front.block('Pietra light',ss,22.57,.38,4.9,.18,.10)
    # physical portico floor and rear wall. Rear wall belongs to solid ground plan.
    qa=xyz(t0,f['d0']+side*f['depth'])[:2];qb=xyz(t1,f['d1']+side*f['depth'])[:2]
    rear=Wall(G,qa,qb,(-V[0]*side,-V[1]*side));rear.panel('Ivory shadow',0,rear.L,.18,7.42)
    rear.strip('Pietra dark',.74,.19,.25);rear.strip('Pietra light',6.96,.21,.28)
    for i in range(f['modules']*3):
        s=(i+.5)*rear.L/(f['modules']*3);tt=t0+(t1-t0)*(i+.5)/(f['modules']*3)
        if side==1 and abs(tt-D['door']['t'])<4.3:continue
        if i%3==1:
            rear.rectwindow(s,1.62,1.58,4.80,'tri' if i%2 else None,2,'Glass slate')
        else:
            rear.block('Pietra serena',s,2.73,1.73,4.48,.22,.14)
            rear.block('Door walnut',s,2.64,1.43,4.27,.16,.25)
            for k in (-1,1):rear.block('Pietra dark',s+k*.36,2.63,.10,4.07,.06,.36)
    # Real model entry portal near OSM main entrance, along back wall.
    if side==1:
        t=D['door']['t'];s=(t-t0)/(t1-t0)*rear.L
        rear.archpanel('Pietra serena',s,3.38,.18,4.76,6.20,.16)
        rear.archpanel('Pietra dark',s,2.94,.30,4.64,5.99,.27)
        rear.archpanel('Door walnut',s,2.65,.36,4.55,5.84,.35)
        rear.archring(s,1.39,1.65,4.58,1.39,.20,.38,'Pietra light')
        for k in (-1,1):
            rear.block('Pietra light',s+k*1.59,2.58,.29,4.50,.29,.35)
            rear.block('Door walnut',s+k*.66,2.75,1.24,4.37,.13,.43)
        rear.block('Pietra light',s,6.52,3.89,.38,.32,.19)
        rear.block('Plaque dark',s,5.96,2.75,.34,.10,.44)
    # Continuous shallow curved ceiling (visible from under the colonnade).
    for k in range(12):
        p0=k/12;p1=(k+1)/12
        def pv(t,p):
            return xyz(t,dline(f,t)+side*(p*f['depth']),7.24+.48*math.sin(math.pi*p))
        G.face('Ivory bright',[pv(t0,p0),pv(t1,p0),pv(t1,p1),pv(t0,p1)])
    for i in range(f['modules']*3+1):
        t=t0+(t1-t0)*i/(f['modules']*3)
        G.box('Pietra light',xyz(t,dline(f,t)+side*2.27,7.27),U,V,(.14,4.55,.14))
    P.face('Portico paving',[xyz(t0,f['d0']+side*.12,.17),xyz(t1,f['d1']+side*.12,.17),xyz(t1,f['d1']+side*f['depth'],.17),xyz(t0,f['d0']+side*f['depth'],.17)])
    # visible low stone steps at edge of the colonnade
    for off,z in [(-.37,.046),(-.18,.095),(.0,.152)]:
        P.face('Paving 2',[xyz(t0,f['d0']+side*off,z),xyz(t1,f['d1']+side*off,z),xyz(t1,f['d1']+side*(off+.18),z),xyz(t0,f['d0']+side*(off+.18),z)])
# Serliana court side: actual central arch and two flanking portico openings.
def openarch(wall,s,w,spring,rise,zmax,fill='Ivory limewash'):
    r=w/2
    for i in range(20):
        a=math.pi*i/20;b=math.pi*(i+1)/20
        x0=s+r*math.cos(a);x1=s+r*math.cos(b);z0=spring+rise*math.sin(a);z1=spring+rise*math.sin(b)
        wall.g.face(fill,[wall.p(x0,z0),wall.p(x1,z1),wall.p(x1,zmax),wall.p(x0,zmax)])
    wall.archring(s,r,r+.38,spring,rise,.45,.14,'Pietra serena')
def crossface(t,d0,d1,river=False):
    # d increasing transverse; court face points north, river face south.
    out=(U[0],U[1]) if river else (-U[0],-U[1])
    wall=Wall(G,xyz(t,d0)[:2],xyz(t,d1)[:2],out)
    span=wall.L
    centers=[(span/2-10.65,6.5),(span/2,5.65),(span/2+10.65,6.5)] if river else [(span/2,4.7)]
    if river:
        cur=0
        def gap(lo,hi):
            # The two narrow rectangular bays alongside the central arch also
            # look through from the courtyard to the river terrace.
            c=(lo+hi)/2
            if abs(c-span/2)<7 and hi-lo>2.65:
                a=c-1.18;b=c+1.18
                wall.panel('Ivory limewash',lo,a,0,11.3);wall.panel('Ivory limewash',b,hi,0,11.3)
                wall.panel('Ivory limewash',a,b,7.1,11.3)
                wall.block('Pietra serena',c,7.19,2.63,.22,.38,.14)
            else:wall.panel('Ivory limewash',lo,hi,0,11.3)
        for s,w in centers:
            gap(cur,s-w/2);openarch(wall,s,w,6.42,w/2,11.3)
            cur=s+w/2
        gap(cur,span)
    else:
        # side openings remain rectangular under colonnade architrave.
        s=span/2;w=4.7
        wall.panel('Ivory limewash',0,span,10.95,11.3)
        wall.panel('Ivory limewash',0,s-w/2,7.3,10.95);wall.panel('Ivory limewash',s+w/2,span,7.3,10.95)
        openarch(wall,s,w,7.08,2.35,10.95)
        for d in (-6.0,-2.55,2.55,6.0):
            ss=d-d0;wall.block('Pietra serena',ss,3.73,1.1,7.08,1.05,-.12)
            wall.block('Pietra light',ss,7.27,1.31,.33,1.22,.06)
    wall.panel('Ivory limewash',0,span,11.30,H)
    for z,h,dep in [(7.18,.35,.63),(8.18,.23,.47),(11.35,.31,.48),(18.11,.36,.48),(19.02,.35,.48),(25.58,.26,.56),(26.04,.34,1.20)]:
        # Do not run a strip horizontally through central true opening.
        if z<10.9:
            s=span/2
            if river:
                for v,w in centers:
                    wall.block('Pietra serena',v-w*.65,z,.50,h,dep,.14);wall.block('Pietra serena',v+w*.65,z,.50,h,dep,.14)
            else:
                wall.block('Pietra serena',s-4.65,z,3.55,h,dep,.14);wall.block('Pietra serena',s+4.65,z,3.55,h,dep,.14)
        else:wall.strip('Pietra serena' if z<25.7 else 'Eave wood',z,h,dep)
    # upper middle arched windows rather than generic flat arches
    s=span/2
    if river:
        mids=[s-10.65,s-4.15,s,s+4.15,s+10.65]
    else:mids=[s-4.15,s,s+4.15]
    for j,ss in enumerate(mids):
        if river and j in (0,len(mids)-1):
            wall.rectwindow(ss,2.22,12.42,16.65,None,2,'Glass slate',True)
        else:
            w=2.60;wall.archpanel('Pietra dark',ss,w,12.28,15.75,17.30,.12)
            wall.archpanel('Glass blue',ss,w-.24,12.46,15.72,17.15,.18)
            wall.archring(ss,w*.5,w*.5+.24,15.73,1.56,.21,.21,'Pietra serena')
            for k in (-1,1):wall.block('Window timber',ss+k*.70,14.55,.075,4.16,.09,.23)
            wall.block('Window timber',ss,15.28,w-.18,.085,.09,.23)
            wall.block('Pietra light',ss,12.12,w+.45,.25,.40,.20)
            for k in range(7):
                p=wall.p(ss-w*.44+w*.88*(k+.5)/7,11.52,.40)
                G.cyl('Pietra serena',p[0],p[1],11.52,12.11,.074,.067,8)
            wall.block('Pietra dark',ss,12.08,w+.38,.14,.40,.20)
        wall.rectwindow(ss,3.18 if river else 3.13,20.45,24.47,None,4,'Glass blue')
    for j in range(len(mids)+1):
        ss=(mids[0]-2.05) if j==0 else (mids[-1]+2.05) if j==len(mids) else (mids[j-1]+mids[j])/2
        wall.block('Pietra serena',ss,22.52,.42,5.14,.20,.12)
        wall.block('Pietra serena',ss,14.70,.52,6.35,.22,.12)
    for j in range(int(span/.62)):
        ss=(j+.5)*span/max(1,int(span/.62));wall.block('Eave wood',ss,25.88,.13,.18,.92,.43)
    if not river:
        wall.framedPanel(s-4.54,1.78,8.28,10.06)
        wall.framedPanel(s+4.54,1.78,8.28,10.06)
        # Decorative central sculptural relief with a small original figure.
        wall.block('Pietra light',s,11.40,2.00,.24,.38,.27)
        human_statue(wall,s,11.65,29,.82)
        for j,key in enumerate(('Flag green','Flag white','Flag red')):
            wall.panel(key,s-.44+j*.29,s-.15+j*.29,18.89,20.55,.38)
    else:
        for ss in [2.3,span/2-5.19,span/2+5.19,span-2.3]:
            niche(wall,ss,40+int(ss),1.4)
# Actual cross wing footprint is ~11.7m deep and joins both long roof wings.
crossface(L+.08,-6.98,6.98,False)
crossface(151.8,-16.45,16.45,True)
# Actual river terrace presents additional freestanding supports under arches.
for p in D['supports']:
    if p['kind']=='southPier' and p['t']>150:
        colDoric((p['x'],p['y']),.11,7.15,.38)
# Continuous passage walls/ceiling visible from underneath the Serliana.
for d in (-6.03,6.03):
    w=Wall(G,xyz(L,d)[:2],xyz(151.8,d)[:2],(-V[0] if d>0 else V[0],-V[1] if d>0 else V[1]))
    w.panel('Ivory shadow',0,w.L,.16,7.52)
for i in range(20):
    x0=-6.03+i*12.06/20;x1=-6.03+(i+1)*12.06/20
    z0=7.24+2.1*math.sin(math.pi*(i/20));z1=7.24+2.1*math.sin(math.pi*((i+1)/20))
    G.face('Ivory bright',[xyz(L,x0,z0),xyz(151.8,x0,z0),xyz(151.8,x1,z1),xyz(L,x1,z1)])
P.face('Portico paving',[xyz(L,-6.55,.095),xyz(152,-6.55,.095),xyz(152,6.55,.095),xyz(L,6.55,.095)])
# Rear / street-facing Uffizi massing uses the mapped irregular boundary, not
# the old municipal block face. Avoid any solid wall across open court façades.
def splitseg(a,b):
    ts=[0,1];da=td(a);db=td(b)
    for k,bound in [(0,-3),(0,3),(0,139.5),(0,149.5),(0,152.8),(1,-16.45),(1,16.45),(1,-11.8),(1,-5.9),(1,5.9),(1,11.8)]:
        if abs(db[k]-da[k])>1e-8:
            t=(bound-da[k])/(db[k]-da[k])
            if .001<t<.999:ts.append(t)
    ts=sorted(set(ts))
    def interp(t):return (a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
    return [(interp(t),interp(s)) for t,s in zip(ts,ts[1:])]
def ordinary(wall,h,ground=0,main=True):
    if wall.L<.025:return
    wall.panel('Ivory limewash' if main else 'Annex cream',0,wall.L,ground,h)
    for z in [1.15,7.72,11.48,18.28,h-.36]:
        if ground+.1<z<h-.05:wall.strip('Pietra light' if main else 'Stone base',z,.20,.22)
    if wall.L<2.6:return
    n=max(1,round(wall.L/3.7));step=wall.L/n
    for j in range(n):
        s=(j+.5)*step
        if main:
            for b,t in [(2,4.65),(12.36,16.64),(21.1,min(24.47,h-.5))]:
                if b>ground+.2 and t<h-.12 and t>b+.5:wall.rectwindow(s,min(1.35,step*.59),b,t,None,2,'Glass slate')
        else:
            for b in range(2,int(h)-1,4):
                if b>ground and b+1.9<h:wall.rectwindow(s,min(1.05,step*.54),b,b+1.9,None,2,'Glass slate')
for rings in D['roof']:
    ring=rings[0];orient=1 if area(ring)>0 else -1
    for a,b in zip(ring,ring[1:]+ring[:1]):
        for a1,b1 in splitseg(a,b):
            if math.dist(a1,b1)<.02:continue
            at,ad=td(a1);bt,bd=td(b1);t=(at+bt)/2;d=(ad+bd)/2
            # skip long inner courtyard edges and central courtyard cross edge.
            if -2.8<=t<=L+.6 and 5.75<=abs(d)<=7.4 and abs(bt-at)>abs(bd-ad)*2:continue
            if L-.7<=t<=L+.8 and abs(d)<7.32:continue
            # The river-facing Serliana is supplied by crossface(), not generic wall.
            if t>=150.1 and abs(d)<16.52:continue
            u,ll=unit(a1,b1);n=(u[1]*orient,-u[0]*orient);w=Wall(G,a1,b1,n)
            # Keep the north ends of the porticoes open.
            low=7.42 if t<3.4 and 5.8<abs(d)<11.85 else 0
            ordinary(w,H,low,True)
# Roof mesh from constrained actual footprint triangulation, measured 4m roof
# samples used as representative interior ridge heights; no photo texture.
def roofmesh(batch,rings,h,rise,measured=None):
    pts=[];edges=[]
    for r in rings:
        off=len(pts);pts.extend(r);edges.extend((off+i,off+(i+1)%len(r)) for i in range(len(r)))
    bound=[(a,b) for r in rings for a,b in zip(r,r[1:]+r[:1])]
    for x in range(math.floor(min(p[0] for p in pts)/3)*3,math.ceil(max(p[0] for p in pts)/3)*3+1,3):
        for y in range(math.floor(min(p[1] for p in pts)/3)*3,math.ceil(max(p[1] for p in pts)/3)*3+1,3):
            if inside((x,y),rings) and min(dist_seg((x,y),a,b) for a,b in bound)>.45:pts.append((x,y))
    if len(pts)<3:return
    vs,_,fs,*_=delaunay_2d_cdt([Vector(p) for p in pts],edges,[],0,.003,False)
    def ht(x,y):
        d=min(dist_seg((x,y),a,b) for a,b in bound)
        base=h+.055+min(rise,max(0,d)*.26)
        if measured and d>.6:
            near=sorted(((math.hypot(x-a,y-b),v) for a,b,v in measured),key=lambda q:q[0])[:3]
            if near and near[0][0]<6.5:
                q=sum(v/(r+.5) for r,v in near)/sum(1/(r+.5) for r,v in near)
                q=max(h+.055,min(h+7.0,q));mix=.75*min(1,d/3)
                return base*(1-mix)+q*mix
        return base
    for f in fs:
        if len(f)!=3:continue
        p=[tuple(vs[i]) for i in f];c=(sum(v[0] for v in p)/3,sum(v[1] for v in p)/3)
        if inside(c,rings):
            m='Roof terra' if measured else 'Roof weathered'
            batch.face(m,[(x,y,ht(x,y)) for x,y in p])
for rings in D['roof']:roofmesh(G,rings,H,4.4,F['roofSamples'])
# Additional lower/ordinary neighboring structures stay in their mapped areas.
for rec in D['annex']:
    for rings in rec['polygons']:
        h=rec['height'];roofmesh(B,rings,h,rec['roofRise'])
        # River-facing adjacent municipal east block now has its own facade asset;
        # its existing roof stays here, with no duplicated facade surfaces.
        if rec['id']=='csEdiId_419':continue
        for r in rings:
            orient=1 if area(r)>0 else -1
            for a,b in zip(r,r[1:]+r[:1]):
                if math.dist(a,b)<.025:continue
                u,le=unit(a,b);n=(u[1]*orient,-u[0]*orient);w=Wall(B,a,b,n)
                # Shared museum boundary must not poke through its facade.
                mid=((a[0]+b[0])/2,(a[1]+b[1])/2)
                if any(inside((mid[0]+n[0]*.35,mid[1]+n[1]*.35),p) for p in D['roof']):
                    w.panel('Annex cream',0,w.L,0,h,-.055);continue
                ordinary(w,h,0,False)
# Piazzale is grey Florentine stone flags, not the old brown cobblestone.
t=-2
while t<L-.06:
    end=min(L,t+.95);dhalf=6.18+.0051*max(0,t)
    d=-dhalf
    while d<dhalf-.05:
        dd=min(dhalf,d+.83)
        if end-t>.04 and dd-d>.04:
            P.face('Paving '+str(rng.randrange(4)),[xyz(t+.008,d+.009,.077),xyz(end-.008,d+.009,.077),xyz(end-.008,dd-.009,.077),xyz(t+.008,dd-.009,.077)])
        d=dd
    t=end
# Add a tiny recessed ground base strip so grout cannot show generic texture.
P.face('Paving base',[xyz(-2,-6.2,.062),xyz(L,-6.9,.062),xyz(L,6.9,.062),xyz(-2,6.2,.062)])
# A portal plaque, purely educational wayfinding rather than claimed actual sign.
def addText(label,p,u,n,size):
    c=bpy.data.curves.new('Sign','FONT');c.body=label;c.align_x='CENTER';c.align_y='CENTER';c.size=size;c.extrude=.001
    o=bpy.data.objects.new(label,c);ARCH.objects.link(o)
    x=Vector((u[0],u[1],0));y=Vector((0,0,1));z=Vector((n[0],n[1],0))
    if x.cross(y).dot(z)<0:x=-x
    o.matrix_world=Matrix((x,y,z)).transposed().to_4x4();o.location=p;o.data.materials.append(mats['Plaque letters'])
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');return bpy.context.object
f=D['modules'][1];t=D['door']['t'];d=dline(f,t)+f['depth'];plaque=addText('GALLERIA DEGLI UFFIZI',xyz(t,d-.525,5.96),U,(-V[0],-V[1]),.18)
artobjects=S.finish()
for o in artobjects:
    for poly in o.data.polygons:poly.use_smooth=True
objects=G.finish()+B.finish()+P.finish()+artobjects+[plaque]
def camera(name,pos,direction,lens=24):
    d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);CAM.objects.link(o);o.location=pos;o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=700;return o
c1=camera('Court looking to Arno',xyz(9,0,1.83),(U[0],U[1],.08),22)
c2=camera('Doric portico',xyz(21,9.35,1.83),(U[0],U[1],.06),24)
c3=camera('Arno facade',xyz(213,0,2.7),(-U[0],-U[1],.17),42)
c4=camera('Aerial horseshoe',xyz(70,0,190),(0,0,-1),24)
c5=camera('Museum entry',xyz(t,4.0,1.83),(V[0],V[1],.10),28)
scene.camera=c1;scene.render.resolution_x=1280;scene.render.resolution_y=760;scene.render.resolution_percentage=100
scene.render.engine='BLENDER_WORKBENCH';scene.render.threads_mode='FIXED';scene.render.threads=2;scene.display.shading.color_type='MATERIAL';scene.display.shading.light='STUDIO';scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH'
scene.display.shading.background_type='WORLD';scene.world=bpy.data.worlds.new('Sky');scene.world.color=(.56,.68,.75)
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':ar.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
blend=OUT/'florence-uffizi-exterior.blend';glb=WEB/'florence-uffizi-exterior.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
for camera,name in [(c1,'court'),(c2,'portico'),(c3,'arno'),(c4,'aerial'),(c5,'entrance')]:
    if '--skip-qa' not in sys.argv:
        scene.camera=camera;scene.render.filepath=str(ROOT/'assets'/f'qa-uffizi-{name}.png');bpy.ops.render.render(write_still=True)
stat={'bytes':glb.stat().st_size,'triangles':sum(sum(max(1,len(f.vertices)-2) for f in o.data.polygons) for o in objects),'meshes':len(objects),'courtLengthM':L,'courtBaysPerSide':36,'nichePiers':nicheCount,'roofAreaM2':D['roofAreaM2'],'groundOpenAreaM2':D['archGroundOpenAreaM2'],'sources':D['sources'],'accuracy':D['accuracyNote']}
(OUT/'uffizi-exterior-manifest.json').write_text(json.dumps(stat,ensure_ascii=False,indent=2),encoding='utf8');print('UFFIZI GLB',json.dumps(stat,ensure_ascii=False))

