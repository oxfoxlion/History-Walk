import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import garden from '../content/florence-gardens.json'
import refined from '../content/florence-garden-refinement.json'
import { groundHeight, hillTerrainData } from './Terrain'
import {addGardenBarriers} from './GardenBarriers'
import botanicalEntrance from '../content/florence-botanical-entrance.json'

/** Real mapped public garden paths; original procedural planting, not an exact botanic inventory. */
type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
type Plant=[number,number,number,number,number?]
type Hedge=[number,number,number,number,number,number]
type Ring=number[][]
const dummy=new THREE.Object3D()
const ground=(x:number,north:number)=>groundHeight(x,-north)
const up=new THREE.Vector3(0,1,0),normal=new THREE.Vector3(),yawQ=new THREE.Quaternion()
function align(x:number,north:number,yaw:number,tilt=false){
  dummy.position.set(x,ground(x,north)+.032,-north)
  yawQ.setFromAxisAngle(up,yaw)
  if(!tilt){dummy.quaternion.copy(yawQ);return}
  const dx=(ground(x+.45,north)-ground(x-.45,north))/.9, dz=(ground(x,north-.45)-ground(x,north+.45))/.9
  normal.set(-THREE.MathUtils.clamp(dx,-.42,.42),1,-THREE.MathUtils.clamp(dz,-.42,.42)).normalize()
  dummy.quaternion.setFromUnitVectors(up,normal).multiply(yawQ)
}
type RefinedTree=number[]
function pointInRing(x:number,n:number,ring:number[][]){
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,ay]=ring[i],[bx,by]=ring[j];if((ay>n)!==(by>n)&&x<(bx-ax)*(n-ay)/(by-ay)+ax)inside=!inside}
  return inside
}
const refinedRings=Object.values(refined.regions).flat() as number[][][][]
function refinedArea(x:number,n:number){return refinedRings.some(r=>pointInRing(x,n,r[0])&&!r.slice(1).some(h=>pointInRing(x,n,h)))}
function painted(g:THREE.BufferGeometry,color:string){
  if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}
  const c=new THREE.Color(color),v=g.getAttribute('position'),a=new Float32Array(v.count*3)
  for(let i=0;i<v.count;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}
  g.setAttribute('color',new THREE.BufferAttribute(a,3))
  return g
}
function combined(parts:THREE.BufferGeometry[]){
  const g=mergeGeometries(parts)
  parts.forEach(p=>p.dispose())
  if(!g)throw new Error('Garden geometry merge failed')
  return g
}
function ball(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:string,detail=0){
  const g=new THREE.IcosahedronGeometry(1,detail);g.scale(rx,ry,rz);g.translate(x,y,z)
  return painted(g,color)
}
function branch(a:THREE.Vector3,b:THREE.Vector3,r0:number,r1:number,color:string){
  const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),6)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()))
  const p=a.clone().add(b).multiplyScalar(.5);g.translate(p.x,p.y,p.z)
  return painted(g,color)
}
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
function trunk(h:number,r=.17){
  return branch(V(0,0,0),V(.04,h,0),r*1.25,r,'#655b43')
}
function treeGeometry(kind:string){
  if(kind==='cypress'){
    const profile=[new THREE.Vector2(.04,0),new THREE.Vector2(.49,.55),new THREE.Vector2(.63,1.65),new THREE.Vector2(.61,3.13),new THREE.Vector2(.43,4.7),new THREE.Vector2(.15,6.1),new THREE.Vector2(.015,6.65)]
    const g=new THREE.LatheGeometry(profile,8);g.translate(0,.48,0)
    // The taper distinguishes Mediterranean cypress from generic cone-shaped trees.
    return combined([trunk(1.2,.13),painted(g,'#355632'),ball(.16,2.65,.05,.38,1.8,.42,'#41683b',0),ball(-.18,4.1,.0,.28,1.7,.29,'#2d4c31',0)])
  }
  if(kind==='pine'){
    return combined([trunk(4.7,.20),branch(V(.04,3.4,0),V(-.78,4.5,.1),.12,.065,'#756044'),branch(V(.04,3.4,0),V(.8,4.5,-.25),.12,.065,'#756044'),ball(0,5.0,0,2.2,.74,1.85,'#4b6640',1),ball(.6,5.32,-.45,1.32,.65,1.24,'#607a45'),ball(-.95,4.92,.42,1.2,.57,1.1,'#395b36')])
  }
  if(kind==='olive'){
    return combined([trunk(1.8,.23),branch(V(.0,1.0,0),V(-.65,2.35,.1),.15,.075,'#807763'),branch(V(.0,1.05,0),V(.7,2.35,.22),.13,.065,'#807763'),ball(-.65,2.82,.03,1.24,.88,1.1,'#748659',1),ball(.63,2.79,.23,1.23,.83,1.13,'#8e9e72',1),ball(.1,3.22,-.5,1.24,.88,1.2,'#647c51',0)])
  }
  if(kind==='citrus'){
    return combined([trunk(1.2,.10),ball(0,1.65,0,1.05,1.0,1.05,'#476d3d',1),ball(.55,1.63,-.1,.55,.62,.6,'#698f4d'),ball(-.7,1.65,.3,.13,.14,.13,'#e6bb46'),ball(.46,1.26,.7,.125,.13,.13,'#e6bb46'),ball(.12,1.95,-.85,.13,.14,.13,'#edcc59')])
  }
  return combined([trunk(2.7,.21),branch(V(.04,1.55,0),V(-.82,2.83,-.1),.13,.065,'#655e49'),branch(V(.04,1.6,0),V(.82,2.85,.2),.13,.065,'#655e49'),ball(0,3.55,0,1.85,1.42,1.75,'#41663c',1),ball(-.9,3.32,.35,1.13,.94,1.17,'#527745'),ball(.83,3.58,.55,1.12,1.05,1.06,'#5f8051'),ball(.15,4.55,-.45,1.20,.76,1.0,'#64834f')])
}
// Original foliage masses have irregular silhouettes and multiple tonal facets. Tall
// trees follow sampled canopy height; species-specific crown proportions stay distinct.
function leafMass(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:string,detail:number,seed:number){
  const g=new THREE.IcosahedronGeometry(1,detail)
  const pos=g.getAttribute('position'),base=new THREE.Color(color),rgb=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
    const vx=pos.getX(i),vy=pos.getY(i),vz=pos.getZ(i)
    const n=Math.sin(vx*37.1+vy*63.2+vz*97.6+seed*8.41)*43758.5453
    const rnd=n-Math.floor(n),k=.88+rnd*.24
    pos.setXYZ(i,x+vx*rx*k,y+vy*ry*k,z+vz*rz*k)
    const shade=.84+Math.max(0,vy)*.24+rnd*.12
    rgb[i*3]=base.r*shade;rgb[i*3+1]=base.g*shade;rgb[i*3+2]=base.b*shade
  }
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));g.computeVertexNormals();return g
}
function denseTree(kind:string,lod:number){
  const parts:THREE.BufferGeometry[]=[]
  const high=lod===0,med=lod===1
  const mass=(x:number,y:number,z:number,a:number,b:number,c:number,col:string,seed:number)=>parts.push(leafMass(x,y,z,a,b,c,col,high?1:0,seed))
  const limb=(x:number,y:number,z:number,X:number,Y:number,Z:number,r:number)=>parts.push(branch(V(x,y,z),V(X,Y,Z),r,r*.43,'#695b43'))
  if(kind==='cypress'){
    parts.push(trunk(1.6,.19))
    const n=high?7:med?4:2
    for(let i=0;i<n;i++){const t=i/(n-1),r=.95*(1-.60*t*t);mass(Math.sin(i*2.4)*r*.14,2+t*7.45,Math.cos(i*2.4)*r*.13,r,high?1.84:3.05,r,i%2?'#365e35':'#294c2e',i+21)}
    // pointed top
    mass(0,9.6,0,.34,1.25,.34,'#305732',35)
  }else if(kind==='pine'){
    parts.push(trunk(8.35,.29))
    for(let i=0;i<(high?8:med?4:2);i++){const a=i*2.399,r=high?2.8:2.5;limb(0,6.25,0,Math.cos(a)*r,8.5,Math.sin(a)*r,.15);mass(Math.cos(a)*r,8.75+(i%3)*.2,Math.sin(a)*r,2.2,1.05,1.85,i%2?'#4c6a37':'#3a582f',31+i)}
    mass(0,9.05,0,3.1,1.15,2.9,'#57733b',48)
  }else if(kind==='olive'){
    parts.push(trunk(2.15,.30))
    const n=high?6:med?4:2
    for(let i=0;i<n;i++){const a=i*2.399;const r=1.4;limb(0,1.12,0,Math.cos(a)*r,2.9,Math.sin(a)*r,.18);mass(Math.cos(a)*r,3.35+(i%3)*.22,Math.sin(a)*r,1.47,1.1,1.38,i%2?'#899c76':'#667f57',51+i)}
    mass(0,4.0,0,1.3,.85,1.2,'#758b62',59)
  }else if(kind==='cedar'){
    parts.push(trunk(12,.33))
    const n=high?12:med?6:3
    for(let i=0;i<n;i++){const t=i/n,a=i*2.399,r=3.5*(1-t*.78);limb(0,4.3+7.55*t,0,Math.cos(a)*r,4.45+7.55*t,Math.sin(a)*r,.17);mass(Math.cos(a)*r*.70,5.1+7.45*t,Math.sin(a)*r*.70,Math.max(.6,r*.83),1.12,Math.max(.5,r*.78),i%2?'#517341':'#395735',61+i)}
    mass(0,13.0,0,.85,1.0,.7,'#426839',78)
  }else if(kind==='palm'){
    parts.push(trunk(8.1,.22))
    const n=high?13:med?8:5
    for(let i=0;i<n;i++){const a=i*Math.PI*2/n,dx=Math.cos(a),dz=Math.sin(a),pts:number[]=[]
      const q=(r:number,y:number,w:number)=>[dx*r-dz*w,y,dz*r+dx*w]
      const v=[q(0,8.15,0),q(1.25,9.35,.31),q(2.45,9.04,.35),q(3.15,8.18,0),q(2.45,9.04,-.35),q(1.25,9.35,-.31),q(1.65,9.5,0)]
      for(let j=0;j<6;j++)for(const a of [v[j],v[(j+1)%6],v[6]])pts.push(...a)
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pts.length/3*2),2));g.computeVertexNormals();parts.push(painted(g,i%2?'#577b4e':'#78945b'))
    }
  }else {
    const yew=kind==='yew',dec=kind==='deciduous',H=yew?7.5:dec?9:8.6
    parts.push(trunk(H*.56,yew?.21:.34))
    const n=high?9:med?5:2
    for(let i=0;i<n;i++){const a=i*2.399,t=i/n,r=(yew?2.55:3.2)*(1-t*.14),Y=H*(.64+.08*(i%3));limb(0,H*.34,0,Math.cos(a)*r*.8,Y,Math.sin(a)*r*.8,.19);mass(Math.cos(a)*r*.75,Y,Math.sin(a)*r*.75,2.05,1.65,1.85,yew?(i%2?'#304e2c':'#416338'):dec?(i%2?'#5c7d3e':'#72984e'):(i%2?'#3f6234':'#597943'),83+i)}
    mass(0,H*.81,0,2.45,1.75,2.32,yew?'#355832':dec?'#6b8f4b':'#496e3b',95)
  }
  return combined(parts)
}
function denseShrub(kind:string,lod:number){
  const n=lod===0?7:lod===1?3:1,parts:THREE.BufferGeometry[]=[]
  if(!['laurel','boxwood','fern','herb'].includes(kind))return lod===0?flowerGeometry(kind):leafMass(0,.34,0,.50,.35,.49,kind.includes('Pink')?'#688352':'#5c7945',0,13)
  for(let i=0;i<n;i++){const a=i*2.399,r=i===0?0:.29;parts.push(leafMass(Math.cos(a)*r,.35+(i%3)*.10,Math.sin(a)*r,kind==='fern'?.37:.43,kind==='fern'?.23:.36,.39,kind==='boxwood'?'#4f723a':i%2?'#54783f':'#3d6138',lod===0?1:0,i+117))}
  return combined(parts)
}
function lodInstances(group:THREE.Group,name:string,rows:number[][],resources:Resource[],mat:THREE.Material,tree:boolean,make:(level:number)=>THREE.BufferGeometry){
  if(!rows.length)return
  const geometries=[make(0),make(1),...(tree?[make(2)]:[])]
  resources.push(...geometries)
  const chunks=new Map<string,number[][]>(),size=100
  for(const r of rows){const key=Math.floor(r[0]/size)+':'+Math.floor(r[1]/size),a=chunks.get(key)??[];a.push(r);chunks.set(key,a)}
  for(const [key,chunk] of chunks){
    const cx=chunk.reduce((n,r)=>n+r[0],0)/chunk.length,cn=chunk.reduce((n,r)=>n+r[1],0)/chunk.length,cy=ground(cx,cn)
    const obj=new THREE.LOD();obj.name=name+' '+key;obj.position.set(cx,cy,-cn)
    geometries.forEach((g,i)=>{
      const m=new THREE.InstancedMesh(g,mat,chunk.length);m.name=name+' LOD'+i
      for(let j=0;j<chunk.length;j++){const [x,n,s,a,ys]=chunk[j];dummy.position.set(x-cx,ground(x,n)-cy+.032,-n+cn);dummy.rotation.set(0,a,0);dummy.scale.set(s,tree?(ys??s):s,s);dummy.updateMatrix();m.setMatrixAt(j,dummy.matrix)}
      m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();obj.addLevel(m,i===0?0:i===1?(tree?105:52):300,.12)
    })
    if(!tree)obj.addLevel(new THREE.Object3D(),145,.15)
    group.add(obj)
  }
}
function addRefinedGround(group:THREE.Group,resources:Resource[]){
  const step=refined.gridStep,rows=new Map<string,number[]>()
  for(const row of refined.groundSamples){const [x,n]=row,key=Math.round((x-step*.5)/step)+':'+Math.round((n-step*.5)/step);rows.set(key,row)}
  const pts:number[]=[],rgb:number[]=[]
  for(const [key,a] of rows){const [i,j]=key.split(':').map(Number),b=rows.get((i+1)+':'+j),c=rows.get((i+1)+':'+(j+1)),d=rows.get(i+':'+(j+1));if(!b||!c||!d)continue
    const write=(q:number[],h:number)=>{const [x,n,r,g,bl]=q;pts.push(x,h+.042,-n);const col=new THREE.Color().setRGB(r/255,g/255,bl/255,THREE.SRGBColorSpace);rgb.push(col.r,col.g,col.b)}
    splitTerrainTriangle(a,b,c,write);splitTerrainTriangle(a,c,d,write)
  }
  if(!pts.length)return
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.computeVertexNormals()
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const mesh=new THREE.Mesh(g,mat);mesh.name='2023 garden vegetation class ground tones (original geometry)';group.add(mesh);resources.push(g,mat)
}
function blossom(x:number,y:number,z:number,r:number,color:string,center:string,petals=5){
  // Broad, lifted petal surfaces and contrasting center instead of colored spheres.
  const pts:number[]=[]
  for(let i=0;i<petals;i++){
    const a=i*Math.PI*2/petals,t=Math.PI/petals
    const point=(rad:number,angle:number,h:number)=>[x+rad*Math.cos(angle),y+h,z+rad*Math.sin(angle)]
    const p0=point(r*.15,a,.0),p1=point(r*.77,a-t*.79,.02),p2=point(r,a,.055),p3=point(r*.77,a+t*.79,.02),p4=point(r*.52,a,.045)
    for(const tri of [[p0,p1,p4],[p1,p2,p4],[p2,p3,p4],[p3,p0,p4]])for(const p of tri)pts.push(...p)
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pts.length/3*2),2));g.computeVertexNormals()
  return combined([painted(g,color),ball(x,y+.041,z,r*.24,.032,r*.24,center)])
}
function flowerGeometry(kind:string){
  if(kind==='grass'){
    const pts:number[]=[],colors:number[]=[]
    for(let i=0;i<7;i++){
      const a=i*2.399963,rx=Math.cos(a),rz=Math.sin(a),s=.12+.018*(i%3),height=.28+.06*(i%3)
      const b=.055,tx=rz*b,tz=-rx*b
      pts.push(rx*.03+tx,0,rz*.03+tz,rx*.03-tx,0,rz*.03-tz,rx*s,height,rz*s)
      const c=new THREE.Color(i%2?'#779259':'#567d3f')
      for(let j=0;j<3;j++)colors.push(c.r,c.g,c.b)
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pts.length/3*2),2));return g
  }
  if(kind==='lavender'){
    const parts=[ball(0,.20,0,.42,.22,.40,'#7a905d')]
    for(let i=0;i<5;i++){
      const a=i*2.399963,x=Math.cos(a)*.23,z=Math.sin(a)*.23,h=.43+.07*(i%3)
      parts.push(branch(V(x*.5,.14,z*.5),V(x,h,z),.022,.013,'#667e4e'),ball(x,h+.06,z,.07,.15,.07,i%2?'#8b72ad':'#aa86c1'))
    }
    return combined(parts)
  }
  const bush=kind.startsWith('hydrangea')?1.14:kind.startsWith('camellia')?1.04:.85
  const colors:Record<string,[string,string]>={
    hydrangeaBlue:['#7498c7','#9eaddd'],hydrangeaPink:['#ca8bb5','#e6aed0'],
    rosePink:['#bc5778','#f1a2b5'],roseWhite:['#e8dfc5','#fcf2df'],
    camelliaPink:['#d86587','#f2b2c8'],camelliaWhite:['#e8e0cb','#faf5db'],marigold:['#e6ad43','#f2d06a']
  }
  const [first,second]=colors[kind]??colors.rosePink
  const parts=[ball(0,.28,0,.58*bush,.34*bush,.54*bush,'#4e7641'),ball(-.25,.36,.1,.34,.27,.30,'#658c50'),ball(.24,.36,-.12,.33,.28,.32,'#456c3e')]
  for(let i=0;i<5;i++){
    const a=i*2.399963,x=Math.cos(a)*.31*bush,z=Math.sin(a)*.31*bush
    const r=kind.startsWith('hydrangea')?.18:.12, y=(.51+(i%3)*.055)*bush
    if(kind.startsWith('hydrangea'))parts.push(ball(x,y,z,r,r*.64,r,i%2?first:second))
    else parts.push(blossom(x,y,z,r*1.1,i%2?first:second,kind==='marigold'?'#9e6e2e':'#e7bd72',kind.startsWith('camellia')?6:5))
  }
  return combined(parts)
}
function hedgeGeometry(){
  const parts=[painted(new THREE.BoxGeometry(.99,.70,.92).translate(0,.35,0),'#3f633a'),ball(0,.77,0,.56,.28,.51,'#507847'),ball(-.34,.59,0,.28,.25,.43,'#416b3c'),ball(.35,.60,0,.28,.23,.42,'#547b46')]
  return combined(parts)
}
function instance(group:THREE.Group,name:string,g:THREE.BufferGeometry,rows:Plant[],resources:Resource[],mat:THREE.Material){
  if(!rows.length){g.dispose();return}
  // Spatial groups share the same low-poly geometry but allow view-frustum culling.
  // Prevent a visible single flower from drawing the complete city's plants.
  const chunks=new Map<string,Plant[]>()
  for(const row of rows){const key=Math.floor(row[0]/110)+':'+Math.floor(row[1]/110);const a=chunks.get(key)??[];a.push(row);chunks.set(key,a)}
  for(const [key,chunk] of chunks){
    const m=new THREE.InstancedMesh(g,mat,chunk.length);m.name=name+' '+key
    chunk.forEach(([x,y,scale,angle],i)=>{
      align(x,y,angle);dummy.scale.setScalar(scale);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
    })
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m)
  }
  resources.push(g)
}
function borderBloom(kind:string){
  const colors:Record<string,[string,string]>={borderRosePink:['#c35b7d','#e9a8b9'],borderRoseWhite:['#e2d5b8','#fff0d4'],borderLavender:['#8b71ac','#b69bcf'],borderHydrangea:['#7c9ccc','#a1b7dd']}
  const [a,b]=colors[kind]??colors.borderRosePink
    const foliage=ball(0,.23,0,.34,.24,.32,'#527c42')
  if(kind==='borderHydrangea')return combined([foliage,ball(-.17,.45,.02,.12,.11,.12,a),ball(.16,.47,-.07,.12,.11,.12,b),ball(.03,.52,.14,.13,.12,.13,a)])
  if(kind==='borderLavender')return combined([foliage,ball(-.17,.51,.02,.073,.17,.073,a),ball(.16,.53,-.07,.073,.16,.073,b),ball(.03,.59,.14,.083,.16,.083,a)])
  return combined([foliage,blossom(-.17,.43,.02,.17,a,'#e6b779'),blossom(.16,.45,-.07,.17,b,'#e6b779'),blossom(.03,.5,.14,.17,a,'#e6b779')])
}
function addFormalBeds(group:THREE.Group,resources:Resource[],mat:THREE.Material){
  const rows=(garden.formalBeds??[]) as number[][]
  if(rows.length){
    const g=painted(new THREE.CircleGeometry(1,12).rotateX(-Math.PI/2),'#8b7350')
    const m=new THREE.InstancedMesh(g,mat,rows.length);m.name='Original formal garden flowerbed soil'
    rows.forEach(([x,y,l,w,a],i)=>{align(x,y,a,true);dummy.position.y+=.016;dummy.scale.set(l/2,1,w/2);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)})
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);resources.push(g)
  }
  for(const [kind,rows] of Object.entries(garden.formalPlants??{}))instance(group,'Formal garden blooms '+kind,borderBloom(kind),rows as Plant[],resources,mat)
  const rowsH=(garden.formalHedges??[]) as Hedge[]
  if(rowsH.length){
    const g=hedgeGeometry(),m=new THREE.InstancedMesh(g,mat,rowsH.length)
    m.name='Original formal clipped hedges'
    rowsH.forEach(([x,y,length,h,depth,a],i)=>{align(x,y,a,true);dummy.scale.set(length,h,depth);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)})
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);resources.push(g)
  }
}
function shapeOf(rs:Ring[]){
  const shape=new THREE.Shape(),ring=rs[0]
  if(ring.length){shape.moveTo(ring[0][0],ring[0][1]);for(const p of ring.slice(1))shape.lineTo(p[0],p[1]);shape.closePath()}
  for(const r of rs.slice(1)){const h=new THREE.Path();h.moveTo(r[0][0],r[0][1]);for(const p of r.slice(1))h.lineTo(p[0],p[1]);h.closePath();shape.holes.push(h)}
  return shape
}
// Clip every south-hill surface face to the very same DTM grid/diagonal
// as Terrain.gridGeometry. Interpolating across a different triangulation
// caused tiny gravel triangles to appear/disappear on steep slopes.
const terrainGrid=hillTerrainData.near,terrainStep=terrainGrid.step
const clipPoly=(poly:number[][],f:(p:number[])=>number)=>{
  const out:number[][]=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b),ia=fa>=-1e-8,ib=fb>=-1e-8
    if(ia)out.push(a)
    if(ia!==ib){const t=fa/(fa-fb);out.push(a.map((v,k)=>v+(b[k]-v)*t))}
  }
  return out
}
function splitTerrainTriangle(a:number[],b:number[],c:number[],emit:(p:number[],h:number)=>void){
  const p=[a,b,c],loX=Math.min(...p.map(v=>v[0])),hiX=Math.max(...p.map(v=>v[0])),loN=Math.min(...p.map(v=>v[1])),hiN=Math.max(...p.map(v=>v[1]))
  // North of the hill grid the historic city remains flat; keep a simple face.
  if(loN>-335||hiX<terrainGrid.x0||loX>terrainGrid.x0+(terrainGrid.width-1)*terrainStep){for(const q of p)emit(q,ground(q[0],q[1]));return}
  const x0=terrainGrid.x0,n0=-terrainGrid.z0,step=terrainStep
  const row=(v:number)=>Math.floor((v-n0)/step),col=(v:number)=>Math.floor((v-x0)/step)
  const triangulate=(r:number[][],h:(v:number[])=>number)=>{
    for(let k=1;k+1<r.length;k++){
      const u=r[0],v=r[k],w=r[k+1]
      if(Math.abs((v[0]-u[0])*(w[1]-u[1])-(w[0]-u[0])*(v[1]-u[1]))<1e-7)continue
      for(const q of [u,v,w])emit(q,h(q))
    }
  }
  // Recursively shorten large bounding boxes before grid clipping.
  const ds=[Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(b[0]-c[0],b[1]-c[1]),Math.hypot(c[0]-a[0],c[1]-a[1])],m=Math.max(...ds)
  if(m>step*6){const i=ds.indexOf(m),u=p[i],v=p[(i+1)%3],w=p[(i+2)%3],mid=u.map((x,k)=>(x+v[k])/2);splitTerrainTriangle(u,mid,w,emit);splitTerrainTriangle(mid,v,w,emit);return}
  for(let i=col(loX);i<=col(hiX);i++)for(let j=row(loN);j<=row(hiN);j++){
    const X=x0+i*step,N=n0+j*step
    let q=clipPoly(p,v=>v[0]-X);if(q.length<3)continue
    q=clipPoly(q,v=>X+step-v[0]);if(q.length<3)continue
    q=clipPoly(q,v=>v[1]-N);if(q.length<3)continue
    q=clipPoly(q,v=>N+step-v[1]);if(q.length<3)continue
    const h00=ground(X,N),h01=ground(X,N+step),h10=ground(X+step,N),h11=ground(X+step,N+step)
    const f=(v:number[])=>v[1]-N-(v[0]-X)
    triangulate(clipPoly(q,f),v=>{const u=(v[0]-X)/step,t=(v[1]-N)/step;return h00+(h11-h01)*u+(h01-h00)*t})
    triangulate(clipPoly(q,v=>-f(v)),v=>{const u=(v[0]-X)/step,t=(v[1]-N)/step;return h00+(h10-h00)*u+(h11-h10)*t})
  }
}
function draped(rs:Ring[],offset:number,level=false){
  const raw=new THREE.ShapeGeometry(shapeOf(rs)),src=raw.index?raw.toNonIndexed():raw
  const pos=src.getAttribute('position'),out:number[]=[]
  const avg=rs[0].reduce((n,p)=>n+ground(p[0],p[1]),0)/rs[0].length
  const write=(p:number[],h:number)=>out.push(p[0],(level?avg:h)+offset,-p[1])
  const read=(i:number)=>[pos.getX(i),pos.getY(i)]
  for(let i=0;i<pos.count;i+=3){
    const a=read(i),b=read(i+1),c=read(i+2)
    if(level){for(const v of [a,b,c])write(v,avg)}
    else splitTerrainTriangle(a,b,c,write)
  }
  src.dispose();if(src!==raw)raw.dispose()
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));g.computeVertexNormals();return g
}
function flat(group:THREE.Group,name:string,polygons:Ring[][],color:string,y:number,resources:Resource[],level=false){
  const parts=polygons.filter(p=>p[0]?.length>=3).map(p=>draped(p,y,level))
  if(!parts.length)return
  const g=combined(parts),mat=new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;group.add(mesh);resources.push(g,mat)
}
export function addGardenDetails(parent:THREE.Group,resources:Resource[]){
  const group=new THREE.Group();group.name='Mapped garden paths & original ornamental planting'
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  resources.push(mat)
  const extension=(refined as typeof refined&{extension?:{green:Ring[][];walkSurfaces:Record<string,Ring[][]>;ponds:Ring[][];paths:typeof garden.paths}}).extension
  if(extension){
    flat(group,'Southern Boboli & Bardini park ground',extension.green,'#85986c',.031,resources)
    flat(group,'Southern mapped gravel walks',extension.walkSurfaces.gravel??[],'#c7b794',.065,resources)
    flat(group,'Southern mapped stepped & stone routes',extension.walkSurfaces.stone??[],'#aa9b84',.068,resources)
    flat(group,'Southern ornamental ponds',extension.ponds,'#769496',.061,resources,true)
  }
  const surfaces=garden.walkSurfaces as Record<string,Ring[][]>
  flat(group,'Mapped gravel garden walks',surfaces.gravel??[],'#c8b994',.065,resources)
  flat(group,'Mapped stone and stepped garden routes',surfaces.stone??[],'#ac9c85',.068,resources)
  // Stair routes are flat stone in the original flat-city terrain; individual tread marks
  // convey the mapped steps without adding unsupported elevations or collision barriers.
  const stepRows:number[][]=[]
  for(const p of [...garden.paths,...(extension?.paths??[])].filter(p=>p.kind==='steps')){
    let total=0;for(let i=1;i<p.points.length;i++){
      const a=p.points[i-1],b=p.points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
      if(len<.08)continue
      for(let d=.45;d<len-.12;d+=.65){stepRows.push([a[0]+dx*d/len,a[1]+dy*d/len,p.widthM,Math.atan2(dy,dx)]);total++}
    }
  }
  if(stepRows.length){
    const g=painted(new THREE.BoxGeometry(.075,.018,1),'#96866e'),m=new THREE.InstancedMesh(g,mat,stepRows.length)
    m.name='Mapped stair surface treads'
    stepRows.forEach(([x,y,w,a],i)=>{align(x,y,a,true);dummy.position.y+=.051;dummy.scale.set(1,1,w);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)})
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);resources.push(g)
  }
  flat(group,'Mapped garden ornamental pools',garden.ponds as Ring[][],'#789596',.061,resources,true)
  for(const [kind,rows] of Object.entries(garden.trees))instance(group,'Garden tree '+kind,treeGeometry(kind),(rows as Plant[]).filter(r=>!refinedArea(r[0],r[1])),resources,mat)
  for(const [kind,rows] of Object.entries(refined.trees))lodInstances(group,'Measured canopy '+kind,rows.map(r=>r[0]===491.2&&r[1]===1038.4&&r[5]===0?[491,1031,...r.slice(2)]:r),resources,mat,true,lod=>denseTree(kind,lod))
  for(const [kind,rows] of Object.entries(garden.plants))instance(group,'Garden planting '+kind,flowerGeometry(kind),(rows as Plant[]).filter(r=>!refinedArea(r[0],r[1])),resources,mat)
  for(const [kind,rows] of Object.entries(refined.plants))lodInstances(group,'Garden undergrowth '+kind,rows.map(r=>r[0]===488.285&&r[1]===1032.172?[487.96,1031.36,...r.slice(2)]:r),resources,mat,false,lod=>denseShrub(kind,lod))
  if(garden.hedges.length){
    const g=hedgeGeometry(),m=new THREE.InstancedMesh(g,mat,garden.hedges.length);m.name='Mapped hedges'
    ;(garden.hedges as Hedge[]).forEach(([x,y,length,h,depth,a],i)=>{
      align(x,y,a,true);dummy.scale.set(length,h,depth);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
    })
    m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);resources.push(g)
  }
  if(refined.hedges.length){const g=hedgeGeometry(),m=new THREE.InstancedMesh(g,mat,refined.hedges.length);m.name='Path-margin clipped garden hedges';refined.hedges.forEach(([x,y,l,h,d,a],i)=>{align(x,y,a,true);dummy.scale.set(l,h,d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);resources.push(g)}
  addRefinedGround(group,resources)
  addFormalBeds(group,resources,mat)
  addGardenBarriers(group,resources)
  flat(group,'Mapped botanical public entry gravel route',[botanicalEntrance.walkSurface] as Ring[][],'#c7b796',.087,resources)
  group.userData={source:garden.sources.osm,stats:garden.pathCounts,notes:garden.notes}
  parent.add(group)
  return group
}



