import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {ShapeUtils,Vector2,Color} from 'three'
const sources=['florence','florence-hill-district','florence-hill-seam-restore','florence-hill-buildings-refinement','florence-landscape','florence-hill-terrain','pitti-plaza-terrain']
const hash=createHash('sha256').update(readFileSync('tools/build-overview.mjs'));for(const n of sources)hash.update(readFileSync('src/content/'+n+'.json'))
const sourceHash=hash.digest('hex')
const outFile='public/models/florence-overview.bin.gz',gridFile='src/content/overview-grid.json',mobileFile='public/models/florence-overview-mobile.json.gz',mobileRawFile='public/models/florence-overview-mobile.json'
if(existsSync(outFile)&&existsSync(gridFile)&&existsSync(mobileFile)&&existsSync(mobileRawFile)&&JSON.parse(readFileSync(gridFile,'utf8')).sourceHash===sourceHash){console.log('Overview geometry up to date');process.exit(0)}
const load=n=>JSON.parse(readFileSync('src/content/'+n+'.json','utf8').replace(/^\uFEFF/,''))
const city=load('florence'),hills=load('florence-hill-district'),seam=load('florence-hill-seam-restore'),ref=load('florence-hill-buildings-refinement'),land=load('florence-landscape'),dem=load('florence-hill-terrain'),pitti=load('pitti-plaza-terrain')
const [xmin,nmin,xmax,nmax]=city.bounds,zmin=-nmax,zmax=-nmin
const smooth=(a,b,v)=>{const u=Math.max(0,Math.min(1,(v-a)/(b-a)));return u*u*(3-2*u)}
function sample(g,x,z){const X=(x-g.x0)/g.step,Z=(z-g.z0)/g.step;if(X<0||Z<0||X>g.width-1||Z>g.height-1)return null;const i=Math.min(g.width-2,Math.floor(X)),j=Math.min(g.height-2,Math.floor(Z)),u=X-i,v=Z-j,a=g.values[j*g.width+i],b=g.values[(j+1)*g.width+i],c=g.values[j*g.width+i+1],d=g.values[(j+1)*g.width+i+1];return [a,b,c,d].some(q=>q==null)?null:u+v<=1?a+(c-a)*u+(b-a)*v:d+(b-d)*(1-u)+(c-d)*(1-v)}
function inside(x,n,r){let f=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>n)!=(b[1]>n)&&x<(b[0]-a[0])*(n-a[1])/(b[1]-a[1])+a[0])f=!f}return f}
function nativeHeight(x,z){let h=Math.max(0,sample(dem.near,x,z)??sample(dem.far,x,z)??0)*smooth(335,540,z);let p=sample(pitti,x,z);if(p!==null&&inside(x,-z,pitti.plazaPolygon))h=Math.max(0,p);return h}
const step=10,nx=Math.ceil((xmax-xmin)/step)+1,nz=Math.ceil((zmax-zmin)/step)+1,dx=(xmax-xmin)/(nx-1),dz=(zmax-zmin)/(nz-1)
const heights=Array.from({length:nx*nz},(_,i)=>nativeHeight(xmin+i%nx*dx,zmin+Math.floor(i/nx)*dz))
function ground(x,z){const X=Math.max(0,Math.min(nx-1,(x-xmin)/dx)),Z=Math.max(0,Math.min(nz-1,(z-zmin)/dz)),i=Math.min(nx-2,Math.floor(X)),j=Math.min(nz-2,Math.floor(Z)),u=X-i,v=Z-j,a=heights[j*nx+i],b=heights[(j+1)*nx+i],c=heights[j*nx+i+1],d=heights[(j+1)*nx+i+1];return u+v<=1?a+(c-a)*u+(b-a)*v:d+(b-d)*(1-u)+(c-d)*(1-v)}
let positions=[],colors=[],indices=[],cc=new Map()
function col(s){if(!cc.has(s)){const c=new Color(s);cc.set(s,[c.r,c.g,c.b].map(v=>Math.round(v*255)))}return cc.get(s)}
function vertex(x,y,z,c){const i=positions.length/3;positions.push(Math.round(x*10),Math.round(y*10),Math.round(z*10));colors.push(...col(c));return i}
function tri(a,b,c){indices.push(a,b,c)}
function quad(a,b,c,d,color){const i=vertex(...a,color),j=vertex(...b,color),k=vertex(...c,color),l=vertex(...d,color);tri(i,j,k);tri(i,k,l)}
function polygon(rings,height,color){let r=rings.map(q=>q.filter((p,i)=>i!==q.length-1||p[0]!==q[0][0]||p[1]!==q[0][1]));if(r[0].length<3)return;const vs=r.map(a=>a.map(p=>new Vector2(p[0],p[1]))),faces=ShapeUtils.triangulateShape(vs[0],vs.slice(1)),pts=r.flat(),start=positions.length/3;for(const [x,n] of pts)vertex(x,height(x,-n),-n,color);for(const f of faces)tri(...f.map(i=>i+start))}
let greenGrid=new Map();const green=[...land.green,...hills.greens].filter(g=>g.rings?.[0]?.length)
for(const g of green){const r=g.rings[0],xs=r.map(p=>p[0]),ns=r.map(p=>p[1]);for(let i=Math.floor(Math.min(...xs)/50);i<=Math.floor(Math.max(...xs)/50);i++)for(let j=Math.floor(Math.min(...ns)/50);j<=Math.floor(Math.max(...ns)/50);j++){const k=i+':'+j,a=greenGrid.get(k)||[];a.push(g);greenGrid.set(k,a)}}
function isGreen(x,n){return (greenGrid.get(Math.floor(x/50)+':'+Math.floor(n/50))||[]).some(g=>inside(x,n,g.rings[0])&&!g.rings.slice(1).some(r=>inside(x,n,r)))}
const baseColors=['#dfcfb6','#e0d0b8','#dfceb6','#e1d1ba'],greenColors=['#a5b77d','#a4b37a','#a4b77c','#a7b67e']
for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const x=xmin+i*dx,z=zmin+j*dz,h=[heights[j*nx+i],heights[(j+1)*nx+i],heights[j*nx+i+1],heights[(j+1)*nx+i+1]],c=(isGreen(x+dx/2,-z-dz/2)?greenColors:baseColors)[(i*71+j*17)%4],a=vertex(x,h[0],z,c),b=vertex(x,h[1],z+dz,c),d=vertex(x+dx,h[2],z,c),e=vertex(x+dx,h[3],z+dz,c);tri(a,b,d);tri(d,b,e)}
for(const r of land.water)polygon([r],()=>.3,'#456f72')
for(const b of land.bridges)polygon(b.rings,()=>1.0,'#c9b494')
const oldPaths=new Set(),roads=[...hills.paths,...land.streets.map(g=>({...g,width:4.2,kind:'street'}))]
for(const r of roads){if(!r.points?.length)continue;const key=r.points.map(p=>p.join(',')).join(';');if(oldPaths.has(key))continue;oldPaths.add(key);const w=(r.width??4.2)/2,c=r.kind==='footway'||r.kind==='path'||r.kind==='steps'?'#dcd1b2':'#bdb4a9';for(let i=1;i<r.points.length;i++){const [x,n]=r.points[i-1],[xx,nn]=r.points[i],vx=xx-x,vz=n-nn,L=Math.hypot(vx,vz);if(L<.1)continue;const k=Math.ceil(L/6),ox=-vz/L*w,oz=vx/L*w;for(let j=0;j<k;j++){const a=x+vx*j/k,b=-n+vz*j/k,d=x+vx*(j+1)/k,e=-n+vz*(j+1)/k;const p=(x,z)=>{x=Math.max(xmin,Math.min(xmax,x));z=Math.max(zmin,Math.min(zmax,z));return [x,ground(x,z)+.22,z]};if(Math.max(a,d)+w<xmin||Math.min(a,d)-w>xmax||Math.max(b,e)+w<zmin||Math.min(b,e)-w>zmax)continue;quad(p(a+ox,b+oz),p(d+ox,e+oz),p(d-ox,e-oz),p(a-ox,b-oz),c)}}}
for(const b of land.bridges)polygon(b.rings,()=>1.2,'#c9b494')
const walls=['#c59b7a','#dfbc91','#b99176','#ddc9a4','#ba8873','#e1cec0'],fallback=['#b88f81','#bd9383','#ac8982','#c7a195','#b69a90']
const raised=new Map(hills.buildings.filter(b=>b.existing).map(b=>[b.id,b.base]))
const buildingList=[...city.buildings,...hills.buildings.filter(b=>!b.existing),...seam.buildings]
let count=0,roofMeshes=0
for(const b of buildingList){
 const a=b.polygons[0][0][0],key=b.id+'@'+Math.round(a[0]*1000)+','+Math.round(a[1]*1000),r=ref.records[key]??seam.records[key],hash=[...b.id].reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0)
 const base=b.base??raised.get(b.id)??0,h=r?.eave??b.height,top=base+h,roof=r?.roofColor??b.roofColor??fallback[hash%fallback.length],wall=walls[hash%walls.length]
 for(const rings of b.polygons){
  for(const ring of rings)for(let i=0;i<ring.length;i++){const [x,n]=ring[i],[xx,nn]=ring[(i+1)%ring.length];if(Math.hypot(x-xx,n-nn)<.08)continue;quad([x,base,-n],[xx,base,-nn],[xx,top,-nn],[x,top,-n],wall)}
  if(!r?.mesh?.length)polygon(rings,()=>top,roof)
 }
 if(r?.mesh?.length){for(const m of r.mesh){const start=positions.length/3;for(const [x,n,y] of m.v)vertex(x,base+y,-n,roof);for(const f of m.f)tri(...f.map(i=>start+i))}roofMeshes++}
 count++
}
// Distinctive civic silhouettes, at their mapped footprint/landmark coordinates.
// The detailed actual meshes remain in the walk/fly runtime.
function box(x,z,width,depth,bottom,h,c){const a=[x-width/2,bottom,z-depth/2],b=[x+width/2,bottom,z-depth/2],d=[x-width/2,bottom,z+depth/2],e=[x+width/2,bottom,z+depth/2],up=p=>[p[0],p[1]+h,p[2]];quad(a,b,up(b),up(a),c);quad(b,e,up(e),up(b),c);quad(e,d,up(d),up(e),c);quad(d,a,up(a),up(d),c);quad(up(a),up(d),up(e),up(b),c)}
function dome(x,z,r,y,h,color,N=16){let levels=8,previous=[];for(let j=0;j<=levels;j++){let t=j/levels,rad=r*Math.cos(t*Math.PI/2),Y=y+h*Math.sin(t*Math.PI/2),ring=[];for(let i=0;i<N;i++){const a=i/N*Math.PI*2;ring.push(vertex(x+Math.cos(a)*rad,Y,z+Math.sin(a)*rad,color))}if(j)for(let i=0;i<N;i++){let k=(i+1)%N;tri(previous[i],ring[i],ring[k]);tri(previous[i],ring[k],previous[k])}previous=ring}}
dome(62,-343,21.6,48,40,'#a26550',8);box(62,-343,6,6,88,12,'#e1d4b7')
box(27.90587,-309.970448,13,13,45,37,'#ded3b9')
box(75,99,8,8,31,62,'#c6a47c');box(75,99,13,13,89,7,'#bc9b75')
const P=Buffer.from(new Int16Array(positions).buffer),C=Buffer.from(new Uint8Array(colors).buffer),I=Buffer.from(new Uint32Array(indices).buffer)
const header=Buffer.alloc(16);header.write('HWM1');header.writeUInt32LE(positions.length/3,4);header.writeUInt32LE(indices.length,8);header.writeUInt32LE(count,12)
const pad=Buffer.alloc((4-(16+P.length+C.length)%4)%4)
const out=Buffer.concat([header,P,C,pad,I]);writeFileSync(outFile,gzipSync(out,{level:9}))
writeFileSync(gridFile,JSON.stringify({sourceHash,bounds:city.bounds,spawn:city.spawn,nx,nz,dx,dz,heights:heights.map(h=>Math.round(h*10)),count,roofMeshes}))
writeFileSync('src/content/overview-points.ts','/* Generated from the current municipal/OSM hill dataset. */\nexport const piazzaleView='+JSON.stringify(hills.piazzale.view)+'\nexport const boboliSummit='+JSON.stringify(hills.boboli)+'\n')
console.log(JSON.stringify({count,roofMeshes,vertices:positions.length/3,triangles:indices.length/3,bytes:out.length}))


