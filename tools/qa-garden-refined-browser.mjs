import {spawn} from 'node:child_process';import {writeFile} from 'node:fs/promises';import {join} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9485,p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'garden-refined-qa-'+Date.now()),'--window-size=1360,850','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws
try{
 let pages;for(let i=0;i<90;i++){try{pages=await(await fetch('http://127.0.0.1:'+port+'/json',{signal:AbortSignal.timeout(1500)})).json();if(pages.length)break}catch{}await delay(200)}
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
 let seq=0,pending=new Map(),errors=[],failures=[];
 ws.onmessage=e=>{let r=JSON.parse(e.data);if(r.id){let cb=pending.get(r.id);pending.delete(r.id);cb?.(r)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text)};
 const rpc=(method,params={})=>new Promise((res,rej)=>{const id=++seq;pending.set(id,r=>r.error?rej(Error(JSON.stringify(r.error))):res(r.result));ws.send(JSON.stringify({id,method,params}))});
 const ev=async expr=>{let r=await rpc('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const wait=async(expr,timeout=120000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expr))return;await delay(400)}throw Error('timeout '+expr)};
 const shot=async name=>writeFile('assets/qa-garden-refined-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:'http://127.0.0.1:5173/'})
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('自由漫遊')&&!b.disabled)")
 await ev(`(()=>{let el=document.querySelector('#root').firstElementChild;let k=Object.keys(el).find(x=>x.startsWith('__reactFiber'));let f=el[k];while(f&&f.type?.name!=='App')f=f.return;let h=f.memoizedState;while(h){let v=h.memoizedState;if(v?.current?.enterInterior){window.qaWorld=v.current;break}h=h.next}if(!window.qaWorld)throw Error('World not found')})()`)
 await delay(600)
 const project=await ev(`(async()=>{const {city}=await import('/src/game/World.ts');const b=city.bounds;return {bounds:b,zoom:qaWorld.zoom,corners:[[b[0],-b[1]],[b[0],-b[3]],[b[2],-b[1]],[b[2],-b[3]]].map(p=>qaWorld.projectMapPoint(p[0],p[1]))}})()`)
 console.log('default map projection',project);if(!project.corners.every(v=>v.visible))failures.push('map fit corners');const farMap=await ev("qaWorld.scene.getObjectByName('Distant scenic terrain (walk / fly only)').visible");console.log('map far visible',farMap);if(farMap)failures.push('map far terrain visible')
 await writeFile('assets/qa-map-overview.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await ev("document.querySelector('.zoom button[aria-label=放大]')?.click()");await delay(400)
 const zoomed=await ev('qaWorld.zoom');console.log('zoomed',zoomed);if(zoomed<=1)failures.push('map zoom');await writeFile('assets/qa-map-zoom.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await ev("document.querySelector('.zoom button[aria-label=重置地圖]')?.click()");await delay(400)
 const reset=await ev('qaWorld.zoom');console.log('reset zoom',reset);if(reset!==1)failures.push('map reset');await writeFile('assets/qa-map-reset.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('自由漫遊')).click()")
 await ev(`(async()=>{const {groundHeight}=await import('/src/game/Terrain.ts');const {isWalkable}=await import('/src/game/World.ts');const w=qaWorld;window.qaHeight=groundHeight;window.qaWalkable=isWalkable;window.qaView=(x,z,X,Z)=>{let yaw=Math.atan2(-(X-x),-(Z-z));let a=w.teleport(x,z,{yaw,pitch:0.01,zoom:1});w.refreshTiles(true);return a};window.qaMove=(X,Z)=>{let n=0,stuck=0,last=Infinity;w.moveSpeed='normal';w.keys.clear();w.keys.add('forward');while(n++<3000){const p=w.body.translation(),dx=X-p.x,dz=Z-p.z;let d=Math.hypot(dx,dz);if(d<.075)break;stuck=Math.abs(last-d)<.002?stuck+1:0;if(stuck>55)break;last=d;w.yaw=Math.atan2(-dx,-dz);w.move()}w.keys.clear();w.publishPose(true);w.updateCamera();const p=w.body.translation();return {n,pos:p,expected:groundHeight(p.x,p.z)+1.01,distance:Math.hypot(X-p.x,Z-p.z)}};window.qaDraw=()=>{w.updateCamera();w.renderer.render(w.scene,w.walkCamera);return {...w.renderer.info.render}}})()`)
 const views=[['boboli',-362.26,737.37,-370.53,724.86],['cavaliere',-238.25,937.17,-249.05,944.76],['bardini',135.41,699.16,121.02,694.95],['botanical',464.7,-980.73,477.26,-972.54]]
 for(const [name,x,z,X,Z] of views){
  const d=await ev(`qaView(${x},${z},${X},${Z})`);console.log(name,'teleport',d,'height',await ev(`qaHeight(${x},${z})`));if(!d){failures.push('snap '+name);continue}if(Math.hypot(d.x-x,d.z-z)>2.2)failures.push('snap '+name)
  await delay(900);await ev('qaDraw()');await shot(name)
  console.log(name,'render',await ev('({...qaWorld.renderer.info.render})'))
  const r=await ev(`qaWorld.active=false;qaMove(${X},${Z})`);console.log(name,'walk',r);if(r.distance>.6||Math.abs(r.pos.y-r.expected)>.15)failures.push('walk '+name+' '+JSON.stringify(r))
  await ev('qaWorld.active=true')
 }
 const farWalk=await ev("qaWorld.scene.getObjectByName('Distant scenic terrain (walk / fly only)').visible");console.log('walk far visible',farWalk);if(!farWalk)failures.push('walk far terrain missing');
 // Actual barrier approach from an existing Cavaliere walk, then attempt to cross
 // the documented outward stone parapet. Wall midpoint ~(-223.95,945.47).
 const barrierTest=await ev(`(async()=>{const {gardenBarrierSegments,nearGardenBarrier}=await import('/src/game/GardenBarriers.ts');const s=gardenBarrierSegments.filter(t=>t.style==='parapet').reduce((a,b)=>Math.hypot(a.x+224,a.z-945)<Math.hypot(b.x+224,b.z-945)?a:b);const nx=Math.sin(s.yaw),nz=Math.cos(s.yaw);const insideDot=(-238.25-s.x)*nx+(937.17-s.z)*nz;const sign=Math.sign(insideDot);const ix=s.x+nx*sign*4,iz=s.z+nz*sign*4;const ox=s.x-nx*sign*3,oz=s.z-nz*sign*3;const start=qaView(ix,iz,s.x,s.z);qaWorld.active=false;const move=qaMove(ox,oz);const dot=((move.pos.x-s.x)*nx+(move.pos.z-s.z)*nz)*sign;qaWorld.active=true;return {s,start,ix,iz,ox,oz,move,dot,insideWalkable:qaWalkable(ix,iz),centerWalkable:qaWalkable(s.x,s.z),centerNear:nearGardenBarrier(s.x,s.z),entryWalkable:qaWalkable(-242.08,918.36)}})()`)
 console.log('Cavaliere actual crossing blocked',barrierTest);if(!barrierTest.insideWalkable||barrierTest.centerWalkable||!barrierTest.centerNear||barrierTest.dot<.45||!barrierTest.entryWalkable)failures.push('Cavaliere barrier crossing/gate '+JSON.stringify(barrierTest))
 await ev('qaDraw()');await shot('cavaliere-barrier')
 await ev("qaView(-426.237,520.331,-415,460);qaDraw()");await delay(600);await writeFile('assets/qa-pitti-plaza-terrain-fix.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 for(const [name,x,z,X,Z] of [['east',850,-100,850,-220],['south',700,600,520,540]]){const dest=await ev(`qaView(${x},${z},${X},${Z})`);await delay(650);await ev('qaDraw()');await writeFile('assets/qa-hill-expanded-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('expanded district',name,dest)}
 // Summit view toward real southern hills; return to map for actual Piazzale marker.
 await ev("qaView(-220.58,910.48,-220.58,960);qaWorld.yaw=Math.PI;qaDraw()");await shot('summit-view')
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('地圖概覽')).click()")
 let marker=true;try{await wait("Array.from(document.querySelectorAll('.map-landmark-pin')).some(b=>b.title.includes('Piazzale Michelangelo'))",12000)}catch{marker=false}
 if(marker)await ev("Array.from(document.querySelectorAll('.map-landmark-pin')).find(b=>b.title.includes('Piazzale Michelangelo')).click()")
 else{failures.push('piazzale marker not visible at initial map zoom');await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('自由漫遊')).click();qaView(796.52,750.53,700,610)")}

 await delay(1100);await ev("qaDraw()");await writeFile('assets/qa-piazzale-overlook.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await ev("document.querySelector('[aria-label=關閉觀景故事]')?.click()");await delay(300);await writeFile('assets/qa-piazzale-overlook-clean.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const piazzale=await ev("({pose:qaWorld.body.translation(),camera:qaWorld.walkCamera.position,yaw:qaWorld.yaw,height:qaHeight(796.52,750.53),walkable:qaWalkable(796.52,750.53)})")
 console.log('Piazzale actual marker',piazzale);if(!piazzale.walkable||Math.hypot(piazzale.pose.x-796.52,piazzale.pose.z-750.53)>1.0||Math.abs(piazzale.pose.y-piazzale.height-1.01)>.15)failures.push('piazzale pose')
 const poggi=[[746.29,724.56],[756.28,731.72],[764.95,734.51],[786.36,741.4],[816.41,748.25],[815.74,752.34],[796.52,750.53]]
 const accessible=await ev(`(${JSON.stringify(poggi)}).map(([x,z])=>[x,z,qaWalkable(x,z),qaHeight(x,z)])`);console.log('Poggi walkable/height',accessible)
 await ev("qaView(746.29,724.56,756.28,731.72);qaWorld.active=false;qaDraw()")
 const poggiStart=await ev("qaWorld.body.translation()")
 let poggiResults=[]
 for(const [X,Z] of poggi.slice(1)){const r=await ev(`qaMove(${X},${Z})`);poggiResults.push(r);if(r.distance>.75){console.log('Poggi partial blocked',r);failures.push('Poggi partial blocked');break}}
 console.log('Poggi actual continuous walk',poggiStart,poggiResults)
 await ev("qaDraw();qaWorld.active=true");await writeFile('assets/qa-piazzale-uphill.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))

 await ev("qaView(805,769,807.72,782.9);qaWorld.pitch=.18;qaDraw()");await writeFile('assets/qa-piazzale-monument.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 await ev("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('空拍模式')).click()")
 await ev("qaWorld.active=false;qaWorld.flight.camera.position.set(793,qaHeight(793,760)+110,810);qaWorld.flight.camera.lookAt(0,25,150);qaWorld.refreshTiles(true)")
 await delay(1000);await ev("qaWorld.renderer.render(qaWorld.scene,qaWorld.flight.camera)");await writeFile('assets/qa-piazzale-flight.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'))
 console.log('piazzale flight',await ev("({...qaWorld.renderer.info.render})"))

 await ev("qaWorld.active=false;qaWorld.flight.camera.position.set(-470,qaHeight(-470,850)+210,850);qaWorld.flight.camera.lookAt(-455,qaHeight(-455,770),770);qaWorld.refreshTiles(true)")
 await delay(1500);await ev("qaWorld.renderer.render(qaWorld.scene,qaWorld.flight.camera)");await shot('aerial')
 console.log('aerial render',await ev('({...qaWorld.renderer.info.render})'))
 await ev("qaWorld.flight.camera.position.set(-236,qaHeight(-236,940)+80,1005);qaWorld.flight.camera.lookAt(-236,qaHeight(-236,935),935);qaWorld.refreshTiles(true)")
 await delay(800);await ev("qaWorld.renderer.render(qaWorld.scene,qaWorld.flight.camera)");await shot('knight-air')
 console.log('errors',errors,'failures',failures);if(errors.length||failures.length)throw Error('QA failures '+JSON.stringify(failures))
}finally{try{if(ws?.readyState===1)ws.send(JSON.stringify({id:999999,method:'Browser.close'}));await delay(500);ws?.close()}catch{}p.kill()}

