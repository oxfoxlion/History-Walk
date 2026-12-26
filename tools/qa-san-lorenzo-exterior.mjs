import {spawn} from 'node:child_process';import {writeFile} from 'node:fs/promises';import {join} from 'node:path';import data from '../src/content/san-lorenzo-exterior.json' with {type:'json'}
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=9494,chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'san-lorenzo-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={}
try{
 let tab;for(let i=0;i<90;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(250)}if(!tab)throw Error('No browser')
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0;const pending=new Map()
 ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.text+': '+m.params.exceptionDetails?.exception?.description)}
 const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
 const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async q=>{for(let j=0;j<140;j++){try{if(await ev(q))return}catch{}await delay(500)}throw Error('timeout '+q)}
 const shot=async n=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-san-lorenzo-exterior-'+n+'.png',Buffer.from(r.data,'base64'))}
 const pose=()=>ev(`(()=>{let p=document.querySelector('.minimap-player');return {x:Number(p.dataset.playerX),z:Number(p.dataset.playerZ),yaw:Number(p.dataset.playerYaw),footer:document.querySelector('footer')?.innerText}})()`)
 const pick=async(title,target,name)=>{await wait(`[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes(${JSON.stringify(title)}))`);await ev(`[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes(${JSON.stringify(title)})).click()`);await wait("Boolean(document.querySelector('.shell.walking')&&document.querySelector('.minimap-player'))");await delay(1200);const p=await pose();console.log(name,p);results[name]=p;if(Math.hypot(target.x-p.x,target.z-p.z)>.35||Math.abs(Math.atan2(Math.sin(target.yaw-p.yaw),Math.cos(target.yaw-p.yaw)))>.045)throw Error(name+' incorrect view');await shot(name);return p}
 await c('Page.enable');await c('Runtime.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/'})
 const start=await pick('Basilica di San Lorenzo',data.visit,'pin')
 await delay(850);await shot('facade')
 async function walk(key,time){await c('Input.dispatchKeyEvent',{type:'keyDown',key,code:'Key'+key.toUpperCase(),windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)});await delay(time);await c('Input.dispatchKeyEvent',{type:'keyUp',key,code:'Key'+key.toUpperCase(),windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)});await delay(250)}
 await walk('w',900);await walk('d',600);const after=await pose();results.walk=after;if(Math.hypot(after.x-start.x,after.z-start.z)<.2)throw Error('Plaza movement blocked');await shot('walk')
 await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("Boolean(document.querySelector('.map-landmark-pin'))")
 await pick('Cappelle Medicee',data.mediciVisit,'chapel')
 await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("Boolean(document.querySelector('.map-landmark-pin'))");results.mapReturn=true;if(errors.length)throw Error(errors.join(';'));console.log('SAN_LORENZO_QA_PASS',JSON.stringify(results))
 await c('Browser.close')
}finally{await writeFile('assets/qa-san-lorenzo-exterior.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
