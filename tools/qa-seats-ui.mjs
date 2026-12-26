import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9461
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'seat-ui-qa-'+Date.now()),'--window-size=1100,740','about:blank'],{windowsHide:true,stdio:'ignore'})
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
 const snap=async name=>{await delay(600);await writeFile('assets/qa-seats-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('saved',name,await pose())}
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
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:process.env.SEAT_QA_URL??'http://127.0.0.1:5173/'})
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('自由漫遊')&&!b.disabled)",120000)
 await click('自由漫遊');await delay(600)
 expect(!await hasSit(),'seat offered on empty ground');await key('KeyC','c');expect(!await hasStand(),'C seated player on empty ground');await snap('empty-no-prompt')
 // Approach an empty modeled cafe chair using the actual minimap.
 await zoom();await mapTeleport(32.17,30.2);await walkNear(32.17,30.2);console.log('cafe approach',await pose(),await hasSit())
 expect(await hasSit(),'no cafe seat prompt');await snap('cafe-approach')
 await sit();expect(await hasStand(),'sit button did not seat')
 let seated=await pose();expect(Math.hypot(seated[0]-33.44,seated[1]-30.2)<1.0,'seat alignment '+seated)
 await key('KeyV','v');await snap('cafe-seated-third')
 await key('Space',' ');expect(await hasStand(),'Space moved seated player')
 await key('KeyC','c');expect(!await hasStand(),'C did not stand')
 let standing=await pose();expect(Math.hypot(standing[0]-seated[0],standing[1]-seated[1])>.7,'stand stayed inside furniture')
 await sit();await key('KeyS','s',180);expect(!await hasStand(),'walking did not stand');await snap('cafe-stand')
 // Only the occupied south chair is within reach from this specific approach.
 await mapTeleport(34.35,33.05);await walkNear(34.35,33.05);console.log('occupied cafe approach',await pose(),await hasSit())
 expect(!await hasSit(),'occupied chair was offered');await key('KeyC','c');expect(!await hasStand(),'occupied chair sat');await snap('cafe-occupied')
 // Real tram shelter geometry, approach near the first mapped stop bench.
 await zoom(true);await mapTeleport(-680.90,-650.13);await zoom();await mapTeleport(-680.90,-650.13);await walkNear(-680.90,-650.13)
 console.log('tram approach',await pose(),await hasSit());expect(await hasSit(),'tram seat missing')
 await sit();expect(await hasStand(),'tram sitting failed');await snap('tram-seated')
 // Starting a tour while seated must clear the action and transfer safely.
 await click('導覽模式');await wait("document.querySelector('.tour-route-option')!==null");await selector('.tour-route-option')
 await wait("document.querySelector('.tour-stack')!==null");expect(!await hasStand(),'tour retained seated state');await snap('tour-standing')
 await click('地圖概覽');await wait("document.querySelector('main.overview')!==null");await landmark('中央市場')
 await wait("document.querySelector('.entrance-prompt')!==null");await selector('.entrance-prompt')
 await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('室內')")
 await mapTeleport(21,-41.3);await wait("document.querySelector('.entrance-prompt')?.textContent.includes('上樓')")
 await selector('.entrance-prompt');await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('二樓')")
 await mapTeleport(-11.36,-14.52);console.log('market approach',await pose(),await hasSit());expect(await hasSit(),'market upper seat missing')
 await sit();expect(await hasStand(),'market seating failed');await snap('market-upper-seated')
 // Minimap reposition and floor transition reset the seated pose.
 await mapTeleport(21,-41.3);await wait("document.querySelector('.entrance-prompt')?.textContent.includes('下樓')")
 expect(!await hasStand(),'indoor teleport retained seated state')
 await selector('.entrance-prompt');await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('一樓')")
 expect(!await hasStand(),'floor transition retained seated state');await snap('market-lower-standing')
 const relevant=errors.filter(e=>!/favicon|net::ERR_ABORTED/i.test(e));console.log('browser errors',JSON.stringify(relevant));expect(!relevant.length,'browser errors')
}finally{ws?.close();p.kill()}
