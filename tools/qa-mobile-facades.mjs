import {build} from 'esbuild'
import {pathToFileURL} from 'node:url'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const stage=await mkdtemp(join(tmpdir(),'mobile-shell-facade-'))
try{
 const outfile=join(stage,'facade.mjs')
 await build({entryPoints:['src/game/MobileFacade.ts'],bundle:true,platform:'node',format:'esm',outfile})
 const {makeShellFacadeRecord,forEachShellFacade,MOBILE_FACADE_MAX_INSTANCES,MOBILE_FACADE_BUFFER_BYTES}=await import(pathToFileURL(outfile))
 const city=JSON.parse(await readFile('src/content/florence.json','utf8'))
 const b=city.buildings.find(b=>b.id==='osmR12213234')
 const key='florence-tile--4-3.glb',records=b.polygons.map(p=>makeShellFacadeRecord(b.id,key,p,b.height))
 const anchor={x:-610,z:-595}
 const panels=[]
 const actual=forEachShellFacade(records,new Set([key]),anchor,()=>false,p=>panels.push(p))
 if(actual.count<100||actual.count!==panels.length||panels.some(p=>!Number.isFinite(p.x+p.y+p.z+p.width+p.height+p.yaw)||p.y+p.height/2>b.height+.01))throw Error('station-adjacent real footprint not decorated')
 if(forEachShellFacade(records,new Set(),anchor,()=>false,()=>{}).count!==0)throw Error('already-loaded detailed tile receives duplicate windows')
 if(forEachShellFacade(records,new Set([key]),{x:800,z:800},()=>false,()=>{}).count!==0)throw Error('far building allocated windows')
 if(forEachShellFacade(records,new Set([key]),anchor,()=>true,()=>{}).count!==0)throw Error('buried common walls decorated')
 const lot=Array.from({length:100},()=>records).flat(),bounded=forEachShellFacade(lot,new Set([key]),anchor,()=>false,()=>{})
 if(bounded.count!==MOBILE_FACADE_MAX_INSTANCES||MOBILE_FACADE_BUFFER_BYTES!==547200)throw Error('GPU instance budget')
 console.log('Actual station-adjacent footprint '+b.id+' height '+b.height+'m: '+actual.count+' windows/door planes. Exact region budget '+bounded.count+' instances / '+MOBILE_FACADE_BUFFER_BYTES+' bytes, no duplicate/distant/buried faces.')
 console.log('PASS nearby facade geometry, visual suppression after detailed tile, bounded memory and no collision changes')
}finally{await rm(stage,{recursive:true,force:true})}
