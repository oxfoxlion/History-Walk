import {spawn} from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
const site=process.argv[2]??'http://127.0.0.1:18080',port=19437,delay=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--remote-debugging-port='+port,'--user-data-dir='+path.join(process.env.TEMP,'historywalk-vm-browser-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,send,errors=[],failed=[],results={}
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(250)}if(!tab)throw Error('Browser did not start')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description);else if(m.method==='Network.responseReceived'&&m.params.response.url.startsWith(site)&&m.params.response.status>=400)failed.push({url:m.params.response.url,status:m.params.response.status})}
 send=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async q=>{for(let j=0;j<160;j++){try{if(await ev(q))return}catch{}await delay(500)}throw Error('timeout '+q)}
 const shot=async n=>{let r=await send('Page.captureScreenshot',{format:'png',fromSurface:true});await fs.writeFile(path.join('assets','qa-docker-'+n+'.png'),Buffer.from(r.data,'base64'))}
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Page.navigate',{url:site+'/'});await wait("Boolean(document.querySelector('[data-home-overview]')&&[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes('Basilica di Santa Maria Novella')))")
 results.home=await ev("({pins:document.querySelectorAll('.map-landmark-pin').length,home:!!document.querySelector('[data-home-overview]'),scripts:performance.getEntriesByType('resource').filter(e=>e.name.includes('/assets/')).map(e=>e.name)})")
 await shot('home')
 await ev("[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes('Basilica di Santa Maria Novella')).click()")
 await wait("Boolean(!document.querySelector('[data-home-overview]')&&document.querySelector('.minimap-player'))");await delay(2500)
 results.walk=await ev("(()=>{let p=document.querySelector('.minimap-player');return {x:+p.dataset.playerX,z:+p.dataset.playerZ,yaw:+p.dataset.playerYaw,footer:document.querySelector('footer')?.innerText}})()")
 if(Math.hypot(results.walk.x+476.4,results.walk.z+398.5)>.4)throw Error('Production point entry incorrect')
 await shot('walk')
 if(errors.length||failed.length)throw Error('Runtime exceptions or HTTP errors: '+JSON.stringify({errors,failed}))
 console.log(JSON.stringify(results,null,2))
}finally{
 await fs.writeFile('docs/docker-release-browser-qa.json',JSON.stringify({results,errors,failed},null,2))
 try{await send?.('Browser.close')}catch{}ws?.close();chrome.kill()
}
