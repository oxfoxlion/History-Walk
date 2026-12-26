import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9467
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'npc-focus-ui-qa-'+Date.now()),'--window-size=1100,740','about:blank'],{windowsHide:true,stdio:'ignore'})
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
 const closeOnly=process.env.NPC_QA_CLOSE_ONLY==='1'
 const snap=async name=>{await delay(600);await writeFile('assets/qa-npc-focus-framed-'+(closeOnly?'close-':'')+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('saved',name,await pose())}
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
 const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
 const currentYaw=async()=>-(await pose())[2]*Math.PI/180
 async function drag(dx,dy=0){const x=dx<0?670:340,y=280;await rpc('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx,y:y+dy,buttons:1});await rpc('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+dx,y:y+dy,button:'left',buttons:0,clickCount:1});await delay(350)}
 async function aimAway(yaw){for(let i=0;i<6;i++){const d=diff(yaw,await currentYaw());if(Math.abs(d)<.18)return;await drag(Math.max(-315,Math.min(315,-d/.003)))}}
 const prompt=()=>ev("document.querySelector('.historic-talk-prompt')?.getAttribute('aria-label')")
 const open=async(name,actor,away,third=false,checkTurn=true)=>{
   await wait("document.querySelector('.historic-talk-prompt')!==null")
   expect((await prompt()).includes(actor),'wrong actor '+await prompt())
   await aimAway(away);const before=await pose();await snap(name+'-before')
   await key('KeyT','t');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
   const after=await pose();expect(Math.hypot(after[0]-before[0],after[1]-before[1])<.04,'dialogue teleported player')
   if(checkTurn)expect(Math.abs(diff(-after[2]*Math.PI/180,-before[2]*Math.PI/180))>.70,'dialogue failed turn '+JSON.stringify({before,after}))
   expect((await ev("document.querySelector('#historic-dialogue-title')?.textContent")).includes(actor),'actor changed')
   console.log(name,JSON.stringify({before,after,third,actor}))
   await snap(name+'-after')
   return after
 }
 async function close(){await key('Escape','Escape');await wait("!document.querySelector('.historic-dialogue')")}
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:process.env.NPC_QA_URL??'http://127.0.0.1:5173/'})
 if(!closeOnly){
 await landmark('學院美術館');await wait("!document.querySelector('[data-home-overview]')",120000)
 await wait("document.querySelector('.entrance-prompt:not(:disabled)')!==null");await selector('.entrance-prompt')
 await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('室內')")
 await mapTeleport(4.7,-43.9);await wait("document.querySelector('.historic-talk-prompt')!==null")
 let fixed=await open('indoor-first','米開朗基羅',Math.PI/2)
 await key('Enter','Enter');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='choices'")
 await selector('.historic-choices button');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 expect(await ev("document.querySelectorAll('.historic-sources a').length>0"),'dialogue sources lost')
 await key('KeyW','w',490);expect(Math.hypot((await pose())[0]-fixed[0],(await pose())[1]-fixed[1])<.04,'walking during dialogue')
 await close();const beforeResume=await currentYaw();await drag(-240,0);expect(Math.abs(diff(await currentYaw(),beforeResume))>.25,'look did not resume')
 await mapTeleport(4.7,-43.9);await wait("document.querySelector('.historic-talk-prompt')!==null");await selector('.perspective-toggle')
 await open('indoor-third','米開朗基羅',Math.PI/2,true)
 await close()
 await click('地圖概覽');await wait("document.querySelector('main.overview')!==null")
 }
 await landmark('喬托鐘樓');await wait("document.querySelector('.mini-map-svg')!==null")
 await zoom();await mapTeleport(45,-306.5)
 for(const [x,z] of [[44,-305.8],[46,-306],[45,-307]]){if(await prompt())break;await mapTeleport(x,z)}
 await wait("document.querySelector('.historic-talk-prompt')!==null")
 if(!await ev("document.querySelector('.perspective-toggle')?.getAttribute('aria-pressed')==='true'"))await selector('.perspective-toggle')
 const aligned=await open('outdoor-probe','喬托',Math.PI,true,false)
 await close();await wait("document.querySelector('.historic-talk-prompt')!==null")
 await open('outdoor-third','喬托',-aligned[2]*Math.PI/180+Math.PI,true)
 await close();expect(await ev("document.querySelector('.perspective-toggle')?.getAttribute('aria-pressed')==='true'"),'third-person preference lost when dialogue closed');await snap('outdoor-third-closed');const awayAfter=await currentYaw();await drag(-210,0);expect(Math.abs(diff(await currentYaw(),awayAfter))>.20,'outdoor look not restored')
 const relevant=errors.filter(e=>!/favicon|net::ERR_ABORTED/i.test(e));console.log('browser errors',JSON.stringify(relevant));expect(!relevant.length,'browser errors')
}finally{ws?.close();p.kill()}
