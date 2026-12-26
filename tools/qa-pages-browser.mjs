import {spawn} from 'node:child_process'
import {writeFile,mkdir} from 'node:fs/promises'
await mkdir('assets',{recursive:true})
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19423
const chrome=spawn(process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/pagesqa-'+Date.now(),'--window-size=1440,980','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],bad=[],requests=[],results={};try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');if(tab)break}catch{}await delay(200)}
 if(!tab)throw Error('Chrome QA failed to start')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);else if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)bad.push([m.params.response.status,m.params.response.url]);else if(m.method==='Network.loadingFailed'&&!m.params.canceled)bad.push([m.params.errorText,m.params.requestId])}
 const c=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=160)=>{for(let i=0;i<n;i++){try{if(await ev('Boolean('+q+')'))return}catch{}await delay(250)}throw Error('Timeout '+q)}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-pages-'+name+'.png',Buffer.from(r.data,'base64'))}
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable');await c('Network.setCacheDisabled',{cacheDisabled:true})
 const t=Date.now();await c('Page.navigate',{url:'http://127.0.0.1:4175/History-Walk/'})
 await wait("document.querySelectorAll('.map-landmark-pin').length===20&&!document.querySelector('.modes button:nth-child(2)').disabled")
 results.mapReadyMs=Date.now()-t;results.pins=20;results.overviewGLBs=requests.filter(u=>u.endsWith('.glb')).length
 await shot('overview')
 const start=Date.now();await ev("document.querySelector('[data-landmark-id=duomo] .map-landmark-pin').click()")
 await wait("!document.querySelector('[data-home-overview]')&&document.querySelector('.shell.walking')&&document.querySelector('.minimap-player')",240)
 await delay(700)
 results.entryMs=Date.now()-start;results.pose=await ev("({x:document.querySelector('.minimap-player').dataset.playerX,z:document.querySelector('.minimap-player').dataset.playerZ})")
 results.modelRequests=requests.filter(u=>u.endsWith('.glb'));results.credits=await ev("document.querySelector('footer a').href")
 await shot('duomo')
 await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("document.querySelector('.shell.overview')&&document.querySelectorAll('.map-landmark-label').length===20")
 results.returnMap=true
 results.rootRequests=requests.filter(u=>u.startsWith('http://127.0.0.1:4175/')&&!u.startsWith('http://127.0.0.1:4175/History-Walk/'))
 if(results.rootRequests.length||bad.length||errors.length||results.overviewGLBs||results.modelRequests.length<5)throw Error('Pages browser asset test failed')
 await c('Browser.close');console.log(JSON.stringify({results,errors,bad},null,2))
}finally{await writeFile('assets/qa-pages-browser.json',JSON.stringify({results,errors,bad,requests},null,2));ws?.close();chrome.kill()}
