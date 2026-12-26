import city from '../content/florence.json'
import mapped from '../content/arno-mapped-lamps.json'
import {pointInWater,isDryLand} from './Landscape'
import {groundHeight} from './Terrain'

export type BankParapet={x:number;z:number;yaw:number;length:number;baluster:boolean;street:string}
export type RiverLampSite={x:number;z:number;yaw:number;baseY:number;mount:'parapet'|'ground';street:string;source:string;bank:BankParapet}
const radius=.18
const onRecordedCap=(street:string)=>/Acciaioli|Acciaiuoli|Generale Diaz|Delle Grazie|Torrigiani|Guicciardini|Amerigo Vespucci/i.test(street)
const capTop=(p:BankParapet)=>p.baluster?1.095:1.07
function closest(x:number,z:number,p:BankParapet){
 const ux=Math.cos(p.yaw),uz=-Math.sin(p.yaw),dx=x-p.x,dz=z-p.z
 const t=Math.max(-p.length/2,Math.min(p.length/2,dx*ux+dz*uz))
 const qx=p.x+t*ux,qz=p.z+t*uz
 return {x:qx,z:qz,d:Math.hypot(x-qx,z-qz),t}
}
function nearest(x:number,z:number,bank:readonly BankParapet[]){
 let best:({p:BankParapet}&ReturnType<typeof closest>)|undefined
 for(const p of bank){
   if(best&&Math.hypot(x-p.x,z-p.z)>best.d+p.length/2)continue
   const q=closest(x,z,p);if(!best||q.d<best.d)best={p,...q}
 }
 return best
}
function ringInside(x:number,y:number,r:number[][]){
 let c=false
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[i],b=r[j]
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c
 }
 return c
}
function buildingClear(x:number,z:number,pad=1.15){
 const y=-z
 for(const b of city.buildings)for(const rings of b.polygons){
  const r=rings[0];if(!r?.length)continue
  if(!r.some(p=>Math.abs(x-p[0])<55&&Math.abs(y-p[1])<55))continue
  if(ringInside(x,y,r)&&!rings.slice(1).some(h=>ringInside(x,y,h)))return false
  for(const ring of rings)for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/Math.max(1e-9,dx*dx+dy*dy)))
   if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<pad)return false
  }
 }
 return true
}
export function groundLampSupported(x:number,z:number,bank:readonly BankParapet[]){
 if(!isDryLand(x,z)||pointInWater(x,z)||!buildingClear(x,z))return false
 for(let i=0;i<8;i++){const a=i*Math.PI/4;if(pointInWater(x+Math.cos(a)*radius,z+Math.sin(a)*radius))return false}
 // The widest coping is .54m; also reserve the lamp's .18m base radius.
 return (nearest(x,z,bank)?.d??0)>=.49
}
export function planRiverLampSites(bank:readonly BankParapet[]):RiverLampSite[]{
 const result:RiverLampSite[]=[]
 const mounted=(p:BankParapet,x:number,z:number,source:string)=>{
   const q=closest(x,z,p)
   // Keep the entire mounting plate on one continuous coping segment.
   if(p.length<.42)return false
   const t=Math.max(-p.length/2+.20,Math.min(p.length/2-.20,q.t))
   result.push({x:p.x+t*Math.cos(p.yaw),z:p.z-t*Math.sin(p.yaw),yaw:p.yaw,baseY:capTop(p),mount:'parapet',street:p.street,source,bank:p});return true
 }
 const ground=(p:BankParapet,x:number,z:number,source:string)=>{
   // Try the actual mapped pole first when both footprint and dry bank fit.
   if(groundLampSupported(x,z,bank)){
    result.push({x,z,yaw:p.yaw,baseY:groundHeight(x,z)+.02,mount:'ground',street:p.street,source,bank:p});return true
   }
   return false
 }
 const beside=(p:BankParapet,source:string)=>{
   let nx=Math.sin(p.yaw),nz=Math.cos(p.yaw)
   if(pointInWater(p.x+nx,p.z+nz)){nx=-nx;nz=-nz}
   // Shore-side furnishing strip, not the carriageway/central walkway.
   for(const d of [.53,.60,.68,.80])if(ground(p,p.x+nx*d,p.z+nz*d,source))return true
   return false
 }
 // Measured OSM position takes precedence. Because the tag does not encode
 // a support height, preserve the surveyed XY when the modeled ground fits;
 // the documented Vespucci wall-top style uses a nearby coping when required.
 for(const m of mapped.sites){
   const q=nearest(m.x,m.z,bank);if(!q||q.d>3)continue
   const source='osm:'+m.id
   if(q.d<.49&&onRecordedCap(q.p.street)&&!q.p.baluster&&mounted(q.p,m.x,m.z,source))continue
   if(!ground(q.p,m.x,m.z,source))beside(q.p,source)
 }
 // Retain representative general coverage, not a fictitious exact inventory.
 for(const p of bank){
   if(result.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<(q.source.startsWith('osm:')?23:46)))continue
   if(onRecordedCap(p.street)&&!p.baluster){if(mounted(p,p.x,p.z,'documented street style'))continue}
   beside(p,'representative dry-side street lamp')
 }
 return result
}
export const riverLampBaseRadius=radius
