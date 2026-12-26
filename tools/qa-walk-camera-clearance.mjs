import ts from 'typescript'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
const code=ts.transpileModule(fs.readFileSync('src/game/WalkCameraClearance.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const {nearCornerFactor,walkCameraNear,distanceToEdges}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
await RAPIER.init()
const world=new RAPIER.World({x:0,y:0,z:0})
world.createCollider(RAPIER.ColliderDesc.cuboid(.15,5,10).setTranslation(-.15,2.5,0))
const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(.31,1,0))
const self=world.createCollider(RAPIER.ColliderDesc.capsule(.65,.3),body)
world.step()
const report=[]
for(const aspect of [.46,1.777,2.45]){
 const point={x:.31,y:1.71,z:0},projection=world.projectPoint(point,false,undefined,undefined,self)
 assert(projection)
 const clear=Math.hypot(point.x-projection.point.x,point.y-projection.point.y,point.z-projection.point.z)
 const near=walkCameraNear(.35,clear,65,aspect,1),factor=nearCornerFactor(65,aspect,1)
 assert(.35*factor>clear,'old near rectangle crosses wall')
 assert(near*factor<=clear-.059,'new rectangle fits in free space')
 assert(walkCameraNear(.35,3,65,aspect,1)===.35)
 assert(walkCameraNear(.16,3,65,aspect,1)===.16)
 report.push({aspect,clearance:clear,oldRadius:.35*factor,near,newRadius:near*factor})
}
const sphere=new RAPIER.Ball(.28),identity={x:0,y:0,z:0,w:1}
const hit=world.castShape({x:2,y:1.2,z:0},identity,{x:-1,y:0,z:0},sphere,.03,3.85,false,undefined,undefined,self)
assert(hit&&hit.time_of_impact<1.72,'ball sweep stops before center ray')
assert(distanceToEdges(.25,2,[[0,0],[4,0],[4,4],[0,4]])===.25)
console.log(JSON.stringify({report,thirdPersonSweepTOI:hit.time_of_impact,pass:true}))
world.free()
