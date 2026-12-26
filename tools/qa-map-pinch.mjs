import {spawn} from 'node:child_process'
import {writeFile,mkdir} from 'node:fs/promises'
await mkdir('assets',{recursive:true})
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19431
const chrome=spawn(process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/map-pinch-'+Date.now(),'--window-size=1440,980','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],bad=[],results={}
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');if(tab)break}catch{}await delay(200)}if(!tab)throw Error('Chrome not ready')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)bad.push([m.params.response.status,m.params.response.url])}
 const c=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=160)=>{for(let i=0;i<n;i++){try{if(await ev('Boolean('+q+')'))return}catch{}await delay(250)}throw Error('Timeout '+q)}
 const assert=(v,m)=>{if(!v)throw Error(m+' '+JSON.stringify(results))}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-map-pinch-'+name+'.png',Buffer.from(r.data,'base64'))}
 const orient=async(w,h,mobile=true)=>{await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile,screenOrientation:{type:w>h?'landscapePrimary':'portraitPrimary',angle:w>h?90:0}});await c('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?5:1});await delay(350)}
 const touches=(type,points)=>c('Input.dispatchTouchEvent',{type,touchPoints:points.map((p,i)=>({x:p[0],y:p[1],id:i+1}))})
 const tapAt=async(x,y)=>{await touches('touchStart',[[x,y]]);await delay(65);await touches('touchEnd',[]);await delay(250)}
 const rect=selector=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('missing '+${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,w:r.width,h:r.height,hit:e.contains(document.elementFromPoint(x,y))}})()`)
 const tap=async selector=>{const p=await rect(selector);if(!p.hit)throw Error('Blocked tap '+selector+' '+JSON.stringify(p));await tapAt(p.x,p.y)}
 const markers=()=>ev(`(()=>{const p=id=>{const pin=document.querySelector('[data-landmark-id='+id+'] .map-landmark-pin'),label=document.querySelector('[data-landmark-id='+id+'] .map-landmark-label');return{x:parseFloat(pin.style.left),y:parseFloat(pin.style.top),side:label?parseFloat(label.style.left)<parseFloat(pin.style.left)?'left':'right':null}};const a=p('station'),b=p('piazzale');return {a,b,d:Math.hypot(a.x-b.x,a.y-b.y),count:document.querySelectorAll('.map-landmark-label').length,duomo:p('duomo').side,giotto:p('giotto').side,home:!!document.querySelector('[data-home-overview]'),mode:document.querySelector('main.shell')?.className}})()`)
 const pinch=async(a,b,c1,c2,cancel=false)=>{await touches('touchStart',[a]);await touches('touchStart',[a,b]);for(let i=1;i<=6;i++){const q=i/6;await touches('touchMove',[[a[0]+(c1[0]-a[0])*q,a[1]+(c1[1]-a[1])*q],[b[0]+(c2[0]-b[0])*q,b[1]+(c2[1]-b[1])*q]]);await delay(35)}await touches(cancel?'touchCancel':'touchEnd',[]);await delay(350)}
 const drag=async(a,b)=>{await touches('touchStart',[a]);for(let i=1;i<=4;i++){await touches('touchMove',[[a[0]+(b[0]-a[0])*i/4,a[1]+(b[1]-a[1])*i/4]]);await delay(35)}await touches('touchEnd',[]);await delay(250)}
 const toggle=async()=>{await tap('.mobile-landmark-toggle');await tap('.mobile-map-names-toggle');await tap('.mobile-landmark-toggle')}
 const reset=async()=>tap('.zoom button:nth-child(3)')
 const pose=()=>ev("({x:+document.querySelector('.minimap-player').dataset.playerX,z:+document.querySelector('.minimap-player').dataset.playerZ})")
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable')
 await orient(390,844);await c('Page.navigate',{url:process.env.QA_URL??'http://127.0.0.1:5173/'})
 await wait("document.querySelectorAll('.map-landmark-label').length===20&&document.querySelector('[data-overview-renderer=canvas2d]')")
 assert(await ev("document.querySelectorAll('.map-landmark-pin').length===20"),'20 mobile pins missing')
 await shot('portrait-labels')
 if(await ev("Boolean(document.querySelector('.orientation-dismiss'))"))await tap('.orientation-dismiss')
 await orient(844,390);await wait("innerWidth===844")
 results.homeBefore=await markers();assert(results.homeBefore.count===20&&results.homeBefore.duomo==='left'&&results.homeBefore.giotto==='right','Default fixed names')
 // Non-axis-aligned pinch starts on/near map glyphs; its centroid also moves.
 await pinch([355,135],[465,225],[315,105],[520,260])
 results.homeIn=await markers();assert(results.homeIn.home&&results.homeIn.d>results.homeBefore.d*1.45,'Home pinch did not zoom or caused teleport')
 assert(results.homeIn.duomo==='left'&&results.homeIn.giotto==='right'&&results.homeIn.count===20,'Labels swapped/disappeared')
 await shot('home-pinched')
 await pinch([315,105],[520,260],[355,135],[465,225])
 results.homeOut=await markers();assert(results.homeOut.home&&results.homeOut.d<results.homeIn.d*.8,'Home pinch out failed')
 await drag([420,280],[450,290]);results.homePan=await markers();assert(results.homePan.home&&Math.abs(results.homePan.a.x-results.homeOut.a.x)>15,'Home one-finger pan failed')
 await pinch([355,135],[465,225],[335,125],[485,235],true);assert((await markers()).home,'Canceled pinch teleported')
 await reset();await toggle();await wait("document.querySelectorAll('.map-landmark-label').length===0")
 results.namesHidden=true;await shot('home-names-hidden')
 // Tap a real marker immediately after zoom/toggle; tap must still enter game.
 await tap('[data-landmark-id=accademia] .map-landmark-pin')
 await wait("!document.querySelector('[data-home-overview]')&&document.querySelector('.shell.walking')&&document.querySelector('.mobile-mini-toggle')",240)
 await tap('.mobile-mini-toggle');await wait("document.querySelector('.mini-map-svg')")
 const mini=await rect('.mini-map-svg'),pos=await pose(),box=()=>ev("document.querySelector('.mini-map-svg').getAttribute('viewBox').split(' ').map(Number)")
 const b0=await box()
 const a=[mini.x-mini.w*.18,mini.y-mini.h*.14],b=[mini.x+mini.w*.18,mini.y+mini.h*.14],a1=[mini.x-mini.w*.33,mini.y-mini.h*.28],b1=[mini.x+mini.w*.33,mini.y+mini.h*.28]
 await pinch(a,b,a1,b1);const b1v=await box(),pos1=await pose()
 assert(b1v[2]<b0[2]*.8&&Math.hypot(pos.x-pos1.x,pos.z-pos1.z)<.06,'Expanded minimap pinch zoom or no-teleport failed')
 await pinch(a1,b1,a,b);const b2=await box(),pos2=await pose()
 results.mini={before:b0,zoomed:b1v,after:b2,poseBefore:pos,poseAfter:pos2}
 assert(b2[2]>b1v[2]*1.2&&Math.hypot(pos.x-pos2.x,pos.z-pos2.z)<.06,'Minimap zoom out or tap suppression failed')
 await tap('.mobile-mini-toggle');await tap('.entrance-prompt');await wait("document.querySelector('.street-name')?.textContent.includes('室內')",120)
 await tap('.mobile-mini-toggle');await wait("document.querySelector('.mini-map-svg.pinch-map-svg')")
 const im=await rect('.mini-map-svg'),ip=await pose(),i0=await box(),ia=[im.x-im.w*.16,im.y-im.h*.14],ib=[im.x+im.w*.16,im.y+im.h*.14],ia1=[im.x-im.w*.32,im.y-im.h*.28],ib1=[im.x+im.w*.32,im.y+im.h*.28]
 await pinch(ia,ib,ia1,ib1);const iz=await box(),ip2=await pose();assert(iz[2]<i0[2]*.75&&Math.hypot(ip.x-ip2.x,ip.z-ip2.z)<.06,'Indoor minimap pinch failed')
 await pinch(ia1,ib1,ia,ib);const i2=await box(),ip3=await pose();assert(i2[2]>iz[2]*1.2&&Math.hypot(ip.x-ip3.x,ip.z-ip3.z)<.06,'Indoor minimap pinch out failed')
 results.indoorMini={before:i0,zoomed:iz,after:i2,poseBefore:ip,poseAfter:ip3}
 await tap('.mobile-mini-toggle');await tap('.mobile-panel-toggle');await tap('.modes button:nth-child(1)');await wait("document.querySelector('.shell.overview')&&document.querySelectorAll('.map-landmark-pin').length===20")
 assert(await ev("document.querySelectorAll('.map-landmark-label').length===0"),'Preference lost on full map return')
 results.preferencePersisted=true;await toggle();await wait("document.querySelectorAll('.map-landmark-label').length===20")
 results.fullBefore=await markers();await pinch([355,135],[465,225],[315,105],[520,260])
 results.fullIn=await markers();assert(results.fullIn.mode.includes('overview')&&results.fullIn.d>results.fullBefore.d*1.45,'Full world pinch zoom failed')
 assert(results.fullIn.duomo==='left'&&results.fullIn.giotto==='right'&&results.fullIn.count===20,'Full map labels swapped')
 await shot('full-map-pinched')
 await pinch([315,105],[520,260],[355,135],[465,225]);results.fullOut=await markers();assert(results.fullOut.mode.includes('overview')&&results.fullOut.d<results.fullIn.d*.8,'Full map pinch out failed')
 await drag([420,280],[450,290]);results.fullPan=await markers();assert(Math.abs(results.fullPan.a.x-results.fullOut.a.x)>15,'Full map one-finger pan failed')
 await reset();await toggle();await wait("document.querySelectorAll('.map-landmark-label').length===0")
 await orient(390,844);assert(await ev("document.querySelectorAll('.map-landmark-label').length===0"),'Portrait preference lost')
 await orient(1440,900,false);await wait("!document.querySelector('.shell.mobile-ui')&&document.querySelectorAll('.map-landmark-label').length===20")
 results.desktop=await markers();assert(results.desktop.count===20,'Desktop labels hidden by mobile preference')
 await ev("document.querySelector('.zoom button').click()");await delay(300);results.desktopZoom=await markers()
 assert(results.desktopZoom.d>results.desktop.d*1.15,'Desktop zoom button failed')
 assert(!errors.length&&!bad.length,'Browser errors')
 await c('Browser.close');console.log('MAP PINCH QA PASS',JSON.stringify(results,null,2))
}finally{await writeFile('assets/qa-map-pinch.json',JSON.stringify({results,errors,bad},null,2));ws?.close();chrome.kill()}
