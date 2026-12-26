import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const port=9259,url=process.env.HERITAGE_URL??'http://127.0.0.1:5167/'
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--enable-gpu','--remote-debugging-port='+port,'--user-data-dir='+join(process.env.TEMP,'heritage-qa-'+Date.now()),'--window-size=1262,804','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,results={},errors=[]
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(200)}
 if(!page)throw Error('No browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map()
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 const snap=async name=>writeFile('assets/'+name+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const wait=async (expr,n=25)=>{for(let i=0;i<n;i++){if(await j(expr))return true;await delay(350)}return false}
 const assert=(v,label)=>{if(!v)throw Error('QA failed: '+label)}
 const key=async (key,code)=>{await c('Input.dispatchKeyEvent',{type:'keyDown',key,code});await c('Input.dispatchKeyEvent',{type:'keyUp',key,code})}
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url})
 assert(await wait("document.querySelectorAll('.map-landmark-pin').length>5",90),'game ready')
 results.mapStartsHidden=await j("!document.querySelector('.heritage-secret-prompt')&&![...document.querySelectorAll('.map-landmark-pin')].some(e=>((e.title||'')+(e.textContent||'')).includes('薩佛納羅拉'))")
 assert(results.mapStartsHidden,'map marker absent')
 await j("document.querySelectorAll('.modes button')[1].click()")
 await delay(500)
 await j("(()=>{let el=document.querySelector('main'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaWorld=v;return true}q=q.next}return false})()")
 const teleport=(x,z,yaw,pitch)=>j("qaWorld.teleport("+x+","+z+",{yaw:"+yaw+",pitch:"+pitch+",zoom:1})")
 results.far=await teleport(33,47.78,-Math.PI/2,-.25);await delay(600)
 results.farNoPrompt=await j("!document.querySelector('.heritage-secret-prompt')");assert(results.farNoPrompt,'distant prompt hidden')
 await key('h','KeyH');assert(await j("!document.querySelector('.heritage-secret-story')"),'H distant ignored')
 results.near=await teleport(39.4,47.78,-Math.PI/2,-.56)
 assert(await wait("!!document.querySelector('.heritage-secret-prompt')"),'near button')
 results.walkable=await j("qaWorld.canWalkAt(42.473713,47.779830)");assert(results.walkable,'plaque not collider')
 await delay(800);await snap('qa-heritage-savonarola-prompt')
 await key('h','KeyH');assert(await wait("!!document.querySelector('.heritage-secret-story')"),'H opens')
 results.readable=await j("(()=>{const el=document.querySelector('.heritage-secret-body');return {title:document.querySelector('#heritage-secret-title').textContent,scrollable:el.scrollHeight>el.clientHeight,sources:el.querySelectorAll('a[href]').length,worldPaused:qaWorld.heritageReading}})()")
 assert(results.readable.scrollable&&results.readable.sources>=4&&results.readable.worldPaused,'readable and paused')
 await snap('qa-heritage-savonarola-open')
 await j("document.querySelector('.heritage-secret-body').scrollTop=99999")
 await snap('qa-heritage-savonarola-sources')
 await key('Escape','Escape');assert(await wait("!document.querySelector('.heritage-secret-story')&&!!document.querySelector('.heritage-secret-prompt')"),'Escape closes')
 results.escapeCloses=true
 await j("document.querySelector('.heritage-secret-prompt').click()");assert(await wait("!!document.querySelector('.heritage-secret-story')"),'click opens')
 await j("document.querySelector('.heritage-secret-footer button').click()");assert(await wait("!document.querySelector('.heritage-secret-story')&&!qaWorld.heritageReading"),'click closes')
 results.touchCloses=true
 results.onPlaque=await teleport(42.473713,47.779830,-Math.PI/2,-1.1);assert(!results.onPlaque.snapped,'can stand on plate')
 await j("document.querySelectorAll('.modes button')[0].click()");await delay(350)
 results.mapHidden=await j("!document.querySelector('.heritage-secret-prompt')&&!qaWorld.hiddenMemorials.visible");assert(results.mapHidden,'map hidden')
 await j("document.querySelectorAll('.modes button')[1].click()");await delay(350)
 results.boboli=await teleport(-362.26,737.37,.58,.01);await delay(1600);await snap('qa-boboli-path-dedup-final')
 results.east=await teleport(869.75,-93.36,2.817,0);await delay(1800);await snap('qa-hill-expanded-east-final')
 results.footer=await j("document.querySelector('main>footer').innerText")
 console.log(JSON.stringify({results,errors}))
 assert(!errors.length,'console/runtime errors')
 await c('Browser.close').catch(()=>{})
}finally{await writeFile('assets/qa-heritage-secrets.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
