import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const root='C:/PunPun/history-walk',port=19413,sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'dialogue-turns-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let tab;for(let i=0;i<65;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await sleep(250)}if(!tab)throw Error('Chrome not ready')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail})
 let seq=0;const pending=new Map();ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async q=>{for(let i=0;i<90;i++){try{if(await ev(q))return}catch{}await sleep(650)}throw Error('timeout '+q)}
 const shot=async n=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(join(root,'assets','qa-historical-turns-'+n+'.png'),Buffer.from(r.data,'base64'))}
 const click=sel=>ev(`document.querySelector(${JSON.stringify(sel)})?.click()`)
 const keyParams=(k)=>({key:k,code:k.length===1&&/[a-z]/i.test(k)?'Key'+k.toUpperCase():k.length===1&&/[0-9]/.test(k)?'Digit'+k:k,windowsVirtualKeyCode:k==='Enter'?13:k==='Escape'?27:k==='ArrowDown'?40:k==='ArrowUp'?38:k.toUpperCase().charCodeAt(0)})
 const key=async(k,ms=70)=>{const p=keyParams(k);await c('Input.dispatchKeyEvent',{type:'keyDown',...p});await sleep(ms);await c('Input.dispatchKeyEvent',{type:'keyUp',...p});await sleep(200)}
 const pose=async()=>{let s=await ev(`[...document.querySelectorAll('.mini-map-svg g[transform][pointer-events="none"]')].at(-1)?.getAttribute('transform')||''`),m=s.match(/translate\(([-.\d]+) ([-.\d]+)\)/);return m?{x:+m[1],z:+m[2]}:null}
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 const phase=()=>ev(`document.querySelector('.historic-dialogue')?.dataset.phase`)
 const getInfo=()=>ev(`(()=>{let d=document.querySelector('.historic-dialogue'),r=document.querySelector('.historic-response'),n=document.querySelector('.historic-notes');return {phase:d?.dataset.phase,response:r?.textContent??null,choices:document.querySelectorAll('.historic-choices button').length,highlight:[...document.querySelectorAll('.historic-choices button')].findIndex(x=>x.getAttribute('aria-pressed')==='true'),sources:document.querySelectorAll('.historic-sources a').length,notesBelow:r&&n?n.getBoundingClientRect().top>=r.getBoundingClientRect().bottom:false,rect:d?.getBoundingClientRect().toJSON(),focus:document.activeElement?.className,grid:document.querySelector('.historic-choices')?getComputedStyle(document.querySelector('.historic-choices')).gridTemplateColumns:null}})()`)
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/'})
 await wait("[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes('Accademia'))")
 await ev("[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes('Accademia')).click()");await sleep(4500);await wait("!!document.querySelector('.entrance-prompt:not(:disabled)')");await click('.entrance-prompt');await sleep(4500)
 await wait("!!document.querySelector('.mini-map-svg g[transform]')")
 async function near(){await ev(`(()=>{let s=document.querySelector('.mini-map-svg'),p=new DOMPoint(4.7,-43.9).matrixTransform(s.getScreenCTM());s.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:p.x,clientY:p.y}))})()`);await sleep(800);await wait("!!document.querySelector('.historic-talk-prompt')")}
 await near();await key('t');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 results.greeting=await getInfo();if(results.greeting.choices!==0||!results.greeting.response||!results.greeting.notesBelow)throw Error('Initial greeting was not a distinct NPC turn');await shot('greeting')
 const p=keyParams('Enter');await c('Input.dispatchKeyEvent',{type:'keyDown',...p});await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='choices'")
 await c('Input.dispatchKeyEvent',{type:'keyDown',autoRepeat:true,...p});await sleep(250);await c('Input.dispatchKeyEvent',{type:'keyUp',...p});await sleep(300)
 results.choices=await getInfo();if(results.choices.phase!=='choices'||results.choices.choices!==6||results.choices.response!==null||results.choices.highlight!==0||results.choices.grid?.split(' ').length!==1)throw Error('Enter did not present distinct single-column choices or repeat was not suppressed')
 await key('ArrowDown');if((await getInfo()).highlight!==1)throw Error('Arrow selection failed')
 await key('3');if((await getInfo()).highlight!==2)throw Error('Numeric highlight failed');await shot('choices')
 await key('Enter');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 results.answer=await getInfo();if(results.answer.choices!==0||!results.answer.response||results.answer.response===results.greeting.response||!results.answer.notesBelow||!results.answer.sources)throw Error('Distinct NPC response/source notes missing')
 await shot('answer');let before=await pose();await key('w',600);let locked=await pose();results.lockedDistance=distance(before,locked);if(results.lockedDistance>.06)throw Error('Player moved during dialog')
 await key('Enter');if(await phase()!=='choices')throw Error('Next player turn failed')
 await key('Escape');await wait("!document.querySelector('.historic-dialogue')");await key('w',330);let resumed=await pose();results.resumedDistance=distance(locked,resumed);if(results.resumedDistance<.03)throw Error('Player did not resume moving')
 await near();await click('.historic-talk-prompt');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 await c('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await c('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await sleep(500)
 const tap=async sel=>{const pt=await ev(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});await sleep(100);await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(220)}
 await tap('.historic-continue');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='choices'")
 results.narrowChoices=await getInfo();if(results.narrowChoices.choices!==6||results.narrowChoices.grid?.split(' ').length!==1||results.narrowChoices.rect.right>390.5||results.narrowChoices.rect.bottom>844)throw Error('Narrow choices overflow or not a single column')
 await shot('narrow-choices');await tap('.historic-choices button');await wait("document.querySelector('.historic-dialogue')?.dataset.phase==='speech'")
 results.narrowAnswer=await getInfo();if(!results.narrowAnswer.sources||results.narrowAnswer.choices!==0||!results.narrowAnswer.notesBelow)throw Error('Touch answer did not switch turns')
 await shot('narrow-answer');await tap('.historic-close');await wait("!document.querySelector('.historic-dialogue')");results.touchClosed=true
 if(errors.length)throw Error(errors.join(';'))
 console.log(JSON.stringify({results,errors}))
 await c('Browser.close')
}finally{await writeFile(join(root,'assets','qa-historical-turns.json'),JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}