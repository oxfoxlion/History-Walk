import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve,join } from 'node:path'

// This separate build intentionally does not alter Vite's default "/" base,
// package.json, Dockerfile, or the root-path deploy workflow.
function run(script,...args) {
  const result=spawnSync(process.execPath,[script,...args],{stdio:'inherit'})
  if(result.error)throw result.error
  if(result.status!==0)process.exit(result.status??1)
}
run('tools/build-overview.mjs')
run('node_modules/typescript/bin/tsc','--noEmit')
run('node_modules/vite/bin/vite.js','build','--base','/History-Walk/','--outDir','dist-pages','--emptyOutDir')

const artifact=resolve('dist-pages')
function size(dir) {
  return readdirSync(dir,{withFileTypes:true}).reduce((sum,e)=>sum+(e.isDirectory()?size(join(dir,e.name)):statSync(join(dir,e.name)).size),0)
}
const bytes=size(artifact),html=readFileSync(join(artifact,'index.html'),'utf8')
if(bytes>=1_000_000_000)throw Error('GitHub Pages published site must be smaller than 1 GB')
if(!html.includes('/History-Walk/assets/')||!html.includes('/History-Walk/favicon.svg'))throw Error('Pages index has wrong Vite base')
for(const file of ['models/florence-overview.bin.gz','models/florence-overview-mobile.json.gz','models/florence-overview-mobile.json','models/florence-duomo-exterior.glb','models/florence-giotto-interior.glb','audio/landini-ecco-la-primavera.ogg','audio/credits.json','credits.html','favicon.svg']) {
  if(!statSync(join(artifact,file)).size)throw Error('Missing or empty Pages asset: '+file)
}
console.log('Pages artifact: '+bytes+' bytes; prefix /History-Walk/; root dist untouched')
