import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const root=path.resolve(process.argv[2]??'dist'),publicRoot=path.resolve('public')
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
async function list(root,rel=''){const out=[];for(const entry of await fs.readdir(path.join(root,rel),{withFileTypes:true})){const name=path.posix.join(rel,entry.name);if(entry.isDirectory())out.push(...await list(root,name));else out.push(name)}return out}
const sha=b=>createHash('sha256').update(b).digest('hex')
const files=await list(root),pub=await list(publicRoot)
let bytes=0,glbs=0
for(const rel of pub){const a=await fs.readFile(path.join(publicRoot,rel)),b=await fs.readFile(path.join(root,rel));assert(a.length===b.length&&sha(a)===sha(b),'Public asset mismatch '+rel);bytes+=a.length
 if(rel.endsWith('.glb')){assert(b.readUInt32LE(0)===0x46546c67&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length,'Invalid GLB header '+rel);glbs++}
 if(rel.endsWith('.ogg'))assert(b.toString('ascii',0,4)==='OggS','Invalid audio '+rel)}
const geom=gunzipSync(await fs.readFile(path.join(root,'models/florence-overview.bin.gz'))),n=geom.readUInt32LE(4),m=geom.readUInt32LE(8)
assert(geom.toString('ascii',0,4)==='HWM1'&&((16+9*n+3)&~3)+4*m===geom.length,'Invalid overview geometry')
const index=await fs.readFile(path.join(root,'index.html'),'utf8')
const refs=[...index.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1].slice(1))
assert(refs.length>=2,'Missing Vite production entry files')
for(const ref of refs)await fs.access(path.join(root,ref))
assert(!files.some(n=>/\.(?:blend|gpkg|tif|zip)$/.test(n)),'Editor/raw GIS files unexpectedly in release')
const credits=await fs.readFile(path.join(root,'credits.html'),'utf8');assert(credits.includes('Santa Maria Novella')&&credits.includes('Francesco Landini'),'Credits missing')
const models=Object.fromEntries(await Promise.all(['florence-novella-basilica.glb','florence-smn-terminal.glb','florence-giotto-interior.glb','florence-san-lorenzo-exterior.glb'].map(async f=>{try{return[f,(await fs.stat(path.join(root,'models',f))).size]}catch{return[f,null]}})))
assert(Object.values(models).every(x=>x>0),'A final landmark model is missing');
const total=await Promise.all(files.map(async f=>(await fs.stat(path.join(root,f))).size))
console.log(JSON.stringify({files:files.length,bytes:total.reduce((a,b)=>a+b,0),publicFiles:pub.length,publicBytes:bytes,validatedGlbs:glbs,overviewVertices:n,overviewIndices:m,overviewDecodedBytes:geom.length,entryRefs:refs,models},null,2))
