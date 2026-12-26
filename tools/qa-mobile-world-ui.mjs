import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19429
const chrome=spawn(process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/mobile-world-'+Date.now(),'--window-size=1200,900','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],bad=[],results={},glb=new Set()
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');if(tab)break}catch{}await delay(200)}
 if(!tab)throw Error('Chrome not ready')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);else if(m.method==='Network.responseReceived'){if(m.params.response.status>=400)bad.push([m.params.response.status,m.params.response.url]);if(m.params.response.url.includes('.glb'))glb.add(m.params.response.url.split('/').pop())}}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=300)=>{for(let i=0;i<n;i++){try{if(await ev('Boolean('+q+')'))return}catch{}await delay(250)}throw Error('Timeout '+q)}
 const click=async selector=>ev('document.querySelector('+JSON.stringify(selector)+')?.click()')
 const assert=(v,m)=>{if(!v)throw Error(m)}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-mobile-world-'+name+'.png',Buffer.from(r.data,'base64'))}
 const orient=async(w,h,mobile=true,dpr=3)=>{await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:dpr,mobile,screenOrientation:{type:w>h?'landscapePrimary':'portraitPrimary',angle:w>h?90:0}});await c('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?5:1});await delay(350)}
 const metric=()=>ev(`(()=>{const c=document.querySelector('.world-canvas'),p=document.querySelector('.minimap-player');return c?{...c.dataset,buffer:[c.width,c.height],css:[c.clientWidth,c.clientHeight],pose:p?[+p.dataset.playerX,+p.dataset.playerZ]:null,heap:performance.memory?.usedJSHeapSize??null,fps:c.dataset.observedFps??document.querySelector('footer')?.innerText.match(/[0-9]+ FPS/)?.[0]??null,canvasCount:document.querySelectorAll('canvas').length}:null})()`)
 const checkBudget=(m,vasari=false)=>assert(m.resourceProfile==='mobile'&&+m.residentLandmarks<=4&&+m.residentTiles<=(vasari?1:2)&&+m.residentDecodedBytes<=(vasari?34e6:46e6)&&!m.residentModels.includes('florence-city-roofs.glb')&&m.buffer[0]*m.buffer[1]<=430000,'mobile resource limit '+JSON.stringify(m))
 const miniOpen=async()=>{if(!await ev("document.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-mini-toggle');await wait("document.querySelector('.mini-map-svg')")}
 const miniClose=async()=>{if(await ev("document.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-mini-toggle')}
 const miniTeleport=async(x,z)=>{await miniOpen();await ev(`(()=>{const s=document.querySelector('.mini-map-svg'),p=new DOMPoint(${x},${z}).matrixTransform(s.getScreenCTM());s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:p.x,clientY:p.y}))})()`);await delay(450);await miniClose()}
 const enterInside=async()=>{await wait("document.querySelector('.entrance-prompt:not(:disabled)')",100);await click('.entrance-prompt');await miniOpen();await wait(`document.querySelector('.mini-map-svg[aria-label*="室內"]')||document.querySelector('.entrance-prompt')?.innerText.includes('離開室內')`,360);await miniClose()}
 const retained=async()=>{const before=await c('Runtime.getHeapUsage');await c('HeapProfiler.collectGarbage');const after=await c('Runtime.getHeapUsage');return {before,after}}
 const model=async name=>wait('document.querySelector(".world-canvas")?.dataset.residentModels?.split(",").includes('+JSON.stringify(name)+')',360)
 const map=async()=>{await click('.modes button:nth-child(1)');await wait("document.querySelector('.shell.overview')&&document.querySelectorAll('.map-landmark-pin').length===20");await wait("document.querySelector('.world-canvas')?.dataset.residentLandmarks==='0'&&document.querySelector('.world-canvas')?.dataset.residentTiles==='0'")}
 const select=async id=>{await click('[data-landmark-id='+id+'] .map-landmark-pin');await wait("document.querySelector('.shell.walking')&&!document.querySelector('[data-home-overview]')")}
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable')
 await c('Page.addScriptToEvaluateOnNewDocument',{source:"window.__qaContexts=[];const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){window.__qaContexts.push(type);return real.call(this,type,...args)};"})
 await orient(390,844);let start=Date.now();await c('Page.navigate',{url:process.env.QA_URL??'http://127.0.0.1:5173/'})
 await wait("document.querySelector('[data-overview-renderer=canvas2d]')&&document.querySelectorAll('.map-landmark-pin').length===20")
 results.home={ms:Date.now()-start,contexts:await ev('window.__qaContexts'),glb:[...glb]};assert(!results.home.contexts.some(x=>x.includes('webgl'))&&!glb.size,'mobile home GPU/GLB allocation');await shot('portrait-home')
 // Actual user entry: choose free roam from the responsive menu.
 start=Date.now();await click('.modes button:nth-child(2)');await wait("document.querySelector('.shell.walking')&&!document.querySelector('[data-home-overview]')")
 results.firstWalkMS=Date.now()-start;await delay(1100);results.firstWalk=await metric();checkBudget(results.firstWalk)
 results.firstWalkContexts=await ev('window.__qaContexts');results.firstWalkGLBs=[...glb];results.firstWalkHeap=await retained();console.log('first walk',JSON.stringify(results.firstWalk),JSON.stringify(results.firstWalkHeap))
 assert(results.firstWalkContexts.filter(x=>x.includes('webgl')).length===1,'more than one mobile WebGL context');await orient(844,390);await delay(700);await shot('landscape-walk')
 // Normal walking still updates the marker after a real key event.
 await miniOpen();await wait("document.querySelector('.minimap-player')")
 const before=await metric();await c('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW'});await delay(850);await c('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW'});await delay(400);const after=await metric()
 results.move=Math.hypot(after.pose[0]-before.pose[0],after.pose[1]-before.pose[1]);assert(results.move>.03,'walk did not move')
 await miniClose();await map();results.mapAfterWalk=await metric()
 await select('duomo');await model('florence-duomo-exterior.glb');await delay(800);results.duomo=await metric();checkBudget(results.duomo);await shot('duomo');console.log('Duomo',JSON.stringify(results.duomo))
 await map();await select('pitti');await model('florence-pitti-palace.glb');await delay(800);results.pitti=await metric();checkBudget(results.pitti);assert(!results.pitti.residentModels.includes('florence-duomo-exterior.glb'),'distant cathedral retained');console.log('Pitti',JSON.stringify(results.pitti))
 await miniTeleport(-416.385,535.4);await enterInside()
 await delay(650);results.interior=await metric();assert(+results.interior.residentLandmarks===0&&+results.interior.residentTiles===0,'exterior retained during Pitti interior');await shot('pitti-interior');console.log('Pitti interior',JSON.stringify(results.interior))
 await map();await select('uffizi');await model('florence-uffizi-exterior.glb');await delay(750);results.uffizi=await metric();checkBudget(results.uffizi)
 await enterInside()
 await delay(1400);results.vasari=await metric();checkBudget(results.vasari,true);await shot('vasari');console.log('Vasari',JSON.stringify(results.vasari))
 await map();await select('station');await model('florence-smn-terminal.glb');await delay(750);results.station=await metric();checkBudget(results.station);await shot('station');console.log('station',JSON.stringify(results.station))
 await click('.modes button:nth-child(3)');await wait("document.querySelector('.shell.flying')");await delay(500)
 await ev("(()=>{const c=document.querySelector('.world-canvas');for(let i=0;i<9;i++)c.dispatchEvent(new WheelEvent('wheel',{deltaY:-240,bubbles:true,cancelable:true}))})()")
 await wait("document.querySelector('.world-canvas').dataset.residentLandmarks==='0'&&document.querySelector('.world-canvas').dataset.residentTiles==='0'")
 await delay(550);results.flight=await metric();checkBudget(results.flight);await shot('flight');results.afterTraversalHeap=await retained();console.log('flight',JSON.stringify(results.flight),JSON.stringify(results.afterTraversalHeap))
 results.network={glb:[...glb],unexpectedHTTP:bad}
 assert(!errors.length&&!bad.length,'Runtime or HTTP errors '+JSON.stringify({errors,bad}))
 // Isolated test context only: simulate loss and verify actionable recovery.
 const lost=await ev("(()=>{const c=document.querySelector('.world-canvas'),g=c.getContext('webgl2'),ext=g?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true})()")
 if(lost){await wait("document.querySelector('.world-canvas').dataset.contextLost==='true'&&document.querySelector('.loading.error button')");results.contextLoss=await ev("document.querySelector('.loading.error').innerText");await shot('context-lost');await click('.loading.error button');await wait("document.querySelector('[data-home-overview]')&&document.querySelector('[data-overview-renderer=canvas2d]')");results.recovery=true}else results.recovery='extension unavailable'
 console.log('MOBILE WORLD PASS',JSON.stringify(results,null,2))
 await c('Browser.close')
}finally{await writeFile('assets/qa-mobile-world.json',JSON.stringify({results,errors,bad},null,2));ws?.close();chrome.kill()}
