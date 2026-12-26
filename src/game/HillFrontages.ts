import * as THREE from 'three'
import raw from '../content/florence-hill-buildings-refinement.json'
import seam from '../content/florence-hill-seam-restore.json'
export type RoofMesh={v:number[][];f:number[][]}
export type Refit={eave:number;top:number;roofColor?:string;roofShapeSource:string;mesh:(RoofMesh|null)[];tags:Record<string,string>;frontages?:{polygon:number;edge:number;street:string;distance:number;length:number}[];heightSource:string;confidence:string}
const records={...raw.records,...seam.records} as unknown as Record<string,Refit>
export const refitStats=raw.stats
export const refitMarketPaving=raw.marketPaving
type Model={id:string;name:string;existing:boolean;polygons:number[][][][];height:number;base:number}
export function refitFor(b:Model){if(b.existing)return undefined;const a=b.polygons[0][0][0];return records[b.id+'@'+Math.round(a[0]*1000)+','+Math.round(a[1]*1000)]}
type Profile={wall:string;shutter:string;trim:string;floors?:number;kind:'palazzo'|'simple'|'villino'|'stone'|'tower'|'market'|'gothic';axes?:number;secondaryAxes?:number;door:'arch'|'square';shop:boolean;balcony:boolean;quoins:boolean;louver:boolean;source?:string}
const verified:Record<string,Partial<Profile>>={
 osmW315223125:{wall:'#d8c4a2',shutter:'#645847',trim:'#dacbb0',floors:1,kind:'villino',axes:5,shop:false,source:'https://www.uffizi.it/en/artworks/knight-s-building-and-rampart-palazzina-e-bastione-del-cavaliere'},
 osmW307539777:{wall:'#d9b457',shutter:'#794b3b',trim:'#aaa79b',floors:3,kind:'palazzo',axes:5,secondaryAxes:4,door:'arch',quoins:true,shop:false,source:'https://commons.wikimedia.org/wiki/File:Palazzina_Pontenani_00.JPG'},
 osmW307276581:{wall:'#dfdbcf',shutter:'#31595d',trim:'#a8a99a',floors:3,kind:'palazzo',axes:4,door:'square',shop:true,source:'https://commons.wikimedia.org/wiki/File:Piazza_dei_ciompi_11,_casa_di_lorenzo_ghiberti_01.JPG'},
 osmW204144329:{wall:'#e0d9c8',shutter:'#6c6d60',trim:'#ada08b',floors:3,kind:'palazzo',axes:5,door:'arch',quoins:true,shop:false,source:'https://www.italia.it/it/toscana/firenze/luoghi-della-cultura/casa-buonarroti'},
 osmW306694402:{wall:'#d7b15d',shutter:'#d7d6cb',trim:'#aaa99e',floors:2,kind:'villino',axes:3,door:'arch',quoins:true,balcony:true,shop:false,source:'https://www.finestresullarte.info/musei/museo-casa-siviero-firenze-sara-ristrutturato-e-reso-interamente-accessibile'},
 osmW72915036:{wall:'#a99272',shutter:'#705e4b',trim:'#b6a387',kind:'tower',shop:false,source:'https://commons.wikimedia.org/wiki/File:Italie,_Florence,_Torre_San_Niccolò_et_en-haut_la_Piazzale_Michelangelo_(50130289593).jpg'},
 osmW662908308:{wall:'#b8a990',shutter:'#675b4b',trim:'#d4c5a9',kind:'gothic',shop:false,source:'https://www.santacroceopera.it/luoghi/basilica/'},
 osmW72905106:{wall:'#ad9a7e',shutter:'#625743',trim:'#b8a98a',kind:'tower',shop:false,source:'https://www.palazzospinelli.org/architetture/risultati-via.asp?offset=2040'},
 osmW788615414:{wall:'#c0b6a0',shutter:'#68786b',trim:'#a7ab9d',kind:'market',shop:false,source:'https://www.comune.firenze.it/novita/area-stampa/comunicati-stampa/inaugurato-il-mercato-di-santambrogio-dopo-i-lavori-di'},
 osmW307277595:{wall:'#d7c6ab',shutter:'#4f6556',trim:'#b3a58e',kind:'simple',axes:2,shop:false,source:'https://biblio.toscana.it/argomento/Casa%20Francioni%20Pampaloni'},
}
export const documentedProfiles=verified
export function stableHash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
const palette=['#dbcaaf','#d8bb86','#e3d6c0','#d5b19d','#d0bdab','#d8ac78','#e1cfac','#c2b29e','#d6c7b0','#c9aca0','#d8d3c5','#e3c896']
const shutter=['#426354','#4b6358','#69715b','#5c5043','#62756a','#765747','#68777b','#9a9585']
function osmColor(v:string|undefined){
 if(!v)return undefined;const a=v.toLowerCase();if(/^#[0-9a-f]{6}$/.test(a))return a
 return ({white:'#e6e0d2',cream:'#e1d2b3',yellow:'#dbbd79',beige:'#c6b8a0',brown:'#b19478',red:'#ce9e8b',grey:'#b6b1a5',gray:'#b6b1a5',sand:'#d6c8b2',orange:'#d6ae83'} as Record<string,string>)[a]
}
export function facadeProfile(b:Model,r?:Refit):Profile{
 const h=stableHash(b.id+JSON.stringify(b.polygons[0][0][0])),t=r?.tags??{},n=parseInt(t['building:levels']??'')
 const commercial=t.building==='retail'||t.building==='commercial'||!!t.shop,church=['church','chapel','cathedral','basilica'].includes(t.building)
 const priority=r?.frontages??[],plaza=priority.some(f=>f.street.includes('Ghiberti')||f.street.includes('Agnolo')||f.street.includes('Allegri'))
 const p:Profile={wall:osmColor(t['building:colour'])??palette[h%palette.length],shutter:shutter[(h>>>8)%shutter.length],trim:['#a69c8a','#b2a58e','#c2b5a0','#918a76'][(h>>>11)%4],floors:Number.isFinite(n)&&n>0&&n<18?n:undefined,kind:church?'stone':h%7===0?'villino':h%5===0?'palazzo':'simple',door:h%3===0?'arch':'square',shop:commercial||(plaza&&h%5===0),balcony:h%11===0,quoins:h%5===0,louver:h%3!==0}
 if(b.id==='osmW315223125'){p.floors=1;p.wall='#d8c4a2';p.kind='villino'}
 return {...p,...verified[b.id]}
}
export interface DrawBatch{quad(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,d:THREE.Vector3,col:string):void;tri(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,col:string):void;rod(a:THREE.Vector3,b:THREE.Vector3,r:number,col:string):void;ell(x:number,y:number,z:number,rx:number,ry:number,rz:number,col:string,yaw?:number):void}
type Point=(s:number,y:number,d:number)=>THREE.Vector3
type Front={b:Model;r?:Refit;profile:Profile;point:Point;L:number;base:number;bottom:number;wallTop:number;polygon:number;edge:number;longest:number;groundAt?:number;normal:[number,number]}
export function drawFrontage(db:DrawBatch,a:Front){
 const {b,r,profile:p,point,L,base,bottom,wallTop,polygon,edge,longest,normal}=a
 const seed=stableHash(b.id+'-'+polygon+'-'+edge),height=wallTop-base;if(L<3||height<2.3)return
 const rect=(x:number,y:number,w:number,h:number,d:number,c:string)=>{if(w>.01&&h>.01)db.quad(point(x,y,d),point(x+w,y,d),point(x+w,y+h,d),point(x,y+h,d),c)}
 const ledge=(x:number,y:number,w:number,h:number,d:number,c:string)=>{rect(x,y,w,h,d,c);db.quad(point(x,y+h,.025),point(x+w,y+h,.025),point(x+w,y+h,d),point(x,y+h,d),c);db.quad(point(x,y,.025),point(x,y,d),point(x,y+h,d),point(x,y+h,.025),c);db.quad(point(x+w,y,.025),point(x+w,y+h,.025),point(x+w,y+h,d),point(x+w,y,d),c)}
 const arch=(u:number,y:number,w:number,h:number,d:number,c:string,trim:string,frame=.13)=>{const R=w/2,spring=y+h-R;rect(u-R,y,w,Math.max(.05,spring-y),d,c);for(let i=0;i<10;i++){const k=Math.PI*i/10,l=Math.PI*(i+1)/10,A=point(u+R*Math.cos(k),spring+R*Math.sin(k),d),B=point(u+R*Math.cos(l),spring+R*Math.sin(l),d);db.tri(point(u,spring,d),A,B,c);if(frame>0){const C=point(u+(R+frame)*Math.cos(l),spring+(R+frame)*Math.sin(l),d+.016),D=point(u+(R+frame)*Math.cos(k),spring+(R+frame)*Math.sin(k),d+.016);db.quad(A.clone().lerp(C,0),B,C,D,trim)}}if(frame>0){rect(u-R-frame,y,frame,spring-y,d+.016,trim);rect(u+R,y,frame,spring-y,d+.016,trim)}}
 const isDocumented=!!documentedProfiles[b.id],mappedFront=r?.frontages?.find(f=>f.polygon===polygon&&f.edge===edge)
 const featured=!!mappedFront||isDocumented
 // Explicit facade species, no invented openings on a tower or market.
 if(b.id==='osmW315223125'&&L>=longest*.78){for(let i=0;i<5;i++){const u=(i+.5)*L/5,w=Math.min(1.65,L/7),y=base+.04;rect(u-w/2-.12,y,w+.24,3.0,.055,p.trim);rect(u-w/2,y,w,2.8,.075,'#776047');for(const side of [-1,1]){const x=u+side*L/10.8-.12;rect(x,base+.18,.24,Math.min(4.7,height-.50),.09,p.trim);ledge(x-.10,base+height-.58,.44,.17,.15,p.trim)}}ledge(0,wallTop-.37,L,.32,.17,p.trim);for(let i=0;i<10;i++){const v=point((i+.5)*L/10,wallTop+.16,.04);db.ell(v.x,v.y,v.z,.17,i%2?.39:.25,.17,'#ba8262')}return}
 if(p.kind==='gothic'){const y=wallTop-height*.22,w=Math.min(L*.60,2.0),h=Math.min(5.2,height*.12);arch(L/2,y,w,h,.075,'#45463e','#cbbea6',.20);ledge(0,y-.25,L,.16,.15,p.trim);ledge(0,wallTop-.52,L,.18,.17,p.trim);for(let j=0;j<3;j++)arch(L/2,base+height*(.16+j*.17),.43,1.55,.05,'#5b574b',p.trim,.08);return}
 if(p.kind==='tower'){
  if(b.id==='osmW72915036'&&L>5&&normal[0]<-.25||b.id==='osmW72915036'&&L>5&&normal[1]<-.60){
   const w=Math.min(L*.62,4.8),h=height*.245
   for(let j=0;j<3;j++)arch(L/2,base+1.2+j*(height*.285),w,h,.072,'#665c4e','#b2a08b',.30)
  }else if(L>4){for(let j=1;j<4;j++)arch(L*.50,base+height*j/5,.52,1.85,.045,'#524c3e','#a9977b',.10)}
  // Stone corbels and crown parapet, no false roof-window grid.
  ledge(0,wallTop-.70,L,.40,.18,p.trim)
  for(let i=0;i<Math.max(3,Math.round(L/1.25));i++){const w=L/Math.max(3,Math.round(L/1.25));rect(i*w+.12,wallTop-.28,w*.57,1.0,.12,p.trim)}
  return
 }
 if(p.kind==='stone'){const cols=Math.max(1,Math.min(8,Math.round(L/5))),step=L/cols;ledge(0,base+.35,L,.22,.10,p.trim);for(let i=0;i<cols;i++){const u=(i+.5)*step,w=Math.min(1.3,step*.38),h=Math.min(3.4,height*.37);if(h>.9)arch(u,base+Math.min(2.25,height*.20),w,h,.055,'#4f4e42',p.trim,.10)}ledge(0,wallTop-.20,L,.16,.12,p.trim);return}
 if(p.kind==='market'){
  const eave=height*.50,cols=Math.max(1,Math.round(L/2.55)),step=L/cols
  rect(0,base+.18,L,Math.max(.4,eave-.18),.025,'#b9b6a8')
  ledge(0,base+eave-.07,L,.20,.12,'#a8aea0');ledge(0,wallTop-.17,L,.15,.17,'#a7aa9d')
  for(let i=0;i<cols;i++){
   const u=(i+.5)*step,w=step*.80,y=base+eave+.13,h=Math.max(.6,height-eave-.42)
   rect(u-w*.5,y,w,h,.055,'#3e4f4b')
   // Visible louvers read as the Mengoni iron hall instead of an apartment building.
   for(let j=0;j<Math.min(10,Math.floor(h/.20));j++)rect(u-w*.45,y+.09+j*.20,w*.90,.09,.078,'#879080')
   rect(i*step+.06,y,.10,h,.10,'#879080')
   if(i%3===0){rect(u-step*.32,base+.25,step*.64,Math.max(.6,eave-.5),.061,'#58675d');for(let j=1;j<5;j++)rect(u-step*.32+j*step*.128,base+.25,.035,Math.max(.6,eave-.5),.083,'#b7b9ac')}
  }
  // Representative high cantilever canopy aligned with mapped hall edge, no ground obstruction.
  if(L>7){const y=base+Math.min(3.5,eave*.84);db.quad(point(0,y+.20,.12),point(L,y+.20,.12),point(L,y,2.0),point(0,y,2.0),'#6d7d74');ledge(0,y-.08,L,.12,.25,'#4e5a53')}
  return
 }
 const floors=Math.max(1,Math.min(14,p.floors??Math.round(height/(p.kind==='villino'?3.65:3.25))))
 const fh=height/floors,ground=Math.max(2.4,Math.min(fh*1.20,fh+.45))
 let cols=Math.max(1,Math.min(18,Math.round(L/(2.55+(seed%5)*.23))))
 if(p.axes&&(mappedFront||L>=longest*.74))cols=Math.min(mappedFront?.street==='Via delle Casine'&&p.secondaryAxes?p.secondaryAxes:p.axes,Math.max(1,Math.floor(L/.95)))
 else if(p.secondaryAxes&&L>5)cols=Math.min(p.secondaryAxes,Math.max(1,Math.floor(L/1.6)))
 const step=L/cols
 const width=Math.min(1.12,Math.max(.46,step*(p.kind==='villino'?.42:.36)))
 const trim=p.trim,light='#d0c8b7',dark='#344449',wood=['#5b4231','#745139','#65483a','#694f3d'][seed%4]
 const doorIx=cols===1?0:Math.floor(cols/2),shop=p.shop&&(featured||isDocumented)&&L>5
 rect(0,bottom,L,Math.min(wallTop-.1,base+.55)-bottom,.024,'#9f9380')
 if(featured){
  if(p.quoins&&L>5){for(let j=0;j<Math.min(28,Math.floor(height/.48));j++){const w=j%2?.42:.62;rect(.03,base+j*.48,w,.43,.05,trim);rect(L-w-.03,base+j*.48,w,.43,.05,trim)}}
  if(p.kind==='palazzo'||p.kind==='villino')ledge(0,base+ground-.03,L,.13,.087,trim)
  // Strong projecting eave and weathered lintel strip.
  ledge(0,wallTop-.23,L,.22,.14,'#7a6752')
 }
 const ghibertiMain=b.id==='osmW307276581'&&mappedFront?.street==='Piazza dei Ciompi'
 if(ghibertiMain){const u=L*.36,w=Math.min(1.28,L*.28),h=Math.min(2.69,ground-.1),y=base+.04;rect(u-w/2-.14,y,w+.28,h+.17,.051,trim);rect(u-w/2,y,w,h,.079,wood);rect(u-.025,y,.05,h,.102,'#403126');ledge(u-w/2-.22,y+h+.08,w+.44,.15,.17,trim);rect(u-.60,y+h+.35,1.2,.23,.075,'#e4dfd2');const v=L*.77,W=Math.min(1.25,L*.29);rect(v-W/2,y,W,h,.055,'#59635d');rect(v-W/2-.03,y+h+.1,W+.06,.27,.075,'#e1d9c7');for(let i=1;i<6;i++)rect(v-W/2,y+i*h/6,W,.045,.078,'#777d77')}
 for(let j=0;j<cols&&!ghibertiMain;j++){
  const u=(j+.5)*step
  if(featured&&j===doorIx){
   const w=Math.min(1.40,step*.66),h=Math.min(2.75,ground-.18),y=base+.04
   if(p.door==='arch')arch(u,y,w,h,.08,wood,trim,.16)
   else {rect(u-w/2-.13,y,w+.26,h+.15,.051,trim);rect(u-w/2,y,w,h,.081,wood);ledge(u-w/2-.22,y+h+.05,w+.44,.14,.17,trim)}
   rect(u-.016,y,.032,h*.84,.105,'#3d3128')
   rect(u-.28,y+.35,.19,.66,.11,'#8c6548');rect(u+.09,y+.35,.19,.66,.11,'#8c6548')
   if(b.id==='osmW307276581'){rect(u-.66,y+h+.32,1.32,.29,.075,'#e4dfd2')}
   if(b.id==='osmW204144329'){const v=point(u,y+h+.53,.14);db.ell(v.x,v.y,v.z,.14,.21,.13,'#766a57')}
   if(b.id==='osmW306694402'){ledge(u-.85,y+h+.12,1.7,.15,.40,trim);for(let i=0;i<8;i++)rect(u-.75+i*.2,y+h+.29,.045,.48,.38,trim);ledge(u-.85,y+h+.73,1.7,.09,.40,trim)}
  }else if(shop&&j%2===0){
   const w=Math.min(2.1,step*.78),h=Math.min(2.55,ground-.25)
   rect(u-w/2-.10,base+.05,w+.20,h+.13,.045,trim);rect(u-w/2,base+.08,w,h,.075,'#344747')
   for(let i=1;i<3;i++)rect(u-w/2+w*i/3-.025,base+.08,.05,h,.09,wood)
   rect(u-w/2,base+.80,w,.045,.09,wood);rect(u-w/2-.03,base+h+.13,w+.06,.30,.09,['#586b60','#7b674f','#8b7665'][seed%3])
   if(seed%3===0&&h>2.1){db.quad(point(u-w/2-.05,base+h+.37,.10),point(u+w/2+.05,base+h+.37,.10),point(u+w/2+.05,base+h+.17,.42),point(u-w/2-.05,base+h+.17,.42),'#a58a68')}
  }else{
   const y=base+.91,h=Math.min(1.45,ground-1.05),W=width*.55
   if(h>.45){rect(u-W-.09,y-.07,W*2+.18,h+.14,.042,trim);rect(u-W,y,W*2,h,.063,dark)
    if(featured&&(isDocumented||seed%2===0)){for(let i=0;i<4;i++)rect(u-W+.10+i*(W*2-.2)/3,y,.035,h,.087,'#655f54');rect(u-W,y+h*.55,W*2,.038,.09,'#655f54')}
   }
  }
 }
 for(let f=1;f<floors;f++)for(let j=0;j<cols;j++){
  const u=(j+.5)*step,y=base+fh*f+(f===1?.54:.60),h=Math.min(fh*.63,f===1?1.75:1.48,wallTop-y-.37),W=width/2
  if(h<.38)continue
  const frame=featured?.11:.07
  rect(u-W-frame,y-frame,width+2*frame,h+2*frame,.037,trim);rect(u-W,y,width,h,.063,dark)
  if(featured){rect(u-.022,y,.044,h,.086,wood);rect(u-W,y+h*.48,width,.034,.088,wood);ledge(u-W-.17,y-.11,width+.34,.08,.12,trim)
   if(p.kind==='villino'&&f===1){db.tri(point(u-W-.17,y+h+.13,.08),point(u+W+.17,y+h+.13,.08),point(u,y+h+.34,.11),trim)}
   else if(p.kind==='palazzo'&&f===1)ledge(u-W-.16,y+h+.06,width+.32,.11,.13,trim)
  }
  if(p.louver||isDocumented){
   const sw=Math.min(.42,width*.44,(step-width)*.42)
   if(sw>.12){const open=featured&&(seed+j+f)%5!==0,depth=open?.079:.081
    if(open){rect(u-W-sw-.025,y,sw,h,depth,p.shutter);rect(u+W+.025,y,sw,h,depth,p.shutter)}
    else {rect(u-W,y,width,h,.083,p.shutter);rect(u-.015,y,.03,h,.094,'#46534a')}
    if(featured&&open&&f===1&&sw>.20){for(let k=1;k<=4;k++){rect(u-W-sw-.025,y+k*h/5,sw,.024,.095,'#829184');rect(u+W+.025,y+k*h/5,sw,.024,.095,'#829184')}}
   }
  }
 }
 if(featured&&p.balcony&&height>6&&L>7&&b.id!=='osmW306694402'){
  const y=base+fh+.36,u=(doorIx+.5)*step,w=Math.min(2,step*.86);ledge(u-w/2,y,w,.13,.38,trim)
  for(let i=0;i<6;i++)rect(u-w/2+.04+i*w/5,y+.15,.035,.68,.40,'#56594e')
  ledge(u-w/2,y+.86,w,.06,.41,'#56594e')
 }
 // Street-reference wall lanterns are above head height and not obstacles.
 if(featured&&height>4.2&&L>6&&seed%7===0){const u=L*.20,y=base+3.35;db.rod(point(u,y-.30,.05),point(u,y,.39),.025,'#4b4b40');db.rod(point(u,y,.39),point(u,y+.22,.39),.022,'#45483f');rect(u-.13,y+.04,.26,.33,.42,'#b9b19b');ledge(u-.17,y+.36,.34,.07,.45,'#41443c');ledge(u-.13,y-.02,.26,.055,.45,'#41443c')}
}

