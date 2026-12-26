import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const root='C:/PunPun/history-walk',phase=process.argv[2]??'after',port=19418,delay=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'novella-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let tab;for(let i=0;i<65;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(250)}if(!tab)throw Error('No browser')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async q=>{for(let j=0;j<100;j++){try{if(await ev(q))return}catch{}await delay(500)}throw Error('timeout '+q)}
 const shot=async n=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(join(root,'assets','qa-novella-basilica-'+phase+'-'+n+'.png'),Buffer.from(r.data,'base64'))}
 await c('Page.enable');await c('Runtime.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/'})
 await wait("[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes('Basilica di Santa Maria Novella'))")
 await ev("[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes('Basilica di Santa Maria Novella')).click()");await wait("Boolean(!document.querySelector('[data-home-overview]')&&document.querySelector('.minimap-player'))");await delay(4500)
 const pose=()=>ev(`(()=>{let p=document.querySelector('.minimap-player');return {x:Number(p.dataset.playerX),z:Number(p.dataset.playerZ),yaw:Number(p.dataset.playerYaw),footer:document.querySelector('footer')?.innerText}})()`)
 results.pin=await pose();await shot('pin');console.log('Basilica pin',JSON.stringify(results.pin))
 if(phase==='after'){
  const target=await ev("import('/src/content/novella-basilica.json').then(m=>m.default.visit)")
  if(Math.hypot(target.x-results.pin.x,target.z-results.pin.z)>.3||Math.abs(Math.atan2(Math.sin(target.yaw-results.pin.yaw),Math.cos(target.yaw-results.pin.yaw)))>.03)throw Error('Arrival did not reach facade view')
  results.expected=target
  // User can walk on the actual plaza independently after arriving.
  await c('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await delay(650);await c('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW',windowsVirtualKeyCode:87});await delay(250);results.walk=await pose();await shot('walk');if(Math.hypot(results.walk.x-results.pin.x,results.walk.z-results.pin.z)<.1)throw Error('Plaza walking blocked')
  const modes=await ev("Array.from(document.querySelectorAll('.modes button')).map(b=>b.textContent)");if(modes.length>=3){await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("Boolean(document.querySelector('.map-landmark-pin'))");await ev("document.querySelector('.modes button:nth-child(3)').click()");await delay(1200);results.flight=await ev("Boolean(document.querySelector('.shell.flying')||document.querySelector('.modes button:nth-child(3).active'))");await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("Boolean(document.querySelector('.map-landmark-pin'))");results.mapReturn=true}
 }
 if(errors.length)throw Error(errors.join(';'))
 await c('Browser.close')
}finally{await writeFile(join(root,'assets','qa-novella-basilica-'+phase+'.json'),JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}