import * as THREE from 'three'
import grid from '../content/overview-grid.json'
export type MapQuality='eco'|'balanced'
const [minX,minN,maxX,maxN]=grid.bounds,cx=(minX+maxX)/2,cz=-(minN+maxN)/2
const bx=cx+250,bz=cz+700
function heightAt(x:number,z:number){
 const X=THREE.MathUtils.clamp((x-minX)/grid.dx,0,grid.nx-1),Z=THREE.MathUtils.clamp((z+maxN)/grid.dz,0,grid.nz-1),i=Math.min(grid.nx-2,Math.floor(X)),j=Math.min(grid.nz-2,Math.floor(Z)),u=X-i,v=Z-j,a=grid.heights[j*grid.nx+i],b=grid.heights[(j+1)*grid.nx+i],c=grid.heights[j*grid.nx+i+1],d=grid.heights[(j+1)*grid.nx+i+1]
 return (u+v<=1?a+(c-a)*u+(b-a)*v:d+(b-d)*(1-u)+(c-d)*(1-v))/10
}
// Standalone map renderer; no physics, full scene, actors, textures or GLTF loaders.
export class OverviewMap {
 private host:HTMLElement
 private renderer:THREE.WebGLRenderer
 private scene=new THREE.Scene()
 private camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,5000)
 private geo?:THREE.BufferGeometry
 private mat?:THREE.Material
 private frame=0
 private observer:ResizeObserver
 private zoom=1
 private quality:MapQuality='eco'
 private disposed=false
 private press:{id:number,x:number,y:number,lastX:number,lastY:number,moved:boolean}|null=null
 private abort=new AbortController()
 private select:(x:number,z:number)=>void
 private changed:()=>void
 private loaded=false
 public renders=0
 constructor(host:HTMLElement,select:(x:number,z:number)=>void,changed:()=>void){
  this.host=host;this.select=select;this.changed=changed
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.setClearColor('#eadfc9')
  const canvas=this.renderer.domElement;canvas.className='world-canvas map-mode';canvas.dataset.overview='true';host.appendChild(canvas)
  this.scene.add(new THREE.HemisphereLight('#fff7ec','#b4a38e',1.75),new THREE.AmbientLight('#fff5e8',.62))
  const sun=new THREE.DirectionalLight('#fff1dc',1.3);sun.position.set(-300,900,-160);this.scene.add(sun)
  canvas.addEventListener('pointerdown',this.down);canvas.addEventListener('pointermove',this.move);canvas.addEventListener('pointerup',this.up);canvas.addEventListener('pointercancel',this.cancel);canvas.addEventListener('wheel',this.wheel,{passive:false})
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host)
  this.resetMap()
 }
 async init(){
  const response=await fetch(import.meta.env.BASE_URL+'models/florence-overview.bin.gz',{signal:this.abort.signal})
  if(!response.ok||!response.body)throw Error('Overview download '+response.status)
  let buffer=await response.arrayBuffer()
  // Vite serves .gz with Content-Encoding:gzip (Fetch already decodes).
  // Static hosts may instead serve the identical bytes as octet-stream.
  const signature=new Uint8Array(buffer,0,Math.min(2,buffer.byteLength))
  if(signature[0]===0x1f&&signature[1]===0x8b)buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if(this.disposed)return
  const header=new DataView(buffer),magic=header.getUint32(0,false)
  if(magic!==0x48574d31)throw Error('Invalid overview geometry')
  const n=header.getUint32(4,true),m=header.getUint32(8,true),offset=(16+9*n+3)&~3
  if(offset+4*m!==buffer.byteLength)throw Error('Incomplete overview geometry')
  const packed=new Int16Array(buffer,16,n*3),positions=new Float32Array(packed.length)
  for(let i=0;i<packed.length;i++)positions[i]=packed[i]/10
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(buffer,16+n*6,n*3),3,true));geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(buffer,offset,m),1));geometry.computeVertexNormals()
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true})
  this.geo=geometry;this.mat=material;this.scene.add(new THREE.Mesh(geometry,material));this.loaded=true;this.resize();this.render()
 }
 projectMapPoint(x:number,z:number){
  this.camera.updateMatrixWorld(true);const p=new THREE.Vector3(x,heightAt(x,z),z).project(this.camera)
  return {x:(p.x+1)/2,y:(1-p.y)/2,visible:Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1}
 }
 mapZoom(f:number){this.zoom=THREE.MathUtils.clamp(this.zoom*f,.6,8);this.resize()}
 resetMap(){this.camera.position.set(bx,1850,bz);this.camera.lookAt(cx,0,cz);this.zoom=1;this.resize()}
 setQuality(q:MapQuality){this.quality=q;this.resize()}
 private resize(){
  if(this.disposed)return;const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return
  this.renderer.setPixelRatio(this.quality==='eco'?Math.min(window.devicePixelRatio,1):Math.min(window.devicePixelRatio,1.5));this.renderer.setSize(w,h,false)
  const W=maxX-minX+120,H=maxN-minN+120,aspect=w/h,right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion)
  const spanX=W*Math.abs(right.x)+H*Math.abs(right.z)+140*Math.abs(right.y),spanY=W*Math.abs(up.x)+H*Math.abs(up.z)+140*Math.abs(up.y)
  const gutter=w>=1120?Math.min(580,w*.45):w>=760?Math.min(175,w*.2):0,availableW=Math.max(w*.56,w-gutter),availableH=Math.max(h*.75,h-108),half=Math.max(spanY*h/(2*availableH),spanX*w/(2*aspect*availableW))*1.04/this.zoom,shift=w>=1120?half*aspect*2*(55/w):0
  Object.assign(this.camera,{left:-half*aspect+shift,right:half*aspect+shift,top:half,bottom:-half});this.camera.updateProjectionMatrix();this.invalidate()
 }
 private invalidate(){if(!this.frame&&!this.disposed)this.frame=requestAnimationFrame(()=>{this.frame=0;this.render()})}
 private render(){if(!this.loaded||this.disposed)return;this.renderer.render(this.scene,this.camera);this.renders++;this.renderer.domElement.dataset.renderCount=String(this.renders);this.changed()}
 private down=(e:PointerEvent)=>{if(e.button!==0||!this.loaded)return;this.press={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};this.renderer.domElement.setPointerCapture(e.pointerId)}
 private move=(e:PointerEvent)=>{const p=this.press;if(!p||p.id!==e.pointerId)return;if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<5)return;p.moved=true;this.renderer.domElement.classList.add('dragging');this.pan(e.clientX-p.lastX,e.clientY-p.lastY);p.lastX=e.clientX;p.lastY=e.clientY}
 private up=(e:PointerEvent)=>{const p=this.press;this.cancel();if(!p||p.moved||!this.loaded)return;const r=this.renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),this.camera)
  // Iterate the terrain intersection; deliberately ignore building roofs so
  // clicking a block requests the same nearest-walkable snap as the full game.
  let t=-ray.ray.origin.y/ray.ray.direction.y,point=ray.ray.at(t,new THREE.Vector3())
  for(let j=0;j<4;j++){t=(heightAt(point.x,point.z)-ray.ray.origin.y)/ray.ray.direction.y;ray.ray.at(t,point)}
  if(point.x>=minX&&point.x<=maxX&&point.z>=-maxN&&point.z<=-minN)this.select(point.x,point.z)
 }
 private cancel=()=>{this.press=null;this.renderer.domElement.classList.remove('dragging')}
 private wheel=(e:WheelEvent)=>{e.preventDefault();this.mapZoom(e.deltaY<0?1.1:1/1.1)}
 private pan(dx:number,dy:number){const unit=(this.camera.top-this.camera.bottom)/Math.max(1,this.host.clientHeight),right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion);right.y=0;up.y=0;this.camera.position.add(right.normalize().multiplyScalar(-dx*unit)).add(up.normalize().multiplyScalar(dy*unit));this.camera.position.x=THREE.MathUtils.clamp(this.camera.position.x,bx-(maxX-minX)*.7,bx+(maxX-minX)*.7);this.camera.position.z=THREE.MathUtils.clamp(this.camera.position.z,bz-(maxN-minN)*.7,bz+(maxN-minN)*.7);this.invalidate()}
 dispose(){this.disposed=true;this.abort.abort();this.observer.disconnect();cancelAnimationFrame(this.frame);const c=this.renderer.domElement;c.removeEventListener('pointerdown',this.down);c.removeEventListener('pointermove',this.move);c.removeEventListener('pointerup',this.up);c.removeEventListener('pointercancel',this.cancel);c.removeEventListener('wheel',this.wheel);this.geo?.dispose();this.mat?.dispose();this.renderer.dispose();this.renderer.forceContextLoss();c.remove()}
}
