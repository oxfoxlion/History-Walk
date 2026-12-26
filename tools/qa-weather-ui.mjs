import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port=9459','--user-data-dir='+join(process.env.TEMP,'weather-ui-qa-'+Date.now()),'--window-size=960,680','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws
try{
 let pages
 for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9459/json')).json();if(pages.length)break}catch{}await delay(200)}
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
 let seq=0,pending=new Map(),errors=[]
 ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id){const cb=pending.get(r.id);pending.delete(r.id);cb?.(r)}
   if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails.text)
   if(r.method==='Runtime.consoleAPICalled'&&['error','assert'].includes(r.params.type)){const err=r.params.args.map(a=>a.value??a.description).join(' ');errors.push(err);console.log('CONSOLE ERROR',err.slice(0,1800))}
   if(r.method==='Log.entryAdded'&&r.params.entry.level==='error'){errors.push(r.params.entry.text);console.log('LOG ERROR',r.params.entry.text.slice(0,1200))}
 }
 const rpc=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,r=>r.error?reject(Error(JSON.stringify(r.error))):resolve(r.result));ws.send(JSON.stringify({id,method,params}))})
 const ev=async expr=>{const r=await rpc('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const wait=async (expr,timeout=120000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await ev(expr))return;await delay(500)}throw Error('timed out '+expr)}
 const click=async text=>ev(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)}||b.textContent.includes(${JSON.stringify(text)}))?.click()`)
 const selector=async sel=>ev(`document.querySelector(${JSON.stringify(sel)})?.click()`)
 const weather=()=>selector('.weather-trigger')
 const choose=async text=>{await wait("document.querySelector('.weather-popover')!==null");await click(text);await delay(500)}
 const snap=async name=>{await delay(900);await writeFile('assets/qa-weather-'+name+'.png',Buffer.from((await rpc('Page.captureScreenshot',{format:'png'})).data,'base64'));console.log('saved',name,await ev("document.querySelector('.weather-clock')?.textContent"),await ev("document.querySelector('main')?.className"))}
 await rpc('Runtime.enable');await rpc('Log.enable');await rpc('Page.enable');await rpc('Page.navigate',{url:'http://127.0.0.1:5189/'})
 await wait("document.querySelector('.weather-trigger')!==null")
 await weather();await selector('.weather-bottom input[type=checkbox]');await delay(2200)
 const cycle=await ev("document.querySelector('.weather-clock')?.textContent");if(cycle==='14:00')throw Error('cycle did not progress');console.log('cycle',cycle)
 await selector('.weather-bottom input[type=checkbox]');await choose('恢復預設');await weather()
 await click('地圖概覽');await wait("document.querySelector('main.overview')!==null")
 await wait("Array.from(document.querySelectorAll('.map-landmark-pin')).some(b=>b.getAttribute('aria-label').includes('中央市場'))")
 await ev("Array.from(document.querySelectorAll('.map-landmark-pin')).find(b=>b.getAttribute('aria-label').includes('中央市場')).click()")
 await wait("document.querySelector('main.walking')!==null")
 await snap('accum-dry-market');await weather();await choose('雨天');await weather();await delay(8000);await snap('final-rain-market')
 await wait("document.querySelector('.entrance-prompt')!==null");console.log('entry',await ev("document.querySelector('.entrance-prompt').textContent"))
 await selector('.entrance-prompt')
 await wait("document.querySelector('.mini-map-svg')?.getAttribute('aria-label')?.includes('室內')");await snap('final-rain-interior')
 await weather();await choose('夜晚');await snap('final-night-interior-controls');await choose('恢復預設');await weather()
 await click('空拍模式');await wait("document.querySelector('main.flying')!==null");await snap('accum-clear-before')
 await weather();await choose('雪天');await weather();await snap('accum-snow-start');await delay(24000);await snap('accum-snow-after')
 await weather();await choose('晴天');await weather();await snap('accum-melt-start');await delay(36000);await snap('accum-melt-after')
 await weather();await choose('霧天');await weather();await snap('final-fog-flight')
 await weather();await choose('恢復預設');await weather()
 const result=await ev("document.querySelector('.weather-clock')?.textContent");if(result!=='14:00')throw Error('reset failed '+result)
 const relevant=errors.filter(e=>!/favicon|net::ERR_ABORTED/i.test(e))
 console.log('browser errors',JSON.stringify(relevant));if(relevant.length)throw Error('browser errors occurred')
}finally{ws?.close();p.kill()}
