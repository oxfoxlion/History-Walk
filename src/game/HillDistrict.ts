import * as THREE from 'three'
import data from '../content/florence-hill-district.json'
import seam from '../content/florence-hill-seam-restore.json'
import gardenRender from '../content/florence-hill-garden-render-overrides.json'
import {groundHeight,hillTerrainGeometry,distantTerrainGeometry,drapeTerrainGeometry,hillTerrainData} from './Terrain'
import {refitFor,facadeProfile,drawFrontage,refitStats,refitMarketPaving} from './HillFrontages'
import {roadSurfaceStyles,originalTexture,type SurfaceKey} from './RoadSurface'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const gardenPathOverrides=gardenRender.pathOverrides as Record<string,number[][][]>
const gardenGreenOverrides=gardenRender.greenOverrides as Record<string,number[][][][]>
const geometryKey=(points:number[][])=>points.map(([x,n])=>Math.round(x*1000)+','+Math.round(n*1000)).join(';')
export const hillDistrict=data
export const hillBounds=data.bounds
export const hillBuildings=[...data.buildings,...seam.buildings].map(b=>{const r=refitFor(b);return r?{...b,height:b.id==='osmW315223125'?6:b.id==='osmW72915036'?44.5:r.top,heightSource:b.id==='osmW315223125'?'museum facade proportion override; DSM includes retaining structure':b.id==='osmW72915036'?'municipal approximate 45m tower crown and DSM body':r.heightSource}:b})
export const piazzaleView=data.piazzale.view
export const boboliSummit=data.boboli
type R=THREE.BufferGeometry|THREE.Material|THREE.Texture
const overviewMaterials=new WeakMap<THREE.Material,THREE.Material>(),walkMaterials=new WeakMap<THREE.Material,THREE.Material>()
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
const colors=['#d8ba8c','#e1d2b3','#cfa48d','#d7ac78','#cbbda5','#d9c9b1','#d1ab83','#dbc4a7','#cbc1ad']
const roofs=['#ba896a','#bd987b','#b88061','#af8066','#c09279']
const stone='#b1a99b',bronze='#4c7662'
let seed=49021
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
class Batch{
 p:number[]=[];c:number[]=[]
 tri(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,color:string){
  this.p.push(...a.toArray(),...b.toArray(),...c.toArray());const cc=new THREE.Color(color);for(let i=0;i<3;i++)this.c.push(cc.r,cc.g,cc.b)
 }
 quad(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,d:THREE.Vector3,col:string){this.tri(a,b,c,col);this.tri(a,c,d,col)}
 geo(g:THREE.BufferGeometry,col:string){
  const a=g.getAttribute('position'),idx=g.index;const cc=new THREE.Color(col)
  for(let i=0;i<(idx?idx.count:a.count);i++){const k=idx?idx.getX(i):i;this.p.push(a.getX(k),a.getY(k),a.getZ(k));this.c.push(cc.r,cc.g,cc.b)}
  g.dispose()
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,yaw=0){const g=new THREE.BoxGeometry(w,h,d);g.rotateY(yaw);g.translate(x,y,z);this.geo(g,col)}
 cyl(x:number,y:number,z:number,r:number,rr:number,h:number,col:string,sides=10){const g=new THREE.CylinderGeometry(r,rr,h,sides);g.translate(x,y,z);this.geo(g,col)}
 ell(x:number,y:number,z:number,rx:number,ry:number,rz:number,col:string,yaw=0){const g=new THREE.IcosahedronGeometry(1,1);g.scale(rx,ry,rz);g.rotateY(yaw);g.translate(x,y,z);this.geo(g,col)}
 rod(a:THREE.Vector3,b:THREE.Vector3,r:number,c:string){const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,d.length(),7);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);this.geo(g,c)}
 mesh(group:THREE.Group,res:R[],mat:THREE.Material,name:string,projection?:'wall'|'roof'){
  if(!this.p.length)return
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeVertexNormals();if(projection){const uv=[],n=g.getAttribute('normal');for(let i=0;i<this.p.length/3;i++){const x=this.p[i*3],y=this.p[i*3+1],z=this.p[i*3+2];uv.push(projection==='roof'?x/4:Math.abs(n.getX(i))>Math.abs(n.getZ(i))?z/2.7:x/2.7,projection==='roof'?z/4:y/2.7)}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))}const m=new THREE.Mesh(g,mat);m.name=name;group.add(m);res.push(g)
 }
}
function shapeOf(rings:number[][][]){
 const s=new THREE.Shape();const r=rings[0];if(!r?.length)return s
 s.moveTo(r[0][0],r[0][1]);r.slice(1).forEach(([x,y])=>s.lineTo(x,y));s.closePath()
 for(const a of rings.slice(1)){if(!a.length)continue;const h=new THREE.Path();h.moveTo(a[0][0],a[0][1]);a.slice(1).forEach(([x,y])=>h.lineTo(x,y));h.closePath();s.holes.push(h)}return s
}
function area2(r:number[][]){let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a}
function inRing(x:number,y:number,r:number[][]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v}return v}
function buildingBatches(group:THREE.Group,res:R[],lean=false){
 const bins=new Map<string,Batch>(),roofBins=new Map<string,Batch>(),detailBins=new Map<string,Batch>()
 const texture=(name:string)=>{const t=new THREE.TextureLoader().load(import.meta.env.BASE_URL+'textures/'+name+'.jpg');t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;res.push(t);return t}
 const m=new THREE.MeshLambertMaterial({vertexColors:true,map:texture('plaster'),side:THREE.DoubleSide});m.color.setScalar(2.65)
 const roofCanvas=document.createElement('canvas');roofCanvas.width=roofCanvas.height=256;const ctx=roofCanvas.getContext('2d')!;ctx.fillStyle='#dedbd8';ctx.fillRect(0,0,256,256)
 for(let j=0;j<16;j++)for(let i=-1;i<12;i++){const x=i*24+(j%2?12:0),y=j*16;ctx.fillStyle=(i+j)%3===0?'#e6e3df':'#efede9';ctx.fillRect(x+1,y+1,22,14);ctx.fillStyle='#d0ceca';ctx.fillRect(x+1,y+14,22,1)}
 const rt=new THREE.CanvasTexture(roofCanvas);rt.colorSpace=THREE.SRGBColorSpace;rt.wrapS=rt.wrapT=THREE.RepeatWrapping;rt.anisotropy=8;res.push(rt)
 const rm=new THREE.MeshLambertMaterial({vertexColors:true,map:rt,side:THREE.DoubleSide});rm.color.setScalar(1.30);const dm=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});res.push(m,rm,dm)
 // The original city's overview uses untextured vertex-colored Lambert
 // shells and a roughness .86 Standard roof batch. Use exactly these map
 // shaders in the extensions, retaining full material textures in walk/fly.
 const mapWall=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
 const mapRoof=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0,side:THREE.DoubleSide})
 res.push(mapWall,mapRoof);overviewMaterials.set(m,mapWall);overviewMaterials.set(rm,mapRoof)
 walkMaterials.set(mapWall,m);walkMaterials.set(mapRoof,rm)

 for(const b of hillBuildings){
  const rr=b.polygons[0][0];if(rr.length<3)continue
  const cx=rr.reduce((n,p)=>n+p[0],0)/rr.length,cz=-rr.reduce((n,p)=>n+p[1],0)/rr.length
  const key=Math.floor(cx/320)+','+Math.floor(cz/320);let batch=bins.get(key);if(!batch){batch=new Batch();bins.set(key,batch)}let roofBatch=roofBins.get(key);if(!roofBatch){roofBatch=new Batch();roofBins.set(key,roofBatch)}
  const ref=refitFor(b),profile=facadeProfile(b,ref),col=profile.wall,roof=ref?.roofColor??roofs[Math.floor(rand()*roofs.length)],top=b.base+b.height,bottom=Math.min(...rr.map(([x,y])=>groundHeight(x,-y)))-.25
  // Close-range district gets original geometric openings; remote context is a modest colored shell.
  const detailKey=Math.floor(cx/160)+','+Math.floor(cz/160);let db=detailBins.get(detailKey);if(!db){db=new Batch();detailBins.set(detailKey,db)}
  const detail=!lean&&(!!ref?.frontages?.length||!!profile.source||Math.hypot(cx-796.52,cz-750.53)<380||Math.hypot(cx+234,cz-925)<350||b.existing||cz<700)&&b.height>3.8
  for(const [pi,rings] of b.polygons.entries()){
   const o=rings[0]
   // Ordinary four-corner buildings receive a representative hipped tile roof.
   // Keep the mapped total height; complex contours retain a flat simplified roof.
   const lengths=o.map((a,i)=>Math.hypot(a[0]-o[(i+1)%o.length][0],a[1]-o[(i+1)%o.length][1]))
   const convex=o.length===4&&rings.length===1&&o.every((a,i)=>{const b=o[(i+1)%4],c=o[(i+2)%4];return ((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))*area2(o)>0})
   const measured=b.id==='osmW315223125'?null:ref?.mesh[pi],tag=ref?.tags['roof:shape'],flat=tag==='flat'||ref?.roofShapeSource.includes('near-flat'),tower=profile.kind==='tower',spire=profile.kind==='gothic'
   const estRise=b.id==='osmW315223125'?0:ref?Math.max(0,ref.top-ref.eave):Math.min(1.5,Math.min(...lengths)*.23,b.height*.16)
   const rise=!tower&&!flat&&convex&&b.height>4.3?Math.min(estRise,Math.max(.2,Math.min(...lengths)*.55)):0
   const wallTop=spire?Math.min(top-4,b.base+(ref?.eave??b.height*.76)):tower?top-.75:measured&&!flat?b.base+ref!.eave:top-rise
   if(spire){const center=V(o.reduce((v,p)=>v+p[0],0)/o.length,top,-o.reduce((v,p)=>v+p[1],0)/o.length);for(const [i,p] of o.entries()){const q=o[(i+1)%o.length];roofBatch.tri(V(p[0],wallTop,-p[1]),V(q[0],wallTop,-q[1]),center,'#c2b6a4')}}
   else if(measured&&!tower&&!flat){for(const f of measured.f){const points=f.map(i=>{const [x,n,h]=measured.v[i];return V(x,b.base+h,-n)});roofBatch.tri(points[0],points[1],points[2],roof)}}
   else if(rise>0){
    const i=lengths[0]+lengths[2]>=lengths[1]+lengths[3]?0:1
    const [a,c,d,e]=[o[i],o[(i+1)%4],o[(i+2)%4],o[(i+3)%4]]
    const A=V(a[0],wallTop,-a[1]),C=V(c[0],wallTop,-c[1]),D=V(d[0],wallTop,-d[1]),E=V(e[0],wallTop,-e[1])
    const m1=A.clone().add(E).multiplyScalar(.5),m2=C.clone().add(D).multiplyScalar(.5),k=tag==='gabled'?0:tag==='pyramidal'?.5:Math.min(.46,Math.min(...lengths)/Math.max(1,Math.max(...lengths))*.5)
    const r1=m1.clone().lerp(m2,k),r2=m2.clone().lerp(m1,k);r1.y=top;r2.y=top
    roofBatch.quad(A,C,r2,r1,roof);roofBatch.quad(D,E,r1,r2,roof);if(tag==='gabled'){batch.tri(C,D,r2,col);batch.tri(E,A,r1,col)}else{roofBatch.tri(C,D,r2,roof);roofBatch.tri(E,A,r1,roof)}
   }else{const g=new THREE.ShapeGeometry(shapeOf(rings));g.rotateX(-Math.PI/2);g.translate(0,tower?wallTop:top,0);roofBatch.geo(g,roof)}
   for(let ri=0;ri<rings.length;ri++){
    const r=rings[ri],ccw=area2(r)>0
    for(let i=0;i<r.length;i++){
     const a=r[i],bb=r[(i+1)%r.length],dx=bb[0]-a[0],dy=bb[1]-a[1],L=Math.hypot(dx,dy)
     if(L<.1)continue
     const ux=dx/L,uz=-dy/L,sg=ccw?1:-1
     // Right-hand normal in east/north plane for CCW outer polygon.
     const nx=dy/L*sg,nz=dx/L*sg
     const point=(s:number,y:number,d:number)=>V(a[0]+ux*s+nx*d,y,-a[1]+uz*s+nz*d)
     // Former cut plane is an internal connection to the retained old half,
     // not a second coplanar exterior facade.
     if(b.id.startsWith('seam-')&&((Math.abs(a[0]-600)<.005&&Math.abs(bb[0]-600)<.005)||(Math.abs(a[1]+700)<.005&&Math.abs(bb[1]+700)<.005)))continue
     batch.quad(point(0,bottom,0),point(L,bottom,0),point(L,wallTop,0),point(0,wallTop,0),col)
     if(detail&&ri===0&&L>3.0)drawFrontage(db,{b,r:ref,profile,point,L,base:b.base,bottom,wallTop,polygon:pi,edge:i,longest:Math.max(...lengths),normal:[nx,nz]})
    }
   }
  }
 }
 for(const [key,b] of bins){b.mesh(group,res,m,'Southern district shell / '+key,'wall');roofBins.get(key)?.mesh(group,res,rm,'Southern district roofs / '+key,'roof')}
 // Windows/eaves/shutters are close geometry only. A distance-aware LOD cell
 // avoids submitting millions of invisible façade triangles from the hilltop.
 for(const [key,b] of detailBins){if(!b.p.length)continue;const [x,z]=key.split(',').map(Number),cx=x*160+80,cz=z*160+80,l=new THREE.LOD(),g=new THREE.Group();l.name='Southern district close frontage LOD / '+key;l.position.set(cx,groundHeight(cx,cz)+5,cz);g.position.set(-cx,-l.position.y,-cz);b.mesh(g,res,dm,'Southern district frontage / '+key);l.addLevel(g,0);l.addLevel(new THREE.Object3D(),340,.08);group.add(l)}
}
function surface(rings:number[][][],offset:number){
 let g:THREE.BufferGeometry=new THREE.ShapeGeometry(shapeOf(rings));g.rotateX(-Math.PI/2);g.translate(0,offset,0);return drapeTerrainGeometry(g,4)
}
// Use the exact same 4m grid triangles as the visible DTM. Independent
// triangulation of road ribbons can otherwise intersect steep terrain.
const hg=hillTerrainData.near,hs=hg.step
type XZ=[number,number]
const clipRoad=(poly:XZ[],f:(p:XZ)=>number):XZ[]=>{const out:XZ[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b),ia=fa>=-1e-7,ib=fb>=-1e-7;if(ia)out.push(a);if(ia!==ib){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return out}
function exactRoadTriangle(p:XZ[],offset:number,out:number[]){
 const emit=(q:XZ[],height:(v:XZ)=>number)=>{for(let k=1;k+1<q.length;k++){const a=q[0],b=q[k],c=q[k+1];if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-6)continue;for(const v of [a,b,c])out.push(v[0],height(v)+offset,v[1])}}
 const minX=Math.min(...p.map(v=>v[0])),maxX=Math.max(...p.map(v=>v[0])),minZ=Math.min(...p.map(v=>v[1])),maxZ=Math.max(...p.map(v=>v[1]))
 if(maxZ<335||maxX<hg.x0||minX>hg.x0+(hg.width-1)*hs){emit(p,v=>groundHeight(v[0],v[1]));return}
 const col=(x:number)=>Math.floor((x-hg.x0)/hs),row=(z:number)=>Math.floor((z-hg.z0)/hs)
 for(let i=col(minX);i<=col(maxX);i++)for(let j=row(minZ);j<=row(maxZ);j++){
  const x=hg.x0+i*hs,z=hg.z0+j*hs
  let q=clipRoad(p,v=>v[0]-x);if(q.length<3)continue;q=clipRoad(q,v=>x+hs-v[0]);if(q.length<3)continue;q=clipRoad(q,v=>v[1]-z);if(q.length<3)continue;q=clipRoad(q,v=>z+hs-v[1]);if(q.length<3)continue
  if(i<0||j<0||i>=hg.width-1||j>=hg.height-1){emit(q,v=>groundHeight(v[0],v[1]));continue}
  const a=groundHeight(x,z),b=groundHeight(x,z+hs),c=groundHeight(x+hs,z),d=groundHeight(x+hs,z+hs),diag=(v:XZ)=>hs-(v[0]-x)-(v[1]-z)
  emit(clipRoad(q,diag),v=>a+(c-a)*(v[0]-x)/hs+(b-a)*(v[1]-z)/hs)
  emit(clipRoad(q,v=>-diag(v)),v=>d+(b-d)*(1-(v[0]-x)/hs)+(c-d)*(1-(v[1]-z)/hs))
 }
}
export function pathStrip(points:number[][],width:number,offset=.04){
 const p:number[]=[],q=points.map(([x,n])=>[x,-n] as XZ).filter((v,i,a)=>i===0||Math.hypot(v[0]-a[i-1][0],v[1]-a[i-1][1])>.025)
 if(q.length<2){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([],3));return g}
 const normals=q.slice(1).map((v,i)=>{const a=q[i],dx=v[0]-a[0],dz=v[1]-a[1],l=Math.hypot(dx,dz);return [-dz/l,dx/l] as XZ})
 // Shared miter nodes keep adjacent segments joined at road bends. Clamp
 // extreme miters rather than creating sharp wedges well beyond street width.
 const edges=q.map((v,i)=>{const a=normals[Math.max(0,i-1)],b=normals[Math.min(normals.length-1,i)],mx=a[0]+b[0],mz=a[1]+b[1],l=Math.hypot(mx,mz),x=l>.1?mx/l:b[0],z=l>.1?mz/l:b[1],k=width*.5/Math.max(.59,x*b[0]+z*b[1]);return [[v[0]+x*k,v[1]+z*k],[v[0]-x*k,v[1]-z*k]] as [XZ,XZ]})
 const lerp=(a:XZ,b:XZ,t:number):XZ=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
 for(let i=1;i<q.length;i++){
  const a=q[i-1],b=q[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),N=Math.max(1,Math.ceil(L/5))
  for(let j=0;j<N;j++){
   const f=j/N,t=(j+1)/N,c=lerp(a,b,f),d=lerp(a,b,t)
   if(c[0]<=600&&d[0]<=600&&c[1]<=700&&d[1]<=700)continue
   const l=lerp(edges[i-1][0],edges[i][0],f),r=lerp(edges[i-1][1],edges[i][1],f),ll=lerp(edges[i-1][0],edges[i][0],t),rr=lerp(edges[i-1][1],edges[i][1],t)
   exactRoadTriangle([l,ll,r],offset,p);exactRoadTriangle([r,ll,rr],offset,p)
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return g
}
function merge(parts:THREE.BufferGeometry[],group:THREE.Group,res:R[],m:THREE.Material,n:string){
 const nonempty=parts.filter(g=>!!g.getAttribute('position')?.count);parts.filter(g=>!g.getAttribute('position')?.count).forEach(g=>g.dispose())
 if(!nonempty.length){m.dispose();return}
 const nr=nonempty.map(g=>g.index?g.toNonIndexed():g);const g=mergeGeometries(nr);nr.forEach(k=>k.dispose());nonempty.forEach(k=>{if(!nr.includes(k))k.dispose()})
 if(g){const a=new THREE.Mesh(g,m);a.name=n;group.add(a);res.push(g,m)}else m.dispose()
}
const piazzaNorthEdge=[[739.18,738.32],[815.74,752.34],[888.61,765.21]]
export const piazzaleBarriers=piazzaNorthEdge.slice(1).flatMap((b,i)=>{
 const a=piazzaNorthEdge[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(L/3),vals=[]
 for(let j=0;j<n;j++){const u=(j+.5)/n,x=THREE.MathUtils.lerp(a[0],b[0],u),z=THREE.MathUtils.lerp(a[1],b[1],u)+.70;vals.push({x,z,y:groundHeight(x,z+1.0),length:L/n+.04,yaw:-Math.atan2(b[1]-a[1],b[0]-a[0]),height:1.12,width:.32})}return vals
}).filter(b=>Math.abs(b.x-816.0)>3.4) // preserved mapped pedestrian link way 233265213
export function nearPiazzaleBarrier(x:number,z:number,margin=.5){
 if(Math.hypot(x-data.piazzale.david.x,z-data.piazzale.david.z)<5.0+margin)return true
 if(x<730||x>900||z<730||z>775)return false
 return piazzaleBarriers.some(b=>{const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw),u=c*dx-s*dz,v=s*dx+c*dz;return Math.hypot(Math.max(0,Math.abs(u)-b.length/2),Math.max(0,Math.abs(v)-b.width/2))<margin})
}
function monument(group:THREE.Group,res:R[]){
 const b=new Batch(),m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});res.push(m)
 // Stone parapet with repeating balusters from public terrace references.
 for(const r of piazzaleBarriers){
  b.box(r.x,r.y+.11,r.z,r.length,.22,.47,'#a49a88',r.yaw)
  b.box(r.x,r.y+1.03,r.z,r.length,.19,.44,'#c5bb9e',r.yaw)
  const num=Math.max(2,Math.floor(r.length/.34)),c=Math.cos(r.yaw),s=Math.sin(r.yaw)
  for(let i=0;i<num;i++){
   const q=(i+.5)*r.length/num-r.length/2,x=r.x+c*q,z=r.z-s*q
   b.cyl(x,r.y+.34,z,.075,.10,.34,'#beb59e',7);b.ell(x,r.y+.57,z,.115,.15,.115,'#beb59e');b.cyl(x,r.y+.82,z,.10,.058,.30,'#c8bea6',7)
  }
 }
 const d=data.piazzale.david,x=d.x,z=d.z,y=groundHeight(x,z)
 // Paved octagonal stepped plinth and pedestal, four allegories implemented
 // as recognizable bronze reclining forms, not claimed as exact statue scans.
 for(let j=0;j<5;j++)b.cyl(x,y+.13+j*.20,z,4.8-j*.35,4.8-j*.35,.24,j%2?'#c2baaa':'#d4cbbb',8)
 b.cyl(x,y+1.32,z,2.45,2.63,.65,'#a9a59b',8)
 b.cyl(x,y+1.75,z,2.23,2.30,.22,'#d2c3ad',8)
 b.box(x,y+2.58,z,1.85,1.62,1.85,'#c8beb0')
 for(const a of [-1,1]){b.box(x+a*.94,y+2.58,z, .06,1.18,1.40,'#ab9e89');b.box(x,y+2.58,z+a*.94,1.40,1.18,.06,'#ab9e89')}
 b.box(x,y+3.49,z,2.18,.26,2.18,'#b2a58d')
 b.box(x,y+3.73,z,1.83,.24,1.83,'#d0c5af')
 for(let k=0;k<4;k++){
  const a=Math.PI/2*k,xx=x+Math.sin(a)*1.72,zz=z+Math.cos(a)*1.72,ux=Math.cos(a),uz=-Math.sin(a)
  const yy=y+1.95
  b.ell(xx,yy+.12,zz,.59,.26,.29,bronze,a)
  b.ell(xx+ux*.38,yy+.40,zz+uz*.38,.26,.34,.24,bronze,a)
  b.ell(xx+ux*.52,yy+.70,zz+uz*.52,.17,.20,.16,bronze,a)
  b.rod(V(xx-ux*.23,yy+.15,zz-uz*.23),V(xx-ux*.82,yy+.04,zz-uz*.82),.125,bronze)
  b.rod(V(xx+ux*.4,yy+.42,zz+uz*.4),V(xx+Math.sin(a)*.42,yy+.10,zz+Math.cos(a)*.42),.085,bronze)
 }
 for(let i=0;i<10;i++){const a=i*Math.PI/5,xx=x+Math.sin(a)*5.38,zz=z+Math.cos(a)*5.38,gy=groundHeight(xx,zz);b.cyl(xx,gy+.45,zz,.15,.21,.9,'#a7a293',9)}
 b.mesh(group,res,m,'Piazzale Michelangelo stone terrace and bronze monument base')
}
function vegetation(group:THREE.Group,res:R[]){
 const trunk=new THREE.CylinderGeometry(.16,.26,3.7,7),crown=new THREE.IcosahedronGeometry(1,1),cypress=new THREE.ConeGeometry(1,2,8)
 const bark=new THREE.MeshLambertMaterial({color:'#74604a'}),leaf=new THREE.MeshLambertMaterial({color:'#647e4d'}),dark=new THREE.MeshLambertMaterial({color:'#4e6746'})
 const points:{x:number;z:number;s:number;cy:boolean}[]=[]
 const pathGrid=new Map<string,{a:number[];b:number[];width:number}[]>()
 for(const p of data.paths)for(let i=1;i<p.points.length;i++){
  const a=p.points[i-1],b=p.points[i],e=p.width/2+1.3,rec={a,b,width:p.width}
  for(let ix=Math.floor((Math.min(a[0],b[0])-e)/20);ix<=Math.floor((Math.max(a[0],b[0])+e)/20);ix++)
  for(let iz=Math.floor((Math.min(-a[1],-b[1])-e)/20);iz<=Math.floor((Math.max(-a[1],-b[1])+e)/20);iz++){
   const k=ix+':'+iz,l=pathGrid.get(k)??[];l.push(rec);pathGrid.set(k,l)
  }
 }

 // Vegetation sampled within mapped parks/woods; Boboli separately handled.
 for(const q of data.greens){
  if(q.rings[0].length<3)continue
  const r=q.rings[0],minX=Math.min(...r.map(p=>p[0])),maxX=Math.max(...r.map(p=>p[0])),minY=Math.min(...r.map(p=>p[1])),maxY=Math.max(...r.map(p=>p[1]))
  const spacing=['wood','forest'].includes(q.kind)?9:18
  for(let x=minX+spacing/2;x<maxX;x+=spacing)for(let y=minY+spacing/2;y<maxY;y+=spacing){
   if(points.length>=2200)break
   const xx=x+(rand()-.5)*spacing*.55,zz=-y+(rand()-.5)*spacing*.55
   if(xx<-150&&xx>-900&&zz>530&&zz<1250)continue
   if(Math.hypot(xx-796.52,zz-750.53)<38||Math.hypot(xx-807.72,zz-782.9)<24)continue
   if(!inRing(xx,-zz,r)||q.rings.slice(1).some(a=>inRing(xx,-zz,a)))continue
   if(rand()<.17)continue
   // Do not put trees on any public path ribbons.
   let hit=false
   for(const {a,b,width} of pathGrid.get(Math.floor(xx/20)+':'+Math.floor(zz/20))??[]){
    const dx=b[0]-a[0],dy=-(b[1]-a[1]),l=dx*dx+dy*dy
    const k=THREE.MathUtils.clamp(((xx-a[0])*dx+(zz+a[1])*dy)/Math.max(.1,l),0,1)
    if(Math.hypot(xx-a[0]-dx*k,zz+a[1]-dy*k)<width/2+1.2){hit=true;break}
   }if(hit)continue
   points.push({x:xx,z:zz,s:.75+rand()*.63,cy:rand()<.3})
  }
 }
 const a=new THREE.InstancedMesh(trunk,bark,points.length),bb=new THREE.InstancedMesh(crown,leaf,points.filter(p=>!p.cy).length),cc=new THREE.InstancedMesh(cypress,dark,points.filter(p=>p.cy).length)
 const dummy=new THREE.Object3D();let ci=0,bi=0
 points.forEach((p,i)=>{const y=groundHeight(p.x,p.z);dummy.position.set(p.x,y+1.8*p.s,p.z);dummy.scale.set(p.s,p.s,p.s);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix)
  if(p.cy){dummy.position.set(p.x,y+4.3*p.s,p.z);dummy.scale.set(.96*p.s,3.5*p.s,.96*p.s);dummy.updateMatrix();cc.setMatrixAt(ci++,dummy.matrix)}
  else{dummy.position.set(p.x,y+4*p.s,p.z);dummy.scale.set(2.2*p.s,2.1*p.s,2.2*p.s);dummy.updateMatrix();bb.setMatrixAt(bi++,dummy.matrix)}
 })
 group.add(a,bb,cc);res.push(trunk,crown,cypress,bark,leaf,dark)
}
export function hillSurfaceMode(group:THREE.Group,map:boolean){
 group.getObjectByName('Measured southern hills and OSM southern district')?.traverse(o=>{
  if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return
  // Material-only switching leaves every roof mesh, height and collision intact.
  const material=o.material,change=map?overviewMaterials.get(material):walkMaterials.get(material)
  if(change){o.material=change;return}
  if(!(o.material instanceof THREE.MeshLambertMaterial))return
  const m=o.material,key=m.userData.hillRoadSurface as SurfaceKey|undefined;if(!key)return
  m.color.set(map?roadSurfaceStyles[key].map:roadSurfaceStyles[key].walk)
  m.map=map?null:m.userData.hillRoadTexture;m.needsUpdate=true
 })
}
export function addHillDistrict(group:THREE.Group,res:R[],lean=false){
 const district=new THREE.Group();district.name='Measured southern hills and OSM southern district';district.userData.refitStats=refitStats;district.userData.seamRestoration=seam.stats
 const near=hillTerrainGeometry(),far=distantTerrainGeometry(),nearMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),farMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
 nearMat.userData.weatherSurface='ground';farMat.userData.weatherSurface='ground'
 const nearMesh=new THREE.Mesh(near,nearMat),farMesh=new THREE.Mesh(far,farMat);nearMesh.name='Measured playable terrain';farMesh.name='Distant scenic terrain (walk / fly only)';district.add(nearMesh,farMesh);res.push(near,far,nearMat,farMat)
 buildingBatches(district,res,lean)
 const rows=new Map<SurfaceKey,THREE.BufferGeometry[]>()
 function add(key:SurfaceKey,g:THREE.BufferGeometry){const p=g.getAttribute('position'),uv=[],scale=roadSurfaceStyles[key].scale;for(let i=0;i<p.count;i++)uv.push(p.getX(i)/scale,p.getZ(i)/scale);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const a=rows.get(key)??[];a.push(g);rows.set(key,a)}
 function classify(p:typeof data.paths[number]):SurfaceKey{
  const a=p.surface?.toLowerCase()??'',foot=['pedestrian','footway','path','steps','living_street','cycleway'].includes(p.kind)
  if(/asphalt|bitumen/.test(a))return 'asphalt';if(/sett|cobblestone|unhewn_cobblestone/.test(a))return 'sett'
  if(/paving_stones|paved|stone/.test(a))return 'paving';if(/concrete/.test(a))return 'concrete'
  if(/gravel|compacted|ground|unpaved|dirt|earth|fine_gravel/.test(a))return 'gravel'
  const z=-p.points[0][1];return foot?(z>700&&['path','footway'].includes(p.kind)?'gravel':'paving'):'asphalt'
 }
 for(const p of data.paths){const key=classify(p);
  if(key==='asphalt'&&['residential','primary','secondary','tertiary','unclassified'].includes(p.kind)&&-p.points[0][1]<700)add('sidewalk',pathStrip(p.points,p.width+1.7,.031));
  // Garden.ts owns these exact mapped OSM footways. Keep only the visually
  // independent remainder, without touching routing/obstacle data.
  for(const points of gardenPathOverrides[geometryKey(p.points)]??[p.points])add(key,pathStrip(points,p.width,key==='asphalt'?.079:.054))
 }
 for(const p of data.plazas)add('paving',surface(p.rings,.102))
 add('paving',surface(refitMarketPaving.rings,.035))
 for(const [key,parts] of rows){const cfg=roadSurfaceStyles[key],texture=originalTexture(cfg.texture),m=new THREE.MeshLambertMaterial({color:cfg.walk,map:texture,side:THREE.DoubleSide});m.userData.hillRoadSurface=key;m.userData.hillRoadTexture=texture;m.userData.weatherSurface='ground';res.push(texture);merge(parts,district,res,m,'Mapped hillside road surface / '+key)}
 // Garden terrain uses the Garden module; non-Boboli green areas follow the actual slope.
 const lawns=data.newGreens.filter(q=>!q.name.toLowerCase().includes('boboli')&&!q.name.toLowerCase().includes('cavaliere')).flatMap(q=>(gardenGreenOverrides[geometryKey(q.rings[0])]??[q.rings]).map(rings=>surface(rings,.028)))
 merge(lawns,district,res,new THREE.MeshLambertMaterial({color:'#91a474',side:THREE.DoubleSide}),'Mapped hillside green areas')
 monument(district,res);vegetation(district,res);group.add(district)
}

