import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {addSanLorenzoMarket,sanLorenzoStalls} from './SanLorenzoMarket'

/** Illustrative daytime artisan/souvenir stands, not a surveyed vendor inventory
 * or a claim about present-day permits. Mapped public square and landmarks are
 * authoritative; small removable stands are kept in the western open portion.
 * https://www.visittuscany.com/en/attractions/piazza-della-signoria/
 */
export type SignoriaStall={id:string;x:number;z:number;yaw:number;width:number;depth:number;kind:'prints'|'ceramics'|'souvenirs'|'leather'|'artist'|'edicola'|'cafe';label:string;canvas:string;accent:string}
const signoriaLocalStalls:SignoriaStall[]=[
  {id:'artist',x:11.2,z:34.8,yaw:Math.PI/2+.10,width:3.15,depth:2.30,kind:'artist',label:'ARTISTA',canvas:'#e5d6b2',accent:'#95674d'},
  {id:'prints',x:28.5,z:29.2,yaw:.05,width:3.35,depth:2.54,kind:'prints',label:'STAMPE',canvas:'#eddfc2',accent:'#ac5e4c'},
  {id:'ceramics',x:10.6,z:49.15,yaw:Math.PI/2+.025,width:3.50,depth:2.60,kind:'ceramics',label:'CERAMICA',canvas:'#e9d9b8',accent:'#547467'},
  {id:'souvenirs',x:11.1,z:56.65,yaw:Math.PI/2-.05,width:3.25,depth:2.45,kind:'souvenirs',label:'RICORDI',canvas:'#e3d4ba',accent:'#b69a61'},
  {id:'leather',x:20.7,z:69.0,yaw:Math.PI-.12,width:3.45,depth:2.57,kind:'leather',label:'PELLETTERIA',canvas:'#ebd9b6',accent:'#78493f'},
  // Municipal type-D kiosk listed near Via dei Calzaiuoli; OSM node 6419098033.
  {id:'edicola-signoria',x:14.33985,z:10.57687,yaw:0,width:4.22,depth:3.38,kind:'edicola',label:'EDICOLA',canvas:'#ede2c6',accent:'#20534b'},
  // Confirmed municipal station kiosk designation; this pedestrian location is approximate.
  {id:'edicola-smn',x:-613,z:-617,yaw:0,width:4.22,depth:3.38,kind:'edicola',label:'STAZIONE',canvas:'#ede2c6',accent:'#73413c'},
  {id:'cafe-seating',x:35.8,z:30.2,yaw:0,width:5.8,depth:3.4,kind:'cafe',label:'CAFFE',canvas:'#e9e0c5',accent:'#a65341'},
]
// World uses one shared list for physical Rapier colliders; render each market separately.
export const signoriaStalls=[...signoriaLocalStalls,...sanLorenzoStalls]
/** Oriented footprint accounts for posts, easels, crates and countertop.
 * This follows the same rectangle used for the physical Rapier obstacle.
 */
