import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9265,phase=process.argv[2]||'before'
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'vasari-window-'+Date.now()),'--window-size=1366,768','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],result={phase,indoors:[],street:[]}
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(150)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/qa-vasari-live-'+name+'-'+phase+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=30)=>{for(let i=0;i<n;i++){try{if(await j(expr))return true}catch{}await delay(350)}return false}
 const verify=(v,s)=>{if(!v)throw Error(s)}
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 verify(await wait("document.querySelectorAll('.map-landmark-pin').length>5",120),'map ready');await j("document.querySelectorAll('.modes button')[1].click()");await delay(500)
 await j("(()=>{let el=document.querySelector('main'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaW=v;return true}q=q.next}return false})()")
 const street=(x,z,yaw,pitch=0)=>j("qaW.teleport("+x+","+z+",{yaw:"+yaw+",pitch:"+pitch+",zoom:1})")
 // Actual bridge pedestrian deck, same compass directions as the panoramic openings.
 const view=[['west',-221.475835,118.436910,Math.atan2(.918933,.394413),-.08],['east',-221.250037,122.727520,Math.atan2(-.918929,-.394422),-.08],['northbank',-133.497553,91.077352,Math.atan2(.375398,-.926864),-.08]]
 for(const [label,x,z,yaw,pitch] of view.slice(0,2)){
  const p=await street(-166.875,242.614,yaw,pitch);await delay(900);await snap('street-'+label);result.street.push({label,p})
 }
 result.entrance=await street(34.307,179.407,0)
 verify(await wait("!!document.querySelector('.entrance-prompt')"),'actual entrance button')
 await j("document.querySelector('.entrance-prompt').click()")
 verify(await wait("qaW.getInterior()?.id==='uffizi'",80),'entered Vasari via actual UI')
 await delay(600);await snap('gallery-entry')
 for(const [label,x,z,yaw,pitch] of view){
  const p=await j("(()=>{const ok=qaW.teleportInterior("+x+","+z+");qaW.yaw="+yaw+";qaW.pitch="+pitch+";qaW.walkCamera.zoom=1;qaW.walkCamera.updateProjectionMatrix();qaW.updateCamera();qaW.publishPose(true);return {ok,pos:qaW.insidePos,camera:qaW.walkCamera.position.toArray()}})()")
  verify(p.ok,'valid opening '+label)
  await delay(1600);await snap(label)
  const state=await j("(()=>{const a=qaW.insideAsset.object;let proxies=0;a.traverse(o=>{if(o.isMesh&&/^(Bridge_|Distant_|Facade_|Ground$|Roof_|Water$)/.test(o.name)&&o.visible)proxies++});return {proxies,tiles:[...qaW.tileAssets.keys()],outerShell:qaW.scene.getObjectByName('Mapped Vasari Corridor exterior (original geometry)')?.visible,liveView:qaW.vasariView?.info(),footer:document.querySelector('main>footer').innerText}})()")
  if(phase==='optimized'&&state.liveView){const start=state.liveView,t0=Date.now();await delay(1600);const end=await j('qaW.vasariView.info()');state.staticRenderFPS=Math.round(((end.exteriorFrames+end.cachedFrames+end.skippedFrames)-(start.exteriorFrames+start.cachedFrames+start.skippedFrames))*1000/(Date.now()-t0));state.cacheEvidence={exterior:end.exteriorFrames-start.exteriorFrames,cached:end.cachedFrames-start.cachedFrames,skipped:end.skippedFrames-start.skippedFrames}}
  result.indoors.push({label,...p,...state})
 }
 if(phase==='optimized'){
  await j('qaW.teleportInterior(-221.6,120);qaW.yaw=2.736;qaW.pitch=0;qaW.updateCamera();qaW.publishPose(true)');await delay(500);const a=await j('qaW.vasariView.info()'),start=Date.now();await j("qaW.setDirection('forward',true)");await delay(1700);await j("qaW.setDirection('forward',false)");const b=await j('qaW.vasariView.info()');result.moving={renderFPS:Math.round(((b.exteriorFrames+b.cachedFrames+b.skippedFrames)-(a.exteriorFrames+a.cachedFrames+a.skippedFrames))*1000/(Date.now()-start)),exterior:b.exteriorFrames-a.exteriorFrames,cached:b.cachedFrames-a.cachedFrames,skipped:b.skippedFrames-a.skippedFrames,pose:await j('qaW.insidePos')};await snap('moving')
  await j('qaW.pitch=1.25;qaW.updateCamera();qaW.publishPose(true)');await delay(800);const f=await j('qaW.vasariView.info()');result.ceilingCull={skipped:f.skippedFrames-b.skippedFrames};await snap('ceiling')
 }
 // Verify interior exit through original entrance UI and no scene visibility leak.
 await j("qaW.teleportInterior(...qaW.getInterior().exit)")
 verify(await wait("!!document.querySelector('.entrance-prompt')"),'exit prompt')
 await j("document.querySelector('.entrance-prompt').click()")
 verify(await wait("!qaW.getInterior()"),'exit UI')
 const out=await street(-166.875,242.614,view[0][3],view[0][4]);await delay(1200);await snap('exit-street-west')
 result.exit={out,outerShell:await j("qaW.scene.getObjectByName('Mapped Vasari Corridor exterior (original geometry)')?.visible"),autoClear:await j("qaW.renderer.autoClear"),tiles:await j("[...qaW.tileAssets.keys()]")}
 console.log(JSON.stringify({result,errors}))
 if(phase!=='before'){verify(result.indoors.every(v=>v.proxies===0&&v.liveView&&v.tiles.length>0),'live exterior scene and no proxies');verify(result.exit.outerShell===true&&result.exit.autoClear===true,'restored renderer/shell after exiting')}
 verify(!errors.length,'browser errors')
 await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-vasari-live-'+phase+'.json',JSON.stringify({result,errors},null,2));ws?.close();chrome.kill()}
