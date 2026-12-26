import {spawn} from 'node:child_process';import {writeFile} from 'node:fs/promises';import {join} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-port=9471','--user-data-dir='+join(process.env.TEMP,'giotto-ui-qa-'+Date.now()),'--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9471/json',{signal:AbortSignal.timeout(1200)})).json();if(pages.length)break}catch{}await delay(200)}
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
 let seq=0,pending=new Map(),errors=[];
 ws.onmessage=e=>{let r=JSON.parse(e.data);if(r.id){let cb=pending.get(r.id);pending.delete(r.id);cb?.(r)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text)};
 const rpc=(method,params={})=>new Promise((res,rej)=>{const id=++seq;pending.set(id,r=>r.error?rej(Error(JSON.stringify(r.error))):res(r.result));ws.send(JSON.stringify({id,method,params}))});
 const ev=async expr=>{let r=await rpc('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const wait=async(expr,timeout=120000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expr))return;await delay(500)}throw Error('timeout '+expr)};
 const shot=async name=>writeFile('assets/qa-giotto-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:'http://127.0.0.1:5173/'})
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('自由漫遊')&&!b.disabled)")
 // Access the actual React-owned WalkWorld to accelerate the QA clock, never teleport in tower.
 await ev(`(()=>{let el=document.querySelector('#root').firstElementChild;let k=Object.keys(el).find(x=>x.startsWith('__reactFiber'));let f=el[k];while(f&&f.type?.name!=='App')f=f.return;if(!f)throw Error('React App not found');let h=f.memoizedState;while(h){let v=h.memoizedState;if(v?.current?.enterInterior){window.qaWorld=v.current;break}h=h.next}if(!window.qaWorld)throw Error('World ref not found')})()`)
 await delay(1800)
 const hasPin=await ev("Array.from(document.querySelectorAll('.map-landmark-pin')).some(b=>b.getAttribute('aria-label').includes('喬托鐘樓'))")
 if(hasPin){
  await shot('map-pin')
  await ev("Array.from(document.querySelectorAll('.map-landmark-pin')).find(b=>b.getAttribute('aria-label').includes('喬托鐘樓')).click()")
  console.log('map pin selected',await ev("qaWorld.body.translation()"))
 }else{
  console.log('Map pin not visible at initial zoom; validating verified walkable entry via game teleport instead.')
  const coords=await ev(`(async()=>{const w=window.qaWorld;const {INTERIORS}=await import('/src/game/Interiors.ts');const p=INTERIORS.find(x=>x.id==='giotto');return w.teleport(p.entrance.x,p.entrance.z,{yaw:p.entranceYaw,pitch:0,zoom:1})})()`)
  console.log('entrance',coords)
  await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('自由漫遊')).click()")
 }
 await wait("document.querySelector('.entrance-prompt')?.textContent.includes('喬托鐘樓')")
 const entry=await ev("qaWorld.body.translation()");if(Math.hypot(entry.x-37.1,entry.z+312.053)>.07)throw Error('incorrect entrance '+JSON.stringify(entry))
 const gap=await ev("(async()=>{const {isWalkable}=await import('/src/game/World.ts');return [isWalkable(27.9,-319.5),isWalkable(37.1,-312.053)]})()");if(!gap.every(Boolean))throw Error('OSM gap/door approach blocked '+JSON.stringify(gap));console.log('OSM gap and entry clear',gap)
 await ev("qaWorld.teleport(42.2,-312.053,{yaw:Math.PI/2,pitch:0.18,zoom:1})");await delay(1200);await shot('east-door-exterior')
 await ev("qaWorld.teleport(37.1,-312.053,{yaw:Math.PI/2,pitch:0,zoom:1})");await wait("document.querySelector('.entrance-prompt')?.textContent.includes('喬托鐘樓')")
 await ev("document.activeElement?.blur()")
 await rpc('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await rpc('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
 await wait("document.querySelector('progress')?.max===414")
 await shot('entry')
 const stepper=`(()=>{const w=window.qaWorld;w.active=false;w.moveSpeed='slow';w.keys.clear();w.keys.add('forward');function toward(x,z){w.keys.add('forward');let n=0;while(Math.hypot(x-w.towerClimb.x,z-w.towerClimb.z)>.023&&n++<2000){let dx=x-w.towerClimb.x,dz=z-w.towerClimb.z;w.yaw=Math.atan2(-dx,-dz);w.move()}if(n>=2000)throw Error('blocked '+JSON.stringify({x,z,progress:w.towerClimb.progress,pos:[w.towerClimb.x,w.towerClimb.z]}))}function gate(up){toward(-4,-4);w.keys.add('forward');w.yaw=up?-Math.PI/2:Math.PI;w.move()}window.qaToward=toward;window.qaGate=gate;window.qaDraw=()=>{w.keys.clear();w.publishPose(true);w.updateCamera();w.renderer.render(w.insideScene,w.walkCamera)};window.qaUp=()=>{gate(true);for(let c of [[4,-4],[4,4],[-4,4],[-4,-4]])toward(...c);qaDraw();return w.towerClimb.progress};window.qaDown=()=>{gate(false);for(let c of [[-4,4],[4,4],[4,-4],[-4,-4]])toward(...c);qaDraw();return w.towerClimb.progress}})()`
 await ev(stepper)
 // View east door from inside; walk through room to first flight.
 await ev("qaWorld.yaw=-Math.PI/2;qaDraw()");await shot('east-door-interior')
 await ev("qaToward(2.6,qaWorld.towerClimb.spec.doorZ);qaToward(0,0);qaDraw()");await shot('ground-retro')
 await ev("qaToward(-2.75,-2.75);qaToward(-4,-4);qaGate(true);qaToward(0,-4);qaDraw()");await shot('stairs')
 await ev("qaToward(4,-4);qaToward(4,4);qaToward(-4,4);qaToward(-4,-4);qaDraw()");console.log('rest1',await ev("qaWorld.towerClimb.progress"))
 await ev("qaToward(-2.75,-2.75);qaToward(0,0);qaDraw()");await shot('rest1');await ev("qaWorld.yaw=0;qaDraw()");await shot('historical-passage')
 for(let i=2;i<=4;i++){let r=await ev("qaToward(-2.75,-2.75);qaToward(-4,-4);qaUp()");console.log('UP',i,r); if(r.rest!==i)throw Error('rest failure '+JSON.stringify(r));await ev("qaToward(-2.75,-2.75);qaToward(0,0);qaDraw()")}
 await ev("qaToward(5.5,0);qaWorld.yaw=-Math.PI/2;qaWorld.pitch=-.23;qaDraw()");await shot('roof')
 if(await ev("!!document.querySelector('.entrance-prompt')"))throw Error('exit erroneously visible at roof')
 await ev("qaToward(0,0);qaDraw()");
 for(let i=3;i>=0;i--){let r=await ev("qaToward(-2.75,-2.75);qaToward(-4,-4);qaDown()");console.log('DOWN',i,r);if(r.rest!==i)throw Error('descent failure')}
 await ev("qaToward(-2.75,-2.75);qaToward(0,0);qaToward(2.6,qaWorld.towerClimb.spec.doorZ);qaToward(5.85,qaWorld.towerClimb.spec.doorZ);qaDraw()");await wait("document.querySelector('.entrance-prompt')?.textContent.includes('離開')")
 await ev("qaWorld.active=true;document.activeElement?.blur()");await rpc('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await rpc('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await wait("!document.querySelector('progress')")
 console.log('EXIT',await ev("({inside:!!qaWorld.insideScene,pose:qaWorld.body.translation()})"),'ERRORS',errors);if(errors.length)throw Error('browser exception')
}finally{ws?.close();p.kill()}

