import * as THREE from 'three'
import {RoadSurfaceLayer} from './RoadSurface'
import {addGrazieBridge} from './GrazieBridge'
import {addArnoGardens} from './ArnoGardens'
import {addVasariExterior} from './VasariExterior'
import { addGardenDetails } from './Garden'
import {addSignoriaMarket} from './SignoriaMarket'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import data from '../content/florence-landscape.json'
import life from '../content/florence-city-life.json'
import cityData from '../content/florence.json'
import pitti from '../content/pitti-palace.json'
import { addJewelerBay,jewelerPalette,type JewelerMaterial } from './BridgeJeweler'
import {groundHeight,drapeTerrainGeometry} from './Terrain'
import {addPittiForecourt} from './PittiForecourt'
import {addHillDistrict,hillSurfaceMode} from './HillDistrict'
export const landscape=data
type Res=THREE.BufferGeometry|THREE.Material|THREE.Texture
type Point=number[]
const inRing=(x:number,y:number,r:Point[])=>{
  let inside=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[i],b=r[j]
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  return inside
}
const boxOf=(r:Point[])=>[Math.min(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),Math.max(...r.map(p=>p[0])),Math.max(...r.map(p=>p[1]))]
const waters=data.water.map(r=>({r,b:boxOf(r)}))
const decks=data.bridges.flatMap(b=>b.rings.map(r=>({r,b:boxOf(r)})))
function contains(x:number,y:number,o:{r:Point[],b:number[]}){
  return x>=o.b[0]&&x<=o.b[2]&&y>=o.b[1]&&y<=o.b[3]&&inRing(x,y,o.r)
}
export function isDryLand(x:number,z:number){
  const y=-z
  return !waters.some(o=>contains(x,y,o))||decks.some(o=>contains(x,y,o))
}
export function pointInWater(x:number,z:number){return waters.some(o=>contains(x,-z,o))}
const lineRecords=data.streets.map(s=>({...s,b:boxOf(s.points)}))
export function streetNameAt(x:number,z:number){
  const y=-z;let name='',best=24*24
  for(const s of lineRecords){
    if(x<s.b[0]-24||x>s.b[2]+24||y<s.b[1]-24||y>s.b[3]+24)continue
    for(let i=1;i<s.points.length;i++){
      const a=s.points[i-1],b=s.points[i],dx=b[0]-a[0],dy=b[1]-a[1]
      const t=THREE.MathUtils.clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(1e-9,dx*dx+dy*dy),0,1)
      const d=(x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2
      if(d<best){best=d;name=s.name}
    }
  }
  return name
}
// The river-facing streets are lined with stone spallette; the Uffizi
// terrace instead has a stone balustrade. Sample the mapped shoreline and
// leave cross-river bridge entrances completely clear.
const bankStreets=lineRecords.filter(s=>/^Lungarno/i.test(s.name))
function segmentDist(x:number,y:number,a:Point,b:Point){
  const dx=b[0]-a[0],dy=b[1]-a[1],tt=THREE.MathUtils.clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(dx*dx+dy*dy,1e-9),0,1)
  return Math.hypot(x-a[0]-tt*dx,y-a[1]-tt*dy)
}
export const riverParapets=data.water.flatMap(r=>r.flatMap((a,i)=>{
  const b=r[(i+1)%r.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  if(length<.15)return []
  const [xmin,ymin,xmax,ymax]=cityData.bounds
  if([xmin,xmax].some(edge=>Math.abs(a[0]-edge)<1.8&&Math.abs(b[0]-edge)<1.8)||[ymin,ymax].some(edge=>Math.abs(a[1]-edge)<1.8&&Math.abs(b[1]-edge)<1.8))return []
  const count=Math.max(1,Math.ceil(length/3.2)); const result:{x:number,z:number,length:number,yaw:number,baluster:boolean}[]=[]
  for(let j=0;j<count;j++){
    const u=(j+.5)/count,x=a[0]+dx*u,y=a[1]+dy*u
    if(decks.some(o=>contains(x,y,o)||o.r.some((p,k)=>segmentDist(x,y,p,o.r[(k+1)%o.r.length])<2.0)))continue
    let nearest='',d=34
    for(const street of bankStreets){
      if(x<street.b[0]-34||x>street.b[2]+34||y<street.b[1]-34||y>street.b[3]+34)continue
      for(let n=1;n<street.points.length;n++){
        const dd=segmentDist(x,y,street.points[n-1],street.points[n]);if(dd<d){d=dd;nearest=street.name}
      }
    }
    if(!nearest)continue
    const nx=-dy/length,ny=dx/length,side=pointInWater(x+nx*.5,-(y+ny*.5))?-1:1
    result.push({x:x+nx*.18*side,z:-(y+ny*.18*side),length:length/count+.055,yaw:Math.atan2(dy,dx),baluster:/Anna Maria Luisa/i.test(nearest)})
  }
  return result
}))
export function nearRiverParapet(x:number,z:number,margin=.65){
  return riverParapets.some(p=>{
    if(Math.abs(x-p.x)>p.length/2+margin||Math.abs(z-p.z)>p.length/2+margin)return false
    const dx=x-p.x,dz=z-p.z,ux=Math.cos(p.yaw),uz=-Math.sin(p.yaw)
    const t=THREE.MathUtils.clamp(dx*ux+dz*uz,-p.length/2,p.length/2)
    return Math.hypot(dx-t*ux,dz-t*uz)<margin
  })
}
export function polygonShape(r:Point[]){
  const s=new THREE.Shape();if(r.length){s.moveTo(...r[0] as [number,number]);for(const [x,y] of r.slice(1))s.lineTo(x,y);s.closePath()}
  return s
}
function flatSurface(r:Point[],height:number,scale=4){
  const g=new THREE.ShapeGeometry(polygonShape(r));g.rotateX(-Math.PI/2);g.translate(0,height,0)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/scale,p.getZ(i)/scale)
  return g
}
export function landscapeGround(bounds:number[]){
  const [xmin,ymin,xmax,ymax]=bounds
  const s=polygonShape([[xmin-60,ymin-60],[xmax+60,ymin-60],[xmax+60,ymax+60],[xmin-60,ymax+60]])
  for(const r of data.water){
    const h=new THREE.Path();h.moveTo(r[0][0],r[0][1]);for(const [x,y] of r.slice(1))h.lineTo(x,y);h.closePath();s.holes.push(h)
  }
  const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g
}
function waterTexture(){
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#a4b9b2';ctx.fillRect(0,0,128,128)
  let seed=42
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<70;i++){
    const y=rand()*128,x=rand()*128,l=10+rand()*35
    ctx.strokeStyle='rgba(238,250,242,'+(0.03+rand()*.12)+')';ctx.lineWidth=.6+rand()
    ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+l*.3,y-1,x+l*.65,y+1,x+l,y);ctx.stroke()
  }
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t
}
type MaterialKey='stone'|'cream'|'ochre'|'rose'|'roof'|'dark'|'gold'|'metal'|'tram'|'glass'|'tramRed'|'tramSilver'|'white'|'bronze'|JewelerMaterial
export class CityLandscape{
  readonly group=new THREE.Group()
  readonly seats:Array<{x:number;z:number;yaw:number;height:number}>=[]
  private resources:Res[]=[]
  private waterMap=waterTexture()
  private roadSurfaces?:RoadSurfaceLayer
  private vasariMap?:THREE.Group
  private tram=new THREE.Group()
  private tramCars:THREE.Group[]=[]
  private tramPath:THREE.Vector3[]=[]
  private tramDistance=0
  private tramLength=0
  private tramDirection=1
  private batches=new Map<MaterialKey,THREE.BufferGeometry[]>()
  private mats:Record<MaterialKey,THREE.MeshLambertMaterial>
  constructor(scene:THREE.Scene,paving?:THREE.Texture,lean=false){
    const palette:Record<MaterialKey,string>={stone:'#a39b8d',cream:'#e4d3ae',ochre:'#bf9563',rose:'#be927b',roof:'#a3573d',dark:'#54443c',gold:'#c9a15c',metal:'#677477',tram:'#ece7db',glass:'#415b68',tramRed:'#ab3037',tramSilver:'#d0d2d0',white:'#e9e3d7',bronze:'#65725e',...jewelerPalette}
    this.mats=Object.fromEntries(Object.entries(palette).map(([k,color])=>[k,new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide})])) as typeof this.mats
    // Material-level warm illumination instead of expensive point lights per boutique.
    this.mats.shopWarm.emissive.set('#d7a767');this.mats.shopWarm.emissiveIntensity=.23
    this.mats.shopIvory.emissive.set('#b9935c');this.mats.shopIvory.emissiveIntensity=.14
    this.mats.shopLight.emissive.set('#ffcd82');this.mats.shopLight.emissiveIntensity=.95
    this.mats.shopBrass.emissive.set('#ad7c27');this.mats.shopBrass.emissiveIntensity=.20
    this.resources.push(...Object.values(this.mats),this.waterMap)
    const waterMat=new THREE.MeshLambertMaterial({color:'#577c83',map:this.waterMap,side:THREE.DoubleSide})
    waterMat.userData.weatherSurface='water';this.resources.push(waterMat)
    for(const ring of data.water){
      const g=flatSurface(ring,-4.8,10)
      const mesh=new THREE.Mesh(g,waterMat);this.group.add(mesh);this.resources.push(g)
      const vertices:number[]=[]
      for(let i=0;i<ring.length;i++){
        const [x,y]=ring[i],[x2,y2]=ring[(i+1)%ring.length]
        vertices.push(x,0,-y,x2,0,-y2,x2,-5,-y2,x,0,-y,x2,-5,-y2,x,-5,-y)
      }
      const wall=new THREE.BufferGeometry();wall.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));wall.computeVertexNormals()
      const mat=new THREE.MeshLambertMaterial({color:'#9f927d',side:THREE.DoubleSide})
      this.group.add(new THREE.Mesh(wall,mat));this.resources.push(wall,mat)
    }
    const greens:THREE.BufferGeometry[]=[]
    for(const area of data.green??[]){
      if((area as {hillExtension?:boolean}).hillExtension||!area.rings.length||area.rings[0].every(([x,y])=>x>600||y<-700))continue
      const shape=polygonShape(area.rings[0]);for(const r of area.rings.slice(1)){const h=new THREE.Path();h.moveTo(r[0][0],r[0][1]);for(const [x,y] of r.slice(1))h.lineTo(x,y);h.closePath();shape.holes.push(h)}
      const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);g.translate(0,.025,0);const draped=drapeTerrainGeometry(g,6);if(draped.index){const q=draped.toNonIndexed();draped.dispose();greens.push(q)}else greens.push(draped)
    }
    if(greens.length){const g=mergeGeometries(greens);greens.forEach(p=>p.dispose());if(g){const m=new THREE.MeshLambertMaterial({color:'#839669',side:THREE.DoubleSide});this.group.add(new THREE.Mesh(g,m));this.resources.push(g,m)}}
    addPittiForecourt(this.group,this.resources)
    addHillDistrict(this.group,this.resources,lean)
    this.roadSurfaces=new RoadSurfaceLayer(this.group,this.resources)
    for(const b of data.bridges)this.addBridge(b,paving)
    this.addRiverParapets()
    this.vasariMap=addVasariExterior(this.group,this.resources)
    this.addNeptuneFountain()
    addSignoriaMarket(this.group,this.resources)
    this.addTrees()
    addArnoGardens(this.group,this.resources)
    addGardenDetails(this.group,this.resources)
    this.addTram()
    for(const [key,parts] of this.batches){
      const g=mergeGeometries(parts);parts.forEach(p=>p.dispose())
      if(g){this.group.add(new THREE.Mesh(g,this.mats[key]));this.resources.push(g)}
    }
    this.batches.clear();scene.add(this.group)
  }
  private batch(key:MaterialKey,g:THREE.BufferGeometry,matrix?:THREE.Matrix4){
    if(matrix)g.applyMatrix4(matrix)
    if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}
    if(!g.getAttribute('uv'))g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2))
    const a=this.batches.get(key)??[];a.push(g);this.batches.set(key,a)
  }
  private block(key:MaterialKey,x:number,y:number,z:number,w:number,h:number,d:number,m?:THREE.Matrix4){
    const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);this.batch(key,g,m)
  }
  private addRiverParapets(){
    for(const p of riverParapets){
      const m=new THREE.Matrix4().makeRotationY(p.yaw);m.setPosition(p.x,0,p.z)
      if(!p.baluster){
        this.block('stone',0,.48,0,p.length,.96,.42,m)
        this.block('cream',0,1.01,0,p.length+.025,.12,.54,m)
      }else{
        this.block('stone',0,.10,0,p.length,.20,.48,m)
        this.block('cream',0,1.02,0,p.length+.02,.15,.48,m)
        const count=Math.max(1,Math.round(p.length/.72))
        for(let i=0;i<count;i++){
          const x=-p.length/2+(i+.5)*p.length/count
          this.block('stone',x,.34,0,.20,.27,.25,m)
          this.block('cream',x,.62,0,.13,.38,.20,m)
          this.block('stone',x,.87,0,.20,.14,.25,m)
        }
      }
    }
  }
  private addBridge(b:typeof data.bridges[number],paving?:THREE.Texture){
    if(b.name==='Ponte alle Grazie'){addGrazieBridge(this.group,this.resources);return}
    if(b.line.length<2)return
    const a=b.line[0],end=b.line[b.line.length-1],dx=end[0]-a[0],dz=-(end[1]-a[1]),length=Math.hypot(dx,dz)
    if(length<4)return
    const cx=(a[0]+end[0])/2,cz=-(a[1]+end[1])/2,ux=dx/length,uz=dz/length
    const cross=b.rings.flat().map(p=>(p[0]-cx)*(-uz)+(-p[1]-cz)*ux)
    const width=THREE.MathUtils.clamp(Math.max(...cross)-Math.min(...cross),5.8,22)
    const matrix=new THREE.Matrix4().makeRotationY(Math.atan2(-uz,ux));matrix.setPosition(cx,0,cz)
    const deckMat=new THREE.MeshLambertMaterial({color:'#dedbd3',map:paving??null,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    deckMat.userData.weatherSurface='ground';this.resources.push(deckMat)
    for(const r of b.rings){const g=flatSurface(r,.11,3);this.group.add(new THREE.Mesh(g,deckMat));this.resources.push(g)}
    const old=b.name==='Ponte Vecchio',modern=b.name==='Ponte alle Grazie'||b.name==='Ponte Amerigo Vespucci'
    if(!modern){
      const s=new THREE.Shape();s.moveTo(-length/2,-4.9)
      const spans=b.name==='Ponte alla Carraia'?5:3,segment=length/spans
      for(let i=0;i<spans;i++){
        const left=-length/2+i*segment+1.0
        s.lineTo(left,-4.9)
        for(let j=1;j<=18;j++){
          const t=j/18;s.lineTo(left+(segment-2)*t,-4.9+Math.pow(Math.sin(Math.PI*t),.75)*3.9)
        }
        s.lineTo(-length/2+(i+1)*segment,-4.9)
      }
      s.lineTo(length/2,.1);s.lineTo(-length/2,.1);s.closePath()
      const g=new THREE.ExtrudeGeometry(s,{depth:width,bevelEnabled:false,steps:1});g.translate(0,0,-width/2);this.batch('stone',g,matrix)
    }else{
      this.block('stone',0,-.9,0,length,1.8,width,matrix)
      for(let i=1;i<5;i++)this.block('stone',-length/2+i*length/5,-3.4,0,2.5,5.0,width*.7,matrix)
    }
    if(!old){for(const side of [-1,1])this.block('stone',0,.53,side*width/2,length,.86,.28,matrix)}
    if(old){
      // Actual mapped walkway outline is ~5 m wide on the shop-lined stretches,
      // broadening in the central viewing plaza. Align shop fronts to its edges
      // rather than the bridge's maximum width, keeping the real lane unobstructed.
      const localRings=b.rings.map(r=>r.map(p=>[(p[0]-cx)*ux+(-p[1]-cz)*uz,(p[0]-cx)*(-uz)+(-p[1]-cz)*ux]))
      const edgeAt=(x:number,side:number)=>{
        const intersections:number[]=[]
        for(const ring of localRings)for(let i=0;i<ring.length;i++){
          const a=ring[i],v=ring[(i+1)%ring.length]
          if((a[0]<=x&&x<v[0])||(v[0]<=x&&x<a[0]))intersections.push(a[1]+(v[1]-a[1])*(x-a[0])/(v[0]-a[0]))
        }
        return intersections.length?(side>0?Math.max(...intersections):Math.min(...intersections)):side*width/2
      }
      // Preserve stone railings across the open plaza and at the bridge ends;
      // remove continuous low walls from the storefronts so doors/vitrines read open.
      for(const side of [-1,1])for(const [a,z] of [[-length/2+1.5,-53.5],[-14.35,5.55],[46.75,length/2-1.5]]){
        const n=Math.max(1,Math.ceil((z-a)/1.7))
        for(let i=0;i<n;i++){
          const x=a+(i+.5)*(z-a)/n,seg=(z-a)/n
          const edge=edgeAt(x,side)
          this.block('stone',x,.53,edge+side*.10,Math.max(.2,seg-.020),.86,.23,matrix)
          this.block('cream',x,1.005,edge+side*.1,Math.max(.2,seg-.016),.10,.30,matrix)
        }
      }
      // Original daytime geometric shops. Italian labels describe merchandise,
      // not actual businesses or verified opening hours.
      for(const side of [-1,1]){
        let index=side<0?0:13
        for(const [a,z,count] of [[-53.30,-14.45,7],[5.80,46.55,7]]){
          const bay=(z-a)/count,w=bay-.10
          for(let i=0;i<count;i++,index++){
            const x=a+(i+.5)*bay
            const samples=[edgeAt(x-w/2,side),edgeAt(x,side),edgeAt(x+w/2,side)]
            const face=(side>0?Math.max(...samples):Math.min(...samples))+side*.10
            const shopDepth=3.38,czLocal=face+side*shopDepth/2,h=4.72+(index%3)*.38
            const key:MaterialKey=index%3===0?'rose':index%3===1?'cream':'ochre'
            // Upper storey and outward shuttered windows remain traditional geometry.
            this.block(key,x,(h+3.23)/2,czLocal,w,h-3.23,shopDepth,matrix)
            this.block(key,x,1.61,face+side*(shopDepth+.055),w-.055,3.22,.12,matrix)
            const cross=new THREE.Shape();cross.moveTo(-1.86,h);cross.lineTo(1.86,h);cross.lineTo(0,h+.97);cross.closePath()
            const roof=new THREE.ExtrudeGeometry(cross,{depth:w+.04,bevelEnabled:false});roof.rotateY(Math.PI/2);roof.translate(x-(w+.04)/2,0,czLocal);this.batch('roof',roof,matrix)
            for(const xx of [-w*.25,w*.25])for(const out of [-side,side]){
              const windowZ=out===side?face+side*(shopDepth+.115):face-side*.035
              const yy=h-.77
              this.block('cream',x+xx,yy,windowZ,1.00,.96,.085,matrix)
              this.block('glass',x+xx,yy,windowZ+out*.06,.69,.74,.055,matrix)
              for(const dx of [-.52,.52])this.block('dark',x+xx+dx,yy,windowZ+out*.06,.22,.77,.055,matrix)
            }
            addJewelerBay(x,face,side,w,index,(k,xx,yy,zz,ww,hh,dd)=>this.block(k,xx,yy,zz,ww,hh,dd,matrix),(k,g)=>this.batch(k,g,matrix))
          }
        }
      }
      // The elevated Vasari corridor lies on the eastern (positive world X) bank side.
      // Keep its alignment continuous across the central open plaza, supported by the shops.
      const corridorAt=(x:number)=>edgeAt(-20,-1)+(edgeAt(20,-1)-edgeAt(-20,-1))*(x+20)/40-1.72
      // One sloped continuous prism along the axis: overlapping 4.7 m block segments
      // formerly laid identical top and bottom surfaces over each other every join.
      // Original continuous mapped exterior is emitted by VasariExterior.
      for(const x of [-13.7,-5.2,4.7])this.block('stone',x,2.62,corridorAt(x),.62,5.24,.67,matrix)
    }
  }
  private addNeptuneFountain(){
    // Real square location from public map way 159395911. Stone basin and
    // sculpture silhouettes are original simplified geometry, not a scanned statue.
    const x=61.25,z=52.1
    const cylinder=(key:MaterialKey,cx:number,y:number,cz:number,r:number,h:number,n=12,top=r)=>{const g=new THREE.CylinderGeometry(top,r,h,n);g.translate(cx,y,cz);this.batch(key,g)}
    cylinder('stone',x,.18,z,5.2,.36,8);cylinder('white',x,.48,z,4.92,.24,8)
    const basin=new THREE.RingGeometry(4.18,4.94,8);basin.rotateX(-Math.PI/2);basin.translate(x,.87,z);this.batch('white',basin)
    cylinder('glass',x,.65,z,4.22,.13,8);cylinder('white',x,1.24,z,1.6,1.0,8,1.38);cylinder('white',x,2.03,z,1.2,.65,8,.88)
    // Figurative sculpture is loaded as its independently modeled Signoria GLB.

  }
  private addTrees(){
    if(!data.trees.length)return
    const trunk=new THREE.CylinderGeometry(.17,.32,4.2,7),crown=new THREE.IcosahedronGeometry(1,1)
    const bark=new THREE.MeshLambertMaterial({color:'#816c49'}),leaves=new THREE.MeshLambertMaterial({color:'#617850'})
    const tm=new THREE.InstancedMesh(trunk,bark,data.trees.length),cm=new THREE.InstancedMesh(crown,leaves,data.trees.length*2)
    const dummy=new THREE.Object3D()
    data.trees.forEach(([x,y],i)=>{
      const s=.78+(i%4)*.13
      dummy.position.set(x,groundHeight(x,-y)+2.1*s,-y);dummy.scale.set(s,s,s);dummy.updateMatrix();tm.setMatrixAt(i,dummy.matrix)
      dummy.position.set(x,groundHeight(x,-y)+4.5*s,-y);dummy.scale.set(2.0*s,2.4*s,2.0*s);dummy.updateMatrix();cm.setMatrixAt(i*2,dummy.matrix)
      dummy.position.set(x+.65*s,groundHeight(x,-y)+5.7*s,-y-.3*s);dummy.scale.set(1.7*s,1.7*s,1.6*s);dummy.updateMatrix();cm.setMatrixAt(i*2+1,dummy.matrix)
    })
    this.group.add(tm,cm);this.resources.push(trunk,crown,bark,leaves)
  }
  private addTram(){
    // Rails follow actual municipal alignment; the miniature tram is a simulated
    // vehicle, not live transit tracking or an exact operator vehicle replica.
    const segs=life.tram.routeSegments
    const rails:number[]=[]
    for(const [a,b] of segs){
      const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<.05)continue
      for(const side of [-.72,.72])rails.push(a[0]-dy/l*side,.12,-(a[1]+dx/l*side),b[0]-dy/l*side,.12,-(b[1]+dx/l*side))
    }
    if(rails.length){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(rails,3))
      const m=new THREE.LineBasicMaterial({color:'#626a69'})
      this.group.add(new THREE.LineSegments(g,m));this.resources.push(g,m)
    }
    if(!segs.length)return
    // Join the longest contiguous chain in the clipped source network.
    const remaining=segs.map(([a,b])=>[new THREE.Vector3(a[0],.2,-a[1]),new THREE.Vector3(b[0],.2,-b[1])])
    let longest:THREE.Vector3[]=[]
    while(remaining.length){
      const chain=remaining.shift()!
      let changed=true
      while(changed){
        changed=false
        for(let i=0;i<remaining.length;i++){
          const [a,b]=remaining[i],first=chain[0],last=chain[chain.length-1]
          if(last.distanceTo(a)<.1)chain.push(b)
          else if(last.distanceTo(b)<.1)chain.push(a)
          else if(first.distanceTo(a)<.1)chain.unshift(b)
          else if(first.distanceTo(b)<.1)chain.unshift(a)
          else continue
          remaining.splice(i,1);changed=true;break
        }
      }
      const d=chain.slice(1).reduce((s,p,i)=>s+p.distanceTo(chain[i]),0)
      const old=longest.slice(1).reduce((s,p,i)=>s+p.distanceTo(longest[i]),0)
      if(d>old)longest=chain
    }
    this.tramPath=longest;this.tramLength=longest.slice(1).reduce((s,p,i)=>s+p.distanceTo(longest[i]),0)
    if(this.tramLength<18)return
    // Official Sirio dimensions: 32.03 m, 2.4 m, 5 articulated modules.
    const lengths=[6.15,6.15,6.15,6.15,6.15],pitch=6.38
    for(let index=0;index<5;index++){
      const car=new THREE.Group(),L=lengths[index],end=index===0||index===4
      const block=(key:MaterialKey,x:number,y:number,z:number,w:number,h:number,d:number)=>{const g=new THREE.BoxGeometry(w,h,d),m=new THREE.Mesh(g,this.mats[key]);m.position.set(x,y,z);car.add(m);this.resources.push(g)}
      block('tramSilver',0,1.79,0,L,2.65,2.39);block('dark',0,.48,0,L,.32,2.31);block('tramRed',0,.81,0,L,.42,2.42);block('tramSilver',0,3.18,0,L,.23,2.30)
      for(const side of [-1,1]){
        block('glass',0,2.0,side*1.204,L-.55,1.33,.065)
        for(const xx of [-2.08,0,2.08]){
          block('tramSilver',xx,2.0,side*1.245,.12,1.38,.055)
          block('tramRed',xx+.52,.85,side*1.24,.78,1.14,.085)
          block('dark',xx+.88,1.44,side*1.26,.04,2.1,.05)
        }
        block('metal',0,2.84,side*1.22,L,.12,.06)
      }
      block('metal',0,3.38,0,1.6,.34,1.68)
      if(end){const sign=index===0?-1:1;block('tramRed',sign*3.0,1.13,0,.24,1.55,2.38);block('glass',sign*3.09,2.25,0,.055,1.4,2.16);for(const side of [-1,1])block('white',sign*3.135,1.16,side*.72,.08,.17,.34)}
      if(index<4)block('dark',L/2+.07,1.8,0,.25,2.65,2.25)
      this.tram.add(car);this.tramCars.push(car)
    }
    this.group.add(this.tram)
    const station=life.tram.stops.find(s=>/ALAMANNI/i.test(s.properties.nome_ferma))
    if(station){let nearest=Infinity,dist=0;for(let i=1;i<this.tramPath.length;i++){
      const a=this.tramPath[i-1],b=this.tramPath[i],d=a.distanceTo(b),v=new THREE.Vector3(station.x,.2,-station.y).sub(a),delta=b.clone().sub(a),t=THREE.MathUtils.clamp(v.dot(delta)/Math.max(delta.lengthSq(),.001),0,1),dd=v.sub(delta.multiplyScalar(t)).length()
      if(dd<nearest){nearest=dd;this.tramDistance=dist+d*t}dist+=d
    }}
    // Stop shelters at municipal stop locations, offset to one side of the rail.
    for(const stop of life.tram.stops){
      let nearest=Infinity,angle=0
      for(const [a,b] of segs){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;if(l<.01)continue;const t=THREE.MathUtils.clamp(((stop.x-a[0])*dx+(stop.y-a[1])*dy)/l,0,1),dd=Math.hypot(stop.x-a[0]-t*dx,stop.y-a[1]-t*dy);if(dd<nearest){nearest=dd;angle=Math.atan2(dy,dx)}}
      if(nearest>12)continue
      const mat=new THREE.Matrix4().makeRotationY(angle);mat.setPosition(stop.x,0,-stop.y)
      this.block('stone',0,.11,2.5,14,.22,2.05,mat);this.block('metal',0,2.85,2.55,7,.17,1.85,mat)
      for(const dx of [-2.8,2.8])this.block('metal',dx,1.50,3.3,.1,2.7,.10,mat)
      this.block('glass',0,1.65,3.3,5.4,1.5,.06,mat);this.block('dark',0,.59,3.2,3.0,.17,.38,mat);const bench=new THREE.Vector3(0,0,3.2).applyMatrix4(mat);this.seats.push({x:bench.x,z:bench.z,yaw:angle,height:.675})
      this.block('metal',5.9,1.4,3.1,.10,2.8,.10,mat);this.block('tramRed',5.9,2.55,3.1,.65,.4,.15,mat)
    }
    this.updateTram(0)
  }
  private tramAt(s:number){
    s=THREE.MathUtils.clamp(s,0,this.tramLength)
    for(let i=1;i<this.tramPath.length;i++){
      const a=this.tramPath[i-1],b=this.tramPath[i],d=a.distanceTo(b)
      if(s>d){s-=d;continue}
      return {position:a.clone().lerp(b,s/Math.max(d,.001)),yaw:Math.atan2(-(b.z-a.z),b.x-a.x)}
    }
    return {position:this.tramPath.at(-1)!.clone(),yaw:0}
  }
  private updateTram(dt:number){
    if(!this.tram.parent||this.tramPath.length<2||this.tramLength<34)return
    const margin=16.15
    this.tramDistance+=dt*4.2*this.tramDirection
    if(this.tramDistance>this.tramLength-margin){this.tramDistance=this.tramLength-margin;this.tramDirection=-1}
    if(this.tramDistance<margin){this.tramDistance=margin;this.tramDirection=1}
    this.tramCars.forEach((car,i)=>{const p=this.tramAt(this.tramDistance+(i-2)*6.38*this.tramDirection);car.position.copy(p.position);car.rotation.y=p.yaw+(this.tramDirection<0?Math.PI:0)})
  }
  mode(map:boolean){
    this.roadSurfaces?.mode(map);hillSurfaceMode(this.group,map)
    const scenery=this.group.getObjectByName('Distant scenic terrain (walk / fly only)');if(scenery)scenery.visible=!map
    this.tram.visible=!map
    if(this.vasariMap)this.vasariMap.visible=map
  }
  tick(dt:number){this.waterMap.offset.x=(this.waterMap.offset.x+dt*.008)%1;this.updateTram(dt)}
  dispose(){this.group.removeFromParent();this.resources.forEach(r=>r.dispose())}
}




