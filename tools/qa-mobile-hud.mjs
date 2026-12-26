import {spawn} from 'node:child_process'
import {writeFile,mkdir} from 'node:fs/promises'
await mkdir('assets',{recursive:true})
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19428
const chrome=spawn(process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/mobile-hud-'+Date.now(),'--window-size=1440,980','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],bad=[],results={}
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');if(tab)break}catch{}await delay(200)}
 if(!tab)throw Error('Chrome QA not ready')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)bad.push([m.params.response.status,m.params.response.url])}
 const c=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=160)=>{for(let i=0;i<n;i++){try{if(await ev('Boolean('+q+')'))return}catch{}await delay(250)}throw Error('Timeout '+q)}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-mobile-'+name+'.png',Buffer.from(r.data,'base64'))}
 const orient=async(w,h,mobile=true)=>{await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile,screenOrientation:{type:w>h?'landscapePrimary':'portraitPrimary',angle:w>h?90:0}});await c('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?5:1});await delay(550)}
 const tapAt=async(x,y)=>{await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await delay(70);await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await delay(230)}
 const tap=async selector=>{const p=await ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing '+${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return{x,y,w:r.width,h:r.height,hit:!!(t&&e.contains(t)),actual:t?.className}})()`);if(!p.hit||p.w<1||p.h<1)throw Error('Tap blocked '+selector+' '+JSON.stringify(p));await tapAt(p.x,p.y);return p}
 const key=async(key,code=key,ms=50)=>{await c('Input.dispatchKeyEvent',{type:'keyDown',key,code});await delay(ms);await c('Input.dispatchKeyEvent',{type:'keyUp',key,code});await delay(120)}
 const layout=()=>ev(`(()=>{const w=innerWidth,h=innerHeight,s=document.querySelector('main.shell:not(.runtime-staging main)')??document.querySelector('main.shell'),visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none',rect=e=>e.getBoundingClientRect().toJSON();const items=[...s.querySelectorAll('.brand,.panel,.mobile-help,.compact-minimap,.tour-overlay,.touchpad,.avatar-actions,.perspective-toggle,.reset,.entrance-prompt,.free-story-prompt,.historic-talk-prompt,.flight-actions,footer')].filter(visible).map(e=>({cls:e.className,r:rect(e)}));const area=items.reduce((sum,q)=>sum+Math.max(0,Math.min(w,q.r.right)-Math.max(0,q.r.left))*Math.max(0,Math.min(h,q.r.bottom)-Math.max(0,q.r.top)),0);return{w,h,scrollWidth:document.documentElement.scrollWidth,compact:s.classList.contains('mobile-ui'),clear:1-area/(w*h),items,drawer:s.querySelector('.mobile-panel-toggle')?.getAttribute('aria-expanded'),map:s.querySelector('.mobile-mini-toggle')?.getAttribute('aria-expanded'),tour:s.querySelector('.mobile-tour-toggle')?.getAttribute('aria-expanded')}})()`)
 const assert=(v,m)=>{if(!v)throw Error(m)}
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable')
 await c('Page.addScriptToEvaluateOnNewDocument',{source:"window.__qaContexts=[];const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){window.__qaContexts.push(type);return real.call(this,type,...args)};"})
 await orient(390,844);await c('Page.navigate',{url:process.env.QA_URL??'http://127.0.0.1:5173/'})
 await wait("document.querySelectorAll('.map-landmark-pin').length===20&&document.querySelector('.mobile-panel-toggle')&&document.querySelector('[data-overview-renderer=canvas2d]')")
 results.portraitHome=await layout();assert(results.portraitHome.drawer==='false'&&results.portraitHome.scrollWidth===390,'Portrait drawer default/overflow')
 await shot('portrait-home')
 results.initialContexts=await ev('window.__qaContexts');assert(!results.initialContexts.some(x=>x.includes('webgl')),'Mobile Home unexpectedly created WebGL')
 assert(await ev("Boolean(document.querySelector('.mobile-orientation'))"),'No handheld orientation hint')
 await tap('.mobile-orientation button:not(.orientation-dismiss)');await delay(500)
 results.orientation=await ev("({text:document.querySelector('.mobile-orientation')?.innerText||'',fullscreen:!!document.fullscreenElement})")
 if(await ev("Boolean(document.fullscreenElement)")){const exit=await ev("[...document.querySelectorAll('.mobile-orientation button')].some(b=>b.textContent.includes('退出全螢幕'))");if(exit)await tap('.mobile-orientation button:last-child');else await ev("document.exitFullscreen().catch(()=>{})")}
 if(await ev("Boolean(document.querySelector('.orientation-dismiss'))"))await tap('.orientation-dismiss')
 await tap('.city-history-handle');await wait("document.querySelector('.mobile-reading-modal')?.open");results.portraitHistory=await ev("document.querySelector('.mobile-reading-modal').getBoundingClientRect().toJSON()");assert(results.portraitHistory.width===390&&results.portraitHistory.height===844,'History not fullscreen portrait');await shot('portrait-history');await tap('.mobile-reading-header button');await wait("!document.querySelector('.mobile-reading-modal')")
 await tap('.mobile-panel-toggle');await wait("document.querySelector('.mobile-panel-toggle').getAttribute('aria-expanded')==='true'")
 results.portraitDrawer=await layout();await shot('portrait-drawer')
 await tap('.modes button:nth-child(4)');await wait("document.querySelector('.tour-modal')?.open")
 assert(await ev("document.querySelector('.mobile-panel-toggle').getAttribute('aria-expanded')==='false'"),'Drawer stayed open behind modal')
 await shot('portrait-modal');await tap('.tour-modal-close')
 await orient(844,390);await wait("innerWidth===844")
 results.landscapeHome=await layout();assert(results.landscapeHome.scrollWidth===844,'Landscape overflow')
 await shot('landscape-home')
 await tap('.city-history-handle');await wait("document.querySelector('.mobile-reading-modal')?.open");results.landscapeHistory=await ev("document.querySelector('.mobile-reading-modal').getBoundingClientRect().toJSON()");assert(results.landscapeHistory.width===844&&results.landscapeHistory.height===390,'History not fullscreen landscape');await shot('landscape-history');await tap('.mobile-reading-header button');await wait("!document.querySelector('.mobile-reading-modal')")
 await tap('.mobile-landmark-toggle');await tap('[data-visit-id=accademia]');results.snapshot=await ev("Boolean(document.querySelector('.home-map-frozen'))&&!document.querySelector('[data-overview-renderer=canvas2d]')")
 await wait("!document.querySelector('[data-home-overview]')&&document.querySelector('.shell.walking')&&document.querySelector('.mobile-mini-toggle')",240)
 await delay(600);results.landscapeWalk=await layout();results.landscapeWalk.closedMiniSvg=await ev("Boolean(document.querySelector('.mini-map-svg'))");assert(!results.landscapeWalk.closedMiniSvg,'Collapsed minimap allocated SVG');assert(results.landscapeWalk.drawer==='false'&&results.landscapeWalk.map==='false'&&results.landscapeWalk.clear>.70,'Landscape default HUD too crowded')
 await shot('landscape-walk')
 results.worldResources=await ev("({...document.querySelector('.world-canvas')?.dataset})")
 await tap('.mobile-help-toggle');await wait("!document.querySelector('.mobile-help-body').hidden");await tap('.mobile-help-body button')
 await tap('.entrance-prompt');await wait("document.querySelector('.entrance-prompt')?.innerText.includes('離開室內')||document.querySelector('.street-name')?.textContent.includes('室內')",180)
 await tap('.mobile-mini-toggle');await wait("document.querySelector('.mini-map-svg')&&document.querySelector('.mobile-mini-toggle').getAttribute('aria-expanded')==='true'")
 const loc=await ev("(()=>{let s=document.querySelector('.mini-map-svg'),p=new DOMPoint(4.7,-43.9).matrixTransform(s.getScreenCTM());return{x:p.x,y:p.y,hit:s.contains(document.elementFromPoint(p.x,p.y))}})()");assert(loc.hit,'Indoor minimap point not tappable')
 await tapAt(loc.x,loc.y);await tap('.mobile-mini-toggle');await wait("document.querySelector('.historic-talk-prompt')",100)
 results.npcPrompt=await tap('.historic-talk-prompt');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 await shot('landscape-npc')
 await tap('.historic-continue');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='choices'")
 results.npcChoice=await tap('.historic-choices button');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 await orient(390,844);await shot('portrait-npc');assert((await layout()).scrollWidth===390,'NPC portrait overflow')
 await tap('.historic-end');await wait("!document.querySelector('.historic-dialogue')")
 if(await ev("Boolean(document.querySelector('.free-story-prompt'))")){await tap('.free-story-prompt');await wait("document.querySelector('.mobile-reading-modal')?.open");await shot('portrait-free-story');await tap('.mobile-reading-header button');results.historyTouch=true}
 await orient(896,414);await tap('.mobile-panel-toggle');await tap('.modes button:nth-child(1)');await wait("document.querySelector('.shell.overview')&&document.querySelectorAll('.map-landmark-pin').length===20")
 results.returnMap=await layout();assert(results.returnMap.drawer==='false','Return map drawer open')
 await tap('.mobile-panel-toggle');await tap('.modes button:nth-child(4)');await wait("document.querySelector('.tour-modal')?.open")
 await tap('.tour-route-option');await wait("document.querySelector('.shell.walking')&&document.querySelector('.mobile-tour-toggle')")
 results.landscapeTour=await layout();assert(results.landscapeTour.tour==='false'&&results.landscapeTour.clear>.70,'Tour landscape HUD too crowded')
 await shot('landscape-tour')
 await tap('.mobile-tour-reading');await wait("document.querySelector('.mobile-reading-modal')?.open");results.guideReading=await ev("document.querySelector('.mobile-reading-modal').getBoundingClientRect().toJSON()");assert(results.guideReading.width===896&&results.guideReading.height===414,'Guide story not fullscreen');await shot('landscape-guide-reading');await tap('.mobile-reading-header button');await wait("!document.querySelector('.mobile-reading-modal')")
 await tap('.mobile-tour-toggle');await wait("document.querySelector('.mobile-tour-toggle').getAttribute('aria-expanded')==='true'");await shot('landscape-tour-open')
 await tap('.tour-primary');await delay(400);await tap('.mobile-tour-toggle');await wait("document.querySelector('.mobile-tour-toggle').getAttribute('aria-expanded')==='false'")
 results.guideMarker=await ev("Boolean([...document.querySelectorAll('.world-guide-marker')].find(x=>!x.hidden))")
 await shot('landscape-tour-guiding')
 await orient(1440,900,false);await wait("!document.querySelector('.shell.mobile-ui')")
 results.desktop=await layout();assert(results.desktop.compact===false,'Desktop stayed compact')
 await ev("document.querySelector('.modes button:nth-child(2)').click()");await wait("document.querySelector('.shell.walking')")
 const before=await ev("({x:+document.querySelector('.minimap-player').dataset.playerX,z:+document.querySelector('.minimap-player').dataset.playerZ})")
 await key('w','KeyW',550)
 const after=await ev("({x:+document.querySelector('.minimap-player').dataset.playerX,z:+document.querySelector('.minimap-player').dataset.playerZ})")
 results.desktopMove=Math.hypot(after.x-before.x,after.z-before.z);assert(results.desktopMove>.03,'Desktop W movement not working')
 assert(!errors.length&&!bad.length,'Runtime or HTTP errors')
 await c('Browser.close');console.log('MOBILE QA PASS',JSON.stringify(results,null,2))
}finally{await writeFile('assets/qa-mobile-hud.json',JSON.stringify({results,errors,bad},null,2));ws?.close();chrome.kill()}
