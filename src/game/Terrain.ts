import * as THREE from 'three'
import {stationFloorHeight} from './StationAccess'
import t from '../content/pitti-plaza-terrain.json'
import dem from '../content/florence-hill-terrain.json'
export const PITTI_RAISE=5.59
const ring=t.plazaPolygon.map(([x,north])=>[x,-north])
function inside(x:number,z:number){let v=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])v=!v}return v}
function edgeDist(x:number,z:number){let d=Infinity;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],k=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/Math.max(1e-8,dx*dx+dz*dz),0,1);d=Math.min(d,Math.hypot(x-a[0]-k*dx,z-a[1]-k*dz))}return d}
type Grid={x0:number;z0:number;step:number;width:number;height:number;values:(number|null)[]}
function nearPitti(x:number,z:number,pad=0){return x>=t.x0-pad&&z>=t.z0-pad&&x<=t.x0+(t.width-1)*t.step+pad&&z<=t.z0+(t.height-1)*t.step+pad}
function pittiFeather(x:number,z:number,d=5){return nearPitti(x,z,d)&&(inside(x,z)||edgeDist(x,z)<d)}
function sampleGrid(g:Grid,x:number,z:number,triangle=false):number|null{
 const gx=(x-g.x0)/g.step,gz=(z-g.z0)/g.step
 if(gx<0||gz<0||gx>g.width-1||gz>g.height-1)return null
 const i=Math.min(g.width-2,Math.floor(gx)),j=Math.min(g.height-2,Math.floor(gz)),u=gx-i,v=gz-j
 const a=g.values[j*g.width+i],b=g.values[(j+1)*g.width+i],c=g.values[j*g.width+i+1],d=g.values[(j+1)*g.width+i+1]
 if(a==null||b==null||c==null||d==null)return null
 return triangle?(u+v<=1?a+(c-a)*u+(b-a)*v:d+(b-d)*(1-u)+(c-d)*(1-v)):THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,c,u),THREE.MathUtils.lerp(b,d,u),v)
}
function smooth(a:number,b:number,v:number){const u=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return u*u*(3-2*u)}
/** Relative local height, measured DTM minus longstanding Pitti street datum (51.4m ASL).
 * Keep northern historic city flat; blend low streets into genuinely southern hills.
 * The original Pitti square retains its measured local detailed profile.
 * Three z increases southwards. No height exaggeration. */
