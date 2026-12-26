import * as THREE from 'three'
import barrier from '../content/florence-garden-barriers.json'
import {groundHeight} from './Terrain'

/** Confirmed mapped southern walls/fences plus documented Cavaliere terrace parapet.
 * Heights/profiles approximate; the exact masonry survey is not available. */
type Segment={x:number;z:number;y:number;length:number;yaw:number;height:number;width:number;style:string;source:string}
export const gardenBarrierSegments:Segment[]=[]
for(const line of barrier.lines){
 for(let i=1;i<line.points.length;i++){
  const [ax,az]=line.points[i-1],[bx,bz]=line.points[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
  const count=Math.max(1,Math.ceil(len/1.7)),yaw=Math.atan2(-dz,dx)
  for(let j=0;j<count;j++){
   const t=(j+.5)/count,x=ax+dx*t,z=az+dz*t
   // Use the measured local terrain at each ~1.7m section; below-ground stone
   // foundations ensure a solid silhouette even across abrupt DTM changes.
   gardenBarrierSegments.push({x,z,y:groundHeight(x,z),length:len/count,yaw,height:line.height,width:line.width,style:line.style,source:line.source})
  }
 }
}
export function nearGardenBarrier(x:number,z:number,margin=.65):boolean{
 for(const s of gardenBarrierSegments){
  const dx=x-s.x,dz=z-s.z
  if(Math.abs(dx)>s.length/2+margin+1||Math.abs(dz)>s.length/2+margin+1)continue
  const a=dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw),b=dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw)
  if(Math.abs(a)<=s.length/2+margin&&Math.abs(b)<=s.width/2+margin)return true
 }
 return false
}
type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
export function addGardenBarriers(parent:THREE.Group,resources:Resource[]){
 const group=new THREE.Group();group.name='Boboli historic garden boundary and Cavaliere terrace parapet';parent.add(group)
 const stone: number[][]=[],cap:number[][]=[],iron:number[][]=[]
 for(const s of gardenBarrierSegments){
  const {x,z,y,yaw,width,length,height,style}=s
  const put=(list:number[][],cx:number,cy:number,cz:number,l:number,h:number,w:number)=>list.push([cx,cy,cz,l,h,w,yaw])
  if(style==='fence'){
   // Open wrought metal silhouette, not a solid opaque wall.
   for(const k of [.14,height-.12])put(iron,x,y+k,z,length+.035,.045,.048)
   const n=Math.max(2,Math.ceil(length/.22))
   for(let i=0;i<n;i++){
    const d=((i+.5)/n-.5)*length
    put(iron,x+d*Math.cos(yaw),y+height/2,z-d*Math.sin(yaw),i===0?.045:.025,height,.035)
   }
  }else{
   // Stone cap and weathered masonry base; below-grade extension stays solid.
   const foundation=style==='parapet'?.5:.7
   put(stone,x,y+(height-foundation)/2-.06,z,length+.035,height+foundation-.12,width)
   put(cap,x,y+height-.065,z,length+.045,.13,width+.1)
  }
 }
 const dummy=new THREE.Object3D(),color=new THREE.Color()
 const make=(rows:number[][],name:string,base:string,variation:number)=>{
  if(!rows.length)return
  const g=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshLambertMaterial({color:'#ffffff'}),m=new THREE.InstancedMesh(g,mat,rows.length)
  m.name=name
  for(let i=0;i<rows.length;i++){
   const [x,y,z,l,h,w,yaw]=rows[i]
   dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(l,h,w);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
   color.set(base).multiplyScalar(1+variation*Math.sin(i*12.9898));m.setColorAt(i,color)
  }
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);resources.push(g,mat)
 }
 make(stone,'Documented stone retaining/boundary wall','#a69b82',.055)
 make(cap,'Stone parapet cap','#c6b99c',.035)
 make(iron,'Mapped southern perimeter iron fence','#46483b',.025)
 return group
}
