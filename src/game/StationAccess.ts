import d from '../content/smn-terminal.json'
type P=number[]
type Ring=number[][]
const [ox,oy]=d.originXY,[ux,uy]=d.axisU,[vx,vy]=d.axisV
export const stationTerminal=d
export const stationId='osmStation3324492'
export const stationModel='florence-smn-terminal.glb'
export const stationPlatformY=.62
export function stationUV(x:number,z:number){const dx=x-ox,dy=-z-oy;return [dx*ux+dy*uy,dx*vx+dy*vy]}
export function stationXZ(u:number,v:number){return {x:ox+u*ux+v*vx,z:-(oy+u*uy+v*vy)}}
function inRing(u:number,v:number,r:P[]){let ok=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])ok=!ok}return ok}
function contains(u:number,v:number,r:Ring[]){return inRing(u,v,r[0])&&!r.slice(1).some(p=>inRing(u,v,p))}
function segmentDistance(u:number,v:number,a:P,b:P){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dy)/Math.max(1e-9,dx*dx+dy*dy)));return Math.hypot(u-a[0]-t*dx,v-a[1]-t*dy)}
function ringDist(u:number,v:number,r:P[]){let best=Infinity;for(let i=0;i<r.length;i++)best=Math.min(best,segmentDistance(u,v,r[i],r[(i+1)%r.length]));return best}
const bounds=(r:Ring[])=>{const p=r[0];return[Math.min(...p.map(x=>x[0])),Math.min(...p.map(x=>x[1])),Math.max(...p.map(x=>x[0])),Math.max(...p.map(x=>x[1]))]}
const publicSlabs=[...d.heads,...d.platforms.flatMap(p=>p.polygons),...d.links].map(r=>({r,b:bounds(r)}))
const foot=[...d.stationFootprint].map(r=>({r,b:bounds(r)}))
function insideSet(u:number,v:number,set:typeof publicSlabs){return set.some(({r,b})=>u>=b[0]-.001&&u<=b[2]+.001&&v>=b[1]-.001&&v<=b[3]+.001&&contains(u,v,r))}
function stationNear(x:number,z:number){return x>-1000&&x<-480&&z<-560&&z>-1270}
export function stationInsideBuilding(x:number,z:number){if(!stationNear(x,z))return false;const [u,v]=stationUV(x,z);return insideSet(u,v,foot)}
export function stationFloorHeight(x:number,z:number):number|null{
 if(!stationNear(x,z))return null
 const [u,v]=stationUV(x,z)
 if(insideSet(u,v,foot)){
  // Smooth public entrance approach; RFI documents level/ramped access.
  const q=Math.max(0,Math.min(1,(v+70)/34));return stationPlatformY*q*q*(3-2*q)
 }
 return insideSet(u,v,publicSlabs)?stationPlatformY:null
}
const mainRails=d.rails.filter(r=>r.terminal).map(r=>({p:r.points,b:[Math.min(...r.points.map(p=>p[0])),Math.min(...r.points.map(p=>p[1])),Math.max(...r.points.map(p=>p[0])),Math.max(...r.points.map(p=>p[1]))]}))
const approachRails=d.rails.filter(r=>!r.terminal).map(r=>({p:r.points,b:[Math.min(...r.points.map(p=>p[0])),Math.min(...r.points.map(p=>p[1])),Math.max(...r.points.map(p=>p[0])),Math.max(...r.points.map(p=>p[1]))]}))
export function stationRailRestricted(x:number,z:number,margin=.65){
 if(!stationNear(x,z))return false
 const [u,v]=stationUV(x,z)
 if(v<10.3||v>590||u<-52.5||u>96)return false
 if(insideSet(u,v,foot))return false
 // All active track-space is forbidden; walk only within mapped/interpreted
 // raised slabs and the mapped peripheral pedestrian connector.
 if(!insideSet(u,v,publicSlabs))return true
 // Keep the player's capsule away from the rail side, not just its centre.
 for(const r of v<345?mainRails:[...mainRails,...approachRails]){
  const pad=1.55+margin,b=r.b
  if(u<b[0]-pad||u>b[2]+pad||v<b[1]-pad||v>b[3]+pad)continue
  for(let i=0;i<r.p.length-1;i++)if(segmentDistance(u,v,r.p[i],r.p[i+1])<pad)return true
 }
 return false
}
const toNorthRings=(r:Ring[])=>r.map(p=>p.map(([u,v])=>{const q=stationXZ(u,v);return[q.x,-q.z]}))
const hallObstacles:Ring[][]=[]
function obstacle(u:number,v:number,w:number,l:number){hallObstacles.push([[[u-w/2,v-l/2],[u+w/2,v-l/2],[u+w/2,v+l/2],[u-w/2,v+l/2]]])}
for(const u of [13.2,44.9])for(const v of [-63,-53,-43,-32])obstacle(u,v,.75,.75)
for(const u of [16,42])for(const v of [-52,-47,-42])obstacle(u,v,1.8,1.1)
for(const u of [10.7,23,35,47.7])obstacle(u,-29,.8,.7)
export const stationWallCollisionPolygons=[...d.wallSegments,...hallObstacles].map(toNorthRings)
export const stationTrainCollisionPolygons=d.trains.flatMap(t=>t.collision).map(toNorthRings)
export const stationEntrance=stationXZ(...d.entrance.uv as [number,number])
export const stationPublicGeometry={platforms:publicSlabs.length,tracks:d.rails.filter(r=>r.terminal).length}