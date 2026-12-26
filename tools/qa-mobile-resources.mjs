import {build} from 'esbuild'
import {pathToFileURL} from 'node:url'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const stage=await mkdtemp(join(tmpdir(),'mobile-resource-policy-'))
try{
 const outfile=join(stage,'policy.mjs')
 await build({entryPoints:['src/game/MobileResources.ts'],bundle:true,platform:'node',format:'esm',outfile})
 const {mobileDetailPlan,modelStats,renderRatio,MOBILE_PROFILE_BASELINE,MOBILE_LANDMARK_BUDGET,MOBILE_TILE_BUDGET}=await import(pathToFileURL(outfile))
 const assert=(valid,msg)=>{if(!valid)throw Error(msg)}
 const cases=[
  ['Duomo',{x:15,z:-342.5},'florence-duomo-exterior.glb'],
  ['Signoria',{x:29,z:50},'florence-signoria-statues.glb'],
  ['Uffizi',{x:34.307,z:179.407},'florence-uffizi-exterior.glb'],
  ['Pitti',{x:-426.237,z:520.331},'florence-pitti-palace.glb'],
  ['Station',{x:-620,z:-710},'florence-smn-terminal.glb'],
  ['Station public arrival',{x:-610,z:-595},'florence-smn-terminal.glb'],
  ['Piazzale',{x:807,z:782},'florence-piazzale-david.glb'],
  ['Accademia',{x:254.5,z:-772.8},'florence-accademia-exterior.glb']
 ]
 let previous=new Set()
 for(const [name,p,required] of cases){
  const plan=mobileDetailPlan(p,previous,'walk',0,false,p)
  const l=modelStats(plan.landmarks),t=modelStats(plan.tiles)
  assert(plan.landmarks.includes(required),name+' missing detail '+JSON.stringify(plan))
  assert(l.decoded<=MOBILE_LANDMARK_BUDGET&&t.decoded<=MOBILE_TILE_BUDGET&&l.count<=4&&t.count<=2,name+' exceeds budget')
  assert(!plan.landmarks.includes('florence-city-roofs.glb'),name+' retained heavy city roofs')
  console.log(name,JSON.stringify({models:plan.landmarks,tiles:plan.tiles,decodedMB:((l.decoded+t.decoded)/1e6).toFixed(2),triangles:l.triangles+t.triangles}))
  previous=new Set([...plan.landmarks,...plan.tiles])
 }
 for(const mode of ['map','fly']){
  const plan=mobileDetailPlan(cases[0][1],previous,mode,100,false,null)
  assert(!plan.landmarks.length&&!plan.tiles.length,mode+' must release detail')
 }
 const nearStation=mobileDetailPlan({x:-610,z:-595},new Set(['florence-street-shops.glb','florence-smn-edicola.glb','florence-novella-basilica.glb','florence-historic-landmarks.glb']),'walk',0,false,null)
 assert(nearStation.landmarks[0]==='florence-smn-station.glb'&&nearStation.landmarks[1]==='florence-smn-terminal.glb','required SMN front/terminal priority')
 console.log('Station cold priority',nearStation.landmarks)
 const vasari=mobileDetailPlan(cases[2][1],previous,'walk',0,true,null)
 assert(modelStats(vasari.landmarks).decoded<=24e6&&vasari.tiles.length<=1,'Vasari budget')
 const mobile=renderRatio(390,844,3,'eco',true),desktop=renderRatio(1440,900,2,'balanced',false)
 assert(mobile<=.85&&desktop===1.5,'DPR bounds')
 console.log('Desktop always resident decoded MB',MOBILE_PROFILE_BASELINE/1e6,'mobile DPR',mobile,'buffer pixels',390*844*mobile*mobile)
 console.log('PASS mobile budgets, landmark priority, map/flight release, Vasari window budget, desktop ratio preserved')
}finally{await rm(stage,{recursive:true,force:true})}
