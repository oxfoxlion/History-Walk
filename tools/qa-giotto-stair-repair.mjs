import {spawn} from 'node:child_process'
import {writeFile,readFile,copyFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9266
const path='public/models/florence-giotto-interior.glb',staged='assets/blender/florence-giotto-interior.stairs-staged.glb'
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'giotto-stair-'+Date.now()),'--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(150)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/qa-giotto-stairs-'+name+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=120)=>{for(let i=0;i<n;i++){try{if(await j(expr))return true}catch{}await delay(350)}return false}
 const verify=(v,s)=>{if(!v)throw Error(s)}
 const ready=async()=>{
  verify(await wait("document.querySelectorAll('.map-landmark-pin').length>5",180),'overview map ready')
  await j("document.querySelector('main[data-home-overview] .modes button:nth-child(2),.modes button:nth-child(2)').click()")
  verify(await wait("!!document.querySelector('.shell.walking')&&!document.querySelector('main[data-home-overview]')",200),'game ready')
  await j("(()=>{let el=document.querySelector('.shell.walking'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaW=v;return true}q=q.next}return false})()")
  verify(await wait("qaW.assets.has('florence-duomo-exterior.glb')"),'Duomo asset ready')
  await j("qaW.teleport(37.1,-312.053,{yaw:Math.PI/2,pitch:0,zoom:1})")
  verify(await wait("!!document.querySelector('.entrance-prompt')"),'entry prompt')
  await j("document.querySelector('.entrance-prompt').click()")
  verify(await wait("qaW.getInterior()?.id==='giotto'&&!!qaW.insideAsset",150),'actual tower interior opens')
  await j(`(()=>{const w=qaW,t=w.towerClimb;w.active=false;w.keys.clear();function toward(x,z){let n=0;while(Math.hypot(x-t.x,z-t.z)>.020&&n++<2000){let dx=x-t.x,dz=z-t.z,d=Math.hypot(dx,dz),step=Math.min(.065,d);t.move(dx/d*step,dz/d*step)}if(n>=2000)throw Error('blocked '+JSON.stringify({x,z,p:t.progress,actual:[t.x,t.z]}))}function gate(up){toward(-4,-4);t.move(up?.065:0,up?0:.065)}window.qaToward=toward;window.qaGate=gate;window.qaDraw=(yaw,pitch)=>{w.insidePos={x:t.x,z:t.z};w.yaw=yaw;w.pitch=pitch;w.thirdPerson=false;w.updateCamera();w.publishPose(true);w.renderer.render(w.insideScene,w.walkCamera);return {x:t.x,z:t.z,step:t.step,rest:t.rest,y:t.y,near:w.walkCamera.near}};window.qaUp=()=>{gate(true);for(let a of [[4,-4],[4,4],[-4,4],[-4,-4]])toward(...a);return t.progress};window.qaDown=()=>{gate(false);for(let a of [[-4,4],[4,4],[4,-4],[-4,-4]])toward(...a);return t.progress};toward(2.6,t.spec.doorZ);toward(0,0);toward(-2.75,-2.75);toward(-4,-4);gate(true);toward(0,-4)})()`)
 }
 const shot=async (phase,label,expr)=>{let result=await j(expr);await delay(150);await snap(label+'-'+phase);results[phase].push({label,...result})}
 async function phase(mode){
  results[mode]=[];await ready()
  // Before forces the historical original near plane after the safe source patch;
  // both phases run the exact same camera poses and player route.
  const draw=(yaw,pitch)=>`qaDraw(${yaw},${pitch}); ${mode==='before'?"qaW.walkCamera.near=.35;qaW.walkCamera.updateProjectionMatrix();qaW.renderer.render(qaW.insideScene,qaW.walkCamera);":''} ({x:qaW.towerClimb.x,z:qaW.towerClimb.z,step:qaW.towerClimb.step,y:qaW.towerClimb.y,near:qaW.walkCamera.near})`
  await shot(mode,'lower-forward',draw(-Math.PI/2,0))
  await shot(mode,'lower-edge',`qaToward(0,-3.46); ${draw(Math.PI,0)}`)
  await shot(mode,'lower-edge-oblique',draw(-2.8,-.22))
  await shot(mode,'lower-turn',`qaToward(0,-4);qaToward(4,-4); ${draw(Math.PI,.10)}`)
  await j("qaToward(4,4);qaToward(-4,4);qaToward(-4,-4)")
  verify((await j("qaW.towerClimb.progress")).step===104,'rest1')
  await shot(mode,'rest1',`qaToward(-2.75,-2.75);qaToward(0,0); ${draw(0,0)}`)
  await j("qaToward(-2.75,-2.75);qaToward(-4,-4);qaGate(true);qaToward(0,-4)")
  await shot(mode,'upper-shaft',draw(Math.PI,-.55))
  await shot(mode,'upper-forward',draw(-Math.PI/2,0))
  if(mode==='after'){
    await j("qaToward(4,-4);qaToward(4,4);qaToward(-4,4);qaToward(-4,-4)")
    verify((await j("qaW.towerClimb.progress")).step===208,'rest2')
    for(const rest of [312,414]){const actual=await j("qaUp()");verify(actual.step===rest,'up '+JSON.stringify(actual))}
    await shot(mode,'roof',`qaToward(-2.75,-2.75);qaToward(0,0); ${draw(-Math.PI/2,0)}`)
    await j("qaToward(-2.75,-2.75);qaToward(-4,-4)")
    for(const rest of [312,208,104,0]){const actual=await j("qaDown()");verify(actual.step===rest,'down '+JSON.stringify(actual))}
    await j("qaToward(-2.75,-2.75);qaToward(0,0);qaToward(2.6,qaW.towerClimb.spec.doorZ);qaToward(5.85,qaW.towerClimb.spec.doorZ);qaDraw(-Math.PI/2,0);qaW.active=true")
    verify(await wait("!!document.querySelector('.entrance-prompt')"),'exit prompt')
    await j("document.querySelector('.entrance-prompt').click()")
    verify(await wait("!qaW.insideScene"),'actual exit')
    results.exit=await j("({near:qaW.walkCamera.near,inside:!!qaW.insideScene,position:qaW.body.translation()})")
    verify(Math.abs(results.exit.near-.35)<.001,'street near restored')
    // Capture the other agent's final basilica exterior in this same browser.
    await j("qaW.teleport(-44.7171,-519.9726,{yaw:1.3494525,pitch:.15,zoom:.79})");await delay(800)
    await writeFile('assets/qa-san-lorenzo-exterior-final.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
    await j("qaW.teleport(-206,-543,{yaw:-1.0737475,pitch:.53,zoom:.55})");await delay(800)
    await writeFile('assets/qa-san-lorenzo-chapel-final.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
  }
 }
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 const report=JSON.parse(await readFile('assets/blender/giotto-stair-repair-report.json','utf8')),sha=b=>createHash('sha256').update(b).digest('hex')
 if(process.argv.includes('--after-only')){verify(sha(await readFile(path))===report.stagedSHA,'active asset wrong');await phase('after')}
 else{
 await phase('before')
 verify(sha(await readFile(path))===report.oldSHA&&sha(await readFile(staged))===report.stagedSHA,'staged hash mismatch')
 await copyFile(path,'assets/blender/florence-giotto-interior.pre-stairs.glb')
 await copyFile(staged,path)
 console.log('GIOTTO STAIR GLB COMMITTED')
 await c('Page.reload',{ignoreCache:true});await phase('after')
 }
 verify(!errors.length,'browser errors')
 console.log(JSON.stringify({results,errors}));await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-giotto-stair-repair.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}

