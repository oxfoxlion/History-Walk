"""Seven streetfront groups. Reuse Arno's geometry primitives, not its output.
Only verified street-facing edges replaced; polygon/roof/collision unchanged."""
from pathlib import Path
import json, math
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'tools/build_blender_arno_facades.py'
exec(compile(SRC.read_text(encoding='utf-8').split('stats=[]')[0],str(SRC),'exec'))
S=json.loads((C/'landmark-frontages.json').read_text(encoding='utf8'))
mat.name='Landmark frontage geometry'
scene['source']='Per-facade archival inventory/photos and existing public mapped footprints. See landmark-frontages.json'
scene['accuracy']='Original geometric interpretations of visible fronts; exact plans/roof/collision retained, not surveyed elevations.'
class Frontage(Wall):
    def eaves(self,d=.37,brackets=True):
        h,L=self.h,self.L
        self.box(self.trim,.01,L-.01,h-.28,h-.11,.02,d)
        self.box('65513c',.01,L-.01,h-.10,h-.008,.02,d+.09)
        if brackets:
            n=max(1,int(L/.54))
            for i in range(n):
                u=(i+.5)*L/n
                self.box('74604a',u-.044,u+.044,h-.46,h-.29,.02,d-.015)
    def arcring(self,u,z,w,h,c=None,d=.18,blocks=False):
        col=c or self.trim;r=w/2;rise=min(h*.44,r);base=z+h-rise;t=.18 if blocks else .12
        for i in range(14):
            a=math.pi*i/14;b=math.pi*(i+1)/14
            self.face([(u+(r+t)*math.cos(a),base+(rise+t)*math.sin(a)),(u+(r+t)*math.cos(b),base+(rise+t)*math.sin(b)),(u+r*math.cos(b),base+rise*math.sin(b)),(u+r*math.cos(a),base+rise*math.sin(a))],shade(col,[.94,1.02,.98][i%3] if blocks else 1),d)
        for s in (-1,1):
            x=u+s*(r+t/2);self.box(col,x-t/2,x+t/2,z,base+.02,.045,d)
    def loggia(self,u,z,w,h,door=False,palette=None):
        self.arch(u,z,w,h,shade(self.paint,.58),.04)
        self.arch(u,z+.03,w-.14,h-.10,WOOD if door else GLASS,.075)
        self.arcring(u,z,w,h,d=.17,blocks=True)
        self.quad(WOOD,u-.023,u+.023,z+.14,z+h*.65,.18)
        self.quad(WOOD,u-w*.45,u+w*.45,z+h*.61-.023,z+h*.61+.023,.183)
        if palette:
            r=w/2;rise=min(h*.44,r);base=z+h-rise;t=.095
            for i in range(14):
                a=math.pi*i/14;b=math.pi*(i+1)/14
                self.face([(u+(r+t)*math.cos(a),base+(rise+t)*math.sin(a)),(u+(r+t)*math.cos(b),base+(rise+t)*math.sin(b)),(u+r*math.cos(b),base+rise*math.sin(b)),(u+r*math.cos(a),base+rise*math.sin(a))],palette[i%len(palette)],.183)
    def disk(self,u,z,r,c,o=.16,n=24):
        self.face([(u+r*math.cos(i*2*math.pi/n),z+r*math.sin(i*2*math.pi/n)) for i in range(n)],c,o)
    def shield(self,u,z,w,h,c,off=.19):
        self.face([(u-w/2,z+h/2),(u+w/2,z+h/2),(u+w*.41,z-h*.15),(u,z-h/2),(u-w*.41,z-h*.15)],self.trim,off)
        self.face([(u-w*.36,z+h*.34),(u+w*.36,z+h*.34),(u+w*.27,z-h*.10),(u,z-h*.36),(u-w*.27,z-h*.10)],c,off+.015)
    def plaque(self,u,z,w=.55,h=.34):
        self.box('d9d2bf',u-w/2,u+w/2,z-h/2,z+h/2,.015,.19)
        for i in range(3):self.quad('8a8171',u-w*.35,u+w*.35,z-h*.23+i*h*.17,z-h*.18+i*h*.17,.20)
    def pilaster(self,u,z,h,w=.22,d=.20):
        self.box(self.trim,u-w*.65,u+w*.65,z,z+.15,.02,d)
        self.box(self.trim,u-w/2,u+w/2,z+.15,z+h-.18,.02,d*.75)
        self.box(self.trim,u-w*.75,u+w*.75,z+h-.18,z+h,.02,d+.02)
    def shop(self,u,z,w,h):
        self.box(self.trim,u-w/2-.07,u+w/2+.07,z,z+h+.12,.015,.10)
        self.quad('4b5050',u-w/2,u+w/2,z+.08,z+h,.14)
        for x in (u-w/4,u,u+w/4):self.box(WOOD,x-.022,x+.022,z+.07,z+h,.14,.17)
        self.box(WOOD,u-w/2,u+w/2,z+h*.77,z+h*.77+.07,.14,.17)
    def canonical(self,N,featured):
        L,h=self.L,self.h;g=h*.31;p1=h*.29;p2=h*.23;att=h-g-p1-p2-.4;step=L/N
        self.quad(shade(self.trim,.98),.01,L-.01,0,g,.012);self.masonry(g,shade(self.trim,.95))
        for i in range(N):
            u=(i+.5)*step;self.loggia(u,.12,step*.65,g*.78,i%3==1)
            self.window(u,g+p1*.20,step*.46,p1*.64,'pediment',None)
            self.window(u,g+p1+p2*.18,step*.44,p2*.63,'rect',None)
            self.window(u,g+p1+p2+att*.20,step*.30,att*.55,'rect',None)
        for z in (g,g+p1,g+p1+p2):self.band(z-.09,.16,.21)
        if featured:
            center=L/2;w=step*3;top=g+p1*.93;self.rail(center,g+.05,w,.50,True)
            for j in range(4):
                u=center+(j-1.5)*step;self.cylinder(u,.30,g+.18,p1*.78,.21,self.trim,12,.18)
                self.box(self.trim,u-.32,u+.32,top-.18,top+.05,.03,.48)
            self.box(self.trim,center-w/2-.30,center+w/2+.30,top,top+.35,.02,.66)
            for u in (center-step,center+step):
                self.box('bdb4a2',u-.26,u+.26,g+.16,g+.55,.08,.51)
                self.box('bdb4a2',u-.18,u+.18,g+.55,g+1.05,.13,.43);self.disk(u,g+1.16,.14,'c7bfad',.44)
        self.eaves(.37)
    def mercado(self,N):
        L,h=self.L,self.h;step=L/N;g=min(6.15,h*.31);upper=(h-g-.48)/3
        self.band(.04,.22,.13);self.band(g-.10,.18,.28)
        for i in range(N):
            u=(i+.5)*step;self.loggia(u,.09,step*.83,g*.90,i%3==1)
            x=i*step+.08
            if i>0:
                self.cylinder(x,.27,.15,g*.67,.25,self.trim,12,.21)
                self.box(self.trim,x-.31,x+.31,.05,.24,.015,.48);self.box(self.trim,x-.32,x+.32,g*.68,g*.73,.02,.49)
            for k in range(3):
                base=g+k*upper;ww=min(1.16,step*.42);hh=upper*(.63 if k<2 else .48)
                self.window(u,base+upper*.20,ww,hh,'rect',SH['gray'])
                if k<2:self.box(self.trim,u-ww/2-.15,u+ww/2+.15,base+upper*.20+hh+.1,base+upper*.20+hh+.24,.03,.18)
        for z in (g+upper,g+2*upper):self.band(z-.08,.11,.14)
        self.eaves(.42)
    def uguccioni(self,N):
        L,h=self.L,self.h;g=h*.31;u1=h*.34;u2=h-g-u1-.55;step=L/N;self.masonry(h-.3,self.paint,True)
        for i in range(N):
            u=(i+.5)*step;ww=step*.52;self.loggia(u,.12,step*.77,g*.82,True)
            self.window(u,g+u1*.14,ww,u1*.58,'arch',None);self.window(u,g+u1+u2*.14,ww,u2*.53,'pediment',None)
            self.arcring(u,g+u1*.14,ww,u1*.58,d=.22)
            for z,ht in ((g+.12,u1*.82),(g+u1+.12,u2*.84)):
                for side in (-1,1):
                    for q in (0,.27):
                        x=u+side*(ww/2+.35+q);self.cylinder(x,.21,z,ht,.12,self.trim,12,.10)
                        self.box(self.trim,x-.18,x+.18,z-.04,z+.10,.02,.35);self.box(self.trim,x-.20,x+.20,z+ht-.08,z+ht+.11,.02,.37)
            rr=(ww+.62)/2;zz=g+u1*.76
            self.face([(u-rr,zz),(u+rr,zz)]+[(u+rr*math.cos(j*math.pi/10),zz+.32*math.sin(j*math.pi/10)) for j in range(1,10)],self.trim,.27)
        self.band(g-.08,.28,.36);self.band(g+u1-.07,.27,.37);self.disk(L/2,g-.44,.30,'c2b49b',.39);self.eaves(.52)
    def generali(self,N):
        L,h=self.L,self.h;g=h*.22;upper=(h-g-.60)/4;step=L/N;self.masonry(h-.30,self.paint,True)
        for i in range(N):
            u=(i+.5)*step;self.loggia(u,.08,step*.78,g*.80,i==N//2)
            for j in range(4):self.window(u,g+j*upper+upper*.17,step*.50,upper*(.62 if j<3 else .38),'bifora' if j<3 else 'rect',None)
        for k in range(4):self.band(g+k*upper-.1,.14,.22)
        self.eaves(.51)
    def ina(self,N):
        L,h=self.L,self.h;step=L/N;g=h*.24;upper=(h-g-.4)/4;self.masonry(h-.35,self.paint,True)
        for i in range(N):
            u=(i+.5)*step;self.shop(u,.13,step*.68,g*.79)
            z=g+.14;wh=2*upper*.91;ww=step*.59;self.arcring(u,z,ww,wh,d=.17)
            self.quad(shade(self.trim,.83),u-ww/2,u+ww/2,z+.02,z+wh-.1,.048)
            self.window(u,z+.18,ww*.70,upper*.62,'rect',None);self.window(u,z+upper+.15,ww*.70,upper*.58,'arch',None)
            if i%2==0:self.rail(u,z+upper+.12,ww+.25,.42,True)
            self.window(u,g+2*upper+.25,ww*.65,upper*.49,'rect',None);self.window(u,g+3*upper+.32,ww*.58,upper*.42,'rect',None)
        self.band(g-.04,.14,.15);self.eaves(.37)
    def mercanzia(self,N):
        L,h=self.L,self.h;g=h*.30;self.masonry(h-.3,self.paint,True)
        for i in range(N):
            u=(i+.5)*L/N;w=L/N*.52;self.loggia(u,.08,w,g*.81,i==N//2)
            for k in range(2):self.window(u,g+(h-g)*(.09+k*.33),w*.72,(h-g)*.23,'arch',None)
        for i in range(21):
            u=.75+(L-1.5)*(i+.5)/21;self.shield(u,g+.42,min(.66,L/22*.65),.70,['9c4e3e','697e58','b49b5e','738298','a48250'][i%5])
        self.plaque(L/2,h*.84,1.1,1.15);self.eaves(.35)
    def bigallo(self,N):
        L,h=self.L,self.h;g=h*.58;step=L/N;self.masonry(g,self.paint,True)
        for i in range(N):
            u=(i+.5)*step;w=step*.76;self.loggia(u,.1,w,g*.81,i!=N-1,['cebdbf','748578','b56f61'])
            self.window(u,g+(h-g)*.20,step*.51,(h-g)*.54,'bifora',None)
            if N>1:self.disk(u,g+.30,.18,'bb9679',.14)
        self.band(g-.11,.2,.24)
        for i in range(N+1):
            u=max(.13,min(L-.13,i*step));self.pilaster(u,.14,g*.76,.22,.25)
        self.band(h-.44,.14,.24,'7b8a77');self.band(h-.30,.11,.29,'c19a8b');self.eaves(.43)
    def goth(self):
        L,h=self.L,self.h;self.masonry(h-.3,self.paint,True);u=L/2;ww=L*.35;z=.09;wh=h*.51
        self.arch(u,z,ww+.48,wh+.55,self.trim,.045,True);self.arch(u,z+.04,ww,wh,WOOD,.10,True)
        self.face([(u-ww*.80,wh+.25),(u+ww*.80,wh+.25),(u,wh+2.35)],self.trim,.13)
        self.face([(u-ww*.70,wh+.36),(u+ww*.70,wh+.36),(u,wh+2.11)],shade(self.paint,.93),.16)
        rr=min(L*.16,1.4);zz=h*.78;self.disk(u,zz,rr+.18,self.trim,.11);self.disk(u,zz,rr,'40515c',.14)
        for k in range(8):
            a=k*math.pi/4;dx=rr*math.sin(a);dy=rr*math.cos(a)
            self.face([(u-.04,zz-.04),(u+.04,zz+.04),(u+dx+.05,zz+dy),(u+dx-.05,zz+dy)],self.trim,.16)
        self.eaves(.21,False)
    def temple(self,N,ground):
        L,h=self.L,self.h;g=h*.39;upper=(h-g-.4)/2;self.masonry(g,self.trim,True)
        for i in range(ground):self.loggia((i+.5)*L/ground,.12,L/ground*.77,g*.85,i==ground//2)
        for i in range(N):
            u=(i+.5)*L/N;w=L/N*.48;self.window(u,g+upper*.13,w,upper*.68,'arch',SH['gray'])
            self.arcring(u,g+upper*.13,w,upper*.68,blocks=True)
            self.window(u,g+upper+upper*.16,w*.90,upper*.56,'rect',SH['gray'])
        self.band(g-.10,.20,.20);self.eaves(.48)
    def special(self,s,N,style,front):
        if style.startswith('canonici'):return self.canonical(N,style=='canonici')
        if style=='uguccioni':return self.uguccioni(N)
        if style=='generali':return self.generali(N)
        if style=='mercanzia':return self.mercanzia(N)
        if style=='market_arcade':return self.mercado(N)
        if style=='ina':return self.ina(N)
        if style=='bigallo':return self.bigallo(N)
        if style=='gothicchurch':return self.goth()
        if style=='temple':return self.temple(N,int(front.get('groundAxes',max(1,N//2))))
        base_style={'misericordia':'pediment','lana':'arcade','hospital':'plain','laparelli':'pediment','ichino':'plain','toscanelli':'pediment','market_house':'pediment','shopfront':'plain','guidacci':'arcade','monastery':'plain'}.get(style,style)
        if style=='lana':
            self.masonry(self.h-.35,self.paint,True);s={**s,'base':'plain'}
        self.standard(s,int(s['floors']),N,base_style,True)
        self.eaves(.28 if style not in ('lana','toscanelli') else .47,style!='plain')
        if style=='misericordia':
            self.disk(self.L*.51,self.h*.86,.72,self.trim,.20);self.disk(self.L*.51,self.h*.86,.61,'e8e2d1',.21)
            for k in range(12):
                a=k*math.pi/6;self.disk(self.L*.51+.49*math.cos(a),self.h*.86+.49*math.sin(a),.026,'534b39',.22,8)
            self.box('51493d',self.L*.51-.015,self.L*.51+.015,self.h*.86,self.h*.86+.41,.22,.24);self.plaque(self.L*.51,self.h*.30,.90,.40)
        elif style=='lana' and self.L>3:
            self.box(self.trim,self.L*.43,self.L*.57,self.h*.40,self.h*.53,.03,.24)
            self.face([(self.L*.39,self.h*.53),(self.L*.61,self.h*.53),(self.L*.50,self.h*.58)],self.trim,.25);self.disk(self.L*.5,self.h*.475,.17,'d7cbb6',.26)
        elif style=='hospital':
            self.disk(self.L*.48,self.h*.54,.24,self.trim,.21);self.disk(self.L*.48,self.h*.54,.18,'ded3ba',.232);self.plaque(self.L*.48,self.h*.25,.38,.30)
        elif style=='laparelli':
            self.rail(self.L*.5,self.h*.32,min(3.1,self.L*.35),.45,True);self.shield(self.L*.50,self.h*.70,.45,.56,'b6a083')
            for z in [i*.52 for i in range(int(self.h/.52)-1)]:self.box(self.trim,.025,.52 if int(z/.52)%2 else .36,z+.025,z+.50,.028,.14)
        elif style=='ichino':
            self.shop(self.L*.14,.12,self.L*.20,self.h*.18);self.shop(self.L*.40,.12,self.L*.21,self.h*.18);self.loggia(self.L*.88,.08,self.L*.14,self.h*.21,True);self.plaque(self.L*.83,self.h*.28,.48,.30)
        elif style=='toscanelli':self.plaque(self.L*.27,self.h*.25,.60,.33)
        elif style=='market_house':
            self.loggia(self.L*.24,.08,min(self.L*.29,1.35),min(self.h*.25,3.1),True);self.shop(self.L*.70,.08,self.L*.38,min(self.h*.25,2.9))
        elif style=='shopfront':
            for i in range(N):self.shop((i+.5)*self.L/N,.08,self.L/N*.68,min(self.h*.17,3.5))
def segments(b,fr):
    a,c=fr['a'],fr['b'];L=math.dist(a,c);tx=(c[0]-a[0])/L;ty=(c[1]-a[1])/L
    for P in b['polygons']:
        r=orient(ring(P[0]));bb=(min(x for x,y in r),min(y for x,y in r),max(x for x,y in r),max(y for x,y in r))
        key='pilot' if bb[0]<82 and bb[2]>-82 and bb[1]<82 and bb[3]>-82 else f'{math.floor((bb[0]+bb[2])/400)} {math.floor((bb[1]+bb[3])/400)}'
        for u,v in zip(r,r[1:]+r[:1]):
            n=math.dist(u,v)
            if n<.1:continue
            dot=abs(((v[0]-u[0])*tx+(v[1]-u[1])*ty)/n);dist=max(abs((t[0]-a[0])*ty-(t[1]-a[1])*tx) for t in (u,v))
            p=[(t[0]-a[0])*tx+(t[1]-a[1])*ty for t in (u,v)];overlap=max(0,min(max(p),L)-max(min(p),0))
            if dot>.96 and dist<.70 and overlap>min(n,L)*.62:yield key,u,v
records={b['id']:b for b in D['buildings']};details=[];assets=defaultdict(list);seen=set()
for s in S['buildings']:
    b=records[s['id']];h=float(b['height']);B=Batch();keys=set()
    for fr in s['fronts']:
        cand=list(segments(b,fr))
        if not cand:raise RuntimeError(f"No matching edge {s['id']} {fr}")
        for k,u,v in cand:
            sig=(s['id'],tuple(u),tuple(v))
            if sig in seen:continue
            seen.add(sig);keys.add(k);w=Frontage(B,u,v,h,s['paint'],s['trim']);N=int(fr.get('axes',s['axes']))
            if len(cand)>1:N=max(1,round(N*w.L/sum(math.dist(x,y) for _,x,y in cand)))
            if fr.get('units'):
                units=fr['units'][:]
                if math.dist(u,fr['a'])>math.dist(v,fr['a']):units.reverse()
                for i,unit in enumerate(units):
                    uu=w.pos(w.L*i/len(units),0)[:2];vv=w.pos(w.L*(i+1)/len(units),0)[:2];q={**s,**unit};sub=Frontage(B,uu,vv,h,q['paint'],q['trim'])
                    sub.quad(q['paint'],0,sub.L,0,h,0);sub.special(q,int(q['axes']),q['style'],fr)
            else:
                w.quad(s['paint'],0,w.L,0,h,0);w.special(s,N,s['style'],fr)
            details.append({'id':s['id'],'zone':s['zone'],'tile':k,'a':list(u),'b':list(v),'axisCount':N,'height':h,'length':w.L})
    if len(keys)!=1:raise RuntimeError(f'Unexpected multiple tiles {s["id"]} {keys}')
    k=next(iter(keys));ob=B.finish(s['id']+' | '+s['name']);ob['sourceUrls']='; '.join(s['sources']);ob['evidence']=s['evidence'];ob['frontageTile']=k;assets[k].append(ob)
blend=OUT/'florence-landmark-frontages.blend';bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
manifest={'records':details,'buildingCount':len(S['buildings']),'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in bpy.data.objects if o.type=='MESH'),'meshoptPrecisionBits':24,'tiles':{k:[o.name for o in v] for k,v in assets.items()}}
(OUT/'landmark-frontages-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print('FRONTAGES',len(S['buildings']),len(details),manifest['triangles'],manifest['tiles'].keys())
