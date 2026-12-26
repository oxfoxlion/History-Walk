import * as T from 'three'
import {signoriaStalls} from './SignoriaMarket'
import {sanLorenzoStalls} from './SanLorenzoMarket'
import landscape from '../content/florence-landscape.json'
import surfaces from '../content/road-surfaces.json'
import {indoorWalkable,type InteriorSpec} from './Interiors'

/** Fictitious adults, independently designed from basic geometry; no personal
 * identities, live people, commercial character models or photographic faces. */
export type PersonRole='vendor'|'jeweler'|'walker'|'diner'
export type PersonSpec={id:string;role:PersonRole;x:number;z:number;heading:number;floor:number;seed:number;zone:string;route?:[number,number,number,number];reach?:number}
type Walkable=(x:number,z:number,margin?:number)=>boolean
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function rnd(seed:number){let n=seed;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const point=(x:number,z:number,yaw:number,lx:number,lz:number)=>({x:x+Math.cos(yaw)*lx+Math.sin(yaw)*lz,z:z-Math.sin(yaw)*lx+Math.cos(yaw)*lz})
function person(id:string,role:PersonRole,zone:string,x:number,z:number,heading:number,floor=0,reach=.33):PersonSpec{return{id,role,zone,x,z,heading,floor,seed:hash(id),reach}}
const inRing=(x:number,y:number,r:number[][])=>{let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
// The station and modern city have actual asphalt/tram geography. Prefer stone
// pedestrian land for illustrative short pedestrian loops rather than vehicle lanes.
const asphalt=(surfaces.surfacePolygons.asphalt??[]).map(r=>({r,b:[Math.min(...r[0].map(p=>p[0])),Math.min(...r[0].map(p=>p[1])),Math.max(...r[0].map(p=>p[0])),Math.max(...r[0].map(p=>p[1]))]}))
const asphaltAt=(x:number,z:number)=>asphalt.some(({r,b})=>x>b[0]&&x<b[2]&&-z>b[1]&&-z<b[3]&&inRing(x,-z,r[0])&&!r.slice(1).some(h=>inRing(x,-z,h)))
function walkingRoute(id:string,zone:string,x:number,z:number,yaw:number,walk:Walkable,avoidAsphalt=true,span=12):PersonSpec|null{
 const rand=rnd(hash(id));const directions=[yaw,yaw+.28,yaw-.28,yaw+Math.PI/2,yaw+Math.PI*.32,yaw-Math.PI*.32]
 for(const length of [span,span*.7,span*.45])for(const shift of [0,1.3,-1.3,2.6,-2.6])for(const theta of directions){
  const cx=x+Math.cos(yaw)*shift,cz=z-Math.sin(yaw)*shift,dx=Math.sin(theta)*length/2,dz=Math.cos(theta)*length/2
  let valid=true;for(let j=0;j<=Math.ceil(length/.55);j++){const t=j/Math.ceil(length/.55),px=cx-dx+t*2*dx,pz=cz-dz+t*2*dz
    if(!walk(px,pz,.65)||(avoidAsphalt&&asphaltAt(px,pz))){valid=false;break}}
  if(valid){const p=person(id,'walker',zone,cx,cz,theta,avoidAsphalt?(zone==='ponte-vecchio'?.12:.055):0);p.route=[cx-dx,cz-dz,cx+dx,cz+dz];p.seed+=Math.floor(rand()*29);return p}
 }
 return null
}
function bridgePeople():PersonSpec[]{
 const b=landscape.bridges.find(a=>a.name==='Ponte Vecchio');if(!b)return[]
 const a=b.line[0],e=b.line[b.line.length-1],dx=e[0]-a[0],dz=-(e[1]-a[1]),len=Math.hypot(dx,dz),cx=(a[0]+e[0])/2,cz=-(a[1]+e[1])/2,ux=dx/len,uz=dz/len
 const axisYaw=Math.atan2(-uz,ux),rings=b.rings.map(r=>r.map(p=>[(p[0]-cx)*ux+(-p[1]-cz)*uz,(p[0]-cx)*(-uz)+(-p[1]-cz)*ux]))
 const edgeAt=(x:number,side:number)=>{const hits:number[]=[];for(const ring of rings)for(let i=0;i<ring.length;i++){const a=ring[i],v=ring[(i+1)%ring.length];if((a[0]<=x&&x<v[0])||(v[0]<=x&&x<a[0]))hits.push(a[1]+(v[1]-a[1])*(x-a[0])/(v[0]-a[0]))}return hits.length?(side>0?Math.max(...hits):Math.min(...hits)):side*3}
 const people:PersonSpec[]=[]
 // Reuse the exact bay axes and opening positions from Landscape/BridgeJeweler.
 for(const side of [-1,1]){let index=side<0?0:13;for(const [a,z,count] of [[-53.30,-14.45,7],[5.80,46.55,7]]){const bay=(z-a)/count,w=bay-.10;for(let i=0;i<count;i++,index++){
  if(i%2!==0)continue;const x=a+(i+.5)*bay,samples=[edgeAt(x-w/2,side),edgeAt(x,side),edgeAt(x+w/2,side)],face=(side>0?Math.max(...samples):Math.min(...samples))+side*.10
  const doorSide=index%3===0?-1:1,doorX=doorSide*(w/2-.98),p=point(cx,cz,axisYaw,x+doorX-doorSide*.18,face+side*1.42)
  people.push(person('jeweler-'+side+'-'+index,'jeweler','ponte-vecchio',p.x,p.z,axisYaw+(side>0?Math.PI:0),.22,.23))
 }}}
 return people
}
export function outdoorPeople(walk:Walkable):PersonSpec[]{
 const list:PersonSpec[]=[]
 for(const s of signoriaStalls.filter(s=>!s.id.startsWith('sanlorenzo-'))){
   if(s.kind==='cafe'){
    const p=point(s.x,s.z,s.yaw,0,.57);list.push(person(s.id+'-waiter','vendor','signoria',p.x,p.z,s.yaw,.06,.15));
    for(const tx of [-1.45,1.45]){const seat=point(s.x,s.z,s.yaw,tx,.91);list.push(person(s.id+'-guest'+tx,'diner','signoria',seat.x,seat.z,s.yaw+Math.PI,.055,.13))}
   }else{
    const lx=s.kind==='artist'?-1.20:s.kind==='edicola'?.1:(rnd(hash(s.id))()-.5)*.55,lz=s.kind==='artist'?-.12:s.kind==='edicola'?-.23:-.13
    const p=point(s.x,s.z,s.yaw,lx,lz);const zone=s.id==='edicola-smn'?'station':'signoria'
    list.push(person(s.id+'-merchant','vendor',zone,p.x,p.z,s.yaw,s.kind==='edicola'?.32:.055,s.kind==='artist'?.17:s.kind==='edicola'?.19:.31))
   }
 }
 // Deterministic, varied, populated pitches (about half of the 94 mapped-style
 // stalls). Rear shelving and the front table leave the local z=-.14 working gap.
 for(let i=0;i<sanLorenzoStalls.length;i++){
  if(i%3===1)continue;const s=sanLorenzoStalls[i],r=rnd(hash(s.id));const p=point(s.x,s.z,s.yaw,(r()-.5)*.42*s.width/3.3,-.14*s.depth/2.2)
  list.push(person(s.id+'-merchant','vendor','san-lorenzo',p.x,p.z,s.yaw,.055,.30))
 }
 list.push(...bridgePeople())
 const seeds:[string,number,number,number,number][]=[
  ['signoria',32,48,.2,13],['signoria',28,61,1.3,11],['signoria',43,35,2.1,11],['signoria',16,22,.1,10],['station',-603,-596,.2,14],['station',-632,-602,1.6,12],['station',-572,-587,1.5,12],['station',-620,-581,.3,9],
  ['duomo',-32,-321,.1,14],['duomo',35,-344,1.7,12],['duomo',104,-298,1.3,12],['uffizi',34,168,.3,10],['ponte-vecchio',-164,234,2.7,11],['ponte-vecchio',-153,211,2.7,10],['pitti',-365,480,1.6,13],['mercato',-149,-741,1.4,11]
 ]
 for(const [j,s] of sanLorenzoStalls.filter((_,i)=>i%13===2).entries()){const p=point(s.x,s.z,s.yaw,0,s.depth/2+2.3);seeds.push(['san-lorenzo',p.x,p.z,s.yaw+Math.PI/2,8+2*(j%3)])}
 seeds.forEach(([zone,x,z,yaw,len],i)=>{const p=walkingRoute('out-walker-'+i,zone,x,z,yaw,walk,true,len);if(p)list.push(p)})
 return list
}
export function interiorPeople(place:InteriorSpec):PersonSpec[]{
 if(place.id!=='market'&&place.id!=='market-upper')return[];const list:PersonSpec[]=[],lower=place.id==='market',ys=lower?[10,20,30,52,62,72]:[11,22,32,53,63,73],xs=lower?[-26,-11,11,26]:[-19.5,19.5]
 for(let i=0;i<xs.length;i++)for(let j=0;j<ys.length;j++){
  if((i+j)%4===2)continue;const front=lower?(j%2===0?-1:1):-1,dir=-front,z=-(ys[j]+front*(lower?1.02:1.16)),x=xs[i]+((i+j)%2?.24:-.28)
  list.push(person(place.id+'-vendor-'+i+'-'+j,'vendor',place.id,x,z,dir>0?0:Math.PI,.09,.27))
 }
 const walk:Walkable=(x,z,m)=>indoorWalkable(place,x,z,m)
 const seeds=lower?[[0,-16,0,10],[0,-64,0,12],[12,-41.2,Math.PI/2,10],[-15,-41.2,Math.PI/2,10],[31,-29,0,10],[-31,-60,0,10]]:[[0,-17,0,8],[0,-43,Math.PI/2,9],[-13.3,-54,0,8],[13.2,-32,0,8]]
 seeds.forEach(([x,z,yaw,len],i)=>{const p=walkingRoute(place.id+'-customer-'+i,place.id,x,z,yaw,walk,false,len);if(p)list.push(p)})
 if(!lower){
  // Existing communal_table seats are at table y±1.3 and +/-1.56, .52, etc.
  const tables=[[-9.8,12],[-3.2,23],[3.2,33],[9.8,52.5],[-9.8,63],[3.2,73],[9.8,12],[-3.2,52.5]]
  tables.forEach(([x,y],i)=>{const side=i%2===0?-1:1,xx=x+((i%3)-1)*1.04-.52,z=-(y+side*1.30);list.push(person(place.id+'-diner-'+i,'diner',place.id,xx,z,side>0?0:Math.PI,0,.12))})
 }
 return list
}

type Primitive='round'|'tube'|'box'|'skirt'
type Style={height:number,build:number,skin:T.Color,hair:T.Color,shirt:T.Color,trousers:T.Color,shoe:T.Color,apron:T.Color,eye:T.Color,style:number,apronOn:boolean,bag:boolean,beard:boolean}
const skins=['#e3b99d','#d5a17d','#a9734e','#8b5d40','#c88360','#efc6ad','#a16c57','#ddaf90']
const hair=['#382a24','#685044','#a58358','#705147','#3b3331','#c4b3a1','#73432c','#a88a66']
const shirts=['#54716b','#72835a','#b96c50','#b8a38a','#59677d','#994f48','#817287','#dad1b6','#4e5963','#a57954','#d6aa5b','#637f8c']
const pants=['#474a49','#63707a','#4d4f5c','#65574c','#575b50','#857a6d','#435365']
const aprons=['#52675b','#e5dfce','#843f37','#5a5a68','#8f6746','#d4c7aa']
const col=(s:string)=>new T.Color(s)
function style(p:PersonSpec):Style{const r=rnd(p.seed),choose=(a:string[])=>col(a[Math.floor(r()*a.length)]);return{height:p.id.includes('edicola')?1.055:.88+r()*.17,build:.88+r()*.21,skin:choose(skins),hair:choose(hair),shirt:p.role==='jeweler'?choose(['#434b52','#595052','#6b6759','#e2d9c5']):choose(shirts),trousers:choose(pants),shoe:choose(['#453831','#333a3b','#745946','#444643']),apron:choose(aprons),eye:col('#40372e'),style:Math.floor(r()*6),apronOn:p.role==='jeweler'||(p.role==='vendor'&&r()>.2),bag:p.role==='walker'&&r()<.38,beard:r()<.17}}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Every person shares four geometry/material draw batches. Per-individual
 * transforms/colors are animated without spawning skeletal scene nodes or colliders. */
export class CityPeople{
 readonly group=new T.Group()
 readonly people:readonly PersonSpec[]
 private styles:Style[]
 private batches:Record<Primitive,T.InstancedMesh>
 private counts:Record<Primitive,number>={round:0,tube:0,box:0,skirt:0}
 private material=new T.MeshLambertMaterial({color:0xffffff})
 private elapsed=0;private accumulator=1;private disposed=false
 private euler=new T.Euler();private root=new T.Matrix4();private matrix=new T.Matrix4();private q=new T.Quaternion();private scale=new T.Vector3();private loc=new T.Vector3();private axis=new T.Vector3(0,1,0);private temp=new T.Vector3();private frustum=new T.Frustum();private cameraMat=new T.Matrix4();private sphere=new T.Sphere(new T.Vector3(),1.02)
 constructor(parent:T.Scene|T.Group,specs:PersonSpec[],private groundHeight:(x:number,z:number)=>number=()=>0){
  this.people=specs;this.styles=specs.map(style);this.group.name='Fictitious animated city people | merchants & visitors'
  const shapes:Record<Primitive,T.BufferGeometry>={round:new T.SphereGeometry(1,10,7),tube:new T.CylinderGeometry(1,.88,1,8),box:new T.BoxGeometry(1,1,1),skirt:new T.CylinderGeometry(.78,1,1,10)}
  this.batches=Object.fromEntries(Object.entries(shapes).map(([key,g])=>{const m=new T.InstancedMesh(g,this.material,Math.max(1,specs.length*(key==='round'?12:key==='tube'?15:key==='box'?14:2)));m.name='People '+key;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;this.group.add(m);return[key,m]})) as unknown as Record<Primitive,T.InstancedMesh>
  this.group.userData={count:specs.length,zones:Object.fromEntries([...new Set(specs.map(p=>p.zone))].map(z=>[z,specs.filter(p=>p.zone===z).length])),roles:Object.fromEntries([...new Set(specs.map(p=>p.role))].map(z=>[z,specs.filter(p=>p.role===z).length])),visibleCount:0,activeSample:[]}
  parent.add(this.group)
 }
 setVisible(visible:boolean){if(this.group.visible!==visible){this.group.visible=visible;this.accumulator=1}}
 private part(key:Primitive,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:T.Color,rx=0,ry=0,rz=0){
  const m=this.batches[key],n=this.counts[key]++;if(n>=m.instanceMatrix.count)return
  this.loc.set(x,y,z);this.scale.set(sx,sy,sz);this.q.setFromEuler(this.euler.set(rx,ry,rz));this.matrix.compose(this.loc,this.q,this.scale).premultiply(this.root);m.setMatrixAt(n,this.matrix);m.setColorAt(n,color)
 }
 private limb(a:T.Vector3,b:T.Vector3,w:number,color:T.Color){
  const m=this.batches.tube,n=this.counts.tube++;if(n>=m.instanceMatrix.count)return
  this.temp.subVectors(b,a);const l=this.temp.length();if(l<.001)return;this.q.setFromUnitVectors(this.axis,this.temp.divideScalar(l));this.loc.addVectors(a,b).multiplyScalar(.5);this.scale.set(w,l,w);this.matrix.compose(this.loc,this.q,this.scale).premultiply(this.root);m.setMatrixAt(n,this.matrix);m.setColorAt(n,color)
 }
 private state(p:PersonSpec){
   let x=p.x,z=p.z,yaw=p.heading,moving=false,phase=(p.seed%997)/997*Math.PI*2
   if(p.route){const [ax,az,bx,bz]=p.route,len=Math.hypot(bx-ax,bz-az),speed=.75+(p.seed%41)*.01,travel=len/speed,rest=1.10,cycle=travel*2+rest*2,t=(this.elapsed+(p.seed%401)*.083)%cycle
     let distance:number,forward:boolean;if(t<travel){distance=t*speed;forward=true;moving=true}else if(t<travel+rest){distance=len;forward=true;yaw=Math.atan2(bx-ax,bz-az)+Math.PI*(t-travel)/rest}else if(t<2*travel+rest){distance=len-(t-travel-rest)*speed;forward=false;moving=true}else{distance=0;forward=false;yaw=Math.atan2(ax-bx,az-bz)+Math.PI*(t-2*travel-rest)/rest}
     const q=distance/len;x=ax+(bx-ax)*q;z=az+(bz-az)*q;if(moving)yaw=forward?Math.atan2(bx-ax,bz-az):Math.atan2(ax-bx,az-bz);phase=this.elapsed*speed*6.15+phase
   }
   return {x,z,yaw,moving,phase}
 }
 private draw(p:PersonSpec,s:Style,o:ReturnType<CityPeople['state']>,viewer?:T.Vector3){
  const t=this.elapsed,seed=p.seed%79*.63,w=p.role==='walker'&&o.moving,seat=p.role==='diner',step=w?Math.sin(o.phase):0,dy=seat?-.31:0,bob=w?.025*(1-Math.cos(o.phase*2)):.008*Math.sin(t*1.65+seed),height=s.height,build=s.build
  const yy=p.floor+(p.role==='walker'?this.groundHeight(o.x,o.z):0)
  this.root.compose(v(o.x,yy+bob,o.z),new T.Quaternion().setFromAxisAngle(this.axis,o.yaw),v(build*height,height,height))
  const P=this.part.bind(this),R='round',B='box',U='tube',C='skirt'
  P(U,0,.91+dy,0,.18,.23,.137,s.trousers);P(U,0,1.19+dy,0,.225,.44,.143,s.shirt);P(R,0,1.37+dy,0,.205,.075,.137,s.shirt);P(U,0,1.445+dy,0,.072,.14,.067,s.skin)
  if(s.apronOn){P(B,0,1.18+dy,.146,.27,.37,.022,s.apron);P(B,0,.91+dy,.145,.31,.17,.028,s.apron);for(const sign of [-1,1])P(B,sign*.09,1.40+dy,.115,.032,.15,.025,s.apron,0,0,sign*.17);P(B,0,1.06+dy,.162,.15,.065,.018,s.shirt)}
  else{P(B,0,1.33+dy,.142,.072,.12,.012,s.apron);if(s.style===4)P(C,0,.83+dy,0,.19,.28,.145,s.shirt)}
  let look=.18*Math.sin(t*.85+seed)
  if(viewer&&p.role!=='walker'&&Math.hypot(viewer.x-o.x,viewer.z-o.z)<4){const at=Math.atan2(viewer.x-o.x,viewer.z-o.z),d=Math.atan2(Math.sin(at-o.yaw),Math.cos(at-o.yaw));look+=T.MathUtils.clamp(d,-.32,.32)*.55}
  const head=(lx:number,ly:number,lz:number)=>{const sn=Math.sin(look),cs=Math.cos(look);return [lx*cs+lz*sn,1.59+dy+ly,-lx*sn+lz*cs] as const}
  const face=(key:Primitive,lx:number,ly:number,lz:number,sx:number,sy:number,sz:number,color:T.Color)=>{const [x,y,z]=head(lx,ly,lz);P(key,x,y,z,sx,sy,sz,color,0,look)}
  face(R,0,0,0,.124,.153,.116,s.skin);face(R,0,.099,-.025,.132,.086,.122,s.hair)
  face(R,-.120,-.006,0,.022,.042,.025,s.skin);face(R,.120,-.006,0,.022,.042,.025,s.skin);face(R,0,-.009,.111,.026,.031,.031,s.skin)
  for(const side of [-1,1]){face(B,side*.050,.019,.11,.018,.013,.012,s.eye);face(B,side*.05,.044,.111,.035,.009,.011,s.hair)}
  face(B,0,-.059,.108,.048,.009,.013,s.eye)
  if(s.style===1||s.style===4){face(R,-.104,-.060,-.043,.043,.137,.067,s.hair);face(R,.104,-.06,-.043,.043,.137,.067,s.hair);if(s.style===4)face(R,0,-.055,-.10,.074,.12,.07,s.hair)}
  else if(s.style===2){face(U,0,.133,-.006,.126,.080,.124,s.apron);face(U,0,.109,.069,.135,.018,.10,s.apron)}
  else if(s.style===3)face(R,0,.082,-.128,.073,.079,.070,s.hair)
  if(s.beard)face(R,0,-.09,.074,.079,.043,.045,s.hair)
  if(s.bag){P(R,0,1.16+dy,-.166,.16,.23,.10,s.apron);for(const d of [-1,1])P(B,d*.11,1.23+dy,.146,.035,.28,.020,s.apron)}
  // Feet are planted for stationary merchants/diners. Opposed gait and bent knees
  // lift and advance feet for walkers, with original arm/counter motions.
  for(const sign of [-1,1]){
   const stepSign=step*sign,hip=v(sign*.098,.85+dy,0),knee=seat?v(sign*.104,.58,.25):v(sign*.105,.46,stepSign*.085),ankle=seat?v(sign*.105,.12,.31):v(sign*.106,.10+(w?Math.max(0,-stepSign)*.11:0),stepSign*.20)
   this.limb(hip,knee,.084,s.trousers);this.limb(knee,ankle,.063,s.trousers)
   P(B,ankle.x,ankle.y-.052,ankle.z+.068,.14,.091,.235,s.shoe,-stepSign*.24)
  }
  for(const sign of [-1,1]){
   const shoulder=v(sign*.224,1.36+dy,0);let elbow=v(sign*.247,1.10+dy,-sign*step*.095),hand=v(sign*.235,.88+dy,-sign*step*.16)
   if(p.role==='vendor'||p.role==='jeweler'||seat){const reach=p.reach??.3,arrange=.5+.5*Math.sin(t*1.18+seed+sign*.8),phase=(t+seed+sign*1.6)%15
    elbow=v(sign*.235,1.12+dy,.065+arrange*.044);hand=v(sign*(.20-.035*arrange),1.04+dy+.06*arrange,Math.min(reach,.22+arrange*.10))
    if(!seat&&sign>0&&phase>11.9&&phase<13.6&&viewer&&Math.hypot(viewer.x-o.x,viewer.z-o.z)<5){elbow=v(.31,1.35,.05);hand=v(.36,1.57+.035*Math.sin(t*6),.17+.025*Math.sin(t*8))}
   }
   this.limb(shoulder,elbow,.073,s.shirt);this.limb(elbow,hand,.051,s.shirt);P(R,hand.x,hand.y-.018,hand.z,.043,.057,.045,s.skin)
  }
 }
 update(dt:number,camera:T.Camera,viewer?:T.Vector3,eco=true,flight=false){
   if(this.disposed||!this.group.visible)return;this.elapsed+=Math.min(dt,.10);this.accumulator+=dt;if(this.accumulator<(eco?1/21:1/32))return;this.accumulator=0
   const cam=camera.position;if(flight&&cam.y>40){for(const m of Object.values(this.batches))m.count=0;this.group.userData.visibleCount=0;return}
   camera.updateMatrixWorld();this.cameraMat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);this.frustum.setFromProjectionMatrix(this.cameraMat)
   for(const k of Object.keys(this.counts) as Primitive[])this.counts[k]=0
   const sample:unknown[]=[],range=eco?68:95;let visible=0
   this.people.forEach((p,i)=>{const o=this.state(p);if(Math.hypot(o.x-cam.x,o.z-cam.z)>range)return
    // Never act as a physical obstruction or clip into a first-person camera.
    if(p.role==='walker'&&viewer&&Math.hypot(o.x-viewer.x,o.z-viewer.z)<.92)return
    this.sphere.center.set(o.x,p.floor+.95,o.z);if(!this.frustum.intersectsSphere(this.sphere))return
    this.draw(p,this.styles[i],o,viewer);visible++;if(sample.length<12)sample.push({id:p.id,role:p.role,zone:p.zone,x:o.x,z:o.z,yaw:o.yaw,moving:o.moving,phase:o.phase,animationTime:this.elapsed})
   })
   for(const k of Object.keys(this.batches) as Primitive[]){const m=this.batches[k];m.count=Math.min(m.instanceMatrix.count,this.counts[k]);m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
   this.group.userData.visibleCount=visible;this.group.userData.activeSample=sample;this.group.userData.animationTime=this.elapsed
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.group.removeFromParent();for(const m of Object.values(this.batches)){m.geometry.dispose();m.dispose()}this.material.dispose()}
}


