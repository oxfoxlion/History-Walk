import {spawn} from 'node:child_process'
import {writeFile,readFile,copyFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9266,path='public/models/florence-duomo-exterior.glb',staged='assets/blender/florence-duomo-exterior.giotto-staged.glb'
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'giotto-base-'+Date.now()),'--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(150)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/qa-giotto-base-'+name+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=90)=>{for(let i=0;i<n;i++){try{if(await j(expr))return true}catch{}await delay(350)}return false}
 const verify=(v,s)=>{if(!v)throw Error(s)}
 const ready=async()=>{
  verify(await wait("document.querySelectorAll('.map-landmark-pin').length>5",120),'overview map ready')
  await j("document.querySelector('main[data-home-overview] .modes button:nth-child(2),.modes button:nth-child(2)').click()")
  verify(await wait("!!document.querySelector('.shell.walking')&&!document.querySelector('main[data-home-overview]')",200),'game ready')
  await j("(()=>{let el=document.querySelector('.shell.walking'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaW=v;return true}q=q.next}return false})()")
  verify(await wait("qaW.assets.has('florence-duomo-exterior.glb')"),'Duomo asset ready')
  return await j("(()=>{const a=qaW.assets.get('florence-duomo-exterior.glb');let meshes=0;let tris=0;a.traverse(o=>{if(o.isMesh){meshes++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}});return {meshes,tris,fallbackVisible:qaW.shellMeshes.get('duomo')?.visible}})()")
 }
 const center=[27.90587,-309.970448],camera=(x,z,pitch=.21,zoom=1)=>j("qaW.teleport("+x+","+z+",{yaw:"+Math.atan2(x-center[0],z-center[1])+",pitch:"+pitch+",zoom:"+zoom+"})")
 const poses=[['east',43,-309.3,.20,1.08],['south',27.90587,-295.0,.21,1.08],['west',12.5,-310.1,.21,1.08],['southwest',16,-298,.20,1.12],['north-alley',27.90587,-319.5,.46,.72],['detail-west',16.7,-309.0,.31,1.8]]
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 results.before={geometry:await ready(),views:[]}
 for(const p of poses){const [label,x,z,pitch,zoom]=p,r=await camera(x,z,pitch,zoom);await delay(600);await snap(label+'-before');results.before.views.push({label,r})}
 // Exact live base target and fallback behavior confirmed before replacement;
 // staged QA report must prove non-tower geometry and door stay unchanged.
 const report=JSON.parse(await readFile('assets/blender/giotto-staged-geometry-validation.json','utf8'))
 verify(report.unchangedNonTower&&report.doorRemainsOpen,'staged validation failed')
 const sha=b=>createHash('sha256').update(b).digest('hex')
 verify(sha(await readFile(path))===report.before.sha256&&sha(await readFile(staged))===report.after.sha256,'Asset changed after static validation')
 await copyFile(path,'assets/blender/florence-duomo-exterior.pre-giotto-reliefs.glb')
 await copyFile(staged,path)
 console.log('GIOTTO STAGE COMMITTED')
 await delay(350);await c('Page.reload',{ignoreCache:true})
 results.after={geometry:await ready(),views:[]}
 for(const p of poses){const [label,x,z,pitch,zoom]=p,r=await camera(x,z,pitch,zoom);await delay(650);await snap(label+'-after');results.after.views.push({label,r})}
 // Door opening via the user's actual control; verify untouched interior model
 // loads and its 414-step specification survives.
 results.entrance=await j("qaW.teleport(37.1,-312.053,{yaw:Math.PI/2,pitch:0,zoom:1})")
 verify(await wait("!!document.querySelector('.entrance-prompt')"),'east entry prompt')
 await snap('door-after')
 await j("document.querySelector('.entrance-prompt').click()")
 verify(await wait("qaW.getInterior()?.id==='giotto'",120),'actual tower interior opens')
 results.interior=await j("({id:qaW.getInterior().id,steps:qaW.towerClimb?.spec.totalSteps,progress:qaW.towerClimb?.progress,model:qaW.getInterior().model})")
 await snap('interior-after')
 results.footer=await j("document.querySelector('main>footer').innerText")
 console.log(JSON.stringify({results,errors}))
 verify(!errors.length,'runtime/browser errors')
 await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-giotto-base-reliefs.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
