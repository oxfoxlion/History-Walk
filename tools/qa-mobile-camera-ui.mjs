import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19432
const chrome=spawn(process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/mobile-camera-'+Date.now(),'--window-size=1200,900','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],bad=[],results={}
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');if(tab)break}catch{}await delay(200)}
 if(!tab)throw Error('Chrome not ready')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)bad.push([m.params.response.status,m.params.response.url])}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=240)=>{for(let i=0;i<n;i++){try{if(await ev('Boolean('+q+')'))return}catch{}await delay(250)}throw Error('Timeout '+q)}
 const click=async selector=>ev('document.querySelector('+JSON.stringify(selector)+')?.click()')
 const assert=(v,m)=>{if(!v)throw Error(m)}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-mobile-camera-'+name+'.png',Buffer.from(r.data,'base64'))}
 const orient=async(w,h,mobile=true)=>{await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:mobile?2.43:1,mobile,screenOrientation:{type:w>h?'landscapePrimary':'portraitPrimary',angle:w>h?90:0}});await c('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?5:1});await delay(350)}
 const touch=(type,touchPoints)=>c('Input.dispatchTouchEvent',{type,touchPoints})
 const pinch=async(from,to,remainder=false)=>{
  const points=gap=>[{x:422-gap/2,y:187,id:1},{x:422+gap/2,y:187,id:2}]
  await touch('touchStart',points(from));await delay(50)
  for(let i=1;i<=6;i++){await touch('touchMove',points(from+(to-from)*i/6));await delay(50)}
  await touch('touchEnd',remainder?[points(to)[0]]:[])
  if(remainder){await delay(80);await touch('touchMove',[{x:422-to/2+28,y:202,id:1}]);await delay(80);await touch('touchEnd',[])}
  await delay(220)
 }
 const drag=async()=>{await touch('touchStart',[{x:410,y:175,id:1}]);for(let i=1;i<=4;i++){await touch('touchMove',[{x:410+i*10,y:175+i*2,id:1}]);await delay(55)}await touch('touchEnd',[]);await delay(180)}
 const tap=async selector=>{const p=await ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,hit:e.contains(document.elementFromPoint(x,y))}})()`);assert(p.hit,'touch obscured '+selector);await touch('touchStart',[{x:p.x,y:p.y,id:1}]);await delay(60);await touch('touchEnd',[]);await delay(180)}
 const state=()=>ev(`(()=>{const d=document.querySelector('.world-canvas').dataset;return Object.fromEntries(Object.entries(d).filter(([k])=>k.startsWith('walk')||k.startsWith('flight')).map(([k,v])=>[k,+v]))})()`)
 const miniOpen=async()=>{if(!await ev("document.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-mini-toggle');await wait("document.querySelector('.minimap-player')")}
 const miniClose=async()=>{if(await ev("document.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-mini-toggle')}
 const pose=async()=>{await miniOpen();const p=await ev("(()=>{const d=document.querySelector('.minimap-player').dataset;return [+d.playerX,+d.playerZ,+d.playerYaw]})()");await miniClose();return p}
 const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
 const tourOpen=async()=>{if(!await ev("document.querySelector('.mobile-tour-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-tour-toggle')}
 const tourClose=async()=>{if(await ev("document.querySelector('.mobile-tour-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-tour-toggle')}
 const setMode=async(n)=>{if(!await ev("document.querySelector('.mobile-panel-toggle')?.getAttribute('aria-expanded')==='true'"))await click('.mobile-panel-toggle');await click('.modes button:nth-child('+n+')')}
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable')
 await orient(844,390);await c('Page.navigate',{url:process.env.QA_URL??'http://127.0.0.1:5173/'})
 await wait("document.querySelector('[data-overview-renderer=canvas2d]')&&document.querySelector('.modes button:nth-child(3):not(:disabled)')")
 if(process.env.QA_FLIGHT_ONLY!=='1'){
 await setMode(2);await wait("document.querySelector('.shell.walking')&&!document.querySelector('[data-home-overview]')&&document.querySelector('.world-canvas').dataset.walkZoom")
 await delay(500);const p0=await pose(),a=await state();await pinch(100,190,true);const b=await state();await delay(650);const p1=await pose()
 assert(b.walkZoom>a.walkZoom*1.35&&Math.abs(b.walkYaw-a.walkYaw)<.035&&dist(p0,p1)<.1,'first person pinch/tap suppression '+JSON.stringify({a,b,p0,p1}))
 await pinch(180,85);const far=await state();assert(far.walkZoom<b.walkZoom*.75,'pinch inward did not zoom out')
 await drag();const look=await state();assert(Math.abs(look.walkYaw-far.walkYaw)>.06,'single-finger look failed')
 results.walk={initial:a,spread:b,close:far,look,poseDelta:dist(p0,p1)};console.log('walk',JSON.stringify(results.walk));await shot('walk')
 // A known unobstructed plaza exercises the actual collision-aware third person.
 await setMode(1);await wait("document.querySelector('.shell.overview')")
 await click('.mobile-landmark-toggle');await click('[data-visit-id=signoria]');await wait("document.querySelector('.shell.walking')")
 await tap('.perspective-toggle');await delay(300);const third0=await state();await pinch(100,185);const third1=await state();await pinch(180,92);const third2=await state()
 assert(third1.walkOrbitRequested<third0.walkOrbitRequested*.77&&third2.walkOrbitRequested>third1.walkOrbitRequested*1.25,'third-person boom requested distance not adjusted')
 assert(third1.walkCameraDistance>0&&third1.walkCameraDistance<third0.walkCameraDistance&&third2.walkCameraDistance>third1.walkCameraDistance,'actual third camera not closer/farther in open plaza '+JSON.stringify({third0,third1,third2}))
 results.third={before:third0,near:third1,far:third2};console.log('third',JSON.stringify(results.third));await shot('third-person')
 await tap('.perspective-toggle')
 // Native modal blocks the underlying camera, then start a genuine manual itinerary.
 await setMode(4);await wait("document.querySelector('.tour-modal')?.open");const modal0=await state();await pinch(100,190);const modal1=await state();assert(modal0.walkZoom===modal1.walkZoom&&modal0.walkYaw===modal1.walkYaw,'camera moved under modal')
 await click('.tour-route-option:nth-child(2)');await wait("document.querySelector('.mobile-tour-toggle')")
 await tourOpen();await click('.tour-primary');await tourClose();await delay(250)
 const m0=await state();await pinch(100,170);const m1=await state();assert(m1.walkZoom>m0.walkZoom*1.25&&await ev("document.querySelector('.tour-header-badge')!==null"),'manual tour pinch')
 await tourOpen();await click('.tour-style button:nth-child(2)');await wait("document.querySelector('.tour-auto.is-active')");await tourClose()
 const auto0=await pose(),autoZoom0=await state();await pinch(180,105,true);const autoZoom1=await state();await delay(750);const auto1=await pose()
 assert(autoZoom1.walkZoom<autoZoom0.walkZoom*.8&&dist(auto0,auto1)>.7&&await ev("Boolean(document.querySelector('.tour-auto.is-active'))"),'pinch interrupted automatic tour '+JSON.stringify({autoZoom0,autoZoom1,auto0,auto1}))
 results.guide={modalBlocked:true,manual:[m0,m1],auto:[autoZoom0,autoZoom1],autoMoved:dist(auto0,auto1)};console.log('guide',JSON.stringify(results.guide));await shot('guided')
 }
 // Flight uses actual multi-touch altitude and on-screen touch controls.
 await setMode(3);await wait("document.querySelector('.shell.flying')&&document.querySelector('.mobile-flight-hud')&&document.querySelector('.world-canvas').dataset.flightAltitude")
 const f0=await state();await pinch(100,180);const f1=await state();assert(f1.flightAltitude<f0.flightAltitude-5,'flight spread did not descend')
 await pinch(180,100);const f2=await state();assert(f2.flightAltitude>f1.flightAltitude+5,'flight pinch inward did not ascend')
 await tap('.mobile-flight-altitude button:last-child');const plus=await state();console.log('flight altitude',JSON.stringify({f0,f1,f2,plus}));assert(plus.flightAltitude>f2.flightAltitude,'+ altitude failed')
 await tap('.mobile-flight-altitude button:first-child');const minus=await state();assert(minus.flightAltitude<plus.flightAltitude,'- altitude failed')
 await ev("(()=>{const s=document.querySelector('.mobile-flight-hud select');s.value='45';s.dispatchEvent(new Event('change',{bubbles:true}))})()");await wait("document.querySelector('.world-canvas').dataset.flightSpeed==='45'")
 const fly0=await state(),up=await ev("(()=>{const r=document.querySelector('.touchpad .up').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()")
 await touch('touchStart',[{...up,id:1}]);await delay(950);await touch('touchEnd',[]);await delay(350);const fly1=await state();assert(Math.hypot(fly1.flightX-fly0.flightX,fly1.flightZ-fly0.flightZ)>15,'flight D-pad did not move')
 await delay(500);const stopped=await state();assert(Math.hypot(stopped.flightX-fly1.flightX,stopped.flightZ-fly1.flightZ)<.5,'flight key stuck after release')
 await drag();const flyLook=await state();assert(Math.abs(flyLook.flightYaw-stopped.flightYaw)>.06,'flight single-finger look failed')
 results.flight={initial:f0,near:f1,far:f2,plus,minus,speed:fly1.flightSpeed,travel:Math.hypot(fly1.flightX-fly0.flightX,fly1.flightZ-fly0.flightZ),look:flyLook};console.log('flight',JSON.stringify(results.flight));await shot('flight-landscape')
 await orient(390,844);await shot('flight-portrait');assert(await ev("(()=>{const r=document.querySelector('.mobile-flight-hud').getBoundingClientRect(),l=document.querySelector('.touchpad').getBoundingClientRect();return r.left>=l.right-2&&r.right<=innerWidth&&r.bottom<=innerHeight})()"),'mobile portrait HUD overlap')
 // Desktop layout and old wheel/keyboard semantics are unchanged.
 await orient(1200,800,false);await wait("!document.querySelector('.mobile-flight-hud')&&document.querySelector('.flight-actions')&&document.querySelector('.flight-status select')")
 const d0=await state();await c('Input.dispatchMouseEvent',{type:'mouseWheel',x:620,y:420,deltaY:-120,deltaX:0});await delay(250);const d1=await state()
 assert(d1.flightAltitude>d0.flightAltitude,'desktop fly wheel regression')
 await click('.modes button:nth-child(1)');await wait("document.querySelector('.shell.overview')")
 await click('.modes button:nth-child(2)');await wait("document.querySelector('.shell.walking')")
 const w0=await state();await c('Input.dispatchMouseEvent',{type:'mouseWheel',x:620,y:420,deltaY:-120,deltaX:0});await delay(240);const w1=await state()
 assert(w1.walkZoom>w0.walkZoom,'desktop lens wheel regression')
 results.desktop={flightWheel:[d0.flightAltitude,d1.flightAltitude],walkWheel:[w0.walkZoom,w1.walkZoom]};assert(!errors.length&&!bad.length,'JS/HTTP errors '+JSON.stringify({errors,bad}))
 console.log('MOBILE CAMERA PASS',JSON.stringify({results,errors,bad}))
 await c('Browser.close')
}finally{await writeFile('assets/qa-mobile-camera.json',JSON.stringify({results,errors,bad},null,2));ws?.close();chrome.kill()}
