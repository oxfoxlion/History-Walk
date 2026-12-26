import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const root='C:/PunPun/history-walk',phase=process.argv[2]??'after',port=19427,delay=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'tram-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,send,errors=[],results={}
try{
 let tab;for(let i=0;i<90;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(250)}if(!tab)throw Error('No Chrome')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 send=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=130)=>{for(let j=0;j<n;j++){try{if(await ev(q))return}catch{}await delay(500)}throw Error('timeout '+q)}
 const shot=async name=>{let r=await send('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(join(root,'assets','qa-tram-'+phase+'-'+name+'.png'),Buffer.from(r.data,'base64'))}
 const site='http://127.0.0.1:5173/tools/grazie-bridge-preview.html'
 const go=async()=>ev(`(()=>{const g=window.qaGame,stop={x:-683.149,z:-649.206}, candidates=[[-696,-637],[-671,-663],[-693,-641],[-672,-660],[-705,-641]];let q=candidates.find(p=>g.canWalkAt(p[0],p[1]));if(!q)throw Error('No public sidewalk near Alamanni');g.setMode('walk');g.teleport(q[0],q[1],{yaw:Math.atan2(q[0]-stop.x,q[1]-stop.z),pitch:.04,zoom:1});document.querySelector('#status').style.display='none';return {requested:q,pose:window.qaPose().pose}})()`)
 const state=()=>ev(`(()=>{let g=window.qaGame,l=g.landscape;if(l.tramService)return {profile:g.renderer.domElement.dataset.resourceProfile,fps:window.qaPose().fps,states:l.tramService.report(),meshStats:(()=>{let n=0,unique=new Set();l.tram.traverse(o=>{if(o.isMesh){n++;unique.add(o.geometry.uuid)}});return{meshes:n,uniqueGeometries:unique.size}})(),cars:l.tram.children.map(v=>({name:v.name,modules:v.children.length,center:v.children[2]?.position.toArray()}))}; const stop={x:-683.149,z:-649.206};let min=Infinity;for(let i=1;i<l.tramPath.length;i++){let a=l.tramPath[i-1],b=l.tramPath[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((stop.x-a.x)*dx+(stop.z-a.z)*dz)/(dx*dx+dz*dz)));min=Math.min(min,Math.hypot(stop.x-a.x-t*dx,stop.z-a.z-t*dz))}return {profile:g.renderer.domElement.dataset.resourceProfile,fps:window.qaPose().fps,visible:l.tram.visible,routeLength:l.tramLength,closestRouteM:min,tramCenter:l.tramCars[2].position.toArray(),distance:l.tramDistance}})()`)
 const mobileCheck=async()=>{
  // The QA harness has no viewport-meta; mobile:false here forces a real 412 CSS px
  // viewport while touch/UA activate the game's actual mobile resource profile.
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:850,deviceScaleFactor:2,mobile:false});await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'})
  await send('Page.navigate',{url:site+'?mobile=1'});await wait("location.search.includes('mobile=1')&&window.qaReady===true&&window.qaGame.renderer.domElement.dataset.resourceProfile==='mobile'");results.mobileArrival=await go();await delay(1000);results.mobile=await state();await shot('mobile')
  if(results.mobile.profile!=='mobile'||results.mobile.states.length!==3)throw Error('Mobile profile/fleet not active')
  await delay(8500);results.mobileLater=await state();await shot('mobile-later')
  const a=results.mobile.states.find(x=>x.id==='alamanni'),b=results.mobileLater.states.find(x=>x.id==='alamanni');if(Math.abs(a.distance-b.distance)<.5)throw Error('Mobile station tram did not depart')
 }
 await send('Page.enable');await send('Runtime.enable')
 if(phase==='mobile'){await mobileCheck()}else{
 await send('Page.navigate',{url:site});await wait('window.qaReady===true');results.arrival=await go();await delay(1200)
 results.initial=await state();await shot('desktop-initial')
 if(phase==='before'){await delay(2200);results.later=await state();await shot('desktop-later');if(results.initial.closestRouteM<30)throw Error('Expected documented old miss not reproduced')}
 else{
  results.serviceAudit=await ev(`(async()=>{const {TramService}=await import('/src/game/TramService.ts');const sim=new TramService(),seen={},directions={},ranges={},last={},maxGaps={};for(let i=0;i<=3200;i++){const time=i*.25;for(const s of sim.report()){if(!seen[s.id]){seen[s.id]=new Set();directions[s.id]=new Set();ranges[s.id]={lo:Infinity,hi:-Infinity,maxSpeed:0};last[s.id]={};maxGaps[s.id]={}};const r=ranges[s.id];r.lo=Math.min(r.lo,s.distance);r.hi=Math.max(r.hi,s.distance);r.maxSpeed=Math.max(r.maxSpeed,s.speed);directions[s.id].add(s.direction);if(s.distance<s.range[0]-.001||s.distance>s.range[1]+.001||s.speed>6.401)throw Error('Out of range');if(s.stop&&s.wait>0){if(!seen[s.id].has(s.stop)||time-(last[s.id][s.stop]??-1)>1){if(last[s.id][s.stop]!=null)maxGaps[s.id][s.stop]=Math.max(maxGaps[s.id][s.stop]??0,time-last[s.id][s.stop])};last[s.id][s.stop]=time;seen[s.id].add(s.stop)}}sim.advance(.25)}return {seen:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,[...v]])),directions:Object.fromEntries(Object.entries(directions).map(([k,v])=>[k,[...v]])),ranges,maxGaps}})()`)
  if(Object.values(results.serviceAudit.seen).flat().length!==7||Object.values(results.serviceAudit.directions).some(v=>v.length!==2))throw Error('Service audit did not visit all seven stops and reverse')
  // Actual render loop must move the initially dwelling station vehicle.
  let first=results.initial.states.find(x=>x.id==='alamanni')
  if(!first)throw Error('Station service absent');await delay(8500);results.later=await state();await shot('desktop-later')
  let last=results.later.states.find(x=>x.id==='alamanni');if(Math.abs(last.distance-first.distance)<.5)throw Error('Station tram did not depart')
  if(phase!=='desktop')await mobileCheck()
 }
 }
 if(errors.length)throw Error(errors.join(';'))
 console.log(JSON.stringify(results,null,2))
}finally{
 await writeFile(join(root,'assets','qa-tram-'+phase+'.json'),JSON.stringify({results,errors},null,2))
 try{await send?.('Browser.close')}catch{}ws?.close();chrome.kill()
}
