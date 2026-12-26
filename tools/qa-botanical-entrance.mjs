import {spawn} from 'node:child_process';import {writeFile} from 'node:fs/promises';import {join} from 'node:path';import data from '../src/content/florence-botanical-entrance.json' with {type:'json'}
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9493,p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'botanical-entry-qa-'+Date.now()),'--window-size=1360,850','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws
try{
 let page;for(let i=0;i<90;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(200)}
 if(!page)throw Error('No QA browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej})
 let seq=0,pending=new Map(),errors=[]
 ws.onmessage=e=>{let r=JSON.parse(e.data);if(r.id){let cb=pending.get(r.id);pending.delete(r.id);cb?.(r)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text)}
 const rpc=(method,params={})=>new Promise((res,rej)=>{const id=++seq;pending.set(id,r=>r.error?rej(Error(JSON.stringify(r.error))):res(r.result));ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(expr,timeout=100000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expr))return;await delay(300)}throw Error('timeout '+expr)}
 const shot=async name=>writeFile('assets/qa-botanical-entrance-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:'http://127.0.0.1:5173/'})
 await wait("Array.from(document.querySelectorAll('.map-landmark-pin')).some(b=>b.title.includes('Giardino dei Semplici'))")
 await ev(`(()=>{let el=document.querySelector('#root').firstElementChild;let k=Object.keys(el).find(x=>x.startsWith('__reactFiber'));let f=el[k];while(f&&f.type?.name!=='App')f=f.return;let h=f.memoizedState;while(h){let v=h.memoizedState;if(v?.current?.enterInterior){window.qaWorld=v.current;break}h=h.next}if(!window.qaWorld)throw Error('World not found')})()`)
 await ev("Array.from(document.querySelectorAll('.map-landmark-pin')).find(b=>b.title.includes('Giardino dei Semplici')).click()")
 await delay(1500)
 const pose=await ev("({body:qaWorld.body.translation(),yaw:qaWorld.yaw,mode:qaWorld.mode})");console.log('actual marker',pose)
 if(Math.hypot(pose.body.x-data.visit[0],pose.body.z-data.visit[1])>.3||Math.abs(pose.yaw-data.yaw)>.04)throw Error('incorrect entrance visit')
 await shot('street')
 await ev(`(async()=>{const {isWalkable}=await import('/src/game/World.ts');const w=qaWorld;window.walkable=isWalkable;window.qaMove=(X,Z)=>{let n=0,stuck=0,last=Infinity;w.moveSpeed='normal';w.keys.clear();w.keys.add('forward');while(n++<3000){const p=w.body.translation(),dx=X-p.x,dz=Z-p.z,d=Math.hypot(dx,dz);if(d<.075)break;stuck=Math.abs(last-d)<.002?stuck+1:0;if(stuck>55)break;last=d;w.yaw=Math.atan2(-dx,-dz);w.move()}w.keys.clear();w.publishPose(true);w.updateCamera();const p=w.body.translation();return {n,pos:p,distance:Math.hypot(X-p.x,Z-p.z)}};window.qaDraw=()=>{w.updateCamera();w.renderer.render(w.scene,w.walkCamera)}})()`)
 const accessible=await ev(`(${JSON.stringify(data.route)}).map(([x,z])=>[x,z,walkable(x,z)])`);console.log('all mapped route positions',accessible);if(accessible.some(p=>!p[2]))throw Error('route waypoint blocked')
 let route=data.route.slice(1,9),results=[]
 await ev('qaWorld.active=false')
 for(let i=0;i<route.length;i++){
  let [x,z]=route[i],r=await ev(`qaMove(${x},${z})`);results.push(r);console.log('walk in',i,r)
  if(r.distance>.25)throw Error('physical walk blocked '+i)
  if(i===1||i===route.length-1){await ev('qaDraw()');await delay(250);await shot(i===1?'passage':'garden')}
 }
 // Walk the same real documented passage in reverse—no teleport.
 for(let i=route.length-2;i>=0;i--){let [x,z]=route[i],r=await ev(`qaMove(${x},${z})`);if(r.distance>.25)throw Error('physical exit blocked '+i);console.log('walk out',i,r.distance)}
 const exit=await ev(`qaMove(${data.visit[0]},${data.visit[1]})`);console.log('exit street',exit,'errors',errors);if(exit.distance>.25||errors.length)throw Error('exit/errors')
 await ev('qaDraw();qaWorld.active=true');await shot('exit')
 console.log('BOTANICAL_ENTRY_PASS')
}finally{try{if(ws?.readyState===1)ws.send(JSON.stringify({id:999999,method:'Browser.close'}));await delay(350);ws?.close()}catch{}p.kill()}
