import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9465
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'sprint-ui-qa-'+Date.now()),'--window-size=1100,740','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws
try{
 let pages
 for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:'+port+'/json')).json();if(pages.length)break}catch{}await delay(200)}
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
 let seq=0,pending=new Map(),errors=[]
 ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id){const cb=pending.get(r.id);pending.delete(r.id);cb?.(r)}if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text);if(r.method==='Runtime.consoleAPICalled'&&r.params.type==='error')errors.push(r.params.args.map(a=>a.value??a.description).join(' '))}
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,r=>r.error?reject(Error(JSON.stringify(r.error))):resolve(r.result));ws.send(JSON.stringify({id,method,params}))})
 const ev=async expr=>{const r=await rpc('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async (expr,timeout=45000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expr))return;await delay(300)}throw Error('timed out '+expr)}
 const click=async text=>ev(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes(${JSON.stringify(text)}))?.click()`)
 const selector=async sel=>ev(`document.querySelector(${JSON.stringify(sel)})?.click()`)
 const hasSit=()=>ev("Array.from(document.querySelectorAll('.avatar-actions button')).some(b=>b.textContent.includes('坐下'))")
 const hasStand=()=>ev("Array.from(document.querySelectorAll('.avatar-actions button')).some(b=>b.textContent.includes('站起'))")
 const marker=()=>ev("document.querySelector('.mini-map-svg g[transform*=\"translate(\"][transform*=\"rotate(\"]')?.getAttribute('transform')")
 const pose=async()=>{const value=await marker();const m=value?.match(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)/);return m?m.slice(1).map(Number):null}
 const snap=async name=>{await delay(600);await writeFile('assets/qa-sprint-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('saved',name,await pose())}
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
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('自由漫遊')&&!b.disabled)",120000)
 await click('自由漫遊')
 await wait("document.querySelector('.speed select')!==null")
 const options=await ev("Array.from(document.querySelector('.speed select').options).map(o=>[o.value,o.textContent])")
 console.log('options',JSON.stringify(options));expect(options.length===4&&options.at(-1)[0]==='sprint'&&options.at(-1)[1].includes('60 km/h')&&options.at(-1)[1].includes('16.7 m/s'),'missing sprint option')
 await delay(2400)
 const pick=async value=>{await ev(`(()=>{const s=document.querySelector('.speed select');s.value='${value}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`);await delay(150)}
 async function move(shift=false){
   const start=await pose(),t=Date.now()
   if(shift)await rpc('Input.dispatchKeyEvent',{type:'keyDown',code:'ShiftLeft',key:'Shift',modifiers:8})
   await rpc('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyW',key:shift?'W':'w',modifiers:shift?8:0})
   await delay(1800)
   await rpc('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyW',key:shift?'W':'w',modifiers:shift?8:0})
   if(shift)await rpc('Input.dispatchKeyEvent',{type:'keyUp',code:'ShiftLeft',key:'Shift',modifiers:0})
   await delay(250)
   const end=await pose()
   return {metres:Math.hypot(end[0]-start[0],end[1]-start[1]),time:Date.now()-t,start,end,fps:await ev("document.querySelector('footer').textContent.match(/[0-9]+ FPS/g)?.at(-1)")}
 }
 await pick('run');const run=await move();await snap('run');console.log('run',JSON.stringify(run))
 await click('返回起點');await delay(300);await pick('sprint');const fast=await move();await snap('sprint');console.log('sprint',JSON.stringify(fast))
 await click('返回起點');await delay(300);await pick('slow');const shift=await move(true);console.log('Shift from slow',JSON.stringify(shift))
 expect(fast.metres>run.metres*1.35,'sprint not faster')
 expect(shift.metres>run.metres*1.35,'Shift not sprint')
 await click('空拍模式');await wait("document.querySelector('.flight-status select')!==null");expect(await ev("document.querySelector('.flight-status select').options.length===6"),'flight selector changed')
 await click('自由漫遊');await wait("document.querySelector('.speed select')!==null")
 await pick('sprint');await selector('.perspective-toggle');await rpc('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyW',key:'w'});await delay(650);await snap('third-person-sprint');await rpc('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyW',key:'w'})
 const relevant=errors.filter(e=>!/favicon|net::ERR_ABORTED/i.test(e));console.log('browser errors',JSON.stringify(relevant));expect(!relevant.length,'browser errors')
}finally{ws?.close();p.kill()}
