import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-port=9437','--user-data-dir='+join(process.env.TEMP,'flight-ui-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
 let pages;
 for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9437/json')).json();if(pages.length)break}catch{}await delay(200)}
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
 let seq=0,pending=new Map(),errors=[];
 ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id){const cb=pending.get(r.id);pending.delete(r.id);cb?.(r)} if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text)};
 const rpc=(method,params={})=>new Promise((res,rej)=>{const id=++seq;pending.set(id,r=>r.error?rej(Error(JSON.stringify(r.error))):res(r.result));ws.send(JSON.stringify({id,method,params}))});
 const ev=async expr=>{let r=await rpc('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const wait=async (expr,timeout=90000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expr))return;await delay(500)}throw Error('timed out '+expr)};
 const click=async t=>{await ev(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes(${JSON.stringify(t)})).click()`)};
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:'http://127.0.0.1:5173/'});
 await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('自由漫遊')&&!b.disabled)");
 await click('自由漫遊');await delay(2000);
 const marker=()=>ev("document.querySelector('.mini-map-svg [transform*=\"translate(\"][transform*=\"rotate(\"]')?.getAttribute('transform')");
 const walk0=await marker();
 console.log('walk initial',walk0);
 await click('空拍模式');await wait("document.querySelector('.flight-status select')!==null");
 const altitude=async()=>Number((await ev("document.querySelector('[aria-label=空拍資訊]').textContent")).match(/\d+/)[0]);
 const speed=()=>ev("document.querySelector('[aria-label=飛行速度]').value");
 async function wheel(d,n=1){if(n===1)await rpc('Input.dispatchMouseEvent',{type:'mouseWheel',x:650,y:350,deltaX:0,deltaY:d});else await ev(`(()=>{let c=document.querySelector('canvas');for(let i=0;i<${n};i++)c.dispatchEvent(new WheelEvent('wheel',{deltaY:${d},cancelable:true,bubbles:true}))})()`);await delay(600)}
 const first=await altitude();await wheel(-100);const up=await altitude();await wheel(100);const down=await altitude();
 if(up<=first||down>=up||await speed()!=='25')throw Error('wheel failure');
 console.log('wheel first,up,down:',first,up,down,'speed',await speed());
 await ev("(()=>{let s=document.querySelector('[aria-label=飛行速度]');s.value='90';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
 await wait("document.querySelector('[aria-label=飛行速度]').value==='90'");
 await wheel(160,45);
 const floor=await altitude();if(floor!==4)throw Error('low altitude '+floor);
 await wheel(-160,50);const high=await altitude();if(high!==650)throw Error('high altitude '+high);
 console.log('clamps',floor,high,'speed',await speed());
 await click('重置空拍');await delay(500);
 if(await altitude()!==100||await speed()!=='90')throw Error('reset');
 await writeFile('assets/qa-flight-wheel-speed.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await click('自由漫遊');await delay(800);const walk1=await marker();if(!walk0||walk1!==walk0)throw Error('walk body changed '+walk0+' vs '+walk1);
 await wheel(-100);await delay(500);const walk2=await marker();if(walk1!==walk2)throw Error('walking wheel moved body');
 console.log('walk preserved',walk1, 'errors',JSON.stringify(errors));if(errors.length)throw Error('browser exception');
}finally{ws?.close();p.kill()}
