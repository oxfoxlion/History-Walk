import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const root='C:/PunPun/history-walk',port=19416,delay=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'smn-terminal-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let tab;for(let i=0;i<65;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(300)}if(!tab)throw Error('No browser')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async(q,n=110)=>{for(let j=0;j<n;j++){try{if(await ev(q))return}catch{}await delay(600)}throw Error('timeout '+q)}
 const shot=async(name,custom=false)=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(join(root,'assets',custom?name:'qa-smn-terminal-'+name+'.png'),Buffer.from(r.data,'base64'))}
 await c('Page.enable');await c('Runtime.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/'})
 for(let j=0;j<12;j++){try{if(await ev("!!document.querySelector('.initial-map-preview')")){await shot('qa-loading-map-final-preview.png',true);results.loadingPreview=true;break}}catch{}await delay(200)}
 await wait("[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes('Firenze Santa Maria Novella'))")
 await ev("[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes('Firenze Santa Maria Novella')).click()");await delay(4500);await shot('pin')
 const pin=await ev(`(()=>{let s=[...document.querySelectorAll('.mini-map-svg g[transform][pointer-events="none"]')].at(-1)?.getAttribute('transform')||'',m=s.match(/translate\\(([-.\\d]+) ([-.\\d]+)\\)/);return m?{x:+m[1],z:+m[2]}:null})()`)
 results.pin=pin;console.log('pin',pin)
 // Actual WalkWorld on the same browser; direct route checkpoints access the
 // genuine collision/terrain physics, not a standalone mock or diagram.
 await c('Page.navigate',{url:'http://127.0.0.1:5173/tools/grazie-bridge-preview.html'});await wait('window.qaReady===true')
 await ev(`(async()=>{window.smn=await import('/src/game/StationAccess.ts');window.terrain=await import('/src/game/Terrain.ts');document.querySelector('#status').style.display='none';})()`)
 const routeUV=[[28.8,-97],[28.8,-85.7],[28.8,-72],[28.8,-36],[29.2,-20],[40.5,-6],[40.5,5],[38.2,8],[38.2,40]]
 const report=await ev(`(()=>{let g=window.qaGame,S=window.smn;let start=${JSON.stringify(pin??{x:-610,z:-595})},a=[start,...${JSON.stringify(routeUV)}.map(([u,v])=>S.stationXZ(u,v))],bad=[];for(let i=0;i<a.length-1;i++){let p=a[i],q=a[i+1],L=Math.hypot(q.x-p.x,q.z-p.z),n=Math.ceil(L);for(let j=0;j<=n;j++){let f=j/n,x=p.x+(q.x-p.x)*f,z=p.z+(q.z-p.z)*f;if(!g.canWalkAt(x,z))bad.push({segment:i,x,z,uv:S.stationUV(x,z)})}}return{bad,points:a,heights:a.map(p=>window.terrain.groundHeight(p.x,p.z))}})()`)
 results.path=report;console.log('path',JSON.stringify({bad:report.bad,heights:report.heights}));if(report.bad.length)throw Error('Station walkthrough sampled blocked '+JSON.stringify(report.bad.slice(0,12)))
 const go=async(u,v,yaw=.3705,pitch=0,zoom=1)=>{const result=await ev(`(()=>{const p=window.smn.stationXZ(${u},${v});return window.qaGame.teleport(p.x,p.z,${JSON.stringify({yaw,pitch,zoom})})})()`);await delay(2200);return result}
 await go(28.8,-87,.3705,.10);await shot('entrance')
 const actual=await ev(`(()=>{let g=window.qaGame,S=window.smn;window.routeEnd=null;let p=S.stationXZ(28.8,-87);g.teleport(p.x,p.z,{yaw:.3705,pitch:.04,zoom:1});return g.setAutoRoute(${JSON.stringify(routeUV.slice(2))}.map(([u,v])=>S.stationXZ(u,v)),reason=>{window.routeEnd=reason})})()`)
 if(!actual)throw Error('Could not start actual station route')
 // Capture active hall and platform traversal while route runs.
 let checkpoints=[],hall=false,head=false,platform=false
 for(let i=0;i<62;i++){
  await delay(800)
  let r=await ev(`(()=>{let q=window.qaPose(),p=q.pose;return{uv:window.smn.stationUV(p.x,p.z),x:p.x,z:p.z,y:window.terrain.groundHeight(p.x,p.z),fps:q.fps,end:window.routeEnd}})()`)
  if(i%5===0)checkpoints.push(r)
  if(!hall&&r.uv[1]>-53&&r.uv[1]<-24){hall=true;await shot('hall')}
  if(!head&&r.uv[1]>=-8&&r.uv[1]<11){head=true;await shot('head')}
  if(!platform&&r.uv[1]>22){platform=true;await shot('walk-platform')}
  if(r.end){checkpoints.push(r);break}
 }
 results.physicalRoute=checkpoints;let end=checkpoints.at(-1);console.log('route',JSON.stringify({end,hall,head,platform}));if(end?.end!=='arrived'||!hall||!head||!platform)throw Error('Actual station walk not complete')
 await go(38,7,.3705,-.035);await shot('train-fronts')
 await go(38.2,58,1.55,-.025);await shot('train-side')
 await go(1.8,42,.3705,-.04);await shot('regional-platform')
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
}finally{await writeFile(join(root,'assets','qa-smn-terminal.json'),JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}