export function groundHeight(x:number,z:number):number{
 const stationY=stationFloorHeight(x,z);if(stationY!==null)return stationY
 const native=sampleGrid(dem.near,x,z,true)??sampleGrid(dem.far,x,z,true)
 const ramp=smooth(335,540,z)
 let h=Math.max(0,native??0)*ramp
 const near=nearPitti(x,z,15),localDistance=near?edgeDist(x,z):Infinity,inPlaza=near&&inside(x,z)
 // Blend the measured Pitti sample into the neighbouring measured city DTM,
 // rather than dropping it to an artificial flat datum at the polygon boundary.
 const p=sampleGrid(t,x,z,true)
 if(p!==null&&near){
  const weight=inPlaza?1:1-smooth(0,5,localDistance)
  if(weight>0)h=THREE.MathUtils.lerp(h,Math.max(0,p),weight)
 }
 return h
}
/** Backwards compatibility for the established player/controller API. */
export const plazaHeight=groundHeight
export const hillTerrainData=dem
export function absoluteTerrainElevation(x:number,z:number){const h=sampleGrid(dem.near,x,z)??sampleGrid(dem.far,x,z);return h==null?null:h+dem.absoluteDatumM}
// Align the detailed mesh to the 4m hill grid at every edge; no partially
// omitted coarse cells, holes or intersecting giant triangles at the Rondo.
const pittiPatch={x0:t.x0,z0:t.z0,x1:Math.ceil((t.x0+(t.width-1)*t.step-dem.near.x0)/dem.near.step)*dem.near.step+dem.near.x0,z1:Math.ceil((t.z0+(t.height-1)*t.step-dem.near.z0)/dem.near.step)*dem.near.step+dem.near.z0}
function pittiOffset(x:number,z:number){return .011+.076*(inside(x,z)?1:Math.max(0,1-edgeDist(x,z)/5))}
type GroundPoint={x:number,y:number,z:number}
function pittiPoint(x:number,z:number):GroundPoint{return{x,y:groundHeight(x,z)+pittiOffset(x,z),z}}
function pittiTriangles(fn:(a:GroundPoint,b:GroundPoint,c:GroundPoint)=>void){
 const d=t.step
 for(let z=pittiPatch.z0;z<pittiPatch.z1;z+=d)for(let x=pittiPatch.x0;x<pittiPatch.x1;x+=d){
  const a=pittiPoint(x,z),b=pittiPoint(x,z+d),c=pittiPoint(x+d,z),q=pittiPoint(x+d,z+d)
  fn(a,b,c);fn(c,b,q)
 }
}
const pittiFront={x:-483.362,z:591.12,tx:.8370528564,tz:-.5471220299,nx:-.5471220299,nz:-.8370528564}
function pittiUV(a:GroundPoint){const dx=a.x-pittiFront.x,dz=a.z-pittiFront.z;return [dx*pittiFront.tx+dz*pittiFront.tz,dx*pittiFront.nx+dz*pittiFront.nz]}
export function pittiTerrainGeometry(){
 const positions:number[][]=[[],[],[]],uvs:number[][]=[[],[],[]]
 pittiTriangles((a,b,c)=>{
  const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3,[u,v]=pittiUV({x,z,y:0})
  const inZone=pittiFeather(x,z,4.8)
  // The lateral Rondo terraces are retained by real steep stone walls.
  // Mark their steep measured faces as masonry instead of flat road paving.
  const steep=Math.max(Math.abs(a.y-b.y),Math.abs(a.y-c.y),Math.abs(c.y-b.y))>1.22&&v>22&&(u<20||u>155)
  const k=inZone?(steep?1:0):2
  for(const q of [a,b,c]){
   positions[k].push(q.x,q.y,q.z);const [along,across]=pittiUV(q)
   uvs[k].push(k===1?across/2.9:along/3,k===1?q.y/2.9:across/3)
  }
 })
 const g=new THREE.BufferGeometry();const pos:number[]=[],uv:number[]=[]
 for(let i=0;i<3;i++){g.addGroup(pos.length/3,positions[i].length/3,i);for(const v of positions[i])pos.push(v);for(const v of uvs[i])uv.push(v)}
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
/** Exact clipping of the original terrain triangles to the manually
 * classified convex surface polygons, preserving the actual DTM height. */
export function pittiSurfaceOverlay(polygon:number[][]){
 const pos:number[]=[],uv:number[]=[],signed=polygon.reduce((s,a,i)=>{const b=polygon[(i+1)%polygon.length];return s+a[0]*b[1]-b[0]*a[1]},0),sign=Math.sign(signed)||1
 const xm=Math.min(...polygon.map(p=>p[0])),xM=Math.max(...polygon.map(p=>p[0])),zm=Math.min(...polygon.map(p=>p[1])),zM=Math.max(...polygon.map(p=>p[1]))
 const cross=(a:number[],b:number[],p:GroundPoint)=>sign*((b[0]-a[0])*(p.z-a[1])-(b[1]-a[1])*(p.x-a[0]))
 const push=(a:GroundPoint)=>{pos.push(a.x,a.y+.028,a.z);uv.push(a.x/1.4,a.z/1.4)}
 pittiTriangles((a,b,c)=>{
  if(Math.max(a.x,b.x,c.x)<xm||Math.min(a.x,b.x,c.x)>xM||Math.max(a.z,b.z,c.z)<zm||Math.min(a.z,b.z,c.z)>zM)return
  let ring=[a,b,c]
  for(let i=0;i<polygon.length&&ring.length>=3;i++){
   const e=polygon[i],f=polygon[(i+1)%polygon.length],out:GroundPoint[]=[]
   for(let j=0;j<ring.length;j++){const q=ring[j],p=ring[(j+ring.length-1)%ring.length],dp=cross(e,f,p),dq=cross(e,f,q),pin=dp>=-1e-7,qin=dq>=-1e-7
    if(pin!==qin){const k=dp/(dp-dq);out.push({x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k,z:p.z+(q.z-p.z)*k})}
    if(qin)out.push(q)
   }
   ring=out
  }
  if(ring.length<3)return
  for(let i=1;i<ring.length-1;i++){push(ring[0]);push(ring[i]);push(ring[i+1])}
 })
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
function gridGeometry(g:Grid,far:boolean){
 const vs:number[]=[],cols:number[]=[],uv:number[]=[],ids:number[]=[]
 const urban=new THREE.Color('#bfbab0'),meadow=new THREE.Color('#929e72'),olive=new THREE.Color('#7f916c'),v=new THREE.Color()
 for(let j=0;j<g.height;j++)for(let i=0;i<g.width;i++){
  const x=g.x0+i*g.step,z=g.z0+j*g.step
  const h=far?Math.max(0,g.values[j*g.width+i]??0):groundHeight(x,z)
  vs.push(x,h+(far?-.035:.011),z);uv.push(x/8,z/8)
  const greenery=far?1:smooth(3,30,h)*.90
  const n=.5+.5*Math.sin(x*.015+Math.sin(z*.013))*Math.cos(z*.018+x*.007)
  v.copy(urban).lerp(meadow,greenery).lerp(olive,greenery*n*.38)
  cols.push(v.r,v.g,v.b)
 }
 for(let j=0;j<g.height-1;j++)for(let i=0;i<g.width-1;i++){
  const a=j*g.width+i,b=a+g.width,c=a+1,d=b+1
  const x=g.x0+i*g.step,z=g.z0+j*g.step
  if(far){
   // coarse scenery outside the playable footprint only; no overlap with city
   if(x>=-1160&&x+g.step<=1200&&z>=-1250&&z+g.step<=1260)continue
   if([a,b,c,d].some(k=>g.values[k]==null))continue
  }else{
   if(x>=pittiPatch.x0&&x+g.step<=pittiPatch.x1&&z>=pittiPatch.z0&&z+g.step<=pittiPatch.z1)continue
   if(Math.max(...[a,b,c,d].map(k=>vs[k*3+1]))<.025)continue
  }
  ids.push(a,b,c,c,b,d)
 }
 const out=new THREE.BufferGeometry()
 out.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));out.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));out.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));out.setIndex(ids);out.computeVertexNormals();return out
}
export function hillTerrainGeometry(){return gridGeometry(dem.near,false)}
export function distantTerrainGeometry(){return gridGeometry(dem.far,true)}
/** Drape generic source geometry onto the terrain while preserving UVs.
 * Adaptive longest-edge split only where the input overlaps the southern hill,
 * preventing long triangulated roads or lawns from cutting through a slope. */
