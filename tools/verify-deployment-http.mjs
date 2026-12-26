import {gunzipSync} from 'node:zlib'
const base=process.argv[2]??'http://127.0.0.1:18080',nginx=process.argv[3]!=='native'
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
const get=(s,options={})=>fetch(new URL(s,base),{redirect:'error',...options})
const checks=[]
const info=(name,r)=>checks.push({name,status:r.status,type:r.headers.get('content-type'),cache:r.headers.get('cache-control'),range:r.headers.get('content-range'),encoding:r.headers.get('content-encoding')})
if(nginx){const r=await get('/healthz');assert(r.status===200&&(await r.text()).trim()==='ok','Healthcheck failed');info('health',r)}
const r=await get('/'),html=await r.text();assert(r.ok&&html.includes('id="root"'),'Missing game entry');info('home',r)
if(nginx)assert(r.headers.get('cache-control')?.includes('no-cache'),'index not revalidated')
for(const [,p] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)){const a=await get(p,{headers:{'accept-encoding':'gzip'}});assert(a.ok,'Missing hashed asset '+p);await a.arrayBuffer();if(nginx){assert(a.headers.get('cache-control')?.includes('immutable'),'Hashed asset not immutable');assert(a.headers.get('content-encoding')==='gzip','Text asset gzip not enabled');}info(p,a)}
const gz=await get('/models/florence-overview.bin.gz'),body=Buffer.from(await gz.arrayBuffer()),map=body[0]===0x1f&&body[1]===0x8b?gunzipSync(body):body
assert(gz.ok&&map.toString('ascii',0,4)==='HWM1','Bad overview');if(nginx)assert(body[0]===0x1f&&body[1]===0x8b&&!gz.headers.get('content-encoding')&&gz.headers.get('content-type')?.includes('application/gzip'),'Expected raw gzip with gzip MIME');info('overview',gz)
for(const [p,magic,type] of [['/models/florence-duomo-exterior.glb','glTF','model/gltf-binary'],['/models/florence-novella-basilica.glb','glTF','model/gltf-binary'],['/models/florence-san-lorenzo-exterior.glb','glTF','model/gltf-binary'],['/models/florence-giotto-interior.glb','glTF','model/gltf-binary'],['/audio/landini-ecco-la-primavera.ogg','OggS','audio/ogg']]){const a=await get(p,{headers:{Range:'bytes=0-3'}}),b=Buffer.from(await a.arrayBuffer());assert(a.ok&&b.subarray(0,4).toString('ascii')===magic,'Wrong asset '+p);if(nginx)assert(a.status===206&&b.length===4&&a.headers.get('content-range')?.startsWith('bytes 0-3/')&&a.headers.get('content-type')?.includes(type),'Wrong Range or MIME '+p);info(p,a)}
for(const p of ['/models/does-not-exist.glb','/assets/does-not-exist.js','/audio/not-found.ogg']){const a=await get(p);assert(a.status===404,'Missing asset incorrectly returned '+a.status+' '+p);info(p,a)}
const credits=await get('/credits.html');assert(credits.ok&&(await credits.text()).includes('Francesco Landini'),'Credits unavailable');info('credits',credits)
const spa=await get('/explore');assert(spa.ok&&(await spa.text()).includes('id="root"'),'SPA fallback failed');info('spa',spa)
console.log(JSON.stringify(checks,null,2))
