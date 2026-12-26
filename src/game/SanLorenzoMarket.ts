import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import plan from '../content/san-lorenzo-market.json'

/** Original, reusable outdoor San Lorenzo market props. A municipally documented
 * market area, not a vendor inventory or a survey of individual pitch markings.
 * Placement geometry and collision rectangles share the same public street axes. */
type MarketKind='bags'|'belts'|'scarves'|'jackets'|'hats'|'wallets'|'souvenir'
type MarketStall={id:string;street:string;x:number;z:number;yaw:number;width:number;depth:number;kind:MarketKind;label:string;canvas:string;accent:string;variant:number}
const styles:{kind:MarketKind;label:string;canvas:string;accent:string;roof:number}[]=[
 {kind:'bags',label:'PELLETTERIA',canvas:'#edf0d8',accent:'#715a42',roof:0},
 {kind:'belts',label:'CINTURE',canvas:'#e7e0ca',accent:'#a6664c',roof:1},
 {kind:'scarves',label:'SCIARPE',canvas:'#b5c5b8',accent:'#356b66',roof:2},
 {kind:'jackets',label:'ABBIGLIAMENTO',canvas:'#e8d6ba',accent:'#5e7775',roof:0},
 {kind:'bags',label:'BORSE',canvas:'#e8d4b7',accent:'#875344',roof:2},
 {kind:'hats',label:'CAPPELLI',canvas:'#e5dec8',accent:'#b4a06d',roof:1},
 {kind:'wallets',label:'PORTAFOGLI',canvas:'#d7ddd0',accent:'#59654b',roof:0},
 {kind:'souvenir',label:'RICORDI',canvas:'#f3e6cd',accent:'#9a6e48',roof:2},
 {kind:'scarves',label:'TESSUTI',canvas:'#e4ccba',accent:'#a26963',roof:1},
 {kind:'bags',label:'BORSE DI PELLE',canvas:'#c5d5cf',accent:'#466c77',roof:0},
]
const variants=[0,4,2,3,1,9,6,5,0,8,4,7,3,0,6,2,9,5,1,4]
export const sanLorenzoStalls:MarketStall[]=plan.positions.map((p,i)=>{
 const variant=variants[(i+Math.floor(i/11)*3)%variants.length],s=styles[variant]
 return {...p,id:'sanlorenzo-'+i,kind:s.kind,label:s.label,canvas:s.canvas,accent:s.accent,variant}
})
type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
const C=(s:string)=>new THREE.Color(s)
const iron='#69766b',darkiron='#3e4b43',wood='#7d6345',cream='#f5e9ce',brass='#b89350'
const leathers=['#9c5d37','#c1874d','#6f4432','#48332e','#af794b','#b8513c','#517566','#294e60','#d3b591','#332d30']
const textile=['#c15b50','#9e7f53','#658c92','#736080','#e0c28e','#354e65','#6b8b68','#c2858c','#345956','#dfd2b6','#b28b72','#a6b9bb']
class Batch {
 parts:THREE.BufferGeometry[]=[]
 add(g:THREE.BufferGeometry,c:string){
  if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}
  if(!g.getAttribute('uv'))g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2))
  const px=g.getAttribute('position'),clr=C(c),a=new Float32Array(px.count*3)
  for(let i=0;i<px.count;i++){a[i*3]=clr.r;a[i*3+1]=clr.g;a[i*3+2]=clr.b}
  g.setAttribute('color',new THREE.BufferAttribute(a,3));this.parts.push(g)
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,c:string,rx=0,rz=0){
  const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);this.add(g,c)
 }
 poly(v:THREE.Vector3[],c:string){
  const a:number[]=[]
  for(let i=1;i<v.length-1;i++)a.push(...v[0].toArray(),...v[i].toArray(),...v[i+1].toArray())
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.computeVertexNormals();this.add(g,c)
 }
 rod(a:THREE.Vector3,b:THREE.Vector3,r:number,c:string){
  const dir=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,dir.length(),6)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
  g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);this.add(g,c)
 }
 disk(x:number,y:number,z:number,r:number,h:number,c:string,inner=r){
  const g=new THREE.CylinderGeometry(r,inner,h,14);g.translate(x,y,z);this.add(g,c)
 }
 ell(x:number,y:number,z:number,rx:number,ry:number,rz:number,c:string){
  const g=new THREE.SphereGeometry(1,10,6);g.scale(rx,ry,rz);g.translate(x,y,z);this.add(g,c)
 }
 arc(x:number,y:number,z:number,r:number,t:number,c:string){
  const g=new THREE.TorusGeometry(r,t,5,12,Math.PI);g.translate(x,y,z);this.add(g,c)
 }
 finish(){
  const g=mergeGeometries(this.parts);this.parts.forEach(p=>p.dispose());return g!
 }
}
function buildVariant(si:number){
 const b=new Batch(),s=styles[si],w=3.30,d=2.2,xmax=w/2,zmax=d/2
 const box=b.box.bind(b),rod=b.rod.bind(b),poly=b.poly.bind(b)
 const dark=s.accent
 // Canopy frame: steel legs, rear cross braces, adjustable foot blocks and struts.
 for(const x of [-1.51,1.51])for(const z of [-.97,.97]){
  box(x,.082,z,.19,.058,.19,'#a6a396');rod(V(x,.11,z),V(x,2.35,z),.038,iron)
  rod(V(x,2.12,z),V(x*.71,2.33,z),.021,darkiron)
 }
 for(const x of [-1.51,1.51])rod(V(x,2.33,-.98),V(x,2.33,.98),.031,iron)
 for(const z of [-.98,.98])rod(V(-1.51,2.33,z),V(1.51,2.33,z),.031,iron)
 const roofY=(z:number)=>s.roof===0?2.37+(1-Math.abs(z)/zmax)*.43:s.roof===1?2.41+.18*(-z+zmax)/d:2.37+.39*Math.sqrt(Math.max(0,1-(z/zmax)**2))
 const bands=9,seg=6
 for(let j=0;j<bands;j++){
  const a=-xmax+j*w/bands,c=a+w/bands,col=s.roof===0&&j%3===1?s.accent:s.canvas
  for(let q=0;q<seg;q++){
   const z0=-zmax+q*d/seg,z1=z0+d/seg,y0=roofY(z0),y1=roofY(z1)
   poly([V(a,y0,z0),V(c,y0,z0),V(c,y1,z1),V(a,y1,z1)],col)
   rod(V(a,y0-.025,z0),V(a,y1-.025,z1),.013,iron)
  }
  for(const z of [-zmax,zmax]){
   const y=roofY(z)
   poly([V(a,y,z),V(c,y,z),V(c,y-.14,z),V((a+c)/2,y-.18,z),V(a,y-.14,z)],col)
  }
 }
 // Rear cloth only in selected variants; open side paths; no front drapes over aisle.
 if(si%3===1){for(let i=0;i<12;i++)box(-1.49+i*.27,1.56,-.97,.26,1.35,.025,i%2?s.canvas:'#d6c8ab')}
 for(const x of [-1.42,1.42])rod(V(x,.33,-.87),V(-x,2.16,-.87),.018,iron)
 // Table and hanging merchandise: each item has a three-dimensional silhouette.
 const ty=.89,tz=.55
 for(const x of [-1.38,1.38])for(const z of [.14,.89])rod(V(x,.06,z),V(x,ty,z),.033,iron)
 box(0,ty,tz,2.98,.08,.89,wood);box(0,ty+.052,tz,3.02,.024,.93,dark)
 for(let i=0;i<20;i++)box(-1.45+i*.149,.53,.997,.142,.63,.025,i%4===1?s.canvas:dark)
 for(const x of [-1.48,1.48])box(x,.53,tz,.025,.61,.89,dark)
 // Behind counter shelves, upright racks and stacked crates.
 for(const y of [1.04,1.53])box(0,y,-.62,2.90,.045,.38,wood)
 for(const x of [-1.42,1.42])rod(V(x,.12,-.64),V(x,2.23,-.64),.025,darkiron)
 rod(V(-1.4,2.13,-.60),V(1.4,2.13,-.60),.024,darkiron)
 for(const x of [-1.16,1.16]){
  box(x,.22,-.58,.48,.38,.52,wood)
  for(let i=0;i<3;i++)box(x,.09+i*.12,-.31,.46,.057,.028,'#9b7953')
 }
 const bag=(x:number,y:number,z:number,k:number,h=.38,ww=.34)=>{
  const c=leathers[(k+si)%leathers.length],dd=.14+(k%3)*.02
  // bevel-like trapezoidal silhouette, genuine mesh rather than flat rectangle.
  const shape=new THREE.Shape()
  shape.moveTo(-ww*.43,0);shape.lineTo(-ww*.5,h*.12);shape.lineTo(-ww*.44,h*.74);shape.quadraticCurveTo(-ww*.4,h*.84,0,h*.87);shape.quadraticCurveTo(ww*.4,h*.84,ww*.44,h*.74);shape.lineTo(ww*.5,h*.12);shape.lineTo(ww*.43,0);shape.closePath()
  const g=new THREE.ExtrudeGeometry(shape,{depth:dd,bevelEnabled:false,curveSegments:3});g.translate(x,y,z-dd/2);b.add(g,c)
  box(x,y+h*.69,z+dd/2+.012,ww*.87,h*.26,.023,c)
  box(x,y+h*.56,z+dd/2+.026,ww*.21,.060,.018,brass)
  box(x,y+h*.56,z+dd/2+.041,ww*.10,.027,.009,'#655746')
  for(const a of [-1,1]){
   box(x+a*ww*.37,y+h*.4,z+dd/2+.010,.016,h*.63,.010, k%2===0?'#ac8357':c)
   box(x+a*ww*.28,y+h*.82,z+dd/2-.015,.034,.08,.035,brass)
  }
  b.arc(x,y+h*.84,z+dd/2-.02,ww*.27,.018,c)
  if(k%3===0)b.arc(x,y+h*.83,z-dd/2+.02,ww*.28,.015,c)
 }
 const wallet=(x:number,y:number,z:number,k:number,tilt=0)=>{
  const c=leathers[(k+si)%leathers.length],w=.23+(k%3)*.035,h=.13
  box(x,y,z,w,h,.034,c,tilt);box(x,y+.012,z+.023,w*.89,h*.75,.012,c,tilt)
  box(x+w*.30,y+.01,z+.033,.05,.037,.012,brass,tilt)
  box(x,y-h*.33,z+.023,w*.80,.009,.006,'#b78c65',tilt)
 }
 const belt=(x:number,z:number,y0:number,k:number,len=.90)=>{
  const c=leathers[(k+si)%leathers.length]
  box(x,y0-len/2,z,.066,len,.024,c,k%2?.055:-.045)
  for(let j=0;j<4;j++)box(x,y0-len+.09+j*.055,z+.014,.011,.015,.007,'#302924')
  box(x,y0+.024,z+.022,.10,.077,.015,brass)
  box(x,y0+.024,z+.031,.061,.042,.012,darkiron)
  rod(V(x-.031,y0+.024,z+.044),V(x+.031,y0+.024,z+.044),.006,brass)
 }
 const scarf=(x:number,z:number,yTop:number,k:number,len=.86)=>{
  const col=textile[(si+k)%textile.length],strip=textile[(si+k+3)%textile.length],w=.22
  for(let j=0;j<5;j++){
   const xx=x-w/2+(j+.5)*w/5,zz=z+(j%2)*.019
   box(xx,yTop-len/2,zz,w/5+.002,len,.021,j===1||j===4?strip:col,0,(j-2)*.014)
   box(xx,yTop-len+.13,zz+.015,w/5+.003,.063,.013,strip)
   for(let u=0;u<2;u++)rod(V(xx-.012+u*.023,yTop-len,zz),V(xx-.015+u*.023,yTop-len-.074-(j%2)*.018,zz),.005,col)
  }
 }
 const jacket=(x:number,y:number,z:number,k:number)=>{
  const col=leathers[(k+si)%leathers.length],h=.60,w=.37
  const v=[[-.13,h],[-.29,h-.09],[-.38,.16],[-.24,.09],[-.16,.39],[-.15,0],[.15,0],[.16,.39],[.24,.09],[.38,.16],[.29,h-.09],[.13,h]]
  const sh=new THREE.Shape();v.forEach(([px,py],j)=>j?sh.lineTo(px*.74,py):sh.moveTo(px*.74,py));sh.closePath()
  const g=new THREE.ExtrudeGeometry(sh,{depth:.067,curveSegments:1,bevelEnabled:false});g.translate(x,y,z);b.add(g,col)
  box(x,y+.26,z+.078,.018,.48,.008,brass)
  for(const sg of [-1,1]){
   box(x+sg*.068,y+.19,z+.082,.095,.021,.011,'#c08f62',0,sg*.27)
   poly([V(x+sg*.02,y+.55,z+.081),V(x+sg*.108,y+.585,z+.081),V(x+sg*.072,y+.40,z+.081)],'#b3957c')
  }
  rod(V(x-.14,y+h-.02,z+.014),V(x,y+h+.08,z+.014),.010,wood)
  rod(V(x+.14,y+h-.02,z+.014),V(x,y+h+.08,z+.014),.010,wood)
  rod(V(x,y+h+.07,z),V(x,y+h+.12,z),.008,darkiron)
 }
 const hat=(x:number,y:number,z:number,k:number)=>{
  const c=['#d2b986','#bd9b65','#a77950','#3c4c4a','#d7c6a6'][k%5]
  b.disk(x,y+.025,z,.20,.032,c);b.ell(x,y+.125,z,.117,.12,.115,c);b.disk(x,y+.083,z,.126,.041,'#6e5437')
 }
 // Full, varied displays. Most products hang and face the walk aisle.
 if(s.kind==='bags'){
  for(let row=0;row<2;row++)for(let j=0;j<6;j++)bag(-1.20+j*.48,1.08+row*.54,-.37,row*6+j,.32+(j%3)*.045,.33)
  for(let j=0;j<6;j++)bag(-1.20+j*.48,ty+.064,.78,15+j,.22+(j%3)*.045,.30)
 }else if(s.kind==='belts'){
  for(let j=0;j<24;j++)belt(-1.38+j*.119,-.40,2.08,j,.87+(j%4)*.048)
  for(let j=0;j<8;j++){const x=-1.24+j*.35;const ring=new THREE.TorusGeometry(.084,.026,7,12);ring.rotateX(Math.PI/2);ring.translate(x,ty+.091,.78);b.add(ring,leathers[j%leathers.length]);wallet(x,ty+.12,.39,j)}
 }else if(s.kind==='scarves'){
  for(let j=0;j<12;j++)scarf(-1.36+j*.246,-.39,2.12,j,.88+(j%3)*.115)
  for(let j=0;j<8;j++)for(let k=0;k<3;k++){box(-1.24+j*.35,ty+.073+k*.047,.60,.29,.042,.38,textile[(j+k*2+si)%textile.length]);box(-1.24+j*.35,ty+.073+k*.047,.796,.28,.029,.012,textile[(j+si+5)%textile.length])}
 }else if(s.kind==='jackets'){
  for(let j=0;j<6;j++)jacket(-1.18+j*.473,1.32,-.40,j)
  for(let j=0;j<7;j++){const c=textile[(j+si)%textile.length];box(-1.23+j*.41,ty+.099,.72,.33,.1,.44,c);box(-1.23+j*.41,ty+.158,.72,.29,.015,.38,cream);box(-1.23+j*.41,ty+.17,.76,.26,.011,.08,c)}
 }else if(s.kind==='hats'){
  for(let row=0;row<2;row++)for(let j=0;j<6;j++)hat(-1.2+j*.48,1.08+row*.49,-.48,row*6+j)
  for(let j=0;j<6;j++)hat(-1.19+j*.475,ty+.07,.66,j+4)
 }else if(s.kind==='wallets'){
  box(0,1.66,-.48,2.89,1.05,.09,'#6b5140',-.08)
  for(let row=0;row<4;row++)for(let j=0;j<9;j++)wallet(-1.28+j*.32,1.24+row*.25,-.37,row*9+j,-.08)
  for(let j=0;j<9;j++)wallet(-1.27+j*.32,ty+.112,.68,j+3,-.86)
 }else{
  for(let j=0;j<6;j++){
   const x=-1.18+j*.47;box(x,1.43,-.5,.36,.44,.055,cream);box(x,1.49,-.465,.29,.22,.012,textile[j]);box(x,1.305,-.465,.25,.024,.011,darkiron)
   b.disk(x,ty+.14,.68,.085,.18,cream);b.disk(x,ty+.24,.68,.084,.022,textile[(j+si)%textile.length])
   b.arc(x+.084,ty+.14,.68,.063,.011,textile[j])
   box(x,ty+.12,.32,.32,.11,.24,textile[(j+3)%textile.length])
  }
 }
 return b.finish()
}
function makeSign(label:string,accent:string){
 const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d')!
 g.fillStyle=accent;g.fillRect(0,0,512,96);g.strokeStyle='#f6e8c7';g.strokeRect(5,5,502,86)
 g.font='bold 32px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f9edcf';g.fillText(label,256,49)
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
}
function shade(){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,rg=g.createRadialGradient(64,64,12,64,64,62)
 rg.addColorStop(0,'rgba(36,30,23,.25)');rg.addColorStop(.6,'rgba(36,30,23,.14)');rg.addColorStop(1,'rgba(36,30,23,0)');g.fillStyle=rg;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)
}
export function addSanLorenzoMarket(group:THREE.Group,resources:Resource[]){
 const market=new THREE.Group();market.name='San Lorenzo market | illustrative original outdoor stalls'
 const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});resources.push(m)
 const temp=new THREE.Object3D()
 for(let v=0;v<styles.length;v++){
  const stalls=sanLorenzoStalls.filter(s=>s.variant===v);if(!stalls.length)continue
  const geo=buildVariant(v),mesh=new THREE.InstancedMesh(geo,m,stalls.length)
  mesh.name='San Lorenzo '+styles[v].label
  const tex=makeSign(styles[v].label,styles[v].accent),ma=new THREE.MeshLambertMaterial({map:tex,side:THREE.DoubleSide})
  const sg=new THREE.PlaneGeometry(1.88,.16);sg.translate(0,2.15,1.079);const signs=new THREE.InstancedMesh(sg,ma,stalls.length)
  stalls.forEach((s,i)=>{
   temp.position.set(s.x,0,s.z);temp.rotation.set(0,s.yaw,0);temp.scale.set(s.width/3.3,1,s.depth/2.2);temp.updateMatrix()
   mesh.setMatrixAt(i,temp.matrix);signs.setMatrixAt(i,temp.matrix)
  })
  mesh.computeBoundingSphere();signs.computeBoundingSphere();market.add(mesh,signs);resources.push(geo,sg,tex,ma)
 }
 const t=shade(),sg=new THREE.PlaneGeometry(3.8,2.7);sg.rotateX(-Math.PI/2);sg.translate(.12,.057,-.09)
 const sm=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide}),shadows=new THREE.InstancedMesh(sg,sm,sanLorenzoStalls.length)
 sanLorenzoStalls.forEach((s,i)=>{temp.position.set(s.x,0,s.z);temp.rotation.set(0,s.yaw,0);temp.scale.set(s.width/3.3,1,s.depth/2.2);temp.updateMatrix();shadows.setMatrixAt(i,temp.matrix)})
 shadows.computeBoundingSphere();market.add(shadows);resources.push(t,sg,sm);group.add(market)
}

