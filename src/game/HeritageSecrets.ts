import * as THREE from 'three'
import {heritageSecrets,type HeritageSecret} from '../content/heritage-secrets'
import {plazaHeight} from './Terrain'
type Resource=THREE.BufferGeometry|THREE.Material|THREE.Texture
// Original generated stone grain and typeset inscription. No external image or photograph.
function plaqueTexture(m:HeritageSecret){
 const size=768,canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const c=canvas.getContext('2d')!,data=c.createImageData(size,size);let seed=1498
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let i=0;i<size*size;i++){const g=2*random()-1,stone=random(),j=i*4;const k=stone<.08?-55:stone>.92?55:g*26;data.data[j]=171+k;data.data[j+1]=128+k;data.data[j+2]=119+k;data.data[j+3]=255}
 c.putImageData(data,0,0)
 const grad=c.createRadialGradient(384,384,240,384,384,383);grad.addColorStop(0,'rgba(255,230,210,.02)');grad.addColorStop(1,'rgba(52,34,28,.25)');c.fillStyle=grad;c.fillRect(0,0,size,size)
 // Bronze letterforms suggested by the actual commemorative plate. The short
 // inscription is an intentionally abridged reconstruction, not a facsimile.
 c.textAlign='center';c.textBaseline='middle';const sizes=[42,49,47,55,66,46];let y=171
 for(let i=0;i<m.inscription.length;i++){c.font='bold '+sizes[i]+'px Georgia, serif';c.fillStyle='#c39d71';c.fillText(m.inscription[i],384,y+2,585);c.fillStyle='#70503a';c.fillText(m.inscription[i],384,y,585);y+=86}
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t
}
export function addHeritageSecrets(scene:THREE.Scene,resources:Resource[]){
 const root=new THREE.Group();root.name='Hidden historical memorials (not map markers)';root.visible=false
 for(const marker of heritageSecrets){
  const g=new THREE.Group();g.name=marker.id;g.position.set(marker.x,plazaHeight(marker.x,marker.z)+.082,marker.z)
  // A 14 mm visible lip above the highest standard public paving (71 mm).
  // The memorial remains flush enough to walk across; it has no collider.
  const stone=new THREE.Mesh(new THREE.CylinderGeometry(marker.diameter*.5,marker.diameter*.5,.016,72),new THREE.MeshLambertMaterial({color:'#95716a'}));stone.position.y=-.008;g.add(stone)
  const texture=plaqueTexture(marker);const face=new THREE.CircleGeometry(marker.diameter*.5-.006,72);face.rotateX(-Math.PI/2)
  const mat=new THREE.MeshLambertMaterial({map:texture,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});mat.userData.weatherSurface='ground'
  const plaque=new THREE.Mesh(face,mat);plaque.name='Red granite inset with bronze-letter inscription';plaque.position.y=.002;plaque.rotation.y=marker.heading;g.add(plaque)
  resources.push(stone.geometry,stone.material,face,mat,texture);root.add(g)
 }
 scene.add(root);return root
}
