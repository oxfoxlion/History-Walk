import {spawn} from 'node:child_process'
import {writeFile,readFile,copyFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9266
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'walk-camera-'+Date.now()),'--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(150)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/qa-walk-camera-'+name+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=90)=>{for(let i=0;i<n;i++){try{if(await j(expr))return true}catch{}await delay(350)}return false}
 const verify=(v,s)=>{if(!v)throw Error(s)}

 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 verify(await wait("document.querySelectorAll('.map-landmark-pin').length>5",180),'map ready')
 await j("document.querySelector('main[data-home-overview] .modes button:nth-child(2),.modes button:nth-child(2)').click()")
 verify(await wait("!!document.querySelector('.shell.walking')&&!document.querySelector('main[data-home-overview]')",220),'game ready')
 await j("(()=>{let el=document.querySelector('.shell.walking'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaW=v;return true}q=q.next}return false})()")
 verify(await wait("qaW.assets.has('florence-duomo-exterior.glb')",120),'assets ready')
 await j(`(()=>{const w=qaW;window.qaCamera=(yaw,pitch,third)=>{w.thirdPerson=third;w.yaw=yaw;w.pitch=pitch;w.updateCamera();w.renderer.render(w.insideScene??w.scene,w.walkCamera);const cam=w.walkCamera,pos=cam.position,p=w.body.translation(),hit=w.insideScene?null:w.world.projectPoint(pos,false,undefined,undefined,w.collider),dist=hit?Math.hypot(pos.x-hit.point.x,pos.y-hit.point.y,pos.z-hit.point.z):null;const t=Math.tan(cam.fov*Math.PI/360)/cam.zoom;return {near:cam.near,aspect:cam.aspect,cornerRadius:cam.near*Math.hypot(1,t,t*cam.aspect),far:cam.far,clearance:dist,body:{x:p.x,z:p.z},position:pos.toArray(),avatar:w.avatar.visible,inside:w.getInterior()?.id}};window.qaOldNear=(n)=>{w.walkCamera.near=n;w.walkCamera.updateProjectionMatrix();w.renderer.render(w.insideScene??w.scene,w.walkCamera)};window.qaForward=(n)=>{w.keys.clear();w.keys.add('forward');for(let i=0;i<n;i++)w.move();w.keys.clear()}})()`)
 results.start=await j("qaW.teleport(90,14,{yaw:0,pitch:0,zoom:1})")
 await delay(600)
 results.open=await j("qaCamera(0,0,false)")
 verify(results.open.near===.35,'open street keeps historical near')
 await j("qaW.active=false;qaForward(145)")
 results.adjacent=await j("qaCamera(0,0,false)")
 verify(results.adjacent.clearance<.36&&results.adjacent.clearance>.20,'actual controller reached close wall '+JSON.stringify(results.adjacent))
 verify(results.adjacent.near<.35&&results.adjacent.cornerRadius<results.adjacent.clearance,'adaptive near before physical wall')
 await snap('wall-first-after')
 await j("qaOldNear(.35)");await snap('wall-first-before')
 results.oblique=await j("qaCamera(.70,0,false)");await snap('wall-oblique-after')
 await j("qaOldNear(.35)");await snap('wall-oblique-before')
 results.third=await j("qaCamera(Math.PI/2,0,true)");await snap('wall-third-after')
 verify(results.third.clearance===null||results.third.cornerRadius<results.third.clearance,'third-person lens volume clear')
 results.thirdFallback=await j("qaCamera(Math.PI,0,true)")
 verify(!results.thirdFallback.avatar,'boom toward wall falls back rather than penetrating')
 // Same running scene, real resize to narrow portrait orientation.
 await c('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 await delay(650);results.portrait=await j("qaCamera(0,0,false)");await snap('wall-portrait-after')
 verify(results.portrait.aspect<1&&results.portrait.cornerRadius<results.portrait.clearance&&results.portrait.near<.35,'portrait clearance')
 await c('Emulation.clearDeviceMetricsOverride');await delay(350)
 // Actual church interior using real entrance UI, then walk from spawn toward west wall.
 await j("qaW.active=true;qaW.thirdPerson=false;qaW.teleport(15,-342.5,{yaw:-Math.PI/2,pitch:0,zoom:1})")
 verify(await wait("!!document.querySelector('.entrance-prompt')",100),'Duomo prompt')
 await j("document.querySelector('.entrance-prompt').click()")
 verify(await wait("qaW.getInterior()?.id==='duomo'&&!!qaW.insideAsset",150),'cathedral opens')
 await j("qaW.active=false;qaCamera(Math.PI/2,0,false);qaForward(130)")
 results.indoor=await j("qaCamera(Math.PI/2,0,false)");await snap('wall-indoor-after')
 verify(results.indoor.near<.35&&results.indoor.inside==='duomo','indoor near adapted')
 await j("qaOldNear(.35)");await snap('wall-indoor-before')
 // Real exit follows reset to spawn and the normal entrance-prompt.
 await j("qaW.active=true;qaW.reset()")
 verify(await wait("!!document.querySelector('.entrance-prompt')",90),'exit prompt')
 await j("document.querySelector('.entrance-prompt').click()")
 verify(await wait("!qaW.insideScene"),'exit')
 await j("qaW.teleport(90,14,{yaw:0,pitch:0,zoom:1})")
 results.returned=await j("qaCamera(0,0,false)")
 verify(results.returned.near===.35&&results.returned.far===900,'open street precision restored')
 verify(!errors.length,'runtime errors')
 console.log(JSON.stringify({results,errors}));await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-walk-camera-wall.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
