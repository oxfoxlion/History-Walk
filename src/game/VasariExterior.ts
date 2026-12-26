import * as THREE from 'three'
import corridor from '../content/vasari-exterior.json'
type Res=THREE.BufferGeometry|THREE.Material|THREE.Texture
type P=[number,number,number]
type XY=[number,number]
type Mat='wall'|'trim'|'stone'|'dark'|'glass'|'roof'|'shade'
type Part=typeof corridor.parts[number]
const palette:Record<Mat,string>={wall:'#d9ceba',trim:'#bbae98',stone:'#b4a58d',dark:'#4e514c',glass:'#596660',roof:'#af6747',shade:'#8c806b'}
export const vasariTrace=corridor.trace
export const vasariReplacedBuildingIds=new Set(corridor.replaceBuildingIds)
function floor(kind:string,_x:number,y:number){
  if(kind==='vecchio-link')return 10.6
  if(kind==='uffizi-lungarno')return 5.25
  if(kind==='ponte')return 5.65
  if(kind==='mannelli-santa-felicita')return 5.8+Math.max(0,Math.min(1,(-y-280)/62))*1.9
  return 7.7-1.25*Math.max(0,Math.min(1,(-y-342)/136))
}
const world=(x:number,y:number,h:number):P=>[x,h,-y]
class MeshBatch{
  private v=new Map<Mat,number[]>()
  face(m:Mat,...p:P[]){
    const a=this.v.get(m)??[]
    for(let i=1;i+1<p.length;i++)a.push(...p[0],...p[i],...p[i+1])
    this.v.set(m,a)
  }
  box(m:Mat,x:number,h:number,z:number,w:number,ht:number,d:number,matrix:THREE.Matrix4){
    if(w<=0||ht<=0||d<=0)return
    const g=new THREE.BoxGeometry(w,ht,d).translate(x,h,z).applyMatrix4(matrix)
    const a=this.v.get(m)??[],p=g.getAttribute('position'),i=g.index!
    for(let j=0;j<i.count;j++){const n=i.getX(j);a.push(p.getX(n),p.getY(n),p.getZ(n))}
    this.v.set(m,a);g.dispose()
  }
  finish(group:THREE.Group,resources:Res[]){
    for(const [key,a] of this.v){
      if(!a.length)continue
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.computeVertexNormals()
      const mat=new THREE.MeshLambertMaterial({color:palette[key],side:THREE.DoubleSide})
      const m=new THREE.Mesh(g,mat);m.name='Vasari exterior '+key;group.add(m);resources.push(g,mat)
    }
  }
}
class Wall{
  readonly L:number;readonly dx:number;readonly dy:number;readonly matrix:THREE.Matrix4
  constructor(readonly a:number[],readonly b:number[],readonly batch:MeshBatch){
    const x=b[0]-a[0],y=b[1]-a[1];this.L=Math.hypot(x,y);this.dx=x/Math.max(1e-8,this.L);this.dy=y/Math.max(1e-8,this.L)
    this.matrix=new THREE.Matrix4().makeRotationY(Math.atan2(y,x));this.matrix.setPosition(a[0],0,-a[1])
  }
  p(u:number,h:number,d=0):P{return world(this.a[0]+u*this.dx+d*this.dy,this.a[1]+u*this.dy-d*this.dx,h)}
  bottom(u:number){return THREE.MathUtils.lerp(this.a[2],this.b[2],u/this.L)}
  top(u:number){return THREE.MathUtils.lerp(this.a[3],this.b[3],u/this.L)}
  box(m:Mat,u:number,h:number,d:number,w:number,ht:number,dep:number){this.batch.box(m,u,h,d,w,ht,dep,this.matrix)}
  panel(m:Mat,u0:number,u1:number,h0:number,h1:number,d=0){this.batch.face(m,this.p(u0,h0,d),this.p(u1,h0,d),this.p(u1,h1,d),this.p(u0,h1,d))}
  band(m:Mat,h:number,height:number,d=.06){
    const z0=this.bottom(0)+h,z1=this.bottom(this.L)+h
    this.batch.face(m,this.p(0,z0,d),this.p(this.L,z1,d),this.p(this.L,z1+height,d),this.p(0,z0+height,d))
  }
  shell(kind:string){
    const L=this.L
    this.batch.face('wall',this.p(0,this.bottom(0)),this.p(L,this.bottom(L)),this.p(L,this.top(L)),this.p(0,this.top(0)))
    this.band('trim',0,.16,.065)
    this.batch.face('trim',this.p(0,this.top(0)-.19,.07),this.p(L,this.top(L)-.19,.07),this.p(L,this.top(L)+.035,.07),this.p(0,this.top(0)+.035,.07))
    if(L<3.6)return
    const n=Math.max(1,Math.round(L/(kind==='vecchio-link'?2.65:kind==='ponte'?4.7:5.0))),s=L/n
    for(let j=0;j<n;j++){
      const u=(j+.5)*s,f=this.bottom(u)
      const midX=this.a[0]+u*this.dx,midY=this.a[1]+u*this.dy
      const panorama=kind==='ponte'&&Math.abs(midY+238)<7.2
      const width=Math.min(s*.76,kind==='vecchio-link'?1.88:panorama?2.18:1.30),height=kind==='vecchio-link'?1.80:panorama?1.55:1.27,y=f+1.86
      // Recess, stone jambs and lintel/arch relief: actual dimensional geometry, no imagery.
      this.box('dark',u,y,.075,width,height,.050)
      this.box('glass',u,y,.115,width-.18,height-.18,.025)
      this.box('trim',u-width*.5-.065,y,.13,.13,height+.18,.17)
      this.box('trim',u+width*.5+.065,y,.13,.13,height+.18,.17)
      this.box('trim',u,y+height*.5+.065,.13,width+.25,.14,.18)
      this.box('trim',u,y-height*.5-.09,.17,width+.34,.15,.26)
      if(panorama||kind==='vecchio-link'){this.box('dark',u,y,.148,.075,height-.08,.035);this.box('dark',u,y+.15,.148,width-.06,.065,.035)}
      else this.box('dark',u,y,.148,.07,height-.08,.035)
      // The traditional small windows occur above the continuous covered walkway.
      this.box('shade',u,y+.78,.065,width+.26,.085,.12)
    }
  }
  arcade(kind:string){
    // On the Lungarno, the real covered corridor is borne by an arched portico.
    // The group is visual-only; no heavy invisible ground-wall collision is created.
    if(this.L<5.3)return
    const count=Math.max(1,Math.round(this.L/(kind==='uffizi-lungarno'?6.3:6.0))),spacing=this.L/count
    if(spacing<3.0)return
    const piers=.70,depth=kind==='uffizi-lungarno'?.76:.60
    for(let j=0;j<=count;j++){
      const u=j*spacing,f=this.bottom(u)
      this.box('stone',u,f*.50-.09,-.20,piers,f-.18,depth)
      this.box('trim',u,.25,-.20,piers+.18,.36,depth+.20)
      this.box('trim',u,f-1.8,-.20,piers+.20,.18,depth+.16)
    }
    for(let j=0;j<count;j++){
      const c=(j+.5)*spacing,r=(spacing-piers)*.5,f=this.bottom(c),spring=Math.max(1.8,f-r-.42),outer=r+.25
      for(let i=0;i<16;i++){
        const a=Math.PI*i/16,b=Math.PI*(i+1)/16
        const x0=c+r*Math.cos(a),x1=c+r*Math.cos(b)
        const y0=spring+r*Math.sin(a),y1=spring+r*Math.sin(b)
        const X0=c+outer*Math.cos(a),X1=c+outer*Math.cos(b)
        const Y0=spring+outer*Math.sin(a),Y1=spring+outer*Math.sin(b)
        this.batch.face('trim',this.p(x0,y0,.055),this.p(x1,y1,.055),this.p(X1,Y1,.055),this.p(X0,Y0,.055))
        this.batch.face('shade',this.p(x0,y0,.055),this.p(x1,y1,.055),this.p(x1,y1,-.55),this.p(x0,y0,-.55))
        // No flat filled rectangle under the arch opening.
        this.batch.face('stone',this.p(X0,Y0,.03),this.p(X1,Y1,.03),this.p(X1,this.bottom(X1),.03),this.p(X0,this.bottom(X0),.03))
      }
    }
  }
  brackets(){
    if(this.L<4.0)return
    const count=Math.max(1,Math.round(this.L/4.8))
    for(let j=0;j<count;j++){
      const u=(j+.5)*this.L/count,f=this.bottom(u)
      // Projecting stone corbel under the Mannelli bend, not a free-floating wall.
      this.batch.face('stone',this.p(u-.30,f-1.45,-.48),this.p(u+.30,f-1.45,-.48),this.p(u+.30,f,.18),this.p(u-.30,f,.18))
      this.box('stone',u,f-.13,.03,.75,.26,.48)
    }
  }
}
function vecchioBarrelVault(p:Part,batch:MeshBatch){
  // Via della Ninna has a single large barrel arch beneath the enclosed bridge,
  // documented by the Italian official tourism image; the passage is open below.
  const r=p.wallRings[0]
  if(r.length!==4)return
  let side=0,max=0
  for(let i=0;i<4;i++){const a=r[i],b=r[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>max){max=l;side=i}}
  const A=r[side],B=r[(side+1)%4],D=r[(side+3)%4],C=r[(side+2)%4]
  const front=new Wall(A,B,batch),back=new Wall(C,D,batch)
  const count=26
  const curve=(w:Wall,t:number)=>w.bottom(w.L*t)-3.48+3.21*Math.sin(Math.PI*t)
  for(let i=0;i<count;i++){
    const a=i/count,b=(i+1)/count
    const f0=curve(front,a),f1=curve(front,b),b0=curve(back,1-a),b1=curve(back,1-b)
    const F0=front.p(a*front.L,f0),F1=front.p(b*front.L,f1),B0=back.p((1-a)*back.L,b0),B1=back.p((1-b)*back.L,b1)
    batch.face('shade',F0,F1,B1,B0)
    for(const [w,t0,t1,h0,h1] of [[front,a,b,f0,f1],[back,1-b,1-a,b1,b0]] as [Wall,number,number,number,number][]){
      batch.face('wall',w.p(t0*w.L,h0),w.p(t1*w.L,h1),w.p(t1*w.L,w.bottom(t1*w.L)+.07),w.p(t0*w.L,w.bottom(t0*w.L)+.07))
      batch.face('trim',w.p(t0*w.L,h0,.035),w.p(t1*w.L,h1,.035),w.p(t1*w.L,h1+.20,.035),w.p(t0*w.L,h0+.20,.035))
    }
  }
  for(const w of [front,back]){
    w.band('shade',.49,.20,.11)
    w.band('trim',.69,.11,.14)
    // Short wooden eave brackets are distinct geometry under the terracotta edge.
    for(let u=.35;u<w.L-.15;u+=.48)w.box('shade',u,w.top(u)-.12,.13,.10,.21,.31)
  }
}
function makeTrace(resources:Res[]){
  const g=new THREE.Group();g.name='Vasari Corridor — historical elevated connection (map only)'
  const halo:number[]=[],dash:number[]=[]
  function ribbon(arr:number[],a:number[],b:number[],w:number){
    const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<.001)return
    const n=[-dy/L*w/2,dx/L*w/2]
    const A=world(a[0]+n[0],a[1]+n[1],3),B=world(a[0]-n[0],a[1]-n[1],3),C=world(b[0]-n[0],b[1]-n[1],3),D=world(b[0]+n[0],b[1]+n[1],3)
    arr.push(...A,...B,...C,...A,...C,...D)
  }
  for(let i=1;i<vasariTrace.length;i++){
    const a=vasariTrace[i-1],b=vasariTrace[i],len=Math.hypot(a[0]-b[0],a[1]-b[1])
    for(let t=0;t<len;t+=12){
      const u=t/Math.max(.001,len),v=Math.min(len,t+8.5)/Math.max(.001,len)
      const aa=[THREE.MathUtils.lerp(a[0],b[0],u),THREE.MathUtils.lerp(a[1],b[1],u)],bb=[THREE.MathUtils.lerp(a[0],b[0],v),THREE.MathUtils.lerp(a[1],b[1],v)]
      ribbon(halo,aa,bb,11);ribbon(dash,aa,bb,6)
    }
  }
  for(const [pos,color,order] of [[halo,'#fff5de',20],[dash,'#8c4077',21]] as [number[],string,number][]){
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    const mat=new THREE.MeshBasicMaterial({color,depthTest:false,depthWrite:false,side:THREE.DoubleSide,transparent:true,opacity:.97})
    const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=order;g.add(mesh);resources.push(geo,mat)
  }
  return g
}
export function addVasariExterior(parent:THREE.Group,resources:Res[]){
  const outer=new THREE.Group();outer.name='Mapped Vasari Corridor exterior (original geometry)'
  const batch=new MeshBatch()
  for(const p of corridor.parts as Part[]){
    // Sub-metre slivers on building boundaries are survey-offset remnants, not standalone balconies.
    if(p.area<15)continue
    for(const ring of p.wallRings){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],wall=new Wall(a,b,batch)
        if(wall.L<.10)continue
        wall.shell(p.kind)
        // Arcade on the longitudinal exterior faces, stone connections on shorter spans.
        if(p.kind==='uffizi-lungarno'&&wall.L>9)wall.arcade(p.kind)
        else if(p.kind==='oltrarno'&&wall.L>9)wall.arcade(p.kind)
        else if(p.kind==='mannelli-santa-felicita')wall.brackets()
      }
    }
    if(p.kind==='vecchio-link')vecchioBarrelVault(p,batch)
    for(const tri of p.roofTriangles){
      if(tri.length!==3)continue
      batch.face('roof',...tri.map(([x,y,h])=>world(x,y,h)))
      batch.face('shade',...tri.map(([x,y])=>world(x,y,floor(p.kind,x,y))).reverse())
    }
  }
  batch.finish(outer,resources)
  parent.add(outer)
  const map=makeTrace(resources);parent.add(map);map.visible=true
  return map
}

