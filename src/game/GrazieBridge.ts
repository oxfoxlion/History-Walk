import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import landscape from '../content/florence-landscape.json'

type Resource=T.BufferGeometry|T.Material|T.Texture
type Pt=[number,number]
type Section=[number,number,number]
type Mat='concrete'|'railStone'|'pietraforte'|'asphalt'|'paving'|'curb'|'iron'|'lamp'|'paint'
const bridge=landscape.bridges.find(b=>b.name==='Ponte alle Grazie')!
const a=bridge.line[0],end=bridge.line[bridge.line.length-1],cx=(a[0]+end[0])/2,cz=-(a[1]+end[1])/2
const len=Math.hypot(end[0]-a[0],end[1]-a[1]),ux=(end[0]-a[0])/len,uz=-(end[1]-a[1])/len
const transform=new T.Matrix4().makeRotationY(Math.atan2(-uz,ux));transform.setPosition(cx,0,cz)
const ring:Pt[]=bridge.rings[0].map(([x,n])=>[(x-cx)*ux+(-n-cz)*uz,(x-cx)*(-uz)+(-n-cz)*ux])
// Four paired water-facing triangular projections in the municipal/OSM bridge ring.

const tips=[-44.3,-12.0,17.54,46.72]
const xMin=Math.min(...ring.map(p=>p[0])),xMax=Math.max(...ring.map(p=>p[0]))
const bounds=[xMin,...tips,xMax]
const edgeAt=(x:number,side:number)=>{
  const hits:number[]=[]
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if((a[0]<=x&&b[0]>x)||(b[0]<=x&&a[0]>x))hits.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))}
  return hits.length?(side>0?Math.max(...hits):Math.min(...hits)):side>0?7.5:-6.7
}
function shape(p:Pt[]){const s=new T.Shape();s.moveTo(...p[0]);p.slice(1).forEach(x=>s.lineTo(...x));s.closePath();return s}
// Sutherland-Hodgman: only clip by the cross-section limits, so the bridge footprint
// remains exact including its four pairs of pointed cutwaters and flared approach ends.
function clip(p:Pt[],height:number,keepAbove:boolean){const out:Pt[]=[];const inside=(v:Pt)=>keepAbove?v[1]>=height:v[1]<=height
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],ai=inside(a),bi=inside(b);if(ai)out.push(a);if(ai!==bi)out.push([a[0]+(height-a[1])*(b[0]-a[0])/(b[1]-a[1]),height])}return out}
function texture(kind:'asphalt'|'paving'|'pietraforte'){
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d')!;let seed=4592;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};const gray=(g:number)=>`rgb(${g},${g},${g})`
  if(kind==='asphalt'){const img=ctx.createImageData(512,512);for(let i=0;i<512*512;i++){const v=213+Math.floor(rnd()*37)-(rnd()<.05?19:0);img.data[i*4]=img.data[i*4+1]=img.data[i*4+2]=v;img.data[i*4+3]=255}ctx.putImageData(img,0,0)}
  else{ctx.fillStyle=gray(kind==='paving'?178:130);ctx.fillRect(0,0,512,512);const rows=kind==='paving'?10:8,h=512/rows;for(let i=0;i<rows;i++){let x=(i%2?-.7:0)*h;while(x<512){const w=h*(1.22+rnd()*.45),v=Math.floor((kind==='paving'?216:181)+rnd()*30);ctx.fillStyle=gray(v);ctx.fillRect(x+1,i*h+1,w-2,h-2);ctx.fillStyle=gray(v+10);ctx.fillRect(x+2,i*h+2,w-4,1);x+=w}}}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t
}
export function addGrazieBridge(parent:T.Group,resources:Resource[]){
  const group=new T.Group();group.name='Ponte alle Grazie • rebuilt 1957 • five spans'
  const maps={asphalt:texture('asphalt'),paving:texture('paving'),pietraforte:texture('pietraforte')}
  resources.push(...Object.values(maps))
  const palette:Record<Mat,string>={concrete:'#d4c7ad',railStone:'#c1b49d',pietraforte:'#9b8764',asphalt:'#646768',paving:'#bfb9ae',curb:'#a9a59c',iron:'#44494a',lamp:'#edece4',paint:'#e5e2d9'}
  const mats=Object.fromEntries(Object.entries(palette).map(([k,color])=>[k,new T.MeshLambertMaterial({color,map:maps[k as keyof typeof maps]??null,side:T.DoubleSide})])) as Record<Mat,T.MeshLambertMaterial>
  mats.asphalt.userData.weatherSurface='ground';mats.paving.userData.weatherSurface='ground';mats.lamp.name='Glass bluegrey'
  const batches:Partial<Record<Mat,T.BufferGeometry[]>>={}
  const add=(key:Mat,g:T.BufferGeometry)=>{g.applyMatrix4(transform);if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}if(!g.getAttribute('uv'))g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));(batches[key]??=[]).push(g)}
  const block=(k:Mat,x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>{if(w<=0||h<=0||d<=0)return;const g=new T.BoxGeometry(w,h,d);if(angle)g.rotateY(angle);g.translate(x,y,z);add(k,g)}
  const segment=(k:Mat,a:Pt,b:Pt,y:number,h:number,w:number)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);block(k,(a[0]+b[0])/2,y,(a[1]+b[1])/2,l,h,w,Math.atan2(-dz,dx))}
  const horizontal=(k:Mat,p:Pt[],y:number)=>{if(p.length<3)return;const g=new T.ShapeGeometry(shape(p));g.rotateX(Math.PI/2);g.translate(0,y,0);const a=g.getAttribute('position'),uv=g.getAttribute('uv');for(let i=0;i<a.count;i++)uv.setXY(i,a.getX(i)/2.6,a.getZ(i)/2.6);add(k,g)}
  const quadMesh=(k:Mat,sections:Section[][],scale=2.6)=>{
    const pos:number[]=[],uv:number[]=[];for(let i=1;i<sections.length;i++)for(let j=0;j<sections[i].length;j++){
      const a=sections[i-1][j],b=sections[i-1][(j+1)%sections[i].length],c=sections[i][j],d=sections[i][(j+1)%sections[i].length]
      const av=Math.hypot(a[0]-b[0],a[2]-b[2]),cv=Math.hypot(c[0]-d[0],c[2]-d[2]);for(const [v,u] of [[a,0],[b,av],[c,0],[b,av],[d,cv],[c,0]] as [Section,number][]){pos.push(...v);uv.push(u/scale,v[1]/scale)}
    }const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();add(k,g)
  }
  // Exact perimeter slab. The outer pale fascia is deliberately thin: the visible
  // curved load-bearing underside is modeled separately rather than a rectangular block.
  const slab=new T.ExtrudeGeometry(shape(ring),{depth:.33,bevelEnabled:false,steps:1});slab.rotateX(Math.PI/2);slab.translate(0,.07,0);add('concrete',slab)
  // OSM way 118807859: asphalt, two lanes; adjoining carriageway width 9m.
  // Published architectural survey records 2.60m sidewalks on either side.
  const lo=-4.30,hi=4.70
  horizontal('asphalt',clip(clip(ring,lo,true),hi,false),.084)
  horizontal('paving',clip(ring,lo,false),.174);horizontal('paving',clip(ring,hi,true),.174)
  for(const z of [lo,hi])segment('curb',[xMin+1.05,z],[xMax-.55,z],.122,.112,.15)
  // Centre separation is subtle; public imagery shows a two-way asphalt road.
  for(const z of [.105,.295])block('paint',(xMin+xMax)/2,.094,z,xMax-xMin-7,.006,.075)
  // Four sculpted stone piers stand exactly at the mapped paired plan protrusions.
  for(const x of tips){
    const near=ring.filter(p=>Math.abs(p[0]-x)<1.35),low=Math.min(...near.map(p=>p[1])),high=Math.max(...near.map(p=>p[1]))
    const make=(y:number,w:number,z0:number,z1:number):Section[]=>[[x-w,y,z0+1.9],[x,y,z0],[x+w,y,z0+1.9],[x+w,y,z1-1.9],[x,y,z1],[x-w,y,z1-1.9]]
    const base=make(-5.32,2.08,low-.43,high+.43),foot=make(-4.72,2.04,low-.34,high+.34),top=make(-.22,1.02,low,high)
    quadMesh('pietraforte',[base,foot,top],2.6)
    const skirt=make(-4.70,2.17,low-.52,high+.52);quadMesh('railStone',[make(-4.89,2.23,low-.59,high+.59),skirt,foot])
  }
  // Continuous variable-depth concrete shells, five shallow curved spans; deck
  // carries 2.6 m sidewalks as cantilevers. 64 samples across each span,
  // tapered width and shallow soffit profile; original geometric approximation.
  for(let i=0;i<5;i++){
    const start=bounds[i]+(i===0?1.30:0),finish=bounds[i+1]-(i===4?.35:0),sections:Section[][]=[]
    for(let j=0;j<=64;j++){
      const t=j/64,x=start+(finish-start)*t,clampX=T.MathUtils.clamp(x,xMin+.05,xMax-.05)
      // Ignore cutwater points when forming the horizontal girder width.
      const e0=T.MathUtils.clamp(edgeAt(clampX,-1),-7.0,-6.5)+.09,e1=T.MathUtils.clamp(edgeAt(clampX,1),7.15,7.8)-.09
      const soffit=-.63-2.38*Math.pow(Math.abs(2*t-1),2.65)
      sections.push([[x,-.08,e0],[x,-.34,e0+.10],[x,soffit,e0+1.65],[x,soffit,e1-1.65],[x,-.34,e1-.10],[x,-.08,e1]])
    }
    quadMesh('concrete',sections)
  }
  // Slab edge follows real surveyed perimeter; rail/solid sections based on street
  // views, with short openings around the triangular pier tips. Keep approaches open.

  const path=(side:number)=>ring.filter(p=>side*p[1]>4.5).sort((p,q)=>p[0]-q[0])
  for(const side of [-1,1]){
    const edge=path(side)
    const railAt=(x:number)=>{for(let i=1;i<edge.length;i++)if(x<=edge[i][0]){const a=edge[i-1],b=edge[i],t=T.MathUtils.clamp((x-a[0])/(b[0]-a[0]),0,1);return a[1]+(b[1]-a[1])*t-side*.13}return edge[edge.length-1][1]-side*.13}
    const from=edge[0][0]+.32,to=edge[edge.length-1][0]-.32
    const breaks=[from,to,...edge.map(p=>p[0]).filter(x=>x>from&&x<to),...tips.flatMap(x=>[x-.92,x+.92]),...bounds.slice(0,-1).flatMap((x,i)=>{const n=bounds[i+1],d=n-x;return[x+d*.28,x+d*.72]})].filter(x=>x>=from&&x<=to).sort((a,b)=>a-b)
    for(let j=1;j<breaks.length;j++){
      const x0=breaks[j-1],x1=breaks[j];if(x1-x0<.025)continue;const xm=(x0+x1)/2,i=bounds.findIndex((n,i)=>i<5&&xm>=n&&xm<=bounds[i+1]),t=(xm-bounds[Math.max(i,0)])/(bounds[Math.max(i,0)+1]-bounds[Math.max(i,0)]),isTip=tips.some(x=>Math.abs(xm-x)<.94)
      const solid=!isTip&&(t<.28||t>.72),p0:Pt=[x0,railAt(x0)],p1:Pt=[x1,railAt(x1)]
      if(solid){segment('railStone',p0,p1,.45,.55,.25);segment('railStone',p0,p1,.752,.075,.32);segment('iron',p0,p1,1.075,.077,.065);const length=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]),n=Math.max(1,Math.ceil(length/1.35));for(let k=0;k<=n;k++){const u=k/n;block('iron',T.MathUtils.lerp(p0[0],p1[0],u),.91,T.MathUtils.lerp(p0[1],p1[1],u),.041,.29,.045)}}
      else{segment('railStone',p0,p1,.212,.076,.24);segment('iron',p0,p1,.285,.046,.055);segment('iron',p0,p1,1.075,.077,.065);const l=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]),n=Math.max(1,Math.ceil(l/.165));for(let k=1;k<=n;k++){const u=(k-.5)/n;block('iron',T.MathUtils.lerp(p0[0],p1[0],u),.674,T.MathUtils.lerp(p0[1],p1[1],u),.026,.78,.026)}}
    }
    // Modern trumpet-shaped lamps, visually checked against recent street photos.
    for(const x of [xMin+5,...tips.map(x=>x+2.4),xMax-5]){const z=side>0?hi+.45:lo-.45
      const cylinder=(k:Mat,r1:number,r2:number,h:number,y:number,n=12)=>{const g=new T.CylinderGeometry(r1,r2,h,n);g.translate(x,y,z);add(k,g)}
      cylinder('iron',.10,.14,.22,.28);cylinder('iron',.046,.070,3.20,1.94);cylinder('lamp',.31,.08,.36,3.72,16);cylinder('iron',.34,.32,.07,3.93,16)
    }
  }
  for(const [key,parts] of Object.entries(batches) as [Mat,T.BufferGeometry[]][]){const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());if(g){const o=new T.Mesh(g,mats[key]);o.name='Grazie '+key;group.add(o);resources.push(g,mats[key])}}
  group.userData={spanCount:5,pierPositions:tips,footprint:'municipal GIS + OSM way 167368139',centerRoad:'OSM 118807859 asphalt two lanes',lengthM:xMax-xMin,railModel:'visual interpretation, not surveyed'};parent.add(group)
  return group
}

