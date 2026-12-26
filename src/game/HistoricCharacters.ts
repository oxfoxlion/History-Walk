import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {HISTORICAL_CHARACTERS,type HistoricalCharacter} from '../content/historic-characters'
import {indoorWalkable,type InteriorSpec} from './Interiors'

/** Six original, stylized figures after public-domain period portraits only.
 * Different costume, face, body silhouette and props, not cloned merchants. */
const makeColor=(hex:string)=>new T.Color(hex)
type P=[number,number,number]
class ArtBatch{
 private parts:T.BufferGeometry[]=[]
 box(p:P,s:P,color:string,rot:P=[0,0,0]){const g=new T.BoxGeometry(...s);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p);this.add(g,color)}
 oval(p:P,s:P,color:string,rot:P=[0,0,0]){const g=new T.SphereGeometry(1,16,11);g.scale(...s);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p);this.add(g,color)}
 tube(p:P,rt:number,rb:number,h:number,depth:number,color:string,n=12,rot:P=[0,0,0]){const g=new T.CylinderGeometry(rt,rb,h,n);g.scale(1,1,depth);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p);this.add(g,color)}
 ring(p:P,r:number,t:number,color:string,rot:P=[0,0,0],arc=Math.PI*2){const g=new T.TorusGeometry(r,t,6,18,arc);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p);this.add(g,color)}
 rod(a:P,b:P,r:number,color:string){const from=new T.Vector3(...a),to=new T.Vector3(...b),d=to.clone().sub(from),g=new T.CylinderGeometry(r,r,d.length(),6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);this.add(g,color)}
 tris(points:number[],color:string){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();this.add(g,color)}
 private add(g:T.BufferGeometry,color:string){if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}const p=g.getAttribute('position'),c=makeColor(color),a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){a.set([c.r,c.g,c.b],i*3)}g.setAttribute('color',new T.BufferAttribute(a,3));if(!g.getAttribute('uv'))g.setAttribute('uv',new T.BufferAttribute(new Float32Array(p.count*2),2));this.parts.push(g)}
 mesh(parent:T.Object3D,material:T.Material,resources:T.BufferGeometry[]){const g=mergeGeometries(this.parts);this.parts.forEach(p=>p.dispose());this.parts.length=0;if(!g)return;parent.add(new T.Mesh(g,material));resources.push(g)}
}
const angleTo=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,b.z-a.z)
function approachAngle(n:number,target:number,k:number){const d=Math.atan2(Math.sin(target-n),Math.cos(target-n));return n+d*Math.min(1,k)}
function nameLabel(def:HistoricalCharacter){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d')!;g.fillStyle='rgba(34,32,28,.91)';g.beginPath();g.roundRect(5,5,502,118,18);g.fill();g.strokeStyle='#d9bb83';g.lineWidth=3;g.stroke();g.textAlign='center';g.fillStyle='#fff4df';g.font='bold 37px "Microsoft JhengHei", "Noto Sans TC", sans-serif';g.fillText(def.name,256,51);g.fillStyle='#e7d3ad';g.font='25px Georgia, serif';g.fillText(def.italian,256,91);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
class HistoricFigure{
 readonly object=new T.Group();readonly definition:HistoricalCharacter;private readonly torso=new T.Group();private readonly head=new T.Group();private readonly leftLeg=new T.Group();private readonly rightLeg=new T.Group();private readonly leftKnee=new T.Group();private readonly rightKnee=new T.Group();private readonly leftArm=new T.Group();private readonly rightArm=new T.Group();private readonly leftElbow=new T.Group();private readonly rightElbow=new T.Group();private readonly label:T.Sprite;private readonly material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});private readonly resources:T.BufferGeometry[]=[];private readonly labelTexture:T.CanvasTexture;private readonly labelMaterial:T.SpriteMaterial
 private pathTime=0;private t=0;private readonly walkLength:number;private faceTarget=new T.Vector3();private frozen=false;private motion='idle'
 constructor(def:HistoricalCharacter,private start:[number,number],private end:[number,number],private gaze:[number,number],private ground:(x:number,z:number)=>number=()=>0){
  this.definition=def;this.object.name='Historical figure: '+def.italian;this.object.userData={id:def.id,path:[start,end],fictionalReconstruction:true};this.object.position.set(start[0],ground(start[0],start[1]),start[1]);this.walkLength=Math.hypot(end[0]-start[0],end[1]-start[1]);this.object.rotation.y=Math.atan2(gaze[0]-start[0],gaze[1]-start[1]);
  this.object.add(this.torso,this.leftLeg,this.rightLeg);this.head.position.set(0,1.57,0);this.torso.add(this.head)
  const cosimo=def.id==='cosimo-i',brun=def.id==='brunelleschi',giotto=def.id==='giotto',vasari=def.id==='vasari',dante=def.id==='dante',newFigure=brun||giotto||vasari||dante
  const skin=cosimo?'#d6a081':dante?'#d4aa89':brun?'#d5ae89':'#c59b77',litSkin=cosimo?'#e1b28d':'#d2aa86',shadowSkin=cosimo?'#a86754':'#956b53',hair=cosimo?'#493029':brun?'#81756a':dante?'#4f3328':giotto?'#594032':'#514a41',beard=cosimo?'#784a36':vasari?'#574237':'#71695e',deep='#302a25',shirt=cosimo?'#472d36':brun?'#735942':giotto?'#48616c':dante?'#a13632':vasari?'#343d48':'#423f3a',sleeves=cosimo?'#77526a':brun?'#89694a':giotto?'#567882':dante?'#b64838':vasari?'#424e5a':'#504a42',hose=cosimo?'#48333b':dante?'#65312e':giotto?'#51483d':'#474642',shoes=cosimo?'#4e332b':'#46372e',gold='#c8a15d',trim=cosimo?'#a37f49':dante?'#c9a86a':'#786347',linen='#e5d7bd'
  if(newFigure)this.object.scale.set(brun?.96:dante?.85:giotto?1.09:1.00,brun?.98:dante?1.04:giotto?.94:1.02,brun?.98:dante?.94:giotto?1.09:1.00)
  else this.object.scale.setScalar(cosimo?1.035:1.02)
  const body=new ArtBatch();body.tube([0,.90,0],.178,.185,.25,.78,hose);body.tube([0,1.17,0],.235,.176,.48,.77,shirt);body.oval([0,1.385,-.005],[.235,.075,.150],shirt);body.tube([0,1.47,0],.074,.087,.15,.94,skin)
  if(cosimo){
   // Late Renaissance ducal doublet: figured gold trim, fine white collar,
   // wine velvet sleeve details and a rich cloak. Original ornament freely interpreted.
   body.ring([0,1.445,0],.095,.028,linen,[Math.PI/2,0,0]);body.ring([0,1.445,0],.115,.012,linen,[Math.PI/2,0,0]);
   body.box([0,1.17,.176],[.105,.43,.018],'#52313c');for(const side of [-1,1]){body.rod([side*.066,.96,.18],[side*.13,1.38,.164],.009,gold);for(let j=0;j<7;j++){const y=1.00+j*.053,x=side*(.039+.017*Math.sin(j));body.ring([x,y,.190],.019,.006,trim,[0,0,side*.40])}}
   for(let j=0;j<7;j++)body.oval([0,.995+j*.055,.188],[.015,.015,.012],gold)
   body.rod([-.20,1.35,.12],[-.090,1.245,.165],.013,gold);body.rod([-.09,1.245,.165],[.090,1.245,.165],.013,gold);body.rod([.090,1.245,.165],[.20,1.35,.12],.013,gold)
   body.ring([0,1.19,.192],.047,.010,gold);body.oval([0,1.19,.190],[.038,.040,.012],'#7f3830');for(const [x,y] of [[0,1.21],[-.02,1.19],[.02,1.19],[-.012,1.17],[.012,1.17],[0,1.18]])body.oval([x,y,.204],[.009,.009,.004],gold)
   body.tube([0,.97,0],.180,.180,.065,.88,'#382a2b');body.box([0,.973,.163],[.07,.052,.027],gold)
   // Polygonal folded half-cape wraps across the back and shoulders, not a photo.
   for(let j=0;j<12;j++){const a=Math.PI*.20+j*Math.PI*1.60/12,b=Math.PI*.20+(j+1)*Math.PI*1.60/12;const pt=(theta:number,y:number,r:number)=>[Math.sin(theta)*r,y,Math.cos(theta)*r*.72];const low=(theta:number)=>.53+.13*Math.sin(theta)+.03*Math.sin(theta*4);const t0=pt(a,1.37,.255),t1=pt(b,1.37,.255),m0=pt(a,1.14,.29),m1=pt(b,1.14,.29),b0=pt(a,low(a),.38+.025*Math.cos(j)),b1=pt(b,low(b),.38+.025*Math.cos(j+1));body.tris([...t0,...t1,...m0,...t1,...m1,...m0,...m0,...m1,...b0,...m1,...b1,...b0],j%2?'#582d3a':'#673242')}
   body.ring([0,1.38,0],.236,.036,'#47392c',[Math.PI/2,0,0],Math.PI*1.55);for(const side of [-1,1]){body.oval([side*.189,1.35,.103],[.034,.034,.017],gold);body.rod([side*.225,1.31,.13],[side*.32,.65,.14],.012,trim)}
  }else if(newFigure){
   // Original period-inspired layered costumes with distinct silhouettes.
   const hem=dante?.19:giotto?.40:brun?.45:.65,flare=dante?.32:giotto?.36:brun?.28:.27
   body.tube([0,1.43,0],.093,.13,.095,.9,linen)
   for(let j=0;j<16;j++){
    const a=j*Math.PI/8,b=(j+1)*Math.PI/8
    const top=(t:number)=>[Math.sin(t)*.18,.97,Math.cos(t)*.14]
    const bot=(t:number)=>[Math.sin(t)*flare,hem+.025*Math.cos(t*5),Math.cos(t)*flare*.68]
    body.tris([...top(a),...top(b),...bot(a),...top(b),...bot(b),...bot(a)],j%2?shirt:sleeves)
   }
   if(dante||giotto){body.tube([0,1.35,0],.12,.25,.17,.70,dante?'#8d2728':'#34515d');body.rod([-.18,1.36,.12],[0,1.13,.18],.020,trim);body.rod([.18,1.36,.12],[0,1.13,.18],.020,trim)}
   else{body.rod([-.09,1.40,.13],[-.045,1.03,.166],.014,trim);body.rod([.09,1.4,.13],[.045,1.03,.166],.014,trim)}
   body.tube([0,.96,0],.188,.188,.056,.8,'#574230');body.box([.04,.96,.16],[.07,.048,.025],gold)
   if(vasari)for(let i=0;i<6;i++)body.oval([0,1.02+i*.062,.18],[.013,.013,.009],gold)
   if(brun)body.box([-.19,.83,.11],[.14,.17,.065],'#825c3c')
  }else{
   // The artist wears a simple dark doublet, linen at the neck, and cloth
   // overgarment. His narrow leather belt and rolled drawing are distinctive.
   body.ring([0,1.43,0],.091,.013,linen,[Math.PI/2,0,0]);body.box([0,1.27,.151],[.105,.18,.018],'#5a5349');for(const side of [-1,1])body.rod([side*.085,1.40,.13],[side*.041,1.13,.16],.014,'#6c6253')
   body.tube([0,.93,0],.185,.185,.052,.76,'#6d5140');body.box([.05,.93,.146],[.073,.048,.024],trim)
   for(let k=0;k<12;k++){const a=k*Math.PI/6,b=(k+1)*Math.PI/6;if(k===0||k===11)continue;const top=(t:number)=>[Math.sin(t)*.179,.94,Math.cos(t)*.128],bot=(t:number)=>[Math.sin(t)*.25,.65,Math.cos(t)*.169];body.tris([...top(a),...top(b),...bot(a),...top(b),...bot(b),...bot(a)],k%2?'#49453f':'#575147')}
   body.box([-.18,.84,.13],[.15,.20,.052],'#6b5140')
  }
  // Rich era-specific tailoring of sleeves/legs is batched per moving segment.
  body.mesh(this.torso,this.material,this.resources)
  const h=new ArtBatch()
  h.oval([0,.045,-.01],dante?[.118,.188,.122]:brun?[.128,.17,.12]:giotto?[.15,.159,.128]:cosimo?[.144,.174,.125]:[.136,.173,.123],skin)
  if(!brun)h.oval([0,.17,-.02],cosimo?[.140,.066,.127]:[.129,.061,.127],hair)
  h.oval([0,.065,-.075],[.139,.116,.081],hair)
  if(brun){h.oval([0,.13,-.025],[.117,.087,.105],skin);for(const sign of [-1,1])h.oval([sign*.116,.09,-.036],[.026,.071,.078],hair)}

  // Faces remain intentionally stylized, with sculpted cheekbones, nose shape,
  // eyelids, receding hairline, beard, moustache and individually colored brows.
  for(const sign of [-1,1]){h.oval([sign*.133,.012,-.002],[.024,.043,.021],skin);h.oval([sign*.137,.010,.006],[.014,.027,.009],shadowSkin);h.oval([sign*.074,.010,.085],[.065,.056,.039],litSkin);h.oval([sign*.054,.066,.111],[.046,.029,.020],shadowSkin);h.oval([sign*.054,.062,.124],[.035,.017,.009],'#eee4d4');h.oval([sign*.054,.063,.132],[.015,.014,.006],cosimo?'#67675f':'#493f36');h.oval([sign*.054,.063,.137],[.008,.008,.004],deep);h.rod([sign*.020,.092,.130],[sign*.084,.095,.117],.010,hair);h.oval([sign*.116,.12,-.012],[.028,.066,.068],hair)}
  h.oval([0,.038,.126],dante?[.031,.062,.043]:brun?[.035,.057,.036]:cosimo?[.030,.049,.029]:[.034,.043,.035],skin,cosimo?[.17,0,0]:[.38,.16,0]);h.oval([0,.006,.149],cosimo?[.031,.020,.022]:[.038,.020,.023],litSkin);for(const side of [-1,1])h.oval([side*.020,-.006,.151],[.010,.007,.007],shadowSkin)
  // Both men have a beard, but the artist's is longer and streaked with grey.
  if(!brun&&!giotto&&!dante){h.oval([0,-.068,.064],cosimo?[.117,.081,.092]:[.112,.115,.099],beard);h.oval([0,-.092,.074],cosimo?[.079,.065,.075]:[.074,.103,.090],beard);for(const side of [-1,1]){h.oval([side*.075,-.032,.088],[.044,.059,.052],beard);h.oval([side*.030,-.012,.153],[.038,.013,.018],hair,[0,0,side*.28])}
  h.oval([0,-.027,.152],[.037,.008,.009],shadowSkin);for(let j=0;j<7;j++){const x=(j-3)*.022;h.oval([x,-.092-(cosimo?.010:.030)*(1-Math.abs(x)/.08),.132],[.010,cosimo?.025:.040,.010],j%3===0?(cosimo?'#9b6546':'#a29a8b'):(cosimo?'#684631':'#625b50'),[0,0,x*.9])}
  if(vasari){h.oval([0,-.14,.073],[.074,.125,.069],beard);for(const sign of [-1,1])h.oval([sign*.05,-.13,.064],[.034,.103,.059],hair)}
  }else{h.oval([0,-.061,.087],[.065,.043,.043],skin);h.rod([-.035,-.048,.125],[.035,-.048,.125],.006,shadowSkin)}
  if(cosimo){for(let j=0;j<10;j++){const a=j*Math.PI/5;h.oval([Math.sin(a)*.09,.177,Math.cos(a)*.075-.02],[.041,.035,.036],hair)}}else{for(let j=0;j<3;j++)h.rod([-.058,.110+j*.017,.111],[.058,.110+j*.017,.111],.003,shadowSkin);for(const sign of [-1,1])h.rod([sign*.087,.043,.114],[sign*.109,.023,.096],.005,shadowSkin);for(let j=0;j<7;j++){const a=j*Math.PI/6;h.oval([Math.cos(a)*.105,.157,Math.sin(a)*.10-.045],[.036,.034,.038],j%2?hair:'#746a5e')}}
  if(dante){
   h.oval([0,.155,-.012],[.139,.091,.136],'#9d302a')
   for(const sign of [-1,1]){h.oval([sign*.119,.057,-.044],[.055,.157,.108],'#9d302a');h.rod([sign*.11,.075,.035],[sign*.088,-.098,.07],.017,'#bb4d3a')}
   h.oval([0,.063,-.135],[.125,.162,.072],'#872a29')
   h.ring([0,.175,0],.142,.014,'#587544',[Math.PI/2,0,0])
   for(let i=0;i<16;i++){const a=i*Math.PI/8;h.oval([Math.sin(a)*.146,.19,Math.cos(a)*.146],[.026,.013,.049],'#789459',[0,-a+.35,.20])}
  }else if(giotto){
   h.oval([0,.163,-.017],[.165,.088,.143],'#8c3e30');h.ring([0,.132,-.005],.151,.019,'#bd7650',[Math.PI/2,0,0]);h.oval([-.117,.083,-.083],[.043,.105,.083],'#7f392c')
  }else if(vasari){
   h.oval([0,.191,-.012],[.171,.064,.142],'#302e34');h.ring([0,.169,-.005],.167,.013,'#4a3c38',[Math.PI/2,0,0])
  }
  h.mesh(this.head,this.material,this.resources)
  const leg=(upper:T.Group,knee:T.Group,sign:number)=>{upper.position.set(sign*.098,.86,0);knee.position.set(0,-.409,0);upper.add(knee);const a=new ArtBatch(),b=new ArtBatch();a.oval([0,-.092,0],[.110,.15,.093],hose);a.tube([0,-.23,0],.086,.069,.36,.86,hose);if(cosimo){a.ring([0,-.05,0],.104,.009,trim,[Math.PI/2,0,0]);a.rod([-.04,.006,.082],[-.054,-.23,.069],.008,trim);a.rod([.04,.006,.082],[.054,-.23,.069],.008,trim)}b.tube([0,-.17,0],.067,.052,.34,.8,hose);b.oval([0,-.376,.051],[.081,.062,.151],shoes);b.box([0,-.403,.052],[.16,.037,.223],shoes);a.mesh(upper,this.material,this.resources);b.mesh(knee,this.material,this.resources)}
  leg(this.leftLeg,this.leftKnee,-1);leg(this.rightLeg,this.rightKnee,1)
  const arm=(upper:T.Group,elbow:T.Group,sign:number)=>{upper.position.set(sign*.228,1.36,0);elbow.position.set(0,-.254,0);upper.add(elbow);this.torso.add(upper);const a=new ArtBatch(),b=new ArtBatch();a.oval([0,-.072,0],[cosimo?.110:.086,.139,cosimo?.105:.08],sleeves);a.tube([0,-.169,0],.082,.062,.23,.9,sleeves);if(cosimo){for(const yy of [-.035,-.095,-.155])a.ring([0,yy,0],.098,.009,gold,[Math.PI/2,0,0])}b.tube([0,-.105,0],.064,.050,.20,.9,sleeves);b.ring([0,-.203,0],.052,.012,linen,[Math.PI/2,0,0]);b.oval([0,-.243,.012],[.046,.064,.045],skin);b.oval([sign*.036,-.223,.038],[.020,.038,.021],skin)
   if(sign===-1){
    if(dante){b.box([-.026,-.245,.10],[.19,.22,.06],'#783b2b',[.3,0,.09]);b.box([-.026,-.245,.136],[.16,.185,.012],'#e9d5a9',[.3,0,.09]);b.rod([-.11,-.33,.14],[.052,-.33,.14],.008,gold)}
    else if(brun){b.rod([-.05,-.18,.055],[.04,-.28,.20],.009,'#a1895a');b.rod([-.05,-.18,.055],[-.10,-.29,.20],.009,'#a1895a');b.oval([-.05,-.18,.055],[.022,.022,.022],gold)}
    else if(giotto){b.oval([0,-.245,.08],[.12,.024,.085],'#a78453',[.1,0,.15]);for(const [x,z,c] of [[-.06,.08,'#943f32'],[.03,.13,'#d1aa4e'],[.06,.04,'#387282']] as const)b.oval([x,-.219,z],[.022,.008,.018],c);b.rod([-.06,-.24,.02],[.11,-.22,.19],.007,'#876344')}
    else if(!cosimo){b.tube([0,-.246,.065],.023,.023,.23,1,'#c9b695',12,[Math.PI/2,0,.16]);b.ring([0,-.24,.177],.018,.006,'#856c51')}
   }
   a.mesh(upper,this.material,this.resources);b.mesh(elbow,this.material,this.resources);upper.rotation.z=sign*.065}
  arm(this.leftArm,this.leftElbow,-1);arm(this.rightArm,this.rightElbow,1)
  this.labelTexture=nameLabel(def);this.labelMaterial=new T.SpriteMaterial({map:this.labelTexture,transparent:true,depthTest:true,depthWrite:false});this.label=new T.Sprite(this.labelMaterial);this.label.position.set(0,2.16,0);this.label.scale.set(2.12,.53,1);this.label.visible=false;this.object.add(this.label)
 }
 setTalking(active:boolean,player?:T.Vector3){
  this.frozen=active
  if(active&&player){
   // Conversation freezes the current actor position, not its patrol start.
   // Turn immediately toward the player before the first dialogue frame.
   this.object.rotation.y=angleTo(this.object.position,player)
   this.head.rotation.y=0;this.torso.rotation.y=0
  }
 }
 conversationFocus(){return this.object.localToWorld(new T.Vector3(0,1.49,0))}
 update(dt:number,player:T.Vector3,camera:T.Camera){
  this.t+=dt;if(!this.frozen)this.pathTime+=dt
  const len=this.walkLength,speed=.53,duration=len>.05?len/speed:0,wait=3.0,cycle=duration*2+wait*2,phase=this.pathTime%cycle;let x=this.start[0],z=this.start[1],moving=false,heading:number
  if(this.frozen){x=this.object.position.x;z=this.object.position.z;heading=angleTo(this.object.position,player);this.motion='conversation'}
  else if(duration>0&&phase>=wait&&phase<wait+duration){const u=(phase-wait)/duration;x=T.MathUtils.lerp(this.start[0],this.end[0],u);z=T.MathUtils.lerp(this.start[1],this.end[1],u);moving=true;heading=Math.atan2(this.end[0]-this.start[0],this.end[1]-this.start[1]);this.motion='walk'}
  else if(duration>0&&phase>=2*wait+duration){const u=(phase-2*wait-duration)/duration;x=T.MathUtils.lerp(this.end[0],this.start[0],u);z=T.MathUtils.lerp(this.end[1],this.start[1],u);moving=true;heading=Math.atan2(this.start[0]-this.end[0],this.start[1]-this.end[1]);this.motion='walk'}
  else{if(phase>=wait+duration){x=this.end[0];z=this.end[1]};heading=Math.atan2(this.gaze[0]-x,this.gaze[1]-z);this.motion='observe'}
  this.object.position.x=x;this.object.position.z=z;const gait=moving?Math.sin(this.pathTime*5.4):0;this.object.position.y=this.ground(x,z)+(moving?.015*Math.abs(gait):0);this.object.rotation.y=approachAngle(this.object.rotation.y,heading,dt*4.5)
  this.leftLeg.rotation.x=.29*gait;this.rightLeg.rotation.x=-.29*gait;this.leftKnee.rotation.x=Math.max(0,-gait)*.26;this.rightKnee.rotation.x=Math.max(0,gait)*.26
  this.torso.rotation.y=.025*Math.sin(this.t*1.4);this.torso.position.y=.006*Math.sin(this.t*1.75)
  this.head.rotation.y=this.frozen?.06*Math.sin(this.t*.8):.20*Math.sin(this.t*.65);this.head.rotation.x=this.frozen?.035*Math.sin(this.t*1.1):.03*Math.cos(this.t*.9)
  this.leftArm.rotation.x=moving?-.23*gait:-.12;this.rightArm.rotation.x=moving?.23*gait:-.18-.07*Math.sin(this.t*1.2);this.leftElbow.rotation.x=-.30;this.rightElbow.rotation.x=-.31-.12*Math.sin(this.t*.9)
  const gesture=(this.t%8.5);if(!moving&&(this.frozen||gesture>6.7)){const s=Math.max(0,Math.sin((gesture-6.7)*Math.PI/1.8));this.rightArm.rotation.x=-.3-.55*(this.frozen?.45+s*.55:s);this.rightElbow.rotation.x=-.63-.23*Math.sin(this.t*1.5)}
  const labelDistance=Math.hypot(camera.position.x-x,camera.position.z-z)
  const labelWidth=T.MathUtils.clamp(labelDistance*.30,.44,2.0)
  this.label.scale.set(labelWidth,labelWidth*.25,1)
  this.label.visible=!this.frozen&&labelDistance<10.5
  this.object.userData.motion=this.motion;this.object.userData.talking=this.frozen;this.object.userData.time=this.t
 }
 dispose(){this.object.removeFromParent();this.resources.forEach(g=>g.dispose());this.material.dispose();this.labelTexture.dispose();this.labelMaterial.dispose()}
}
// Off the main exhibition axes: Cosimo in the large Sala dei Cinquecento near
// the east side after entering; Michelangelo in the eastern transept near David,
// well away from the central sculpture pedestal and procession route.
const layouts:Record<string,{a:[number,number];b:[number,number];g:[number,number]}>={
 'cosimo-i':{a:[5.8,14.2],b:[7.6,12.7],g:[0,15.6]},
 'michelangelo':{a:[5.7,-44.5],b:[7.4,-45.5],g:[0,-47.4]},
 'brunelleschi':{a:[83,-3.6],b:[85,-3.6],g:[107.2,0]},
 'giotto':{a:[44,-307],b:[46,-309],g:[27.28,-312.28]},
 'vasari':{a:[29.3,170.4],b:[29.3,173],g:[34.3,179.4]},
 // Museo Casa di Dante OSM node 2934171474 (142.09,-117.79); nearby
 // public pavement outside the house footprint, not a fictitious interior.
 'dante':{a:[145,-108],b:[144,-106],g:[142.09,-117.79]}
}
export class HistoricCharacters{
 readonly group=new T.Group();readonly figures:HistoricFigure[]=[];private talking:string|null=null;private dead=false
 constructor(scene:T.Scene,private place:InteriorSpec|null,private outdoorSafe?:(x:number,z:number,margin?:number)=>boolean,private ground:(x:number,z:number)=>number=()=>0){this.group.name='Scripted historical characters';scene.add(this.group)
   const matching=HISTORICAL_CHARACTERS.filter(c=>c.sceneIds.includes(place?.id??'outdoor'));for(const def of matching){const l=layouts[def.id];if(!l)continue
    const safe=(x:number,z:number)=>this.safe(x,z,.61)
    let a=l.a,b=l.b;const line=(a:[number,number],b:[number,number])=>{for(let i=0;i<=16;i++){const t=i/16;if(!safe(T.MathUtils.lerp(a[0],b[0],t),T.MathUtils.lerp(a[1],b[1],t)))return false}return true}
    if(!safe(...a)){let found=false;for(let radius=.5;radius<=2.5&&!found;radius+=.5)for(let j=0;j<12;j++){const p: [number,number]=[l.a[0]+Math.cos(j*Math.PI/6)*radius,l.a[1]+Math.sin(j*Math.PI/6)*radius];if(safe(...p)){a=p;found=true;break}}if(!found)continue}
    if(!line(a,b))b=a // stationary fallback rather than walking through furniture/art
    const f=new HistoricFigure(def,a,b,l.g,this.ground);this.figures.push(f);this.group.add(f.object)
   }
 }
 private safe(x:number,z:number,margin=.61){return this.place?indoorWalkable(this.place,x,z,margin):this.outdoorSafe?.(x,z,margin)??false}
 setVisible(visible:boolean){this.group.visible=visible}
 getNear(player:T.Vector3,radius=3.7){if(this.dead)return null;let best:HistoricalCharacter|null=null,dist=radius
   for(const f of this.figures){const p=f.object.position,d=Math.hypot(player.x-p.x,player.z-p.z);if(d>dist)continue;let clear=true;for(let i=1;i<7;i++){const t=i/7;if(!this.safe(T.MathUtils.lerp(player.x,p.x,t),T.MathUtils.lerp(player.z,p.z,t),.20)){clear=false;break}}if(clear||d<1.4){dist=d;best=f.definition}}return best
 }
 getConversationFocus(id:string|null=this.talking){if(this.dead||!id)return null;return this.figures.find(f=>f.definition.id===id)?.conversationFocus()??null}
 setConversation(id:string|null,player?:T.Vector3){if(id!==null&&!this.figures.some(f=>f.definition.id===id))return false;this.talking=id;this.figures.forEach(f=>f.setTalking(f.definition.id===id,player));return true}
 get active(){return this.talking!==null}
 update(dt:number,player:T.Vector3,camera:T.Camera){if(this.dead)return;this.figures.forEach(f=>f.update(dt,player,camera))}
 dispose(){if(this.dead)return;this.dead=true;this.figures.forEach(f=>f.dispose());this.figures.length=0;this.group.removeFromParent()}
}

