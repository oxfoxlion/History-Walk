import {createServer} from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'})
try{
 const [{riverParapets,pointInWater,streetNameAt},{planRiverLampSites,groundLampSupported}]=await Promise.all([vite.ssrLoadModule('/src/game/Landscape.ts'),vite.ssrLoadModule('/src/game/RiverLampSites.ts')])
 const original=[];for(const p of riverParapets)if(!original.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<46))original.push(p)
 const sites=planRiverLampSites(riverParapets)
 const ground=sites.filter(s=>s.mount==='ground'),mounted=sites.filter(s=>s.mount==='parapet'),mapped=sites.filter(s=>s.source.startsWith('osm:'))
 assert(mapped.length===7)
 for(const s of ground)assert(groundLampSupported(s.x,s.z,riverParapets),'unsupported ground lamp '+JSON.stringify(s))
 for(const s of mounted){
  const p=s.bank,dx=s.x-p.x,dz=s.z-p.z
  assert(Math.abs(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))<1e-6)
  assert(Math.abs(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw))+.18<=p.length/2+1e-6)
  assert(Math.abs(s.baseY-(p.baluster?1.095:1.07))<1e-6)
  assert(!p.baluster)
 }
 const grouped={};for(const s of sites){(grouped[s.street]??={parapet:0,ground:0})[s.mount]++}
 // A dry viewing side, 3m away and aimed toward the complete lamp.
 function pose(s){let nx=Math.sin(s.yaw),nz=Math.cos(s.yaw);if(pointInWater(s.x+nx*2,s.z+nz*2)){nx=-nx;nz=-nz}
   const x=s.x+nx*3.4,z=s.z+nz*3.4
   return {x,z,yaw:Math.atan2(x-s.x,z-s.z),pitch:.13,zoom:1}
 }
 const matched=s=>original.some(o=>Math.hypot(o.x-s.bank.x,o.z-s.bank.z)<.002);const cap=mounted.find(s=>matched(s)&&/Generale Diaz|Delle Grazie|Acciaioli/i.test(s.street))??mounted[0]
 const stand=ground.find(s=>matched(s)&&/Anna Maria Luisa/i.test(s.street))??ground.find(s=>matched(s)&&Math.abs(s.x)<350)??ground[0]
 const report={oldCount:original.length,newCount:sites.length,mappedCount:mapped.length,groundCount:ground.length,parapetCount:mounted.length,grouped,examples:{cap:{...cap,pose:pose(cap)},ground:{...stand,pose:pose(stand)}},original,sites}
 fs.writeFileSync('assets/qa-river-lamps-layout.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,original:undefined,sites:undefined}))
}finally{await vite.close()}

