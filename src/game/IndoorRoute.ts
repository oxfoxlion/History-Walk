import {indoorWalkable,type InteriorSpec} from './Interiors'

export type IndoorPoint={x:number;z:number}
const STEP=.65,LEG_SAMPLE=.3
const distance=(a:IndoorPoint,b:IndoorPoint)=>Math.hypot(a.x-b.x,a.z-b.z)
const point=(x:number,z:number):IndoorPoint=>({x,z})
const near=(a:IndoorPoint,b:IndoorPoint)=>distance(a,b)<1e-7

/** Use exactly the same collision rule as the in-game indoor walker.
 * Sampling at most 0.3 m also prevents grid diagonals clipping columns.
 */
export function indoorLegSafe(place:InteriorSpec,a:IndoorPoint,b:IndoorPoint){
  const len=distance(a,b),n=Math.max(1,Math.ceil(len/LEG_SAMPLE))
  for(let i=0;i<=n;i++){
    const t=i/n
    if(!indoorWalkable(place,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false
  }
  return true
}
function compact(points:IndoorPoint[]):IndoorPoint[]{
  return points.filter((p,i)=>i===0||!near(points[i-1],p))
}
type Bounds={minX:number;maxX:number;minZ:number;maxZ:number}
type Cache={bounds:Bounds;nodes:Map<string,boolean>;edges:Map<string,boolean>}
const caches=new WeakMap<InteriorSpec,Cache>()
function getCache(place:InteriorSpec):Cache{
  let cache=caches.get(place)
  if(!cache){
    cache={bounds:{minX:Math.min(...place.floor.map(p=>p[0])),maxX:Math.max(...place.floor.map(p=>p[0])),minZ:-Math.max(...place.floor.map(p=>p[1])),maxZ:-Math.min(...place.floor.map(p=>p[1]))},nodes:new Map(),edges:new Map()}
    caches.set(place,cache)
  }
  return cache
}
const gridKey=(x:number,z:number)=>x+','+z
const pos=(x:number,z:number)=>point(x*STEP,z*STEP)
type Node={x:number;z:number;key:string;g:number;f:number;parent:Node|null}
class Heap{
  a:Node[]=[]
  push(n:Node){
    const a=this.a;let i=a.length;a.push(n)
    while(i>0){const p=(i-1)>>1;if(a[p].f<=n.f)break;a[i]=a[p];i=p}
    a[i]=n
  }
  pop():Node|undefined{
    const a=this.a,n=a[0],last=a.pop()
    if(a.length&&last){let i=0
      while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].f<a[c].f)c++;if(last.f<=a[c].f)break;a[i]=a[c];i=c}
      a[i]=last
    }
    return n
  }
}
function nodeSafe(place:InteriorSpec,cache:Cache,x:number,z:number){
  const k=gridKey(x,z),v=cache.nodes.get(k)
  if(v!==undefined)return v
  const p=pos(x,z),ok=indoorWalkable(place,p.x,p.z);cache.nodes.set(k,ok);return ok
}
function edgeSafe(place:InteriorSpec,cache:Cache,a:Node,x:number,z:number,key:string){
  const k=a.key<key?a.key+'|'+key:key+'|'+a.key,v=cache.edges.get(k)
  if(v!==undefined)return v
  const ok=indoorLegSafe(place,pos(a.x,a.z),pos(x,z));cache.edges.set(k,ok);return ok
}
function gridBounds(cache:Cache,a:IndoorPoint,b:IndoorPoint,pad:number){
  const lim=cache.bounds
  return {minX:Math.ceil(Math.max(lim.minX,Math.min(a.x,b.x)-pad)/STEP),maxX:Math.floor(Math.min(lim.maxX,Math.max(a.x,b.x)+pad)/STEP),minZ:Math.ceil(Math.max(lim.minZ,Math.min(a.z,b.z)-pad)/STEP),maxZ:Math.floor(Math.min(lim.maxZ,Math.max(a.z,b.z)+pad)/STEP)}
}
function connectGrid(place:InteriorSpec,cache:Cache,p:IndoorPoint,b:Bounds){
  const out:{x:number;z:number;key:string;d:number}[]=[]
  const ix=Math.round(p.x/STEP),iz=Math.round(p.z/STEP)
  for(let x=ix-3;x<=ix+3;x++)for(let z=iz-3;z<=iz+3;z++){
    if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ||!nodeSafe(place,cache,x,z))continue
    const q=pos(x,z),d=distance(p,q)
    if(d<=STEP*3.5&&indoorLegSafe(place,p,q))out.push({x,z,key:gridKey(x,z),d})
  }
  return out.sort((a,b)=>a.d-b.d).slice(0,20)
}
const directions=[[-1,0],[1,0],[0,1],[0,-1],[-1,-1],[-1,1],[1,-1],[1,1]]
function simplify(place:InteriorSpec,raw:IndoorPoint[]){
  if(raw.length<3)return compact(raw)
  const path=[raw[0]];let i=0
  while(i<raw.length-1){
    // Bounded local look-ahead prevents quadratic smoothing in a long room.
    let j=Math.min(raw.length-1,i+30)
    while(j>i+1&&!indoorLegSafe(place,raw[i],raw[j]))j--
    if(!indoorLegSafe(place,raw[i],raw[j]))return []
    path.push(raw[j]);i=j
  }
  return compact(path)
}
function search(place:InteriorSpec,start:IndoorPoint,target:IndoorPoint,pad:number,limit:number){
  const cache=getCache(place),bounds=gridBounds(cache,start,target,pad)
  const origins=connectGrid(place,cache,start,bounds),ends=connectGrid(place,cache,target,bounds)
  if(!origins.length||!ends.length)return []
  const goals=new Map(ends.map(p=>[p.key,p.d]))
  const heap=new Heap(),best=new Map<string,number>()
  for(const a of origins){
    const g=a.d,f=g+distance(pos(a.x,a.z),target)
    heap.push({x:a.x,z:a.z,key:a.key,g,f,parent:null});best.set(a.key,g)
  }
  let result:Node|null=null,finishCost=Infinity,expanded=0
  while(heap.a.length&&expanded<limit){
    const a=heap.pop()!
    if(a.f>=finishCost)break
    if(a.g!==best.get(a.key))continue
    expanded++
    const endDistance=goals.get(a.key)
    if(endDistance!==undefined&&a.g+endDistance<finishCost){result=a;finishCost=a.g+endDistance}
    for(const [dx,dz] of directions){
      const x=a.x+dx,z=a.z+dz
      if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)continue
      const key=gridKey(x,z),g=a.g+STEP*Math.hypot(dx,dz)
      if(g>=(best.get(key)??Infinity)-1e-8||!nodeSafe(place,cache,x,z)||!edgeSafe(place,cache,a,x,z,key))continue
      best.set(key,g);heap.push({x,z,key,g,f:g+distance(pos(x,z),target),parent:a})
    }
  }
  if(!result)return []
  const out:IndoorPoint[]=[target]
  for(let n:Node|null=result;n;n=n.parent)out.push(pos(n.x,n.z))
  out.push(start)
  return simplify(place,out.reverse())
}
function roomRoute(place:InteriorSpec,start:IndoorPoint,target:IndoorPoint,largeSearch:boolean){
  if(indoorLegSafe(place,start,target))return compact([start,target])
  // Try a narrow band first before visiting an entire hall's floor.
  const local=search(place,start,target,4.6,10000)
  if(local.length||!largeSearch)return local
  return search(place,start,target,Infinity,45000)
}
type Projection={p:IndoorPoint;i:number;t:number;d:number}
function project(place:InteriorSpec,p:IndoorPoint,points:IndoorPoint[]):Projection[]{
  const candidates:Projection[]=[]
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz
    if(den<1e-8)continue
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/den))
    const q=point(a.x+dx*t,a.z+dz*t)
    candidates.push({p:q,i,t,d:distance(p,q)})
  }
  return candidates.sort((a,b)=>a.d-b.d).filter(q=>q.d<18&&indoorLegSafe(place,p,q.p)).slice(0,4)
}
function centerRoute(place:InteriorSpec,start:IndoorPoint,target:IndoorPoint){
  const points=place.centerline?.map(([x,northY])=>point(x,-northY))??[]
  if(points.length<2)return []
  const from=project(place,start,points),to=project(place,target,points)
  for(const a of from)for(const b of to){
    const forward=a.i+a.t<=b.i+b.t
    const middle:IndoorPoint[]=[]
    if(forward){for(let i=a.i+1;i<=b.i;i++)middle.push(points[i])}
    else{for(let i=a.i;i>b.i;i--)middle.push(points[i])}
    const desired=compact([start,a.p,...middle,b.p,target])
    const result:IndoorPoint[]=[start]
    let valid=true
    for(let i=1;i<desired.length;i++){
      const p=result[result.length-1],q=desired[i]
      if(!indoorWalkable(place,q.x,q.z)){valid=false;break}
      if(indoorLegSafe(place,p,q))result.push(q)
      else {
        // A short local detour is allowed at sharp corners, but don't cut
        // across another part of the corridor or pretend to walk through walls.
        if(distance(p,q)>45){valid=false;break}
        const detour=roomRoute(place,p,q,false)
        if(!detour.length){valid=false;break}
        result.push(...detour.slice(1))
      }
    }
    if(valid)return compact(result)
  }
  return []
}
/** Return waypoints including the exact current position and exact destination.
 * An empty route explicitly indicates no safe path (or invalid endpoint).
 * Every emitted leg has been checked at <=0.3 m using indoorWalkable.
 */
export function indoorRoute(place:InteriorSpec,start:IndoorPoint,target:IndoorPoint):IndoorPoint[]{
  if(!indoorWalkable(place,start.x,start.z)||!indoorWalkable(place,target.x,target.z))return []
  if(near(start,target))return [point(start.x,start.z)]
  if(place.centerline&&place.centerline.length>=2){
    const line=centerRoute(place,start,target)
    if(line.length)return line
    // Never run a map-wide rectangular A* across a 689 m narrow corridor.
    // Short local moves near a corner or vestibule can still be safe.
    return distance(start,target)<40?roomRoute(place,start,target,false):[]
  }
  return roomRoute(place,start,target,true)
}

