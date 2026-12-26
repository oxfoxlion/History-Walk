import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve, sep, extname } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { once } from 'node:events'

const prefix='/History-Walk/',root=resolve('dist-pages')
const types={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.glb':'model/gltf-binary','.ogg':'audio/ogg','.jpg':'image/jpeg','.gz':'application/gzip'}
const server=createServer((req,res)=>{
  let path;try{path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)}catch{res.writeHead(400).end();return}
  if(!path.startsWith(prefix)){res.writeHead(404).end();return}
  const file=resolve(root,path.slice(prefix.length)||'index.html')
  if(!file.startsWith(root+sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404).end();return}
  const stat=statSync(file);let first=0,last=stat.size-1,status=200
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  if(range){first=Number(range[1]);last=range[2]?Math.min(last,Number(range[2])):last;if(first>last){res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();return}status=206}
  const headers={'Content-Type':types[extname(file)]??'application/octet-stream','Content-Length':last-first+1,'Accept-Ranges':'bytes'}
  if(status===206)headers['Content-Range']='bytes '+first+'-'+last+'/'+stat.size
  res.writeHead(status,headers);if(req.method==='HEAD'){res.end();return}
  createReadStream(file,{start:first,end:last}).pipe(res)
})
const port=Number(process.env.PAGES_TEST_PORT??0)
server.listen(port,'127.0.0.1');await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
const checks=[]
function assert(value,message){if(!value)throw Error(message)}
try {
  const home=await fetch(base+prefix);const html=await home.text()
  assert(home.ok&&html.includes('id="root"'),'Missing Pages homepage')
  const urls=[...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m=>m[1]).filter(x=>x.startsWith('/'))
  assert(urls.length>=3&&urls.every(x=>x.startsWith(prefix)),'Root-relative HTML asset')
  for(const url of urls){const r=await fetch(base+url);assert(r.ok,'Missing '+url);await r.arrayBuffer();checks.push(url)}
  const get=(p,options)=>fetch(base+prefix+p,options)
  const gz=await get('models/florence-overview.bin.gz'), map=Buffer.from(await gz.arrayBuffer())
  assert(gz.ok&&gunzipSync(map).subarray(0,4).toString('ascii')==='HWM1','Invalid overview .gz file')
  checks.push('models/florence-overview.bin.gz')
  const mobile=await get('models/florence-overview-mobile.json.gz'),mobileData=JSON.parse(gunzipSync(Buffer.from(await mobile.arrayBuffer())).toString('utf8'))
  assert(mobile.ok&&mobileData.version===1&&mobileData.count>=7655,'Bad phone overview');checks.push('models/florence-overview-mobile.json.gz')
  const plain=await get('models/florence-overview-mobile.json');assert(plain.ok&&(await plain.json()).count===mobileData.count,'Missing legacy mobile fallback');checks.push('models/florence-overview-mobile.json')
  for(const [p,expected] of [['models/florence-duomo-exterior.glb','glTF'],['models/florence-novella-basilica.glb','glTF'],['models/florence-san-lorenzo-exterior.glb','glTF'],['models/florence-giotto-interior.glb','glTF'],['audio/landini-ecco-la-primavera.ogg','OggS']]){
    const response=await get(p,{headers:{Range:'bytes=0-3'}}),body=Buffer.from(await response.arrayBuffer())
    assert(response.status===206&&body.toString('ascii')===expected,'Bad asset '+p);checks.push(p)
  }
  const texture=await get('textures/plaster.jpg',{headers:{Range:'bytes=0-2'}})
  const jpg=Buffer.from(await texture.arrayBuffer())
  assert(texture.status===206&&jpg[0]===255&&jpg[1]===216,'Missing texture');checks.push('textures/plaster.jpg')
  const credits=await get('credits.html')
  assert(credits.ok&&(await credits.text()).includes('Francesco Landini'),'Missing credits');checks.push('credits.html')
  const audioCredits=await get('audio/credits.json');assert(audioCredits.ok&&(await audioCredits.json()),'Missing audio attribution');checks.push('audio/credits.json')
  for(const path of ['/','/models/florence-overview.bin.gz','/credits.html',prefix+'models/not-real.glb'])assert((await fetch(base+path)).status===404,'Unexpected root path '+path)
  console.log(JSON.stringify({url:base+prefix,checks,rootPathsRejected:true},null,2))
  if(process.argv.includes('--serve')){console.log('PAGES_QA_READY');await new Promise(()=>{})}
} finally {server.close()}
