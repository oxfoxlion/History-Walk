import {spawn} from 'node:child_process';import {writeFile} from 'node:fs/promises';import {join} from 'node:path';import layout from '../src/content/florence-festive-layout.json' with {type:'json'}
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9496,chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'festive-snow-qa-'+Date.now()),'--window-size=1280,850','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(250)}if(!tab)throw Error('No browser')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,t=100000)=>{const end=Date.now()+t;while(Date.now()<end){try{if(await ev(q))return}catch{}await delay(300)}throw Error('timeout '+q)}
 const shot=async n=>{await delay(350);let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-festive-snow-'+n+'.png',Buffer.from(r.data,'base64'))}
 const getWorld=async()=>ev(`(()=>{let el=document.querySelector('.viewport')??document.querySelector('[data-home-overview]')??document.querySelector('#root').firstElementChild;let k=Object.keys(el).find(x=>x.startsWith('__reactFiber'));let f=el[k];while(f&&f.type?.name!=='App')f=f.return;if(!f)throw Error('App not found');let h=f.memoizedState;while(h){let v=h.memoizedState;if(v?.current?.enterInterior){window.qaWorld=v.current;break}h=h.next}if(!window.qaWorld)throw Error('World not found')})()`)
 const choose=async(kind,night=false)=>{await ev("document.querySelector('.weather-trigger').click()");await wait("Boolean(document.querySelector('.weather-options'))");await ev(`document.querySelector('.weather-options button:nth-child(${kind})').click()`);if(night)await ev("document.querySelector('.weather-presets button:nth-child(4)').click()");await ev("document.querySelector('.weather-heading button').click()");await delay(250)}
 const state=()=>ev(`(async()=>{const w=qaWorld,g=w.scene.getObjectByName('Snow-only Christmas decorations'),{isWalkable}=await import('/src/game/World.ts');return {visible:g.visible,geometry:g.userData.geometry??null,colliders:w.festiveColliders.length,trees:${JSON.stringify(layout.trees)}.map(t=>[t.id,isWalkable(t.x,t.z),g.getObjectByName('Christmas tree · '+t.id)?.visible??null]),pos:w.body.translation(),mobile:w.mobileResources,render:{...w.renderer.info.render}}})()`)
 await c('Page.enable');await c('Runtime.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/'})
 await wait("[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes('Palazzo Vecchio'))")
 await ev("[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes('Palazzo Vecchio')).click()")
 await wait("Boolean(document.querySelector('.shell.walking')&&!document.querySelector('[data-home-overview]')&&document.querySelector('.world-canvas'))");await getWorld();await delay(1000)
 // The Signoria landmark points to the palace entry; face the off-route
 // representative tree from the public square instead of moving the landmark.
 let view=await ev("qaWorld.teleport(42,41,{yaw:0,pitch:.05,zoom:1})");if(!view)throw Error('No plaza viewpoint')
 results.clear=await state();if(results.clear.visible||results.clear.colliders)throw Error('decor visible in clear')
 await shot('clear-signoria')
 await choose(5);await delay(850);results.snow=await state();console.log('snow',results.snow)
 if(!results.snow.visible||results.snow.colliders!==5||results.snow.geometry.pointLights!==0||results.snow.geometry.textures!==0||results.snow.geometry.meshes>24||results.snow.geometry.triangles>30000)throw Error('decor activation/resource geometry failed')
 if(results.snow.trees.some(t=>t[1]||!t[2]))throw Error('tree collision or visibility mismatch')
 await shot('signoria-day')
 await choose(5,true);await shot('signoria-night')
 // Controlled actual Rapier walking toward the seasonal tree.
 const stopped=await ev(`(()=>{const w=qaWorld;w.teleport(42,28,{yaw:0,pitch:0,zoom:1});w.active=false;w.moveSpeed='normal';w.keys.add('forward');for(let j=0;j<180;j++)w.move();w.keys.clear();w.active=true;return w.body.translation()})()`)
 results.stopped=stopped;if(Math.hypot(stopped.x-42,stopped.z-21)<1.7||stopped.z>=27)throw Error('tree physical collision failed')
 console.log('physical tree collider',stopped)
 await ev("qaWorld.teleport(-28,-307.8,{yaw:0,pitch:.25,zoom:.75})");await delay(550);await shot('duomo-night')
 await ev("qaWorld.teleport(-54,-159.8,{yaw:-Math.PI/2,pitch:.25,zoom:.82})");await delay(500);await shot('street-lights')
 await choose(1)
 results.clearAfter=await state();console.log('clear after',results.clearAfter)
 if(results.clearAfter.visible||results.clearAfter.colliders!==0||!results.clearAfter.trees.find(t=>t[0]==='signoria')[1])throw Error('clear did not restore path')
 const onSite=await ev("qaWorld.teleport(42,21,{yaw:0,pitch:0,zoom:1})");if(!onSite||Math.hypot(onSite.x-42,onSite.z-21)>.1)throw Error('clear route not restored')
 await choose(5);results.occupied=await state()
 if(results.occupied.colliders!==4||results.occupied.trees.find(t=>t[0]==='signoria')[2]!==false||Math.hypot(results.occupied.pos.x-42,results.occupied.pos.z-21)>.1)throw Error('occupied site suppression failed')
 await choose(1)
 // Shared one-browser verification of river lamps (daylight).
 await ev("document.querySelector('.weather-trigger').click()");await wait("Boolean(document.querySelector('.weather-presets'))");await ev("document.querySelector('.weather-presets button:nth-child(2)').click()");await ev("document.querySelector('.weather-heading button').click()")
 const lamps=await ev(`(()=>{const g=qaWorld.weather.lanterns,s=qaWorld.weather.sites,m=g.children[0].instanceMatrix.array;return {count:s.length,cap:s.filter(a=>a.mount==='parapet').length,ground:s.filter(a=>a.mount==='ground').length,baseMatrixMaxError:Math.max(...s.map((a,i)=>Math.hypot(m[i*16+12]-a.x,m[i*16+13]-(a.baseY+.03),m[i*16+14]-a.z)))}})()`)
 results.lamps=lamps;console.log('river lamps',lamps);if(lamps.count!==82||lamps.cap!==42||lamps.ground!==40||lamps.baseMatrixMaxError>.0002)throw Error('river lamp mounting mismatch')
 for(const [name,x,z,yaw] of [['cap',-352.8078,86.046,2.68714],['ground',-11.47933,260.37225,2.69491]]){
  await ev(`qaWorld.teleport(${x},${z},{yaw:${yaw},pitch:.13,zoom:1})`);await delay(600)
  await writeFile('assets/qa-river-lamp-'+name+'-after.png',Buffer.from((await c('Page.captureScreenshot',{format:'png',fromSurface:true})).data,'base64'))
 }
 // Mobile resource profile in the same browser, fresh page and real UI.
 await c('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:2,mobile:true,screenWidth:430,screenHeight:932})
 await c('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 await c('Page.reload',{ignoreCache:true});await wait("Boolean(document.querySelector('[data-home-overview]')&&document.querySelector('.modes button:nth-child(2)'))");
 await ev("document.querySelector('.modes button:nth-child(2)').click()");
 await wait("Boolean(document.querySelector('.shell.walking')&&!document.querySelector('[data-home-overview]')&&document.querySelector('.world-canvas'))");await getWorld()
 await ev("qaWorld.teleport(42,41,{yaw:0,pitch:.05,zoom:.9})")
 await choose(5,true);await delay(600);results.mobile=await state();console.log('mobile',results.mobile)
 if(!results.mobile.mobile||!results.mobile.visible||results.mobile.geometry.meshes>24||results.mobile.geometry.bytes>5_000_000)throw Error('mobile decoration budget/profile failed')
 await shot('mobile-night')
 await choose(1);results.mobileClear=await state();if(results.mobileClear.visible||results.mobileClear.colliders)throw Error('mobile clear toggle')
 if(errors.length)throw Error(errors.join(';'));console.log('FESTIVE_SNOW_QA_PASS');await c('Browser.close')
}finally{await writeFile('assets/qa-festive-snow.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
