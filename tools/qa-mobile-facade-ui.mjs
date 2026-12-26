import {spawn} from 'node:child_process'
import {writeFile,readFile} from 'node:fs/promises'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19431
const chrome=spawn(process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/mobile-facade-'+Date.now(),'--window-size=1200,900','about:blank'],{windowsHide:true,stdio:'ignore'})
const smn=JSON.parse(await readFile('src/content/smn-terminal.json','utf8'))
const xz=(u,v)=>({x:smn.originXY[0]+u*smn.axisU[0]+v*smn.axisV[0],z:-(smn.originXY[1]+u*smn.axisU[1]+v*smn.axisV[1])})
const uv=p=>{const dx=p.x-smn.originXY[0],dy=-p.z-smn.originXY[1];return [dx*smn.axisU[0]+dy*smn.axisU[1],dx*smn.axisV[0]+dy*smn.axisV[1]]}
let ws,errors=[],bad=[],requests=[],results={}
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');if(tab)break}catch{}await delay(200)}
 if(!tab)throw Error('Chrome not ready')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)bad.push([m.params.response.status,m.params.response.url]);else if(m.method==='Network.requestWillBeSent'&&m.params.request.url.includes('.glb'))requests.push(m.params.request.url.split('/').pop())}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=300)=>{for(let i=0;i<n;i++){try{if(await ev('Boolean('+q+')'))return}catch{}await delay(250)}throw Error('Timeout '+q)}
 const click=async selector=>ev('document.querySelector('+JSON.stringify(selector)+')?.click()')
 const assert=(v,m)=>{if(!v)throw Error(m)}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-mobile-facade-'+name+'.png',Buffer.from(r.data,'base64'))}
 const key=async(code,key,ms)=>{await c('Input.dispatchKeyEvent',{type:'keyDown',code,key});await delay(ms);await c('Input.dispatchKeyEvent',{type:'keyUp',code,key});await delay(180)}
 const miniOpen=async()=>{if(!await ev("document.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-mini-toggle');await wait("document.querySelector('.minimap-player')")}
 const miniClose=async()=>{if(await ev("document.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-mini-toggle')}
 const pose=async()=>{await miniOpen();return ev("(()=>{const d=document.querySelector('.minimap-player').dataset;return {x:+d.playerX,z:+d.playerZ,yaw:+d.playerYaw}})()")}
 const miniTeleport=async(u,v)=>{const {x,z}=xz(u,v);await miniOpen();await ev(`(()=>{const s=document.querySelector('.mini-map-svg'),p=new DOMPoint(${x},${z}).matrixTransform(s.getScreenCTM());s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:p.x,clientY:p.y}))})()`);await delay(450)}
 const rotate=async(target)=>{for(let i=0;i<6;i++){const p=await pose(),d=Math.atan2(Math.sin(target-p.yaw),Math.cos(target-p.yaw));if(Math.abs(d)<.045)break;await key(d>0?'KeyQ':'KeyE',d>0?'q':'e',Math.max(40,Math.min(850,Math.abs(d)/1.85*1000)))}return pose()}
 const metric=()=>ev("({...document.querySelector('.world-canvas').dataset,buffer:[document.querySelector('.world-canvas').width,document.querySelector('.world-canvas').height]})")
 const ready=async()=>wait("(()=>{const d=document.querySelector('.world-canvas')?.dataset,m=d?.residentModels?.split(',')??[];return m.includes('florence-smn-station.glb')&&m.includes('florence-smn-terminal.glb')&&+d.residentTiles>=1})()")
 const openStation=async(url)=>{
  requests=[];await c('Page.navigate',{url})
  await wait("document.querySelector('[data-overview-renderer=canvas2d]')&&document.querySelector('.mobile-landmark-toggle')")
  await click('.mobile-landmark-toggle');await click('[data-visit-id=station]')
  await wait("document.querySelector('.shell.walking')&&!document.querySelector('[data-home-overview]')")
  await ready();await delay(800)
 }
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable')
 await c('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:2.43,mobile:true,screenOrientation:{type:'landscapePrimary',angle:90}})
 await c('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 if(process.env.QA_BEFORE){
  await openStation(process.env.QA_BEFORE);const p=await rotate(1.35);await miniClose();await shot('before-west')
  results.before={pose:p,resources:await metric(),requests:[...requests]};console.log('before west',JSON.stringify(results.before))
 }
 await openStation(process.env.QA_AFTER??'http://127.0.0.1:5173/')
 let p=await rotate(1.35);await miniClose();await shot('after-west')
 results.after={pose:p,resources:await metric(),requests:[...requests]};console.log('after west',JSON.stringify(results.after))
 const d=results.after.resources
 assert(+d.mobileFacadeInstances>0&&+d.mobileFacadeInstances<=7200&&+d.mobileFacadeBufferBytes===547200,'near shell facade instance bounds')
 assert(+d.residentDecodedBytes<=46e6&&+d.residentLandmarks<=4&&+d.residentTiles<=2,'full model memory budget exceeded')
 assert(requests[0]==='florence-smn-station.glb'&&requests[1]==='florence-smn-terminal.glb','SMN priority '+JSON.stringify(requests))
 if(results.before)assert(Math.abs(results.before.pose.yaw-p.yaw)<.09,'before/after heading mismatch')
 await rotate(0);await miniClose();await shot('station-front')
 // Use the public minimap to reach the mapped entrance, then walk straight
 // through the real open door into the existing hall, not through a proxy.
 await miniTeleport(28.8,-89);await rotate(.3705);let start=await pose();await miniClose()
 await key('KeyW','w',6500);let end=await pose();await miniClose()
 results.hall={start,uvStart:uv(start),end,uvEnd:uv(end),resources:await metric()};console.log('hall entry',JSON.stringify(results.hall))
 assert(uv(end)[1]-uv(start)[1]>11&&uv(end)[1]>-78,'entrance movement did not traverse doorway')
 await shot('station-hall')
 // The actual mapped platform is reachable via the same user minimap;
 // then walk along it and look back toward the train shed.
 await miniTeleport(38,55);await rotate(.3705);start=await pose();await miniClose()
 await key('KeyW','w',1400);end=await pose();await rotate(.3705+Math.PI);await miniClose()
 results.platform={start,uvStart:uv(start),end,uvEnd:uv(end),resources:await metric(),authoredTrains:smn.trains.length};console.log('platform',JSON.stringify(results.platform))
 assert(uv(end)[1]-uv(start)[1]>2&&smn.trains.length===4,'train platform regressions')
 assert(results.platform.resources.residentModels.includes('florence-smn-terminal.glb'),'terminal was unloaded on platform')
 await shot('station-platform')
 await click('.modes button:nth-child(1)');await wait("document.querySelector('.shell.overview')&&document.querySelector('.world-canvas')?.dataset.mobileFacadeInstances==='0'&&document.querySelector('.world-canvas')?.dataset.residentDecodedBytes==='0'")
 results.map=await metric();assert(!errors.length&&!bad.length,'runtime/HTTP errors '+JSON.stringify({errors,bad}))
 console.log('MOBILE FACADE PASS',JSON.stringify({results,errors,bad}))
 await c('Browser.close')
}finally{await writeFile('assets/qa-mobile-facade.json',JSON.stringify({results,errors,bad},null,2));ws?.close();chrome.kill()}
