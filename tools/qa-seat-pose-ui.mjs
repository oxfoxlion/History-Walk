import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9463
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'seat-pose-qa-'+Date.now()),'--window-size=1100,740','about:blank'],{windowsHide:true,stdio:'ignore'})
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
 const snap=async name=>{await delay(600);await writeFile('assets/qa-seat-pose-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('saved',name,await pose())}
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
 async function drag(dx,dy=0){const x=680,y=310;await rpc('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx,y:y+dy,buttons:1});await rpc('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+dx,y:y+dy,button:'left',buttons:0,clickCount:1});await delay(350)}
 async function firstPerson(){if(await ev("document.querySelector('.perspective-toggle')?.textContent.includes('隱藏角色')"))await key('KeyV','v')}
 async function sameSeat(before,requireYaw=true){const after=await pose();expect(await hasStand(),'look stood player up');expect(Math.hypot(before[0]-after[0],before[1]-after[1])<.03,'look moved seat');if(requireYaw)expect(Math.abs(before[2]-after[2])>20,'yaw did not turn');return after}
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:process.env.SEAT_QA_URL??'http://127.0.0.1:5173/'})
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('自由漫遊')&&!b.disabled)",120000)
 await landmark('百花大教堂');await wait("document.querySelector('.entrance-prompt')!==null");await selector('.entrance-prompt')
 await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('室內')")
 await firstPerson()
 await mapTeleport(16.35,6.58);await walkNear(16.35,6.58);console.log('Duomo approach',await pose(),await hasSit());expect(await hasSit(),'Duomo corrected seat missing')
 await sit();let a=await pose();expect(await hasStand(),'cathedral sit failed')
 expect(Math.abs(a[0]-15)<.1&&Math.abs(a[2]-90)<.1,'Duomo not facing altar +X '+a)
 await snap('duomo-first-facing-altar')
 await drag(-260,0);a=await sameSeat(a);await snap('duomo-first-drag-turn')
 await key('KeyV','v');await snap('duomo-third-side')
 await key('KeyE','e',850);a=await sameSeat(a);await snap('duomo-third-orbit')
 await key('KeyF','f',340);await sameSeat(a,false)
 await key('KeyC','c');expect(!await hasStand(),'Duomo C not standing')
 await click('地圖概覽');await wait("document.querySelector('main.overview')!==null");await landmark('中央市場')
 await wait("document.querySelector('.entrance-prompt')!==null");await selector('.entrance-prompt');await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('室內')")
 await mapTeleport(21,-41.3);await wait("document.querySelector('.entrance-prompt')?.textContent.includes('上樓')");await selector('.entrance-prompt');await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('二樓')")
 await mapTeleport(-11.36,-14.52);await walkNear(-11.36,-14.52);console.log('market approach',await pose(),await hasSit());expect(await hasSit(),'market chair missing');await sit();a=await pose();await snap('market-third-back')
 await key('KeyQ','q',780);a=await sameSeat(a);await snap('market-third-side')
 await firstPerson();await snap('market-first-facing-table')
 await drag(250,0);a=await sameSeat(a);await snap('market-first-turned')
 await key('KeyS','s',180);expect(!await hasStand(),'walking failed to stand')
 await click('地圖概覽');await wait("document.querySelector('main.overview')!==null");await click('自由漫遊');await wait("document.querySelector('.mini-map-svg')!==null");await zoom(true);await mapTeleport(32.17,30.2);await zoom();await mapTeleport(32.17,30.2);await walkNear(32.17,30.2);console.log('cafe approach',await pose(),await hasSit());expect(await hasSit(),'cafe prompt missing')
 await sit();a=await pose();await snap('cafe-first-facing-table')
 await key('KeyQ','q',650);a=await sameSeat(a);await snap('cafe-first-key-turn')
 await key('KeyV','v');await snap('cafe-third-side')
 await drag(-290,25);a=await sameSeat(a);await snap('cafe-third-orbit')
 await key('KeyR','r',350);await sameSeat(a,false);await snap('cafe-third-pitch')
 await key('KeyC','c');expect(!await hasStand(),'C failed standing')
 const relevant=errors.filter(e=>!/favicon|net::ERR_ABORTED/i.test(e));console.log('browser errors',JSON.stringify(relevant));expect(!relevant.length,'browser errors')
}finally{ws?.close();p.kill()}
