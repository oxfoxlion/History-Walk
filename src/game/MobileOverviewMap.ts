import {MapTouchGesture,type ScreenPoint} from './MapTouchGesture'
import type {MapQuality} from './OverviewMap'
type MobileData={version:number;bounds:[number,number,number,number];count:number;buildings:[string,string][];green:string;water:string;bridges:string;roads:string}
type Point={x:number;z:number}
const angle=19*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle)
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
/** A real GIS-based 2D overview for low-memory handheld devices. No Three,
 *  WebGL, textures or physics are initialized here. Desktop remains 3D. */
export class MobileOverviewMap{
 private canvas:HTMLCanvasElement
 private ctx:CanvasRenderingContext2D
 private observer:ResizeObserver
 private abort=new AbortController()
 private data?:MobileData
 private paths?:{building:[string,Path2D][];green:Path2D;water:Path2D;bridge:Path2D;roads:Path2D}
 private zoom=1
 private offsetX=0
 private offsetY=0
 private scale=1
 private frame=0
 private disposed=false
 private touch:MapTouchGesture
 private press:{id:number;x:number;y:number;lastX:number;lastY:number;moved:boolean}|null=null
 renders=0
 constructor(private host:HTMLElement,private select:(x:number,z:number)=>void,private changed:()=>void){
  this.canvas=document.createElement('canvas');this.canvas.className='world-canvas map-mode';this.canvas.dataset.overview='true';this.canvas.dataset.overviewRenderer='canvas2d';this.canvas.setAttribute('aria-label','佛羅倫斯輕量手機概覽')
  const ctx=this.canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas2D unavailable');this.ctx=ctx;host.appendChild(this.canvas)
  this.canvas.addEventListener('pointerdown',this.down);this.canvas.addEventListener('pointermove',this.move);this.canvas.addEventListener('pointerup',this.up);this.canvas.addEventListener('pointercancel',this.cancel);this.canvas.addEventListener('wheel',this.wheel,{passive:false})
  this.touch=new MapTouchGesture(this.canvas,{enabled:()=>!!this.paths&&!this.disposed,pan:(dx,dy)=>this.panBy(dx,dy),pinch:(previous,next,factor)=>this.pinchAt(previous,next,factor),tap:(x,y)=>this.tapAt(x,y)},host.parentElement??host)
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize()
 }
 async init(){
  const compressed=typeof DecompressionStream!=='undefined'
  const response=await fetch(import.meta.env.BASE_URL+'models/florence-overview-mobile.json'+(compressed?'.gz':''),{signal:this.abort.signal})
  if(!response.ok)throw Error('Mobile overview download '+response.status)
  let buf=await response.arrayBuffer()
  const signature=new Uint8Array(buf,0,Math.min(2,buf.byteLength))
  if(signature[0]===0x1f&&signature[1]===0x8b)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if(this.disposed)return
  const data=JSON.parse(new TextDecoder().decode(buf)) as MobileData
  if(data.version!==1||data.count<1)throw Error('Invalid mobile overview')
  this.data=data
  this.paths={building:data.buildings.map(([color,p])=>[color,new Path2D(p)]),green:new Path2D(data.green),water:new Path2D(data.water),bridge:new Path2D(data.bridges),roads:new Path2D(data.roads)}
  // Release decoded path text after native Path2D construction.
  data.buildings=[];data.green=data.water=data.bridges=data.roads=''
  this.resize();this.render()
 }
 setQuality(_q:MapQuality){/* Deliberately cap the phone map at 1 device pixel per CSS pixel. */}
 private center(){const b=this.data?.bounds??[-1100,-1200,1150,1250];return{x:(b[0]+b[2])/2,z:-(b[1]+b[3])/2}}
 private size(){return{w:Math.max(1,this.host.clientWidth),h:Math.max(1,this.host.clientHeight)}}
 private resize(){if(this.disposed)return;const {w,h}=this.size();this.canvas.width=w;this.canvas.height=h
  const [x0,n0,x1,n1]=this.data?.bounds??[-1100,-1200,1150,1250],W=x1-x0,H=n1-n0
  this.scale=Math.min((w-20)/(W*cos+H*sin),(h-66)/(W*sin+H*cos))*.98*this.zoom
  this.invalidate()}
 projectMapPoint(x:number,z:number){const {w,h}=this.size(),c=this.center(),dx=x-c.x,dz=z-c.z,sx=w/2+this.offsetX+this.scale*(dx*cos-dz*sin),sy=h/2+this.offsetY+this.scale*(dx*sin+dz*cos);return{x:sx/w,y:sy/h,visible:sx>=0&&sx<=w&&sy>=0&&sy<=h}}
 private unproject(x:number,y:number):Point{const c=this.center(),{w,h}=this.size(),a=(x-w/2-this.offsetX)/this.scale,b=(y-h/2-this.offsetY)/this.scale;return{x:c.x+a*cos+b*sin,z:c.z-a*sin+b*cos}}
 private panBy(dx:number,dy:number){const {w,h}=this.size();this.offsetX=clamp(this.offsetX+dx,-w*2,w*2);this.offsetY=clamp(this.offsetY+dy,-h*2,h*2);this.invalidate()}
 private pinchAt(previous:ScreenPoint,next:ScreenPoint,factor:number){
  const r=this.canvas.getBoundingClientRect(),px=previous.x-r.left,py=previous.y-r.top,nx=next.x-r.left,ny=next.y-r.top
  const anchor=this.unproject(px,py),oldZoom=this.zoom;this.zoom=clamp(this.zoom*factor,.6,8);this.scale*=this.zoom/oldZoom
  const p=this.projectMapPoint(anchor.x,anchor.z),{w,h}=this.size();this.panBy(nx-p.x*w,ny-p.y*h)
 }
 private tapAt(x:number,y:number){if(!this.paths)return;const r=this.canvas.getBoundingClientRect(),q=this.unproject(x-r.left,y-r.top),[x0,n0,x1,n1]=this.data!.bounds;if(q.x>=x0&&q.x<=x1&&q.z>=-n1&&q.z<=-n0)this.select(q.x,q.z)}
 mapZoom(factor:number){this.zoom=clamp(this.zoom*factor,.6,8);this.resize()}
 resetMap(){this.zoom=1;this.offsetX=this.offsetY=0;this.resize()}
 private invalidate(){if(!this.frame&&!this.disposed)this.frame=requestAnimationFrame(()=>{this.frame=0;this.render()})}
 private render(){
  if(this.disposed||!this.paths||!this.data)return
  const {w,h}=this.size(),c=this.center(),p=this.paths,[x0,n0,x1,n1]=this.data.bounds,ctx=this.ctx
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#eadfc9';ctx.fillRect(0,0,w,h)
  ctx.save();ctx.translate(w/2+this.offsetX,h/2+this.offsetY);ctx.rotate(angle);ctx.scale(this.scale,this.scale);ctx.translate(-c.x,-c.z)
  ctx.beginPath();ctx.rect(x0,-n1,x1-x0,n1-n0);ctx.clip()
  ctx.fillStyle='#ddcdb3';ctx.fillRect(x0,-n1,x1-x0,n1-n0)
  ctx.fillStyle='#a7b67e';ctx.fill(p.green,'nonzero')
  ctx.strokeStyle='#b8ab96';ctx.lineWidth=4.4;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(p.roads)
  ctx.fillStyle='#456f72';ctx.fill(p.water)
  ctx.fillStyle='#d3bfa0';ctx.fill(p.bridge)
  for(const [color,path] of p.building){ctx.fillStyle=color;ctx.fill(path,'nonzero')}
  ctx.restore();this.renders++;this.canvas.dataset.renderCount=String(this.renders);this.changed()
 }
 private down=(e:PointerEvent)=>{if(e.button!==0||!this.paths)return;this.press={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};this.canvas.setPointerCapture(e.pointerId)}
 private move=(e:PointerEvent)=>{const p=this.press;if(!p||p.id!==e.pointerId)return;if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<5)return;p.moved=true;const {w,h}=this.size();this.offsetX=clamp(this.offsetX+e.clientX-p.lastX,-w*2,w*2);this.offsetY=clamp(this.offsetY+e.clientY-p.lastY,-h*2,h*2);p.lastX=e.clientX;p.lastY=e.clientY;this.canvas.classList.add('dragging');this.invalidate()}
 private up=(e:PointerEvent)=>{const p=this.press;this.cancel();if(!this.paths||!p||p.moved)return;const r=this.canvas.getBoundingClientRect(),q=this.unproject(e.clientX-r.left,e.clientY-r.top);const [x0,n0,x1,n1]=this.data!.bounds;if(q.x>=x0&&q.x<=x1&&q.z>=-n1&&q.z<=-n0)this.select(q.x,q.z)}
 private cancel=()=>{this.press=null;this.canvas.classList.remove('dragging')}
 private wheel=(e:WheelEvent)=>{e.preventDefault();this.mapZoom(e.deltaY<0?1.1:1/1.1)}
 snapshotAndDispose(){let image='';try{image=this.canvas.toDataURL('image/webp',.72)}catch{}this.dispose();return image}
 dispose(){if(this.disposed)return;this.disposed=true;this.touch.dispose();this.abort.abort();this.observer.disconnect();cancelAnimationFrame(this.frame);this.paths=undefined;this.data=undefined;this.canvas.width=this.canvas.height=1;this.canvas.remove()}
}
