import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import pitti from '../content/pitti-palace.json'
import {pittiTerrainGeometry,pittiSurfaceOverlay,groundHeight} from './Terrain'
import {originalTexture} from './RoadSurface'
type Res=T.BufferGeometry|T.Material|T.Texture
const f=pitti.front
const uv=(u:number,v:number)=>[f.a[0]+u*f.tangent[0]+v*f.outward[0],-(f.a[1]+u*f.tangent[1]+v*f.outward[1])]
// Manually interpreted from the 2023 0.5m orthophoto, not image projection:
// two gently rounded sand-coloured washed-aggregate areas, central throughway,
// and the grey flagstone perimeter/ramps. Boundaries are approximate.
const fields=[
 [[18,54],[79,54],[79,22],[54,23],[43,26],[33,29],[26,32],[21,37],[18,43],[17,49]],
 [[89,54],[154,54],[156,47],[155,41],[151,34],[145,28],[136,23],[123,20],[106,20],[89,22]]
]
const mat=(color:string,map?:T.Texture)=>new T.MeshLambertMaterial({color,map:map??null,side:T.DoubleSide})
export function addPittiForecourt(parent:T.Group,resources:Res[]){
 const group=new T.Group();group.name='Piazza Pitti – measured terraced plaza and original surface classification'
 const slabs=originalTexture('slab'),stone=originalTexture('sett'),aggregate=originalTexture('gravel')
 resources.push(slabs,stone,aggregate)
 const paving=mat('#aeb0ab',slabs),retaining=mat('#8f7d60',stone),outside=mat('#bfbab0')
 const g=pittiTerrainGeometry();const ground=new T.Mesh(g,[paving,retaining,outside]);ground.name='Continuous high-resolution plaza DTM with stone-faced terraces'
 for(const m of [paving,retaining,outside])m.userData.weatherSurface='ground'
 group.add(ground);resources.push(g,paving,retaining,outside)
 const concrete=mat('#b7a38c',aggregate);concrete.userData.weatherSurface='ground'
 concrete.polygonOffset=true;concrete.polygonOffsetFactor=-1;concrete.polygonOffsetUnits=-2;resources.push(concrete)
 const curb=mat('#aaa69e'),post=mat('#92836d'),iron=mat('#514c44'),glass=mat('#d8c49a');glass.emissive.set('#e7bb78');glass.emissiveIntensity=.11
 const batches=new Map<T.Material,T.BufferGeometry[]>()
 function push(m:T.Material,g:T.BufferGeometry){if(g.index){const q=g.toNonIndexed();g.dispose();g=q}let a=batches.get(m);if(!a){a=[];batches.set(m,a)}a.push(g)}
 function cylinder(m:T.Material,x:number,y:number,z:number,r1:number,r2:number,h:number,segments=10){const g=new T.CylinderGeometry(r1,r2,h,segments);g.translate(x,y,z);push(m,g)}
 function box(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);push(m,g)}
 function beam(m:T.Material,from:T.Vector3,to:T.Vector3,w:number,h:number){const d=new T.Vector3().subVectors(to,from),g=new T.BoxGeometry(w,h,d.length()+.01);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),d.normalize()));g.translate((from.x+to.x)/2,(from.y+to.y)/2,(from.z+to.z)/2);push(m,g)}
 function curbPoint(x:number,z:number){return new T.Vector3(x,groundHeight(x,z)+.13,z)}
 for(const field of fields){
  const polygon=field.map(([u,v])=>uv(u,v)),overlay=pittiSurfaceOverlay(polygon)
  const mesh=new T.Mesh(overlay,concrete);mesh.name='Sand-pink washed aggregate field';group.add(mesh);resources.push(overlay)
  for(let i=0;i<field.length;i++){
   const a=field[i],b=field[(i+1)%field.length]
   // The central stone crossing remains flush and unobstructed.
   if((a[0]===79&&b[0]===79)||(a[0]===89&&b[0]===89))continue
   const [ax,az]=uv(a[0],a[1]),[bx,bz]=uv(b[0],b[1]);const count=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/1.4))
   for(let j=0;j<count;j++){const k=j/count,l=(j+1)/count;beam(curb,curbPoint(ax+(bx-ax)*k,az+(bz-az)*k),curbPoint(ax+(bx-ax)*l,az+(bz-az)*l),.24,.13)}
  }
 }
 // Historic-looking short stone bollards along the lateral terrace edge,
 // not across the broad central approaches, and two traditional lamp clusters.
 // Positions are representative (orthophoto/photo interpretation, not surveyed hardware).
 function bollard(u:number,v:number){
  const [x,z]=uv(u,v),y=groundHeight(x,z)+.08
  cylinder(post,x,y+.075,z,.25,.29,.15,10);cylinder(post,x,y+.43,z,.17,.20,.60,10)
  cylinder(curb,x,y+.76,z,.23,.19,.11,10);cylinder(curb,x,y+.84,z,.20,.23,.06,10)
 }
 for(const [u,v] of [[8,32],[8,36],[8.5,40],[10,44],[12.2,48],[15,51],[161,31],[162,35],[163,39],[163,43],[162,47],[160,50]])bollard(u,v)
 function lamp(u:number,v:number){
  const [x,z]=uv(u,v),y=groundHeight(x,z)+.06
  box(post,x,y+.13,z,.48,.26,.48);cylinder(post,x,y+.47,z,.18,.24,.45,10)
  cylinder(iron,x,y+1.78,z,.075,.115,2.35,10);cylinder(iron,x,y+2.97,z,.14,.085,.20,10)
  for(const off of [-.51,0,.51]){
   const h=off===0?3.70:3.48,xx=x+off*f.tangent[0],zz=z-off*f.tangent[1]
   if(off!==0)beam(iron,new T.Vector3(x,y+2.87,z),new T.Vector3(xx,y+h-.39,zz),.07,.07)
   cylinder(glass,xx,y+h-.13,zz,.16,.115,.44,6);cylinder(iron,xx,y+h+.13,zz,.09,.21,.13,6)
   cylinder(iron,xx,y+h-.38,zz,.13,.07,.105,6);cylinder(iron,xx,y+h+.24,zz,.025,.07,.12,8)
  }
 }
 lamp(9,41);lamp(163,41)
 for(const [m,parts]of batches){const geo=mergeGeometries(parts);parts.forEach(x=>x.dispose());if(geo){group.add(new T.Mesh(geo,m));resources.push(geo,m)}}
 group.userData={source:'Regione Toscana 2023 orthophoto (classification only); Comune Firenze 2023 DTM; municipal/Uffizi references',surfaces:fields,decorations:'representative no collisions, clear central passage'}
 parent.add(group)
}