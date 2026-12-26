import * as THREE from 'three'
import vasari from '../content/vasari-interior.json'
import apertures from '../content/vasari-window-apertures.json'
const windowBoxes=apertures.windowBoxes.map(b=>new THREE.Box3(new THREE.Vector3(b.min[0],b.min[1],b.min[2]),new THREE.Vector3(b.max[0],b.max[1],b.max[2])))

type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
// In export_vasari_data.py the route origin is its first surveyed local point,
// (62, -126) in city east/north meters. Both scenes are +Y up, -Z north.
// No rotation or horizontal scaling is required.
export const VASARI_WORLD_ORIGIN={x:62,z:126} as const
const path=vasari.centerline.map(([x,n])=>({x,z:-n}))
// Heights follow the exterior corridor's modeled floor above the city datum:
// 5.25 m riverside; 5.65 m Ponte Vecchio; 5.8–7.7 m Mannelli;
// then the southern passage declines toward 6.65 m. Interpolate only across
// the simplified centerline's junctions; the playable floor stays flat.
const floorHeights=path.map((p,i)=>{
 const north=-(p.z+VASARI_WORLD_ORIGIN.z)
 if(i<4)return 5.25
 if(i<=7)return 5.65
 if(i<=13)return 5.8+Math.max(0,Math.min(1,(-north-280)/62))*1.9
 return 7.7-1.25*Math.max(0,Math.min(1,(-north-342)/136))
})
export function vasariWorldXZ(x:number,z:number){return{x:x+VASARI_WORLD_ORIGIN.x,z:z+VASARI_WORLD_ORIGIN.z}}
export function vasariFloorAt(x:number,z:number){
 let nearest=Infinity,height=floorHeights[0]
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz
  if(den<1e-8)continue
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/den)),d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2
  if(d<nearest){nearest=d;height=THREE.MathUtils.lerp(floorHeights[i-1],floorHeights[i],t)}
 }
 return height
}
// Each of these named nodes is emitted only by the original Blender EXT Batch
// (02 Approximate elevated window views). Do not match by material prefixes or
// remove any indoor courtyard, garden landing, arch, railing, floor or ceiling.
const legacy=new Set(['Bridge roof','Bridge shop pale','Bridge shop warm','Bridge stone','Distant glass','Distant trim','Facade cream','Facade lime','Facade ochre','Facade rose','Facade sandy','Facade stone','Ground','Roof dark','Roof red','Roof warm','Water'])
function owned(mesh:THREE.Mesh){
 const a:Resource[]=[mesh.geometry]
 for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
  a.push(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)a.push(v)
 }
 return a
}
/** Strip the original proxy nodes before they can allocate GPU buffers.
 * Shared interior geometry or material resources are never disposed. */
export function stripVasariLegacyExterior(root:THREE.Group,resources:Set<Resource>){
 const removed:THREE.Mesh[]=[]
 root.traverse(o=>{if(o instanceof THREE.Mesh&&legacy.has(o.name.replace(/_/g,' ')))removed.push(o)})
 const candidates=new Set<Resource>()
 for(const o of removed){for(const r of owned(o))candidates.add(r);o.removeFromParent()}
 root.traverse(o=>{if(o instanceof THREE.Mesh)for(const r of owned(o))candidates.delete(r)})
 for(const r of candidates){r.dispose();resources.delete(r)}
 return removed.map(o=>o.name)
}
export class VasariWindowView{
 private readonly camera=new THREE.PerspectiveCamera()
 private frustum=new THREE.Frustum()
 private viewProjection=new THREE.Matrix4()
 private skippedFrames=0
 private shell:THREE.Object3D|null|undefined
 private target?:THREE.WebGLRenderTarget
 private lastFrameMatrix:number[]=[]
 private lastExteriorRender=0
 private renderedFrames=0
 private cachedFrames=0
 private size=new THREE.Vector2()
 dispose(){this.target?.dispose();this.target=undefined;this.lastFrameMatrix=[]}

