import {build} from 'esbuild'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const stage=await mkdtemp(join(tmpdir(),'camera-gesture-'))
try{
 const outfile=join(stage,'gesture.mjs')
 await build({stdin:{contents:"export * from './src/game/CameraGesture.ts';export * from './src/game/Flight.ts'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile})
 const {zoomWalkLens,zoomWalkOrbit,pinchFlightWheelDelta,flightAltitudeStepDelta,FlightCamera}=await import(pathToFileURL(outfile))
 const eq=(a,b)=>Math.abs(a-b)<1e-8
 const assert=(v,m)=>{if(!v)throw Error(m)}
 assert(eq(zoomWalkLens(1,1.5),1.5)&&eq(zoomWalkLens(2.4,3),2.5)&&eq(zoomWalkLens(.7,.2),.65),'lens/pinch bounds')
 assert(eq(zoomWalkOrbit(1,2),.52)&&eq(zoomWalkOrbit(1.6,.25),1.7)&&eq(zoomWalkOrbit(1,NaN),1),'third-person orbit bounds')
 const f=new FlightCamera([-100,-100,100,100],()=>37);f.enter(0,0)
 const before=f.altitude
 f.changeAltitude(pinchFlightWheelDelta(1.5));assert(f.altitude<before,'spread should descend')
 const close=f.altitude;f.changeAltitude(pinchFlightWheelDelta(.66));assert(f.altitude>close,'pinch close should ascend')
 for(let i=0;i<100;i++)f.changeAltitude(flightAltitudeStepDelta(-1))
 assert(eq(f.altitude,4)&&eq(f.camera.position.y,41),'roof/terrain lower bound')
 for(let i=0;i<100;i++)f.changeAltitude(flightAltitudeStepDelta(1))
 assert(eq(f.altitude,650)&&eq(f.camera.position.y,687),'upper altitude bound')
 assert(eq(f.camera.position.x,0)&&eq(f.camera.position.z,0),'altitude step moves aircraft horizontally')
 console.log('PASS first-person lens, third-person requested boom, pinch directions, +/- altitude and existing terrain/roof safety')
}finally{await rm(stage,{recursive:true,force:true})}
