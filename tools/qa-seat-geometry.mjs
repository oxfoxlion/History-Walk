import {build} from 'esbuild'
import {mkdtemp,unlink,rmdir,readFile,readdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
const tmp=await mkdtemp(join(process.cwd(),'tools/.seat-audit-'))
const f=join(tmp,'audit.mjs')
try{
 const src=`
import {outdoorSeating,indoorSeating,nearestUsableSeat,seatOccupied,walkableSegment} from './src/game/Seats'
import {isWalkable} from './src/game/World'
import {interiorById,indoorWalkable} from './src/game/Interiors'
import {indoorRoute} from './src/game/IndoorRoute'
import {outdoorPeople,interiorPeople} from './src/game/CityPeople'
import life from './src/content/florence-city-life.json'
const benches=[]
for(const stop of life.tram.stops){let nearest=Infinity,angle=0;for(const [a,b] of life.tram.routeSegments){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(l<.01)continue;const t=Math.max(0,Math.min(1,((stop.x-a[0])*dx+(stop.y-a[1])*dy)/l)),dd=Math.hypot(stop.x-a[0]-t*dx,stop.y-a[1]-t*dy);if(dd<nearest){nearest=dd;angle=Math.atan2(dy,dx)}}if(nearest<=12)benches.push({x:stop.x+3.2*Math.sin(angle),z:-stop.y+3.2*Math.cos(angle),yaw:angle,height:.675})}
const outdoors=outdoorSeating(benches),people=outdoorPeople(isWalkable)
function audit(name,seats,walk,people){
 let accessible=0,occupied=0,blocked=0,samples=[]
 for(const s of seats){
   const point=s.approaches.find(p=>walk(p.x,p.z))
   if(!point){blocked++;continue}
   if(seatOccupied(s,people)){occupied++;if(nearestUsableSeat(point,[s],walk,people))throw Error('occupied seat offered '+s.id)}
   else {const choice=nearestUsableSeat(point,[s],walk,people);if(!choice||choice.seat.id!==s.id)throw Error('approach rejected '+s.id);if(!walk(choice.stand.x,choice.stand.z))throw Error('unsafe stand');accessible++;if(samples.length<2)samples.push({id:s.id,seat:[s.x,s.z],stand:[choice.stand.x,choice.stand.z],yaw:s.yaw,height:s.height})}
 }
 console.log(JSON.stringify({name,total:seats.length,accessible,occupied,blocked,samples}))
 if(accessible===0)throw Error(name+' no accessible seats')
}
audit('tram',outdoors.filter(s=>s.id.startsWith('tram-')),isWalkable,people)
audit('cafe',outdoors.filter(s=>!s.id.startsWith('tram-')),isWalkable,people)
for(const id of ['market-upper','orsanmichele','duomo']){const p=interiorById(id);audit(id,indoorSeating(id),(x,z)=>indoorWalkable(p,x,z),interiorPeople(p))}
if(nearestUsableSeat({x:0,z:0},outdoors,isWalkable,people))throw Error('open ground offered seat')
if(walkableSegment({x:0,z:0},{x:2,z:0},(x,z)=>x<.9||x>1.1))throw Error('segment crossed obstruction')
const upper=interiorById('market-upper'),walkUpper=(x,z)=>indoorWalkable(upper,x,z),stand=indoorSeating('market-upper')[1].approaches.find(p=>walkUpper(p.x,p.z)),portal=upper.portals[0]
const route=indoorRoute(upper,stand,portal)
if(!route.length)throw Error('seat approach could not route to stairs')
console.log('seat-to-stairs route waypoints',route.length)
console.log('seat geometry/occupancy and safe approach PASS')
`
 await build({stdin:{contents:src,resolveDir:process.cwd(),sourcefile:'seat-audit.ts',loader:'ts'},outfile:f,bundle:true,platform:'node',format:'esm',packages:'external',define:{'import.meta.env.BASE_URL':'"/"'},plugins:[{name:'eager-interior-glob-for-node',setup(build){build.onLoad({filter:/Interiors\.ts$/},async({path})=>{
  const files=(await readdir(join(process.cwd(),'src/content'))).filter(f=>f.endsWith('-interior.json'))
  const imports=files.map((f,i)=>`import file${i} from '../content/${f}';`).join('\n')
  const object='{'+files.map((f,i)=>`'../content/${f}':file${i}`).join(',')+'}'
  const source=(await readFile(path,'utf8')).replace(/import\.meta\.glob<InteriorSpec>\([^\n]+\)/,object)
  return {contents:imports+'\n'+source,loader:'ts'}
})}}]})
 await import(pathToFileURL(f).href)
}finally{try{await unlink(f)}catch(e){if(e.code!=='ENOENT')throw e}await rmdir(tmp)}
