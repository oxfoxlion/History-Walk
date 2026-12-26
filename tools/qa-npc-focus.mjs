import {dialogueLook,dialogueShoulders,dialogueFrameTarget,dialogueShoulderClear} from '../src/game/ConversationView.ts'
import {Vector3,PerspectiveCamera,Group} from 'three'
const epsilon=1e-6
const close=(a,b)=>Math.abs(a-b)<epsilon
const eye={x:2,y:1.71,z:3}
for(const p of [{x:2,y:1.4,z:-1},{x:2,y:2.0,z:7},{x:6,y:1.6,z:3},{x:-2,y:1.6,z:3}]){
 const look=dialogueLook(eye,p)
 const camera=new PerspectiveCamera(55,1,0.08,400);camera.position.copy(eye);camera.rotation.set(look.pitch,look.yaw,0,'YXZ');camera.updateMatrixWorld()
 const ndc=new Vector3(p.x,p.y,p.z).project(camera)
 if(!close(ndc.x,0)||!close(ndc.y,0))throw Error('NPC not centered '+JSON.stringify(ndc))
 const back=new Vector3(Math.sin(look.yaw),0,Math.cos(look.yaw))
 const shoulders=dialogueShoulders({x:eye.x,y:0,z:eye.z},look.yaw,false)
 if(shoulders.some(s=>!Number.isFinite(s.x+s.y+s.z)))throw Error('bad shoulder positions')
 const first=new Vector3(shoulders[0].x-eye.x,0,shoulders[0].z-eye.z)
 if(first.dot(back)<2.6||Math.abs(first.length()-Math.hypot(2.65,.78))>epsilon)throw Error('shoulder direction')
}
const scene=new Group(),actor=new Group();scene.position.set(100,20,200);actor.position.set(6,3,-9);actor.scale.setScalar(1.04);scene.add(actor)
const target=actor.localToWorld(new Vector3(0,1.49,0))
if(!close(target.x,106)||!close(target.y,23+1.49*1.04)||!close(target.z,191))throw Error('world target transform')
for(const distance of [1.2,2.5,4.5,6]){
 const camera=new PerspectiveCamera(65,1,.08,400);camera.position.set(0,1.71,0)
 const focus={x:0,y:1.49,z:-distance},framed=dialogueFrameTarget(camera.position,focus,camera.fov,camera.zoom)
 camera.lookAt(framed.x,framed.y,framed.z);camera.updateMatrixWorld()
 const ndc=new Vector3(focus.x,focus.y,focus.z).project(camera)
 if(Math.abs(ndc.x)>.001||ndc.y<.23||ndc.y>.65)throw Error('face not above dialogue '+distance+' '+JSON.stringify(ndc))
 console.log('framed distance',distance,'head screen fraction',((1-ndc.y)/2).toFixed(3))
}
console.log('PASS 4 facing quadrants, vertical aim, exact horizontal projection, upper-dialogue framing, shoulder offsets and scene/local target transforms')

const feet={x:0,y:0,z:0}
if(dialogueShoulderClear(feet,{x:1.12,y:1.96,z:.25},{x:0,y:1.49,z:-.65},null))throw Error('close actor should use temporary eye camera')
if(dialogueShoulderClear(feet,{x:0,y:1.66,z:2.65},{x:0,y:1.49,z:-2.5},null))throw Error('player head occludes centered actor')
if(!dialogueShoulders(feet,0,false).some(c=>dialogueShoulderClear(feet,c,{x:0,y:1.49,z:-3.2},null)))throw Error('no safe shoulder at normal speaking distance')
console.log('PASS close-to-eye fallback and projected player silhouette clearance')