export function drapeTerrainGeometry(g:THREE.BufferGeometry,spacing=5):THREE.BufferGeometry{
 const p=g.getAttribute('position'),uv=g.getAttribute('uv'),idx=g.index
 if(!p||!p.count)return g
 g.computeBoundingBox();if(!g.boundingBox||g.boundingBox.max.z<335)return g
 const out:number[]=[],tex:number[]=[]
 type P={x:number;y:number;z:number;u:number;v:number}
 const at=(i:number):P=>({x:p.getX(i),y:p.getY(i),z:p.getZ(i),u:uv?uv.getX(i):0,v:uv?uv.getY(i):0})
 const dist=(a:P,b:P)=>(a.x-b.x)**2+(a.z-b.z)**2
 const mid=(a:P,b:P):P=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,u:(a.u+b.u)/2,v:(a.v+b.v)/2})
 const add=(a:P)=>{out.push(a.x,a.y+(pittiFeather(a.x,a.z)?0:groundHeight(a.x,a.z)),a.z);tex.push(a.u,a.v)}
 function triangle(a:P,b:P,c:P,n=0){
  const l=[dist(a,b),dist(b,c),dist(c,a)],mx=Math.max(...l)
  if(n<18&&Math.max(a.z,b.z,c.z)>335&&mx>spacing*spacing){
   const k=l.indexOf(mx)
   if(k===0){const m=mid(a,b);triangle(a,m,c,n+1);triangle(m,b,c,n+1)}
   else if(k===1){const m=mid(b,c);triangle(a,b,m,n+1);triangle(a,m,c,n+1)}
   else{const m=mid(c,a);triangle(a,b,m,n+1);triangle(m,b,c,n+1)}
  }else{add(a);add(b);add(c)}
 }
 const count=idx?idx.count:p.count
 for(let i=0;i<count;i+=3)triangle(at(idx?idx.getX(i):i),at(idx?idx.getX(i+1):i+1),at(idx?idx.getX(i+2):i+2))
 const outG=new THREE.BufferGeometry();outG.setAttribute('position',new THREE.Float32BufferAttribute(out,3));outG.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));outG.computeVertexNormals();g.dispose();return outG
}

