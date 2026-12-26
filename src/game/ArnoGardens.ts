import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import data from '../content/arno-gardens.json'

type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
// Open garden patches are not solid blocks. Model the estimated physical
// street-side boundaries and trunk obstructions only.
export const arnoGardenWalls=data.gardens.flatMap(g=>g.wallSegments.map(s=>{
 const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1]
 return {...s,x:(s.a[0]+s.b[0])/2,z:-(s.a[1]+s.b[1])/2,length:Math.hypot(dx,dy),yaw:Math.atan2(dy,dx)}
}))
export const arnoGardenTrees=data.gardens.flatMap(g=>g.trees.map(t=>({...t,z:-t.northY,trunkRadius:Math.max(.25,t.radius*.067)})))
function distanceToSegment(x:number,y:number,a:number[],b:number[]){
 const dx=b[0]-a[0],dy=b[1]-a[1],q=THREE.MathUtils.clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(1e-9,dx*dx+dy*dy),0,1)
 return Math.hypot(x-a[0]-q*dx,y-a[1]-q*dy)
}
export function nearArnoGardenBarrier(x:number,z:number,margin:number){
 return arnoGardenWalls.some(w=>distanceToSegment(x,-z,w.a,w.b)<w.width/2+margin)||
 arnoGardenTrees.some(t=>Math.hypot(x-t.x,z-t.z)<t.trunkRadius+margin)
}
export function addArnoGardens(group:THREE.Group,resources:Resource[]){
 const colors={wall:'#a99b7b',cap:'#c6b99a',bark:'#66543b',leaf0:'#536b43',leaf1:'#647c46',leaf2:'#758851'}
 type Key=keyof typeof colors
 const batch:Record<Key,THREE.BufferGeometry[]>={wall:[],cap:[],bark:[],leaf0:[],leaf1:[],leaf2:[]}
 const box=(m:Key,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number)=>{
  const g=new THREE.BoxGeometry(w,h,d);g.rotateY(yaw).translate(x,y,z);batch[m].push(g)
 }
 for(const w of arnoGardenWalls){
  box('wall',w.x,w.height/2,w.z,w.length,w.height,w.width,w.yaw)
  box('cap',w.x,w.height+.06,w.z,w.length,.12,w.width+.12,w.yaw)
  const n=Math.ceil(w.length/5)
  for(let i=0;i<=n;i++){
   const a=i/n-.5,x=w.x+Math.cos(w.yaw)*w.length*a,z=w.z-Math.sin(w.yaw)*w.length*a
   box('wall',x,w.height/2,z,.56,w.height+.14,w.width+.12,w.yaw)
   box('cap',x,w.height+.15,z,.64,.12,w.width+.18,w.yaw)
  }
 }
 for(let i=0;i<arnoGardenTrees.length;i++){
  const t=arnoGardenTrees[i],th=t.height*.49
  const trunk=new THREE.CylinderGeometry(t.trunkRadius*.52,t.trunkRadius,th,9);trunk.translate(t.x,th/2,t.z);batch.bark.push(trunk)
  const leaves:Key[]=['leaf0','leaf1','leaf2']
  for(let k=0;k<9;k++){
   const a=(k*2.399+i*.51),rad=k===8?0:t.radius*.52,xx=t.x+Math.cos(a)*rad,zz=t.z+Math.sin(a)*rad
   const shape=new THREE.IcosahedronGeometry(1,2)
   shape.scale(t.radius*(k===8?.55:.52),t.height*(k===8?.21:.16),t.radius*(k===8?.55:.50))
   shape.translate(xx,t.height*(k===8?.80:.66+(k%3)*.05),zz)
   batch[leaves[(k+i)%3]].push(shape)
  }
 }
 for(const key of Object.keys(batch) as Key[]){
  if(!batch[key].length)continue
  const merged=mergeGeometries(batch[key]);batch[key].forEach(g=>g.dispose())
  if(!merged)continue
  const mat=new THREE.MeshLambertMaterial({color:colors[key]});const mesh=new THREE.Mesh(merged,mat);mesh.name='Arno garden '+key;group.add(mesh);resources.push(merged,mat)
 }
}
