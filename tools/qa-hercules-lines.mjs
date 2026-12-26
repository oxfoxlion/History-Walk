import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),phase=process.argv[2]||'before',port=9262
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'hercules-stripes-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results=[]
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(150)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/qa-hercules-lines-'+name+'-'+phase+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=25)=>{for(let i=0;i<n;i++){if(await j(expr))return true;await delay(350)}return false}
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 if(!await wait("document.querySelectorAll('.map-landmark-pin').length>5",90))throw Error('not ready')
 await j("document.querySelectorAll('.modes button')[1].click()");await delay(600)
 await j("(()=>{let el=document.querySelector('main'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaW=v;return true}q=q.next}return false})()")
 await wait("qaW.assets.has('florence-signoria-statues.glb')")
 console.log(await j("(()=>{let a=[];qaW.scene.traverse(o=>{if(o.isMesh&&/hercules|cacus/i.test(o.name))a.push({name:o.name,uuid:o.uuid,position:o.getWorldPosition(o.position.clone()).toArray(),material:o.material.name,vertex:o.geometry.attributes.position.count});});return a})()"))
 const locs=[['front',45,95.7,-1.59,.33,1.25],['side',47,102,-.819,.36,1.1],['low',50,96,-1.57,.77,1],['oblique',46,90,-2.229,.33,1.25],['far-level',36,95.85,-1.57,.08,1.7],['grazing',52.1,103,-.202,.38,1.1],['north-side',50,88,-2.73,.35,1.1]]
 for(const [name,x,z,yaw,pitch,zoom] of locs){
  const r=await j("qaW.teleport("+x+","+z+",{yaw:"+yaw+",pitch:"+pitch+",zoom:"+zoom+"})");await delay(600);await snap(name);results.push({name,pose:r})
 }
 // With identical camera, hide ONLY repaired GLB group to expose any duplicate under it.
 if(phase==='before'){
  const r=await j("qaW.teleport(45,95.7,{yaw:-1.59,pitch:.33,zoom:1.25})");
  await j("qaW.assets.get('florence-signoria-statues.glb').visible=false;qaW.dirty=true");await delay(500);await snap('hidden');await j("qaW.assets.get('florence-signoria-statues.glb').visible=true;qaW.dirty=true")
 }
 console.log(JSON.stringify({results,errors}))
 await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-hercules-lines-'+phase+'.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
