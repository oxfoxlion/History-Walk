import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9466
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'guide-speed-qa-'+Date.now()),'--window-size=1100,740','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws
try{
 let pages
 for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:'+port+'/json')).json();if(pages.length)break}catch{}await delay(200)}
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
 let seq=0,pending=new Map(),errors=[]
 ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id){const cb=pending.get(r.id);pending.delete(r.id);cb?.(r)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text);if(r.method==='Runtime.consoleAPICalled'&&r.params.type==='error')errors.push(r.params.args.map(a=>a.value??a.description).join(' '))}
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,r=>r.error?reject(Error(JSON.stringify(r.error))):resolve(r.result));ws.send(JSON.stringify({id,method,params}))})
 const ev=async expr=>{const r=await rpc('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async (expr,timeout=45000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev('Boolean('+expr+')'))return;await delay(300)}throw Error('timed out '+expr)}
 const click=async text=>ev(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes(${JSON.stringify(text)}))?.click()`)
 const selector=async sel=>ev(`document.querySelector(${JSON.stringify(sel)})?.click()`)
 const hasSit=()=>ev("Array.from(document.querySelectorAll('.avatar-actions button')).some(b=>b.textContent.includes('坐下'))")
 const hasStand=()=>ev("Array.from(document.querySelectorAll('.avatar-actions button')).some(b=>b.textContent.includes('站起'))")
 const marker=()=>ev("document.querySelector('.mini-map-svg g[transform*=\"translate(\"][transform*=\"rotate(\"]')?.getAttribute('transform')")
 const pose=async()=>{const value=await marker();const m=value?.match(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)/);return m?m.slice(1).map(Number):null}
 const snap=async name=>{await delay(600);await writeFile('assets/qa-guide-speed-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('saved',name,await pose())}
 const mapTeleport=async(x,z)=>{await ev(`(()=>{const s=document.querySelector('.mini-map-svg'),p=new DOMPoint(${x},${z}).matrixTransform(s.getScreenCTM());s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:p.x,clientY:p.y}))})()`);await delay(450)}
 const zoom=async(full=false)=>{if(full){await selector('.minimap-tools button:nth-child(2)');await delay(100)}else for(let i=0;i<3;i++){await selector('.minimap-tools button:last-child');await delay(120)}}
 const key=async(code,key,held=0)=>{await rpc('Input.dispatchKeyEvent',{type:'keyDown',code,key});await delay(held);await rpc('Input.dispatchKeyEvent',{type:'keyUp',code,key});await delay(300)}
 const walkNear=async(x,z)=>{
   for(let i=0;i<5;i++){
     const p=await pose(),dx=x-p[0],dz=z-p[1],yaw=-p[2]*Math.PI/180
     if(Math.hypot(dx,dz)<.40)return
     const right=Math.cos(yaw)*dx-Math.sin(yaw)*dz,forward=-Math.sin(yaw)*dx-Math.cos(yaw)*dz
     const dominant=Math.abs(right)>Math.abs(forward)?['KeyD','KeyA','d','a',right]:['KeyW','KeyS','w','s',forward]
     await key(dominant[4]>=0?dominant[0]:dominant[1],dominant[4]>=0?dominant[2]:dominant[3],Math.min(450,Math.max(70,Math.abs(dominant[4])/4.2*1000)))
   }
 }
 const sit=()=>click('坐下 (C)')
 const landmark=async name=>{await wait(`Array.from(document.querySelectorAll('.map-landmark-pin')).some(b=>b.getAttribute('aria-label').includes(${JSON.stringify(name)}))`);await ev(`Array.from(document.querySelectorAll('.map-landmark-pin')).find(b=>b.getAttribute('aria-label').includes(${JSON.stringify(name)})).click()`);await wait("document.querySelector('main.walking')!==null")}
 const expect=(bool,msg)=>{if(!bool)throw Error(msg)}

 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:process.env.SPRINT_QA_URL??'http://127.0.0.1:5173/'})
 await wait("!document.querySelector('.modes button:nth-child(4)')?.disabled && document.querySelector('.modes button:nth-child(4)')",120000)
 await selector('.modes button:nth-child(4)')
 await wait("document.querySelector('.tour-modal')?.open")
 await selector('.tour-route-option:nth-child(2)')
 await wait("document.querySelector('.tour-primary')&&document.querySelector('.speed select')&&document.querySelector('.minimap-player')",120000)
 await selector('.tour-style button:nth-child(2)')
 await selector('.tour-primary');await wait("document.querySelector('.tour-auto.is-active')",120000)
 const pick=async value=>{await ev(`(()=>{const s=document.querySelector('.speed select');s.value='${value}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`);await delay(180)}
 const measure=async()=>{const start=await pose(),t=Date.now();await delay(1800);const end=await pose();return {metres:Math.hypot(end[0]-start[0],end[1]-start[1]),elapsed:Date.now()-t,start,end}}
 await pick('normal');const normal=await measure();console.log('normal auto',JSON.stringify(normal))
 await pick('sprint');const sprint=await measure();console.log('sprint auto',JSON.stringify(sprint))
 expect(sprint.metres/sprint.elapsed>normal.metres/normal.elapsed*1.8,'auto sprint not faster')
 expect(await ev("document.querySelector('.speed select').value==='sprint'"),'sprint UI lost')
 await snap('active')
 await wait("document.querySelector('.tour-primary')&&!document.querySelector('.tour-auto')",120000)
 const final=await pose(),heading=await ev("document.querySelector('.tour-instruction')?.textContent"),distance=Math.hypot(final[0]-34.307,final[1]-179.407)
 expect(distance<=31,'did not reach intended Uffizi stop '+distance)
 await delay(800);const resting=await pose();expect(Math.hypot(resting[0]-final[0],resting[1]-final[1])<.3,'did not stop at guide landmark')
 console.log('arrived',JSON.stringify({final,distance,heading}))
 await snap('arrived')
 await selector('.tour-style button:nth-child(1)')
 expect(await ev("document.querySelector('.tour-style button:nth-child(1)').getAttribute('aria-pressed')==='true'"),'manual toggle failed')
 await selector('.modes button:nth-child(3)');await wait("document.querySelector('.flight-status select')")
 expect(await ev("document.querySelector('.flight-status select').options.length===6"),'flight speed changed')
 await selector('.modes button:nth-child(2)');await wait("document.querySelector('.speed select')")
 expect(await ev("document.querySelector('.speed select').value==='sprint'"),'walk speed not restored')
 const relevant=errors.filter(e=>!/favicon|net::ERR_ABORTED/i.test(e));console.log('browser errors',JSON.stringify(relevant));expect(!relevant.length,'browser errors')
}finally{ws?.close();p.kill()}
