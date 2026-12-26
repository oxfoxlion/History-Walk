export type ClickPoint={x:number;z:number}
export type ClickPassable=(x:number,z:number)=>boolean
const distance=(a:ClickPoint,b:ClickPoint)=>Math.hypot(a.x-b.x,a.z-b.z)
const MAX_CLICK_DISTANCE=250
const SAMPLE_DISTANCE=.42
const SEARCH_LIMIT=14000

/** Validate entire straight segment against actual walkability; never use diagonal
 * corner shortcuts or a line through a wall. Origin may be at a collision margin. */
export function clickWalkLeg(a:ClickPoint,b:ClickPoint,canWalk:ClickPassable,skipOrigin=false){
  const n=Math.max(1,Math.ceil(distance(a,b)/SAMPLE_DISTANCE))
  for(let i=skipOrigin?1:0;i<=n;i++){
    const t=i/n;if(!canWalk(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false
  }
  return true
}
export function validateClickWalk(start:ClickPoint,route:ClickPoint[],canWalk:ClickPassable){
  if(!route.length)return false
  for(let i=0;i<route.length;i++)if(!clickWalkLeg(i?route[i-1]:start,route[i],canWalk,!i))return false
  return true
}
type QueueEntry={id:number;key:number}
function push(q:QueueEntry[],e:QueueEntry){
  let i=q.length;q.push(e)
  while(i){const p=(i-1)>>1;if(q[p].key<=e.key)break;q[i]=q[p];i=p}
  q[i]=e
}
function pop(q:QueueEntry[]){
  const result=q[0],last=q.pop()!
  if(q.length){let i=0;while(i*2+1<q.length){let c=i*2+1;if(c+1<q.length&&q[c+1].key<q[c].key)c++;if(last.key<=q[c].key)break;q[i]=q[c];i=c};q[i]=last}
  return result
}
function gridRoute(start:ClickPoint,target:ClickPoint,canWalk:ClickPassable,step:number,pad:number):ClickPoint[]{
  // Align lattice to the actual start point; avoids snapping the character.
  const minI=Math.floor(Math.min(0,target.x-start.x)/step)-Math.ceil(pad/step)
  const minJ=Math.floor(Math.min(0,target.z-start.z)/step)-Math.ceil(pad/step)
  const maxI=Math.ceil(Math.max(0,target.x-start.x)/step)+Math.ceil(pad/step)
  const maxJ=Math.ceil(Math.max(0,target.z-start.z)/step)+Math.ceil(pad/step)
  const w=maxI-minI+1,h=maxJ-minJ+1,count=w*h
  const index=(i:number,j:number)=>(j-minJ)*w+i-minI
  const coords=(id:number)=>({x:start.x+(id%w+minI)*step,z:start.z+(Math.floor(id/w)+minJ)*step})
  const origin=index(0,0),q:QueueEntry[]=[]
  const cost=new Float64Array(count).fill(Infinity),parent=new Int32Array(count).fill(-1),walkable=new Uint8Array(count),visited=new Uint8Array(count)
  cost[origin]=0;push(q,{id:origin,key:distance(start,target)})
  let expanded=0,found=-1
  const directions=[[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]
  while(q.length&&expanded<SEARCH_LIMIT){
    const {id}=pop(q);if(visited[id])continue;visited[id]=1;expanded++
    const p=coords(id)
    if(distance(p,target)<=2.8*step&&clickWalkLeg(p,target,canWalk,id===origin)){found=id;break}
    const i=id%w+minI,j=Math.floor(id/w)+minJ
    for(const [di,dj] of directions){
      const ni=i+di,nj=j+dj;if(ni<minI||ni>maxI||nj<minJ||nj>maxJ)continue
      const next=index(ni,nj);if(visited[next])continue
      const c=cost[id]+step*Math.hypot(di,dj);if(c>=cost[next])continue
      const n=coords(next)
      if(!walkable[next])walkable[next]=canWalk(n.x,n.z)?1:2
      if(walkable[next]===2||!clickWalkLeg(p,n,canWalk,id===origin))continue
      cost[next]=c;parent[next]=id;push(q,{id:next,key:c+distance(n,target)})
    }
  }
  if(found<0)return []
  const raw:ClickPoint[]=[target]
  for(let id=found;id!==origin&&id>=0;id=parent[id])raw.push(coords(id))
  raw.reverse()
  // String-pull only when a full ray along the proposed shortcut is safe.
  const result:ClickPoint[]=[];let anchor=start
  for(let i=0;i<raw.length;){
    let last=i
    for(let j=Math.min(raw.length-1,i+35);j>i;j--)if(clickWalkLeg(anchor,raw[j],canWalk,!result.length)){last=j;break}
    result.push(raw[last]);anchor=raw[last];i=last+1
  }
  return result
}
/** A click must refer to a passable point, not a roof or obstacle nearest point.
 * Offer an optional validated network path for long city walks; if it cannot
 * be reached around dynamic obstacles, use bounded local A*. */
export function clickWalkRoute(start:ClickPoint,target:ClickPoint,canWalk:ClickPassable,network?:()=>ClickPoint[]):ClickPoint[]{
  if(![start.x,start.z,target.x,target.z].every(Number.isFinite)||distance(start,target)>MAX_CLICK_DISTANCE||!canWalk(target.x,target.z))return []
  if(clickWalkLeg(start,target,canWalk,true))return [target]
  const d=distance(start,target)
  if(network&&d>60){const candidate=network();if(candidate.length&&distance(candidate[candidate.length-1],target)<.15&&validateClickWalk(start,candidate,canWalk))return candidate}
  let route=gridRoute(start,target,canWalk,d<=80?1.2:1.8,d<=80?24:36)
  if(!route.length&&d<=100)route=gridRoute(start,target,canWalk,.85,34)
  if(route.length&&validateClickWalk(start,route,canWalk))return route
  if(network&&d<=60){const candidate=network();if(candidate.length&&distance(candidate[candidate.length-1],target)<.15&&validateClickWalk(start,candidate,canWalk))return candidate}
  return []
}
