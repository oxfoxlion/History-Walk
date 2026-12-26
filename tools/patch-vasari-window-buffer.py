"""Stage optional live-window performance optimization. Run only after other QA releases."""
from pathlib import Path
p=Path('src/game/VasariWindowView.ts');s=p.read_text(encoding='utf8')
s=s.replace("import vasari from '../content/vasari-interior.json'","import vasari from '../content/vasari-interior.json'\nimport apertures from '../content/vasari-window-apertures.json'\nconst windowBoxes=apertures.windowBoxes.map(b=>new THREE.Box3(new THREE.Vector3(b.min[0],b.min[1],b.min[2]),new THREE.Vector3(b.max[0],b.max[1],b.max[2])))",1)
s=s.replace(" private shell:THREE.Object3D|null|undefined"," private frustum=new THREE.Frustum()\n private viewProjection=new THREE.Matrix4()\n private skippedFrames=0\n private shell:THREE.Object3D|null|undefined",1)
s=s.replace(" private shell:THREE.Object3D|null|undefined", """ private shell:THREE.Object3D|null|undefined
 private target?:THREE.WebGLRenderTarget
 private lastFrameMatrix:number[]=[]
 private lastExteriorRender=0
 private renderedFrames=0
 private cachedFrames=0
 private size=new THREE.Vector2()
 dispose(){this.target?.dispose();this.target=undefined;this.lastFrameMatrix=[]}
""",1)
s=s.replace(" info(){return this.last??null}"," info(){return this.last?{...this.last,exteriorFrames:this.renderedFrames,cachedFrames:this.cachedFrames,skippedFrames:this.skippedFrames,buffer:this.target?[this.target.width,this.target.height]:null}:null}",1)
old="""render(renderer:THREE.WebGLRenderer,city:THREE.Scene,inside:THREE.Scene,source:THREE.PerspectiveCamera,pose:{x:number;z:number},prepare?:(camera:THREE.PerspectiveCamera)=>void)"""
new="""render(renderer:THREE.WebGLRenderer,city:THREE.Scene,inside:THREE.Scene,source:THREE.PerspectiveCamera,pose:{x:number;z:number},quality:'eco'|'balanced',prepare?:(camera:THREE.PerspectiveCamera)=>void)"""
assert s.count(old)==1;s=s.replace(old,new,1)
old="""  const oldClear=renderer.autoClear,oldBG=inside.background,oldShell=this.shell?.visible
  try{
   if(this.shell)this.shell.visible=false
   prepare?.(this.camera)
   renderer.autoClear=true;renderer.render(city,this.camera)
   // Outside pixels are preserved. Interior walls, floor, avatar and window
   // jambs always occlude the outdoor render, including precipitation.
   renderer.autoClear=false;renderer.clearDepth();inside.background=null
   renderer.render(inside,source)
  }finally{
   inside.background=oldBG;renderer.autoClear=oldClear
   if(this.shell&&oldShell!==undefined)this.shell.visible=oldShell
  }"""
new="""  // Conservative aperture cull: all 73 physical window boxes are padded.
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
  }"""
assert s.count(old)==1;s=s.replace(old,new,1)
p.write_text(s,encoding='utf8',newline='')
p=Path('src/game/World.ts');s=p.read_text(encoding='utf8')
changes=[
 ("    this.insideAsset=asset;this.vasariView=vasariView","    this.vasariView?.dispose();this.insideAsset=asset;this.vasariView=vasariView"),
 ("this.towerClimb=null;this.vasariView=undefined;this.lastTilePose=null","this.towerClimb=null;this.vasariView?.dispose();this.vasariView=undefined;this.lastTilePose=null"),
 ("this.walkCamera,this.insidePos,camera=>{","this.walkCamera,this.insidePos,this.quality,camera=>{"),
 ("    this.autoRoute=null;this.disposed=true;cancelAnimationFrame(this.frame);","    this.vasariView?.dispose();this.autoRoute=null;this.disposed=true;cancelAnimationFrame(this.frame);")
]
for old,new in changes:
 assert s.count(old)==1,(old,s.count(old));s=s.replace(old,new,1)
p.write_text(s,encoding='utf8',newline='')