 private last?:{x:number;y:number;z:number;floorHeight:number;proxyCount:number}
 constructor(private readonly removed:string[]){}
 info(){return this.last?{...this.last,exteriorFrames:this.renderedFrames,cachedFrames:this.cachedFrames,skippedFrames:this.skippedFrames,buffer:this.target?[this.target.width,this.target.height]:null}:null}
 /** One exterior render and one modest interior overlay, same renderer and
  * existing geometry/materials. The aperture is the actual open window shape.
  * Exclude the external shell only during the window pass: the exterior's
  * solid/decorative window panes would otherwise block our playable interior. */
 render(renderer:THREE.WebGLRenderer,city:THREE.Scene,inside:THREE.Scene,source:THREE.PerspectiveCamera,pose:{x:number;z:number},quality:'eco'|'balanced',prepare?:(camera:THREE.PerspectiveCamera)=>void){
  const h=vasariFloorAt(pose.x,pose.z),xy=vasariWorldXZ(source.position.x,source.position.z)
  this.camera.copy(source,false);this.camera.position.set(xy.x,source.position.y+h,xy.z)
  // A near clip shorter than the physical corridor width reduces grazing
  // collisions with unmatched outer wall thickness, not the scene's far detail.
  this.camera.near=Math.max(source.near,1.0);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true)
  this.last={x:xy.x,y:this.camera.position.y,z:xy.z,floorHeight:h,proxyCount:this.removed.length}
  if(this.shell===undefined)this.shell=city.getObjectByName('Mapped Vasari Corridor exterior (original geometry)')??null
  // Conservative aperture cull: all 73 physical window boxes are padded.
  // The open garden landing is always considered exposed. If no aperture is in
  // the camera frustum, do not submit the city draw at all.
  source.updateMatrixWorld(true);this.frustum.setFromProjectionMatrix(this.viewProjection.multiplyMatrices(source.projectionMatrix,source.matrixWorldInverse))
  const garden=Math.hypot(pose.x-apertures.gardenEnd[0],pose.z-apertures.gardenEnd[1])<24
  if(!garden&&!windowBoxes.some(b=>this.frustum.intersectsBox(b))){this.skippedFrames++;renderer.render(inside,source);return}
  const oldClear=renderer.autoClear,oldBG=inside.background,oldShell=this.shell?.visible,oldTarget=renderer.getRenderTarget()
  // One modest color/depth buffer, never a duplicate city. Live movie behind
  // actual corridor openings, full-resolution indoor render. Eco exterior
  // resolution is intentionally lower; balanced retains full detail.
  renderer.getDrawingBufferSize(this.size)
  const scale=quality==='eco'?.72:1,w=Math.max(1,Math.floor(this.size.x*scale)),hpx=Math.max(1,Math.floor(this.size.y*scale))
  let resize=false
  if(!this.target){this.target=new THREE.WebGLRenderTarget(w,hpx,{depthBuffer:true,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});this.target.texture.colorSpace=THREE.LinearSRGBColorSpace;this.target.texture.generateMipmaps=false;resize=true}
  else if(this.target.width!==w||this.target.height!==hpx){this.target.setSize(w,hpx);resize=true}
  const matrix=[...this.camera.matrixWorld.elements,...this.camera.projectionMatrix.elements],changed=matrix.length!==this.lastFrameMatrix.length||matrix.some((v,i)=>Math.abs(v-this.lastFrameMatrix[i])>.00002)
  const now=performance.now(),refresh=resize||changed||now-this.lastExteriorRender>180
  try{
   if(refresh){
    if(this.shell)this.shell.visible=false
    prepare?.(this.camera);renderer.setRenderTarget(this.target)
    renderer.autoClear=true;renderer.render(city,this.camera)
    this.lastFrameMatrix=matrix;this.lastExteriorRender=now;this.renderedFrames++
    if(this.shell&&oldShell!==undefined)this.shell.visible=oldShell
   }else this.cachedFrames++
   renderer.setRenderTarget(oldTarget)
   // Screen-space background is the actual current city render. Window and
   // wall geometry inherently occludes it; no photo/proxy texture is authored.
   renderer.autoClear=true;inside.background=this.target.texture
   renderer.render(inside,source)
  }finally{
   renderer.setRenderTarget(oldTarget);inside.background=oldBG;renderer.autoClear=oldClear
   if(this.shell&&oldShell!==undefined)this.shell.visible=oldShell
  }
 }
}
