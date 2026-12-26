import {spawn} from 'node:child_process'
import {writeFile,readFile,copyFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9262,path='public/models/florence-signoria-statues.glb',staged='assets/blender/florence-signoria-statues.neptune-fixed.glb'
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'neptune-stripes-'+Date.now()),'--window-size=1912,907','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(150)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/qa-neptune-lines-'+name+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=30)=>{for(let i=0;i<n;i++){try{if(await j(expr))return true}catch{}await delay(350)}return false}
 const ready=async()=>{if(!await wait("document.querySelectorAll('.map-landmark-pin').length>5",120))throw Error('map load not ready');await j("document.querySelectorAll('.modes button')[1].click()");await delay(650);await j("(()=>{let el=document.querySelector('main'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaW=v;return true}q=q.next}return false})()");if(!await wait("qaW.assets.has('florence-signoria-statues.glb')"))throw Error('Statue unavailable');return await j("(()=>{qaW.scene.traverse(o=>{if(o.isMesh&&/Neptune.*laurel-like_crown/.test(o.name))window.qaCrown=o});const a=qaCrown.geometry.attributes.position;let min=Infinity,max=-Infinity,bad=0;for(let i=0;i<a.count;i++){const v=a.getY(i);min=Math.min(min,v);max=Math.max(max,v);if(v<0)bad++}return {min,max,bad,count:a.count,name:qaCrown.name,material:qaCrown.material.name}})()")}
 const verify=(v,s)=>{if(!v)throw Error(s)}
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 const poses=[['plaque',42.473713,47.77983,Math.atan2(42.473713-61.25,47.77983-52.1),.13,1.75],['front',48.5,49.8,Math.atan2(48.5-61.25,49.8-52.1),.23,1.45],['side',53,41,Math.atan2(53-61.25,41-52.1),.24,1.35],['low',55,52.1,-Math.PI/2,.57,1]]
 async function camera(p){const [name,x,z,yaw,pitch,zoom]=p;const r=await j("qaW.teleport("+x+","+z+",{yaw:"+yaw+",pitch:"+pitch+",zoom:"+zoom+"})");await delay(800);return r}
 results.before={crown:await ready(),poses:[]}
 verify(results.before.crown.bad===320&&results.before.crown.min===-1,'Expected actual corrupt crown array')
 for(const p of poses){const r=await camera(p);await snap(p[0]+'-before');results.before.poses.push({name:p[0],pose:r})}
 await camera(poses[0]);await j("qaCrown.visible=false;qaW.dirty=true");await delay(550);await snap('plaque-hide-crown-control');await j("qaCrown.visible=true;qaW.dirty=true")
 // The original scene S is proven corrupt. Deploy only the staged view replacement.
 const report=JSON.parse(await readFile('assets/blender/neptune-crown-position-repair.json','utf8')),sha=b=>createHash('sha256').update(b).digest('hex')
 verify(sha(await readFile(path))===report.beforeSHA256,'Live GLB changed while preparing patch')
 verify(sha(await readFile(staged))===report.afterSHA256,'Staged GLB hash mismatch')
 await copyFile(path,'assets/blender/florence-signoria-statues.pre-neptune-position-fix.glb')
 await copyFile(staged,path)
 console.log('PATCH COMMITTED')
 await delay(350);await c('Page.reload',{ignoreCache:true})
 results.after={crown:await ready(),poses:[]}
 verify(results.after.crown.bad===0&&results.after.crown.min>.99999,'Patched crown browser geometry wrong')
 for(const p of poses){const r=await camera(p);await snap(p[0]+'-after');results.after.poses.push({name:p[0],pose:r})}
 results.footer=await j("document.querySelector('main>footer').innerText")
 console.log(JSON.stringify({results,errors}))
 if(errors.length)throw Error('Browser errors')
 await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-neptune-lines.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
