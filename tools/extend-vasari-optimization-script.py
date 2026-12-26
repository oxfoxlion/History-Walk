from pathlib import Path
p=Path('tools/patch-vasari-window-buffer.py');s=p.read_text(encoding='utf8')
needle="p=Path('src/game/VasariWindowView.ts');s=p.read_text(encoding='utf8')"
patch="""p=Path('src/game/VasariWindowView.ts');s=p.read_text(encoding='utf8')
s=s.replace("import vasari from '../content/vasari-interior.json'","import vasari from '../content/vasari-interior.json'\\\\nimport apertures from '../content/vasari-window-apertures.json'\\\\nconst windowBoxes=apertures.windowBoxes.map(b=>new THREE.Box3(new THREE.Vector3(...b.min),new THREE.Vector3(...b.max)))",1)
s=s.replace(" private shell:THREE.Object3D|null|undefined"," private frustum=new THREE.Frustum()\\\\n private viewProjection=new THREE.Matrix4()\\\\n private skippedFrames=0\\\\n private shell:THREE.Object3D|null|undefined",1)"""
assert needle in s;s=s.replace(needle,patch,1)
s=s.replace("cachedFrames:this.cachedFrames,buffer", "cachedFrames:this.cachedFrames,skippedFrames:this.skippedFrames,buffer")
needle="  const oldClear=renderer.autoClear,oldBG=inside.background,oldShell=this.shell?.visible,oldTarget=renderer.getRenderTarget()"
patch="""  // Conservative aperture cull: all 73 physical window boxes are padded.
  // The open garden landing is always considered exposed. If no aperture is in
  // the camera frustum, do not submit the city draw at all.
  source.updateMatrixWorld(true);this.frustum.setFromProjectionMatrix(this.viewProjection.multiplyMatrices(source.projectionMatrix,source.matrixWorldInverse))
  const garden=Math.hypot(pose.x-apertures.gardenEnd[0],pose.z-apertures.gardenEnd[1])<24
  if(!garden&&!windowBoxes.some(b=>this.frustum.intersectsBox(b))){this.skippedFrames++;renderer.render(inside,source);return}
  const oldClear=renderer.autoClear,oldBG=inside.background,oldShell=this.shell?.visible,oldTarget=renderer.getRenderTarget()"""
assert needle in s;s=s.replace(needle,patch,1)
# Preserve exact escape sequences in embedded script string literals
p.write_text(s,encoding='utf8',newline='')
