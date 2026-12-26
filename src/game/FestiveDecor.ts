import * as THREE from 'three'
import layout from '../content/florence-festive-layout.json'
import {groundHeight} from './Terrain'

/** Original optional winter decorations inspired by public Firenze seasonal
 * traditions. Separate from historic geometry. No textures, extra lights,
 * animation passes, shadows, or downloaded artwork. */
export const festiveTrees=layout.trees
export type FestiveTree=(typeof festiveTrees)[number]
let activeTrees=new Set<string>()
export function setFestiveTreeActivity(ids:ReadonlySet<string>){activeTrees=new Set(ids)}
export function nearFestiveTree(x:number,z:number,margin=.65){
  return festiveTrees.some(t=>activeTrees.has(t.id)&&Math.hypot(x-t.x,z-t.z)<t.radius+margin)
}
export function festiveFlightHeight(x:number,z:number){const site=festiveTrees.find(t=>activeTrees.has(t.id)&&Math.hypot(x-t.x,z-t.z)<t.radius);return site?groundHeight(x,z)+site.height+.8:0}
type XYZ=[number,number,number]
const V=(x:number,y:number,z:number):XYZ=>[x,y,z]
const palette=['#a62d36','#c95042','#b99149','#dfc477','#a9bcc2','#eee3c2']
const fir=['#264d34','#315940','#3c6447','#315a40','#254c37']
const tau=2*Math.PI
function rng(seed:number){return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
class MeshBatch{
  private vertices:number[]=[]
  private colors:number[]=[]
  private cache=new Map<string,THREE.Color>()
  face(a:XYZ,b:XYZ,c:XYZ,color:string){
    let col=this.cache.get(color);if(!col){col=new THREE.Color(color);this.cache.set(color,col)}
    for(const p of [a,b,c]){this.vertices.push(...p);this.colors.push(col.r,col.g,col.b)}
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,col:string){this.face(a,b,c,col);this.face(a,c,d,col)}
  cylinder(x:number,y:number,z:number,r0:number,r1:number,h:number,col:string,n=12,phase=0){
    for(let i=0;i<n;i++){
      const a=tau*i/n+phase,b=tau*(i+1)/n+phase
      const p=V(x+r0*Math.cos(a),y,z+r0*Math.sin(a)),q=V(x+r0*Math.cos(b),y,z+r0*Math.sin(b)),u=V(x+r1*Math.cos(a),y+h,z+r1*Math.sin(a)),v=V(x+r1*Math.cos(b),y+h,z+r1*Math.sin(b))
      this.quad(p,u,v,q,col);this.face(V(x,y+h,z),v,u,col);this.face(V(x,y,z),p,q,col)
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,yaw=0){
    const cs=Math.cos(yaw),sn=Math.sin(yaw)
    const pts:XYZ[]=[]
    for(const cy of [y-h/2,y+h/2])for(const [dx,dz] of [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]])pts.push([x+dx*cs+dz*sn,cy,z-dx*sn+dz*cs])
    for(const [a,b,c,d] of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])this.quad(pts[a],pts[b],pts[c],pts[d],col)
  }
  // Low octahedron: tiny ornament highlights are silhouette geometry.
  gem(x:number,y:number,z:number,r:number,col:string,vertical=1){
    const top=V(x,y+r*vertical,z),bottom=V(x,y-r*vertical,z),p=[V(x+r,y,z),V(x,y,z+r),V(x-r,y,z),V(x,y,z-r)]
    for(let i=0;i<4;i++){this.face(top,p[(i+1)%4],p[i],col);this.face(bottom,p[i],p[(i+1)%4],col)}
  }
  cable(a:XYZ,b:XYZ,r:number,col:string){
    const u=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),l=u.length();if(l<.001)return
    u.normalize();const v=new THREE.Vector3(0,1,0).cross(u);if(v.lengthSq()<1e-6)v.set(1,0,0);v.normalize()
    const w=new THREE.Vector3().crossVectors(u,v).normalize()
    const p:XYZ[]=[],q:XYZ[]=[]
    for(let i=0;i<5;i++){const t=tau*i/5;const dx=v.x*Math.cos(t)*r+w.x*Math.sin(t)*r,dy=v.y*Math.cos(t)*r+w.y*Math.sin(t)*r,dz=v.z*Math.cos(t)*r+w.z*Math.sin(t)*r;p.push(V(a[0]+dx,a[1]+dy,a[2]+dz));q.push(V(b[0]+dx,b[1]+dy,b[2]+dz))}
    for(let i=0;i<5;i++)this.quad(p[i],p[(i+1)%5],q[(i+1)%5],q[i],col)
  }
  star(x:number,y:number,z:number,r:number,depth:number,col:string,yaw=0){
    const center=(d:number)=>V(x+Math.sin(yaw)*d,y,z+Math.cos(yaw)*d)
    const ring=(i:number,d:number)=>{const a=pi5*i,rr=i%2?r*.44:r;return V(x+Math.sin(a)*rr*Math.cos(yaw)+Math.sin(yaw)*d,y+Math.cos(a)*rr,z-Math.sin(a)*rr*Math.sin(yaw)+Math.cos(yaw)*d)}
    const pi5=Math.PI/5
    for(let i=0;i<10;i++){const j=(i+1)%10;this.face(center(depth),ring(i,depth),ring(j,depth),col);this.face(center(-depth),ring(j,-depth),ring(i,-depth),col);this.quad(ring(i,-depth),ring(j,-depth),ring(j,depth),ring(i,depth),col)}
  }
  make(name:string,light=false){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.vertices,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();g.computeBoundingSphere()
    const m=light?new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}):new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
    m.name=light?'Festive warm glow (not dynamic lighting)':'Original seasonal geometry'
    const mesh=new THREE.Mesh(g,m);mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;return mesh
  }
}
function pineTree(site:FestiveTree,index:number){
  const g=new THREE.Group();g.name='Christmas tree · '+site.id
  const rnd=rng(2026+index*873),lit=new MeshBatch(),glow=new MeshBatch(),h=site.height,r=site.radius*.90
  const ground=groundHeight(site.x,site.z);g.position.set(site.x,ground,site.z)
  // A stable decorated planter stays within the corresponding collision circle.
  lit.cylinder(0,.06,0,r*.60,r*.71,.58,'#786346',12)
  lit.cylinder(0,.64,0,r*.73,r*.73,.12,'#aa8b5d',12)
  lit.cylinder(0,.64,0,.18,.095,h*.77,'#6d4f34',10)
  const tiers=8,branchAngles=18
  for(let i=0;i<tiers;i++){
    const f=i/tiers,y=.87+f*h*.79,rr=r*(1-f)*(.94+.09*rnd()),rise=h*(.20-.065*f),phase=i*1.896
    const a:XYZ[]=[],b:XYZ[]=[],c:XYZ[]=[]
    for(let k=0;k<branchAngles;k++){
      const t=k*tau/branchAngles+phase,radius=rr*(k%2?(.88+.11*rnd()):(.61+.13*rnd()))
      a.push(V(radius*Math.cos(t),y+.04+rnd()*.11,radius*Math.sin(t)))
      b.push(V(radius*.71*Math.cos(t),y+rise*.36,radius*.71*Math.sin(t)))
      c.push(V(radius*.22*Math.cos(t),y+rise*.84,radius*.22*Math.sin(t)))
    }
    for(let k=0;k<branchAngles;k++){
      let j=(k+1)%branchAngles,col=fir[(k+i)%fir.length]
      lit.quad(a[k],a[j],b[j],b[k],col);lit.quad(b[k],b[j],c[j],c[k],fir[(k+i+1)%fir.length]);lit.face(c[k],c[j],V(0,y+rise,0),col);lit.face(a[j],a[k],V(0,y+.04,0),'#1f3f2d')
      // Broken, uneven snowy shoulders retain the silhouette and evergreen.
      if((k+i)%3!==0){const snow=(p:XYZ):XYZ=>[p[0]*.96,p[1]+.055,p[2]*.96];lit.quad(snow(b[k]),snow(b[j]),snow(c[j]),snow(c[k]),(k+i)%2?'#e7edf0':'#f4f4ee')}
    }
    // Tapered warm garlands at the outer branch tips: finite low-poly bulbs.
    const count=Math.max(8,Math.round(33*(1-f)))
    for(let k=0;k<count;k++){
      const t=k*tau/count+phase,rad=rr*.87,yb=y+rise*.17+.07*Math.cos(t*3),x=rad*Math.cos(t),z=rad*Math.sin(t)
      const next=t+tau/count;lit.cable(V(x,yb,z),V(rad*Math.cos(next),y+rise*.17+.07*Math.cos(next*3),rad*Math.sin(next)),.017,'#44503a')
      glow.gem(x,yb,z,.055+.012*rnd(),k%5?'#ffd68b':'#fff3bd',1.2)
      if(k%3===0){const rr2=rr*.79,o=.105+(1-f)*.04;lit.gem(rr2*Math.cos(t+.13),y+rise*.30,rr2*Math.sin(t+.13),o,palette[(k+i)%palette.length],1.1)}
    }
  }
  // Multi-directional 3D gold topper, visible from all pedestrian approaches.
  lit.cylinder(0,h*.87,0,.16,.035,h*.115,'#30543c',10)
  glow.star(0,h*.98,0,.43+h*.021,.05,'#ffd88a',.12)
  glow.star(0,h*.98,0,.43+h*.021,.05,'#ffe4ae',Math.PI/2)
  g.add(lit.make('Spruce foliage, stone basket, ornaments'),glow.make('Warm tree lights and star',true));return g
}
function streetDecor(){
  const root=new THREE.Group();root.name='Seasonal street lights and wreaths'
  const groups=new Map<string,{solid:MeshBatch;glow:MeshBatch}>()
  const get=(n:string)=>{let b=groups.get(n);if(!b){b={solid:new MeshBatch(),glow:new MeshBatch()};groups.set(n,b)}return b}
  for(const s of layout.spans){
    const {solid,glow}=get(s.name),dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz),y=groundHeight((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2)+s.height
    const at=(t:number):XYZ=>V(s.a[0]+dx*t,y-s.sag*4*t*(1-t),s.a[1]+dz*t)
    const n=Math.max(12,Math.round(len/.36))
    for(let j=0;j<n;j++){const a=at(j/n),b=at((j+1)/n);solid.cable(a,b,.021,'#454a40');if(j%2===0){const t=(j+.52)/n,p=at(t);glow.gem(p[0],p[1]-.075,p[2],.066,j%4?'#ffdf9d':'#fff0ba',1.45)}}
    // A simple two-sided star pendant below the cable, still over 5m above the route.
    const p=at(.5);glow.star(p[0],p[1]-.28,p[2],Math.min(.38,len*.047),.025,'#ffdb8d',Math.atan2(dx,dz)+Math.PI/2)
  }
  for(const s of layout.wreaths){
    const {solid,glow}=get('Piazza della Signoria frontages'),x=s.x,z=s.z,y=groundHeight(x,z)+s.height,rad=.45
    const at=(a:number,r:number,d=0):XYZ=>V(x+Math.cos(s.yaw)*r*Math.sin(a)+Math.sin(s.yaw)*d,y+r*Math.cos(a),z-Math.sin(s.yaw)*r*Math.sin(a)+Math.cos(s.yaw)*d)
    for(let i=0;i<18;i++){const a=i*tau/18,b=(i+1)*tau/18;solid.cable(at(a,rad),at(b,rad),.105,fir[i%fir.length]);if(i%2===0){let p=at(a,rad,.06);glow.gem(...p,.041,'#ffdb91')}}
    const p=at(Math.PI,rad,.11);solid.gem(p[0]-.09*Math.cos(s.yaw),p[1],p[2]+.09*Math.sin(s.yaw),.14,'#a62d36',.66);solid.gem(p[0]+.09*Math.cos(s.yaw),p[1],p[2]-.09*Math.sin(s.yaw),.14,'#a62d36',.66)
  }
  for(const [name,{solid,glow}] of groups){const g=new THREE.Group();g.name=name;g.add(solid.make('Wires and greenery'),glow.make('Warm string lights and stars',true));root.add(g)}
  return root
}
export class FestiveDecor{
  readonly group=new THREE.Group()
  private built=false
  private trees=new Map<string,THREE.Group>()
  private suppressed=new Set<string>()
  constructor(){this.group.name='Snow-only Christmas decorations';this.group.visible=false;this.group.userData.source=layout.sources;this.group.userData.accuracy=layout.accuracy}
  setSuppressed(ids:ReadonlySet<string>){this.suppressed=new Set(ids);for(const [id,g] of this.trees)g.visible=!ids.has(id)}
  setEnabled(enabled:boolean){
    if(enabled&&!this.built){
      this.built=true;festiveTrees.forEach((tree,i)=>{const g=pineTree(tree,i);this.trees.set(tree.id,g);g.visible=!this.suppressed.has(tree.id);this.group.add(g)})
      this.group.add(streetDecor())
      let triangles=0,meshes=0,bytes=0
      this.group.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;triangles+=o.geometry.getAttribute('position').count/3;for(const k of ['position','color','normal'])bytes+=o.geometry.getAttribute(k).array.byteLength}})
      this.group.userData.geometry={triangles,meshes,bytes,textures:0,pointLights:0}
    }
    this.group.visible=enabled
  }
}
