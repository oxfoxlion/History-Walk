import {MOVE_SPEEDS,manualSpeed,movementStep,routeMovementStep,moveInsideSwept,TOWER_SPEED_LIMIT} from '../src/game/Movement.ts'
import {PlayerAvatar} from '../src/game/Avatar.ts'
import RAPIER from '@dimforge/rapier3d-compat'
const DT=1/60,SPRINT=60/3.6
const approx=(a,b,e=1e-6)=>Math.abs(a-b)<e
if(!approx(MOVE_SPEEDS.sprint*3.6,60))throw Error('sprint not 60 km/h')
function simulate(preset,shift,tower=false){
 const p={x:0,z:0},speed=manualSpeed(preset,shift,tower)
 for(let i=0;i<60;i++){let d=movementStep(0,1,0,speed,DT);p.x+=d.x;p.z+=d.z}
 return -p.z
}
for(const s of ['slow','normal','run','sprint']){
 const d=simulate(s,false);if(!approx(d,MOVE_SPEEDS[s]))throw Error(s+' wrong speed')
 console.log(s,d.toFixed(2),'m in 1 simulation second')
}
if(!approx(simulate('run',true),SPRINT)||!approx(simulate('sprint',true,true),TOWER_SPEED_LIMIT)||!approx(TOWER_SPEED_LIMIT,6.6))throw Error('Shift/tower')
let diag=movementStep(1,1,0,SPRINT,DT);if(!approx(Math.hypot(diag.x,diag.z),SPRINT*DT))throw Error('diagonal boost')
let p={x:0,z:0}
for(let i=0;i<60;i++){let d=movementStep(1,0,0,SPRINT,DT);moveInsideSwept(p,d.x,d.z,(x,z)=>!(x>.48&&x<.61))}
if(p.x>=.61)throw Error('crossed a thin interior wall '+p.x)
console.log('indoor thin wall: stop',p.x.toFixed(3),'before barrier [0.48,0.61]')
await RAPIER.init()
const world=new RAPIER.World({x:0,y:0,z:0});world.timestep=DT
world.createCollider(RAPIER.ColliderDesc.cuboid(.05,2,3).setTranslation(1,1,0))
const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0,1,0))
const collider=world.createCollider(RAPIER.ColliderDesc.capsule(.65,.3),body)
const character=world.createCharacterController(.04)
world.step()
for(let i=0;i<60;i++){
 const d=movementStep(1,0,0,SPRINT,DT);character.computeColliderMovement(collider,d)
 const delta=character.computedMovement(),now=body.translation()
 body.setNextKinematicTranslation({x:now.x+delta.x,y:1,z:now.z+delta.z});world.step()
}
if(body.translation().x>=.70)throw Error('Rapier sprint crossed wall '+body.translation().x)
console.log('outdoor Rapier capsule: stop',body.translation().x.toFixed(3),'before wall at x=0.95')
world.free()
const a=new PlayerAvatar();let maxSwing=0, maxPhaseDelta=0,prev=0
a.snap(0,0)
for(let i=1;i<=60;i++){
 a.animate(SPRINT*i/60,0,DT);maxSwing=Math.max(maxSwing,Math.abs(a.leftLeg.rotation.x))
 const phase=a.phase,delta=(phase-prev+Math.PI*2)%(Math.PI*2);maxPhaseDelta=Math.max(maxPhaseDelta,delta);prev=phase
}
if(maxPhaseDelta>2.55*Math.PI*2/60+.001||maxSwing<.80||maxSwing>.98)throw Error('gait cadence/amplitude')
console.log('sprint gait maximum leg swing',maxSwing.toFixed(2),'rad, cadence <=2.55 cycles/s')
a.dispose()
console.log('PASS speed, Shift, normalized diagonal, tower cap, swept indoor / Rapier exterior collision and sprint gait')

for(const preset of ['slow','normal','run','sprint']){
  let position={x:0,z:0}
  for(let i=0;i<60;i++){
    const d=routeMovementStep(0,100-position.z,manualSpeed(preset,false),DT)
    position.z+=d.z
  }
  if(!approx(position.z,MOVE_SPEEDS[preset]))throw Error('auto route wrong speed '+preset)
  console.log('auto route',preset,position.z.toFixed(2),'m in 1 simulation second')
}
let guide={x:0,z:0}
const points=[{x:0,z:2.31},{x:1.47,z:2.31},{x:1.47,z:-.19}]
for(const target of points){
  for(let i=0;i<100&&Math.hypot(guide.x-target.x,guide.z-target.z)>1e-8;i++){
    const d=routeMovementStep(target.x-guide.x,target.z-guide.z,SPRINT,DT)
    guide.x+=d.x;guide.z+=d.z
  }
  if(!approx(guide.x,target.x)||!approx(guide.z,target.z))throw Error('auto route waypoint overshoot')
}
if(!approx(Math.hypot(routeMovementStep(100,0,manualSpeed('sprint',false,true),DT).x),.11))throw Error('tower auto cap')
console.log('PASS selected auto-route speeds, exact waypoint step clamp and tower cap')