// Phone overview: compact vector paths from exactly the same footprints.
// It is deliberately top-down Canvas2D, not a WebGL scene; the full 3D game
// still loads on user intent. Quantize to 0.5m for compact source paths.
function pathRing(r,closed=true){
 const points=r.map(([x,n])=>[Math.round(x*2)/2,Math.round(-n*2)/2])
 return points.map(([x,z],i)=>(i?'L':'M')+x+','+z).join('')+(closed?'Z':'')
}
function polygonPath(rings){
 return rings.map((r,i)=>{const area=r.reduce((sum,a,j)=>{const b=r[(j+1)%r.length];return sum+a[0]*b[1]-a[1]*b[0]},0);return pathRing((area>=0)!==(i>0)?r:r.slice().reverse())}).join('')
}
const mobileRoofGroups=new Map()
for(const b of buildingList){
 const a=b.polygons[0][0][0],key=b.id+'@'+Math.round(a[0]*1000)+','+Math.round(a[1]*1000),r=ref.records[key]??seam.records[key],hash=[...b.id].reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0)
 const roof=r?.roofColor??b.roofColor??fallback[hash%fallback.length]
 const col=roof.match(/^#[0-9a-f]{6}$/i)?'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(roof.slice(i,i+2),16)/22)*22).toString(16).padStart(2,'0')).join(''):'#bd9383'
 const paths=mobileRoofGroups.get(col)||[];paths.push(b.polygons.map(polygonPath).join(''));mobileRoofGroups.set(col,paths)
}
const mobile={
 version:1,bounds:city.bounds,count:buildingList.length,
 buildings:[...mobileRoofGroups].map(([color,paths])=>[color,paths.join('')]),
 green:[...land.green,...hills.greens].map(g=>polygonPath(g.rings)).join(''),
 water:land.water.map(r=>polygonPath([r])).join(''),
 bridges:land.bridges.map(b=>polygonPath(b.rings)).join(''),
 roads:[...land.streets,...hills.paths].filter(r=>r.points?.length>1).map(r=>pathRing(r.points,false)).join('')
}
const mobileJSON=Buffer.from(JSON.stringify(mobile)),packedMobile=gzipSync(mobileJSON,{level:9})
writeFileSync(mobileFile,packedMobile)
writeFileSync(mobileRawFile,mobileJSON)
console.log('Mobile overview '+mobile.count+' footprints, '+packedMobile.length+' compressed bytes')
