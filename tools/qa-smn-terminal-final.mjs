import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const root='C:/PunPun/history-walk',port=19417,delay=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'smn-terminal-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let tab;for(let i=0;i<65;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(300)}if(!tab)throw Error('No browser')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=110)=>{for(let j=0;j<n;j++){try{if(await ev(q))return}catch{}await delay(600)}throw Error('timeout '+q)}
 const shot=async(name,custom=false)=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(join(root,'assets',custom?name:'qa-smn-terminal-final-'+name+'.png'),Buffer.from(r.data,'base64'))}
 await c('Page.enable');await c('Runtime.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/tools/grazie-bridge-preview.html'});await wait('window.qaReady===true')
 await ev(`(async()=>{window.smn=await import('/src/game/StationAccess.ts');window.terrain=await import('/src/game/Terrain.ts');document.querySelector('#status').style.display='none';})()`)
 const go=async(u,v,yaw=.3705,pitch=0,zoom=1)=>{const result=await ev(`(()=>{const p=window.smn.stationXZ(${u},${v});return window.qaGame.teleport(p.x,p.z,${JSON.stringify({yaw,pitch,zoom})})})()`);await delay(2200);return result}
 await go(38.0,55,.3705,0)
 results.asset=await ev(`(()=>{let g=window.qaGame,a=g.assets.get('florence-smn-terminal.glb'),asset=a?.object??a;let m=[];asset?.traverse(o=>{if(o.isMesh&&o.material?.map)m.push(o.material.name)});return{loaded:!!asset,textured:m,fps:window.qaPose().fps}})()`)
 if(!results.asset.loaded||results.asset.textured.length<2)throw Error('Final terminal textures not loaded')
 // Actual collision: try to steer straight into the parked high-speed train.
 await go(38.0,55,1.94,0)
 const before=await ev('window.qaPose().pose');await ev("window.qaGame.setDirection('forward',true)");await delay(2700);await ev("window.qaGame.setDirection('forward',false)")
 const collision=await ev(`(()=>{let p=window.qaPose().pose,S=window.smn,g=window.qaGame,t=S.stationXZ(32.65,55);return{uv:S.stationUV(p.x,p.z),pos:p,railTargetWalkable:g.canWalkAt(t.x,t.z),safe:g.canWalkAt(p.x,p.z),height:window.terrain.groundHeight(p.x,p.z)}})()`)
 results.collision={before,...collision};console.log('rail safety',JSON.stringify(collision));if(collision.railTargetWalkable||!collision.safe)throw Error('Rail collision check failed')
 // Exit through the same accessible entrance, tested with real movement.
 await go(28.8,-74,-2.77,0);let started=await ev(`(()=>{window.routeEnd=null;return window.qaGame.setAutoRoute([window.smn.stationXZ(28.8,-89)],r=>window.routeEnd=r)})()`);await wait("window.routeEnd!==null",20);let exit=await ev(`({end:window.routeEnd,pose:window.qaPose().pose})`)
 results.exit={started,...exit};if(exit.end!=='arrived')throw Error('Station egress blocked');await shot('exit')
 await ev(`(()=>{let g=window.qaGame,p=window.smn.stationXZ(40,120);g.setMode('fly');let c=window.smn.stationXZ(130,-50);g.flight.camera.position.set(c.x,85,c.z);g.flight.camera.lookAt(p.x,2,p.z);g.refreshTiles(true)})()`);await delay(3500);await shot('aerial')
 if(errors.length)throw Error(errors.join(';'))
 await c('Browser.close');console.log('SMN QA PASS',JSON.stringify({pin:results.pin,loadingPreview:results.loadingPreview,exit:results.exit,errors}))
}finally{await writeFile(join(root,'assets','qa-smn-terminal-final.json'),JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}