import{spawn}from'node:child_process';import{writeFile}from'node:fs/promises';import{join}from'node:path'
const root='C:/PunPun/history-walk',phase=process.argv[2]??'after',port=19410,delay=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'pitti-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[];try{
 let tab;for(let i=0;i<65;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(300)}
 if(!tab)throw Error('No browser')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async q=>{for(let j=0;j<90;j++){try{if(await ev(q))return}catch{}await delay(650)}throw Error('timeout '+q)}
 const shot=async name=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(join(root,'assets','qa-pitti-'+phase+'-'+name+'.png'),Buffer.from(r.data,'base64'))}
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/tools/grazie-bridge-preview.html'});await wait('window.qaReady===true')
 const sites=[['matched',-445.5678210197948,494.6927168695256,-96.0678*Math.PI/180,-8.5638*Math.PI/180],['palace',-426.237,520.331,-2.563,-.03],['south-wing',-493,537,-1.62,-.05]]
 const results=[];for(const [name,x,z,yaw,pitch] of sites){
  const moved=await ev('window.qaGame.teleport('+x+','+z+','+JSON.stringify({yaw,pitch,zoom:1})+')')
  await delay(4500);let pose=await ev('window.qaPose()');await shot(name);results.push({name,moved,pose});console.log(name,JSON.stringify({moved,pose}))}
 if(phase==='after'){
  let motion=await ev(`(async()=>{let g=window.qaGame,start=[-445.567821,494.692717],target=[-426.237,520.331];let t=await import('/src/game/Terrain.ts');let heights=[];for(let i=0;i<=10;i++){let f=i/10,x=start[0]+(target[0]-start[0])*f,z=start[1]+(target[1]-start[1])*f;heights.push([x,z,t.groundHeight(x,z),g.canWalkAt(x,z)]);}return heights})()`);console.log('terrain path',JSON.stringify(motion));results.push({motion});if(motion.some(p=>!p[3]))throw Error('plaza walkway unexpectedly blocked')
  let route=await ev(`(async()=>{let g=window.qaGame;g.teleport(-445.567821,494.692717,{yaw:-2.56,pitch:0,zoom:1});let started=g.setAutoRoute([{x:-426.237,z:520.331},{x:-416.385,z:535.4}],()=>{});return {started}})()`);await delay(5000);let routePose=await ev('window.qaPose()');await ev('window.qaGame.cancelAutoRoute()');results.push({route,routePose});console.log('route',JSON.stringify({route,routePose}));if(!route.started)throw Error('route failed to start')
  await ev(`(()=>{let g=window.qaGame;g.setMode('fly');g.flight.camera.position.set(-545,73,457);g.flight.camera.lookAt(-424,6,533);g.refreshTiles(true)})()`);await delay(5000);await shot('overview')
  // Do not claim audible output: browser QA verifies actual metadata, playback state and progress.
  await c('Page.navigate',{url:'http://127.0.0.1:5173/'});await wait("!!document.querySelector('.music-toggle')&&document.querySelector('[data-game-music]').readyState>=1")
  const actualClick=async sel=>{let p=await ev(`(()=>{let a=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:a.x+a.width/2,y:a.y+a.height/2}})()`);await c('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await c('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1})}
  const media=()=>ev(`(()=>{let a=document.querySelector('[data-game-music]');return {paused:a.paused,time:a.currentTime,volume:a.volume,duration:a.duration,readyState:a.readyState,error:a.error?.message,src:a.currentSrc}})()`)
  let initial=await media();await actualClick('.music-toggle');await delay(6500);let playing=await media();await actualClick('.music-toggle');await delay(500);let paused=await media();await ev("document.querySelector('.music-expand').click()");await ev("document.querySelectorAll('.music-actions button')[1].click()");await delay(1500);let next=await media();await shot('music')
  results.push({music:{initial,playing,paused,next}});console.log('music',JSON.stringify({initial,playing,paused,next}));if(!initial.paused||playing.paused||!paused.paused||next.duration<132)throw Error('music state or second metadata failed')
 }
 await writeFile(join(root,'assets','qa-pitti-'+phase+'.json'),JSON.stringify({results,errors},null,2));if(errors.length)throw Error(errors.join(';'))
 try{await c('Browser.close')}catch{}
}finally{ws?.close();chrome.kill()}