export function nearSignoriaStall(x:number,z:number,margin=.65){
  const stalls=x>-330&&x<-70&&z>-865&&z<-570?sanLorenzoStalls:signoriaLocalStalls
  return stalls.some(s=>{
    if(Math.abs(x-s.x)>4+margin||Math.abs(z-s.z)>4+margin)return false
    const c=Math.cos(s.yaw),r=Math.sin(s.yaw),dx=x-s.x,dz=z-s.z
    const lx=c*dx-r*dz,lz=r*dx+c*dz
    return Math.hypot(Math.max(Math.abs(lx)-s.width/2,0),Math.max(Math.abs(lz)-s.depth/2,0))<margin||Math.abs(lx)<=s.width/2&&Math.abs(lz)<=s.depth/2
  })
}
type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
function tint(g:THREE.BufferGeometry,color:string,parts:THREE.BufferGeometry[],m:THREE.Matrix4){
  if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}
  if(!g.getAttribute('uv'))g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2))
  const p=g.getAttribute('position'),c=new THREE.Color(color),a=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}
  g.setAttribute('color',new THREE.BufferAttribute(a,3));g.applyMatrix4(m);parts.push(g)
}
function quad(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,d:THREE.Vector3){
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray(),...a.toArray(),...c.toArray(),...d.toArray()],3));g.computeVertexNormals()
  return g
}
function canvasArt(){
  // All designs drawn from scratch: simple souvenirs, not photographs.
  const c=document.createElement('canvas');c.width=768;c.height=256
  const ctx=c.getContext('2d')!
  const cols=6,w=128
  const bg=['#e8d7b0','#d8e0d8','#e8cdaa','#dfd7bd','#f2e7cc','#d9c6a2'],ink=['#9e4d43','#4e7569','#775245','#5a6260','#a5644f','#794a3a']
  for(let k=0;k<cols;k++){
    ctx.save();ctx.translate(k*w,0);ctx.fillStyle=bg[k];ctx.fillRect(0,0,w,256)
    ctx.fillStyle='#f7efdc';ctx.fillRect(7,10,w-14,236);ctx.fillStyle=bg[k];ctx.fillRect(15,19,w-30,177)
    ctx.fillStyle='#c3caad';ctx.fillRect(15,141,w-30,55)
    ctx.strokeStyle=ink[k];ctx.fillStyle=ink[k];ctx.lineWidth=2
    if(k===0||k===3){
      // Dome: hand-drawn simplified Florentine silhouette.
      ctx.beginPath();ctx.moveTo(30,154);ctx.lineTo(30,100);ctx.lineTo(46,92);ctx.bezierCurveTo(47,66,57,47,65,40);ctx.bezierCurveTo(79,50,91,72,90,92);ctx.lineTo(101,102);ctx.lineTo(101,154);ctx.closePath();ctx.fill()
      ctx.fillRect(63,29,4,15);ctx.fillRect(58,27,14,5);ctx.fillStyle='#eee1c1';for(let i=0;i<4;i++)ctx.fillRect(41+i*14,107,5,38)
      ctx.strokeStyle='#eee1c1';ctx.beginPath();ctx.moveTo(64,45);ctx.quadraticCurveTo(53,67,54,91);ctx.moveTo(67,45);ctx.quadraticCurveTo(80,65,83,92);ctx.stroke()
    }else if(k===1||k===4){
      ctx.fillRect(29,84,70,70);ctx.fillRect(62,46,23,54)
      for(let i=0;i<5;i++)ctx.fillRect(29+i*15,76,7,11)
      for(let i=0;i<3;i++)ctx.fillRect(61+i*10,36,5,12)
      ctx.fillStyle='#e7d7b4';for(let j=0;j<2;j++)for(let i=0;i<4;i++)ctx.fillRect(38+i*14,100+j*23,5,13)
    }else{
      ctx.fillRect(18,117,92,30);for(let i=0;i<5;i++){ctx.fillRect(19+i*18,95,15,23);ctx.beginPath();ctx.moveTo(17+i*18,96);ctx.lineTo(26+i*18,85);ctx.lineTo(35+i*18,96);ctx.fill()}
      ctx.fillStyle='#92b8b6';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(31+i*31,147,12,Math.PI,0);ctx.fill()}
      ctx.fillRect(15,152,98,19)
    }
    ctx.fillStyle=ink[k];ctx.textAlign='center';ctx.font='bold 12px Georgia';ctx.fillText('F I R E N Z E',64,215);ctx.font='8px Georgia';ctx.fillText(['DUOMO','PALAZZO','PONTE','SANTA MARIA','FIRENZE','ARNO'][k],64,229);ctx.restore()
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t
}
function canvasSigns(){
  const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d')!,h=51.2
  for(let i=0;i<5;i++){const s=signoriaLocalStalls[i],y=i*h;ctx.fillStyle=s.accent;ctx.fillRect(0,y,1024,h);ctx.strokeStyle='#eadbb9';ctx.lineWidth=1.8;ctx.strokeRect(7,y+4,1010,h-8);ctx.fillStyle='#ffefce';ctx.font='bold 26px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s.label,512,y+h/2)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
}
function shadowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d')!
  const g=ctx.createRadialGradient(64,64,14,64,64,62);g.addColorStop(0,'rgba(45,30,20,.29)');g.addColorStop(.55,'rgba(45,30,20,.21)');g.addColorStop(1,'rgba(45,30,20,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)
}
type ArtCard={x:number;y:number;z:number;w:number;h:number;i:number;tilt?:number}
/** Render colored silhouettes on the original 2D paper faces of 3D goods. */
export function addSignoriaMarket(group:THREE.Group,resources:Resource[]){
  const solid:THREE.BufferGeometry[]=[],paper:THREE.BufferGeometry[]=[],signs:THREE.BufferGeometry[]=[],shadow:THREE.BufferGeometry[]=[]
  let rngState=32245
  const rnd=()=>{rngState=(1664525*rngState+1013904223)>>>0;return rngState/4294967296}
  const palette=['#b98260','#9d493c','#2c6a75','#d5bb76','#59765d','#e4ddd0','#4e3732']
  const wood='#76614d',dark='#554438',metal='#6b726f',brass='#be9b5a',cream='#ece0be',paperWhite='#f3e6c9',red='#a55a42'
  const all=new THREE.Group();all.name='Signoria daytime artist and souvenir market'
  for(let si=0;si<signoriaLocalStalls.length;si++){
    const s=signoriaLocalStalls[si];
    if(s.kind==='edicola'){ // independent Blender GLB, shared collision and shade
      const shade=new THREE.PlaneGeometry(s.width+.5,s.depth+.4);shade.rotateX(-Math.PI/2);shade.translate(s.x+.10,.056,s.z-.10);shadow.push(shade.toNonIndexed());shade.dispose();continue
    }
    const w=s.width,d=s.depth,mat=new THREE.Matrix4().makeRotationY(s.yaw);mat.setPosition(s.x,0,s.z)
    const add=(g:THREE.BufferGeometry,c:string)=>tint(g,c,solid,mat)
    const box=(x:number,y:number,z:number,a:number,b:number,c:number,col:string,rx=0,ry=0)=>{
      const g=new THREE.BoxGeometry(a,b,c);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);g.translate(x,y,z);add(g,col)
    }
    const rod=(a:THREE.Vector3,b:THREE.Vector3,r:number,col:string)=>{
      const dir=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,dir.length(),8)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
      g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);add(g,col)
    }
    const ell=(x:number,y:number,z:number,rx:number,ry:number,rz:number,col:string,detail=0)=>{
      const g=new THREE.IcosahedronGeometry(1,detail);g.scale(rx,ry,rz);g.translate(x,y,z);add(g,col)
    }
    const sheet=(g:THREE.BufferGeometry,i:number,count:number,dest:THREE.BufferGeometry[])=>{
      const uv=g.getAttribute('uv');for(let j=0;j<uv.count;j++)uv.setX(j,(i+uv.getX(j))/count)
      g.applyMatrix4(mat);if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}dest.push(g)
    }
    const art=(a:ArtCard)=>{
      // Framed card/rack, slanted backward the way an artist displays prints.
      const tilt=a.tilt??-.10,frame=.055
      box(a.x,a.y,a.z,a.w+frame*2,a.h+frame*2,.038,wood,tilt)
      const g=new THREE.PlaneGeometry(a.w,a.h);g.rotateX(tilt);g.translate(a.x,a.y,a.z+.029);sheet(g,a.i,6,paper)
    }
    const canopy=s.kind!=='artist'&&s.kind!=='cafe'
    const feetX=w/2-.13,feetZ=d/2-.14
    const floor=.055, tableTop=1.01,tableZ=.60,tableW=w-.40,tableD=.77
    if(canopy){
      for(const xx of [-feetX,feetX])for(const zz of [-feetZ,feetZ]){
        box(xx,.085,zz,.25,.065,.25,'#a79f8f')
        box(xx,1.23,zz,.066,2.36,.066,metal)
        box(xx,2.40,zz,.095,.12,.095,dark)
      }
      for(const xx of [-feetX,feetX]){
        rod(V(xx,2.40,-feetZ),V(xx,2.40,feetZ),.034,metal)
        rod(V(xx,2.38,-feetZ),V(xx,2.12,-feetZ+.40),.026,metal)
        rod(V(xx,2.38,feetZ),V(xx,2.12,feetZ-.4),.026,metal)
      }
      for(const zz of [-feetZ,feetZ])rod(V(-feetX,2.40,zz),V(feetX,2.40,zz),.034,metal)
      rod(V(-feetX,2.80,0),V(feetX,2.80,0),.030,metal)
      // Gently ridged cloth sheets with alternating woven canvas stripes.
      const bands=9
      for(let j=0;j<bands;j++){
        const a=-w/2+j*w/bands,b=-w/2+(j+1)*w/bands,col=j%3===1?s.accent:s.canvas
        for(const side of [-1,1]){
          add(quad(V(a,2.45,side*(d/2)),V(b,2.45,side*d/2),V(b,2.82,0),V(a,2.82,0)),col)
          add(quad(V(a,2.43,side*(d/2)),V(b,2.43,side*d/2),V(b,2.81,0),V(a,2.81,0)),col)
          // Uniform hanging valance split like a folded textile edge.
          const ym=2.27-(j%2)*.025
          add(quad(V(a,2.45,side*d/2),V(b,2.45,side*d/2),V(b,ym,side*d/2),V(a,ym,side*d/2)),col)
        }
        rod(V(a,2.454,d/2),V(b,2.454,d/2),.012,'#a68d6c')
      }
      const signW=Math.min(2.35,w-.4),signH=.18;box(0,2.20,d/2-.045,signW+.07,signH+.035,.055,dark)
      const signG=new THREE.PlaneGeometry(signW,signH);const uv=signG.getAttribute('uv');for(let k=0;k<uv.count;k++)uv.setY(k,1-(si+1-uv.getY(k))/5)
      signG.translate(0,2.20,d/2-.010);signG.applyMatrix4(mat);signs.push(signG.toNonIndexed());signG.dispose()
    }
    // Soft generated cloth shadow, offset with the broad daylight direction.
    const shadowG=new THREE.PlaneGeometry(w+1.1,d+.85);shadowG.rotateX(-Math.PI/2);shadowG.translate(.28,.056,-.20);shadowG.applyMatrix4(mat);shadow.push(shadowG.toNonIndexed());shadowG.dispose()
    function table(){
      for(const x of [-tableW/2+.13,tableW/2-.13])for(const z of [tableZ-tableD/2+.09,tableZ+tableD/2-.09])box(x,.48,z,.08,.91,.08,wood)
      box(0,.96,tableZ,tableW,.10,tableD,wood)
      box(0,1.014,tableZ,tableW+.04,.044,tableD+.03,s.canvas)
      // Textured cloth folds in actual geometry, no images for stall fabric.
      const n=20;for(let i=0;i<n;i++){
        const x=-tableW/2+(i+.5)*tableW/n
        box(x,.695,tableZ+tableD/2+.025+(i%2)*.013,tableW/n-.005,.62,.025,i%2?s.canvas:s.accent)
      }
      for(const x of [-tableW/2,tableW/2])box(x,.70,tableZ,.025,.59,tableD+.02,s.canvas)
    }
    function crate(x:number,z:number,aa=.55,bb=.38){
      box(x,.19,z,aa,.31,bb,wood)
      for(let i=0;i<3;i++)box(x,.09+i*.10,z+bb/2+.008,aa-.025,.07,.022,'#9a785d')
      box(x,.36,z,aa+.02,.04,bb+.02,dark)
      for(const xx of [-aa/2+.04,aa/2-.04])box(x+xx,.19,z+bb/2+.018,.045,.29,.032,'#735543')
    }
    function easel(x:number,z:number,sz=1,index=0){
      const yy=.80*sz
      rod(V(x-.28*sz,floor,z+.10),V(x-.04*sz,1.78*sz,z-.15),.032,wood)
      rod(V(x+.28*sz,floor,z+.10),V(x+.04*sz,1.78*sz,z-.15),.032,wood)
      rod(V(x,floor,z-.52*sz),V(x,1.72*sz,z-.15),.032,wood)
      box(x,.81*sz,z+.06,.66*sz,.06,.12,wood)
      art({x,y:1.205*sz,z:z+.055,w:.63*sz,h:.83*sz,i:index,tilt:-.14})
      return yy
    }
    function book(x:number,y:number,z:number,aa:number,bb:number,col:string,ry=0){
      box(x,y,z,aa,.055,bb,col,0,ry);box(x,y+.032,z,aa-.025,.014,bb-.022,paperWhite,0,ry)
      box(x,y+.041,z,aa,.012,bb,col,0,ry)
      box(x,y+.049,z,aa*.70,.004,bb*.053,brass,0,ry)
    }
    if(s.kind==='cafe'){
      // Open-air cafe seats are modeled separately, not merchandise tables.
      const cafewood='#ad7955',cafeiron='#40594f',cloth='#e4d8b4'
      for(const tx of [-1.45,1.45]){
        const rad=1.36,top=2.71,edge=2.29
        for(let k=0;k<12;k++){
          const t0=k*Math.PI/6,t1=(k+1)*Math.PI/6
          const a=V(tx+Math.cos(t0)*rad,edge,Math.sin(t0)*rad),b=V(tx+Math.cos(t1)*rad,edge,Math.sin(t1)*rad)
          const c=k%3===0?s.accent:cloth
          add(quad(a,b,V(tx,top,0),V(tx,top,0)),c)
          add(quad(a,b,V(b.x,edge-.13,b.z),V(a.x,edge-.13,a.z)),c)
          rod(V(tx,top-.025,0),V(a.x,edge-.025,a.z),.011,cafeiron)
        }
        rod(V(tx,.08,0),V(tx,top+.05,0),.027,cafeiron)
        const tabletop=new THREE.CylinderGeometry(.49,.49,.07,28);tabletop.translate(tx,.78,0);add(tabletop,cafewood)
        const rim=new THREE.TorusGeometry(.48,.014,6,24);rim.rotateX(Math.PI/2);rim.translate(tx,.803,0);add(rim,cafeiron)
        rod(V(tx,.08,0),V(tx,.76,0),.044,cafeiron)
        for(let k=0;k<4;k++){
          const q=k*Math.PI/2,dx=Math.sin(q),dz=Math.cos(q),cx=tx+dx*.91,cz=dz*.91
          box(cx,.46,cz,.43,.071,.42,cafewood,0,q)
          for(const s1 of [-1,1])for(const s2 of [-1,1]){
            const ax=cx+s1*.17*Math.cos(q)+s2*.17*Math.sin(q),az=cz-s1*.17*Math.sin(q)+s2*.17*Math.cos(q)
            rod(V(ax,.07,az),V(ax,.435,az),.019,cafeiron)
          }
          const backx=cx+dx*.18,backz=cz+dz*.18
          for(const j of [-1,1])rod(V(backx+j*.18*Math.cos(q),.44,backz-j*.18*Math.sin(q)),V(backx+j*.18*Math.cos(q),.93,backz-j*.18*Math.sin(q)),.02,cafeiron)
          for(let j=0;j<3;j++)box(backx,.72+j*.075,backz,.39,.056,.037,cafewood,0,q)
          rod(V(tx+dx*.12,.075,dz*.12),V(tx+dx*.34,.075,dz*.34),.024,cafeiron)
        }
        for(const k of [-1,1]){
          const x=tx+k*.19,z=.14
          const saucer=new THREE.CylinderGeometry(.105,.104,.018,16);saucer.translate(x,.829,z);add(saucer,'#eee5d0')
          const cup=new THREE.CylinderGeometry(.056,.038,.080,12);cup.translate(x,.875,z);add(cup,'#f4ead1')
          const coffee=new THREE.CylinderGeometry(.047,.047,.004,12);coffee.translate(x,.917,z);add(coffee,'#73533f')
          const handle=new THREE.TorusGeometry(.034,.010,6,12);handle.translate(x+.056,.876,z);add(handle,'#f4ead1')
        }
      }
    }else if(s.kind==='artist'){
      // The smallest stand is a portable easel display, not a full kiosk;
      // all feet stay inside its collision footprint.
      easel(-.85,.56,1.08,0);easel(.08,.54,.96,1);easel(.91,.40,.83,2)
      const umbrella=new THREE.ConeGeometry(1.12,.32,16);umbrella.translate(-.58,2.54,-.36);add(umbrella,s.canvas)
      const pole=new THREE.CylinderGeometry(.031,.031,2.43,8);pole.translate(-.58,1.26,-.36);add(pole,metal)
      box(-.58,.09,-.36,.37,.08,.37,dark)
      crate(-.92,-.68,.49,.47);crate(.28,-.62,.56,.46)
      box(.91,.42,-.61,.54,.07,.45,wood);for(const xx of [.71,1.11])for(const zz of [-.77,-.45])rod(V(xx,.05,zz),V(xx,.40,zz),.028,wood)
      book(.91,.47,-.61,.37,.30,'#9c5944')
      // portable sketch-board and brushes
      box(.9,.053,.93,.38,.034,.24,dark)
      for(let i=0;i<4;i++)rod(V(.76+i*.065,.08,.88),V(.76+i*.065,.08,1.00),.009,'#d7bc83')
    }else{
      table();crate(-w/2+.39,-.62,.55,.43);crate(w/2-.42,-.65,.52,.39)
      // Back shelf holds product stock behind the forward browsing counter.
      box(0,.58,-.62,w-.65,.075,.38,wood)
      box(0,1.46,-.70,w-.65,.075,.31,wood)
      for(const x of [-w/2+.30,w/2-.30])for(const z of [-.79,-.48])box(x,.84,z,.058,1.61,.058,wood)
      if(s.kind==='prints'){
        for(let i=0;i<5;i++)art({x:-1.02+i*.50,y:1.47,z:.31,w:.37,h:.62,i:i%6,tilt:-.26})
        for(let i=0;i<6;i++){
          const x=-1.05+i*.42;book(x,1.07,.78,.31,.28,palette[i%palette.length],(rnd()-.5)*.24)
          const p=new THREE.PlaneGeometry(.22,.28);p.rotateX(-Math.PI/2);p.translate(x,1.119,.78);sheet(p,i%6,6,paper)
        }
        art({x:-.65,y:1.89,z:-.63,w:.48,h:.66,i:3,tilt:-.075});art({x:.05,y:1.88,z:-.63,w:.51,h:.63,i:4,tilt:-.075});art({x:.72,y:1.88,z:-.63,w:.48,h:.60,i:5,tilt:-.075})
      }else if(s.kind==='ceramics'){
        // Real lathed profiles and colored glaze bands, sized like small craft wares.
        for(let j=0;j<8;j++){
          const x=-1.07+(j%4)*.70,z=.37+Math.floor(j/4)*.39,h=.18+rnd()*.17,r=.09+rnd()*.055
          const profile=[V(0,0,0),V(r*.65,0,0),V(r,.15*h,0),V(r*1.05,.44*h,0),V(r*.78,.72*h,0),V(r*.55,.83*h,0),V(r*.67,h,0)].map(p=>new THREE.Vector2(p.x,p.y))
          const p=new THREE.LatheGeometry(profile,16);p.translate(x,1.035,z);add(p,palette[(j+1)%palette.length])
          const rim=new THREE.TorusGeometry(r*.67,.014,6,14);rim.rotateX(-Math.PI/2);rim.translate(x,1.035+h,z);add(rim,'#e4d6a3')
          const stripe=new THREE.TorusGeometry(r*1.015,.009,6,16);stripe.rotateX(-Math.PI/2);stripe.translate(x,1.035+h*.43,z);add(stripe,'#e4d6a3')
        }
        for(let i=0;i<5;i++){
          const x=-1.02+i*.51,r=.20;const plate=new THREE.CylinderGeometry(r,r*.86,.048,24);plate.rotateX(Math.PI/2-.2);plate.translate(x,1.75,-.58);add(plate,palette[(i+2)%palette.length])
          const rim=new THREE.TorusGeometry(r*.87,.013,6,24);rim.translate(x,1.75,-.551);add(rim,cream)
          for(let k=0;k<6;k++)ell(x+Math.cos(k*Math.PI/3)*.112,1.75+Math.sin(k*Math.PI/3)*.112,-.544,.024,.040,.007,cream)
        }
      }else if(s.kind==='souvenirs'){
        for(let i=0;i<6;i++){
          const x=-1.03+i*.41,zz=.48+(i%2)*.23
          box(x,1.071,zz,.30,.075,.26,cream)
          if(i%3===0){
            box(x,1.20,zz,.17,.20,.15,'#d7cbb1')
            const dome=new THREE.SphereGeometry(.105,10,5,0,Math.PI*2,0,Math.PI/2);dome.scale(1,1.25,1);dome.translate(x,1.30,zz);add(dome,red);box(x,1.435,zz,.025,.042,.025,cream)
          }else if(i%3===1){
            box(x,1.24,zz,.14,.275,.13,'#a99274');box(x,1.43,zz,.085,.13,.08,'#a99274');box(x,1.48,zz,.115,.045,.11,'#aa8367')
          }else{
            box(x,1.15,zz,.30,.10,.13,'#d6c7a6');for(let j=0;j<3;j++){box(x-.10+j*.10,1.23,zz,.09,.09,.11,palette[j]);const roof=new THREE.ConeGeometry(.076,.07,4);roof.rotateY(Math.PI/4);roof.translate(x-.10+j*.10,1.31,zz);add(roof,red)}
          }
        }
        for(let i=0;i<5;i++)art({x:-.95+i*.47,y:1.74,z:-.56,w:.34,h:.44,i:(i+2)%6,tilt:-.17})
        for(let i=0;i<4;i++){box(-.82+i*.55,.72,-.57,.37,.20,.27,palette[i]);box(-.82+i*.55,.79,-.425,.22,.055,.012,cream)}
      }else{
        for(let i=0;i<4;i++){
          const x=-1.02+i*.68,z=.62,cc=['#a16b3e','#7b4532','#ba8a56','#513b30'][i]
          box(x,1.18,z,.36,.27,.23,cc);box(x,1.30,z,.37,.08,.24,cc);box(x,1.21,z+.125,.24,.12,.018,cc)
          box(x,1.205,z+.143,.047,.047,.018,brass)
          const strap=new THREE.TorusGeometry(.105,.013,7,16,Math.PI);strap.rotateZ(0);strap.translate(x,1.349,z);add(strap,cc)
        }
        for(let i=0;i<6;i++)book(-1.08+i*.43,1.06,.88,.30,.19,['#925935','#aa7953','#5c4436'][i%3],(i-2)*.09)
        for(let i=0;i<5;i++){const x=-1.05+i*.51,cc= i%2?'#9d6940':'#694333';box(x,1.79,-.57,.35,.43,.21,cc);box(x,1.96,-.57,.34,.11,.22,cc);box(x,1.82,-.45,.05,.06,.014,brass);const strap=new THREE.TorusGeometry(.12,.012,7,16,Math.PI);strap.translate(x,2.01,-.57);add(strap,cc)}
      }
    }
  }
  const merged=(parts:THREE.BufferGeometry[],material:THREE.Material,name:string)=>{
    if(!parts.length){material.dispose();return}
    const geometry=mergeGeometries(parts);parts.forEach(g=>g.dispose())
    if(!geometry){material.dispose();return}
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;all.add(mesh);resources.push(geometry,material)
  }
  const artTex=canvasArt(),signTex=canvasSigns(),shadeTex=shadowTexture()
  resources.push(artTex,signTex,shadeTex)
  merged(solid,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),'Original sculpted stalls and goods')
  merged(paper,new THREE.MeshLambertMaterial({map:artTex,side:THREE.DoubleSide}),'Original illustrated souvenir cards')
  merged(signs,new THREE.MeshLambertMaterial({map:signTex,side:THREE.DoubleSide}),'Generic category signs')
  merged(shadow,new THREE.MeshBasicMaterial({map:shadeTex,transparent:true,depthWrite:false,side:THREE.DoubleSide}),'Soft portable-stall shadows')
  group.add(all)
  addSanLorenzoMarket(group,resources)
}

