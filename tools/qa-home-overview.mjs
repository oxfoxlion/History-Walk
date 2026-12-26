import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
const delay=ms=>new Promise(r=>setTimeout(r,ms)),port=19422,stage=process.argv[2]||'before'
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-gpu','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+process.env.TEMP+'/overview-'+Date.now(),'--window-size=1440,980','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,errors=[],results={},requests=new Map();try{
let tab;for(let i=0;i<100;i++){try{tab=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');if(tab)break}catch{}await delay(200)}
ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});let seq=0,pending=new Map
ws.onmessage=e=>{let m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);else if(m.method==='Network.requestWillBeSent')requests.set(m.params.requestId,{url:m.params.request.url,type:m.params.type,bytes:0});else if(m.method==='Network.loadingFinished'){let p=requests.get(m.params.requestId);if(p)p.bytes=m.params.encodedDataLength}}
const c=(method,params={})=>new Promise((resolve,reject)=>{let id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
const ev=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});return r.result.value}
const wait=async(q,n=180)=>{for(let j=0;j<n;j++){try{if(await ev("Boolean("+q+")"))return}catch{}await delay(250)}throw Error('timeout '+q)}
const shot=async(name)=>{let r=await c('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile('assets/qa-home-'+stage+'-'+name+'.png',Buffer.from(r.data,'base64'))}
await c('Page.enable');await c('Runtime.enable');await c('Network.enable');await c('Network.setCacheDisabled',{cacheDisabled:true});let t=Date.now();await c('Page.navigate',{url:'http://127.0.0.1:5173/'})
try{await wait("document.querySelectorAll('.map-landmark-pin').length>7 && !document.querySelector('.loading') && !document.querySelector('.modes button:nth-child(2)').disabled",100)}catch(e){results.debug=await ev("({url:location.href,text:document.body.innerText.slice(0,1000),canvas:document.querySelector('canvas')?.outerHTML,pins:document.querySelectorAll('.map-landmark-pin').length,resources:performance.getEntriesByType('resource').map(r=>r.name)})");results.initial=[...requests.values()];await shot('debug');await c('Browser.close');throw e}
results.usableMS=Date.now()-t;await delay(1500);results.initial=[...requests.values()];results.pins=await ev("document.querySelectorAll('.map-landmark-pin').length");await shot('overview')
if(stage==='labels'){
 const capture=()=>ev("(()=>{const get=id=>{const e=document.querySelector('[data-landmark-id='+id+']'),pin=e.querySelector('.map-landmark-pin'),label=e.querySelector('.map-landmark-label');return {x:parseFloat(pin.style.left),y:parseFloat(pin.style.top),side:parseFloat(label.style.left)<parseFloat(pin.style.left)?'left':'right'}};return {count:document.querySelectorAll('.map-landmark-label').length,duomo:get('duomo'),giotto:get('giotto')}})()")
 results.labels=[];for(const zoom of [1,.8,1.25,1.25]){if(zoom!==1)await ev(`document.querySelector('.zoom button:nth-child(${zoom<1?2:1})').click()`);await delay(180);await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:800,y:700});for(let i=0;i<6;i++){await c('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:800+(i+1)*7,y:700+(i+1)*4});await delay(130);results.labels.push(await capture())}await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:842,y:724});await ev("document.querySelector('.zoom button:nth-child(3)').click()");await delay(150)}
 if(results.labels.some(q=>q.count!==results.pins||q.duomo.side!=='left'||q.giotto.side!=='right'||Math.hypot(q.duomo.x-q.giotto.x,q.duomo.y-q.giotto.y)<22))throw Error('Marker stability failed')
 await shot('stable');
 // Native initial-map canvas picking, not a label click.
 const point=await ev("([[680,535],[710,550],[620,585],[740,605],[600,435]].find(([x,y])=>document.elementFromPoint(x,y)?.matches('canvas[data-overview]')))")
 if(!point)throw Error('No initial map canvas click target')
 await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:point[0],y:point[1]})
 await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:point[0],y:point[1]})
 await wait("!document.querySelector('[data-home-overview]')&&document.querySelector('.shell.walking')&&document.querySelector('.minimap-player')",240)
 results.initialDirectClick={point,pose:await ev("({x:document.querySelector('.minimap-player').dataset.playerX,z:document.querySelector('.minimap-player').dataset.playerZ})")}
 await ev("document.querySelector('.modes button:nth-child(1)').click()")
 await wait("document.querySelector('.shell.overview')&&document.querySelectorAll('.map-landmark-label').length>18",80)
 results.fullMapReturn=true;results.fullMapLabels=[await capture()]
 await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:800,y:700})
 for(let i=0;i<4;i++){await c('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:800+(i+1)*8,y:700+(i+1)*5});await delay(180);results.fullMapLabels.push(await capture())}
 await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:832,y:720})
 if(results.fullMapLabels.some(q=>q.count!==results.pins||q.duomo.side!=='left'||q.giotto.side!=='right'))throw Error('Full map marker stability failed')
 await shot('full-map-return')
}
if(stage==='after'){
 const idleBefore=await ev("Number(document.querySelector('[data-overview]').dataset.renderCount)");await delay(1200);const idleAfter=await ev("Number(document.querySelector('[data-overview]').dataset.renderCount)");results.idle={idleBefore,idleAfter}
 const zoomBefore=await ev("document.querySelector('.map-landmark-pin').style.left");await ev("document.querySelector('.zoom button').click()");await delay(300);const zoomAfter=await ev("document.querySelector('.map-landmark-pin').style.left");results.zoom={zoomBefore,zoomAfter};await shot('zoom')
 await ev("document.querySelector('.zoom button:nth-child(3)').click()");await delay(250)
 const beforePan=await ev("document.querySelector('.map-landmark-pin').style.left");await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:750,y:680});await c('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:810,y:720});await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:810,y:720});await delay(350);results.pan={before:beforePan,after:await ev("document.querySelector('.map-landmark-pin').style.left")};await ev("document.querySelector('.zoom button:nth-child(3)').click()")
 await ev("document.querySelector('.modes button:nth-child(4)').click()");await wait("document.querySelector('.tour-modal')?.open",30);results.chooser={options:await ev("document.querySelectorAll('.tour-route-option').length"),beforeRuntime:[...requests.values()].filter(r=>r.url.includes('/World.ts')||r.url.includes('.glb')).length}
 const start=Date.now();await ev("document.querySelector('.tour-route-option').click()")
 await wait("!document.querySelector('[data-home-overview]')&&document.querySelector('.shell.walking')&&document.querySelector('.minimap-player')",240)
 results.entryMS=Date.now()-start;results.tour=await ev("({pose:[document.querySelector('.minimap-player').dataset.playerX,document.querySelector('.minimap-player').dataset.playerZ],guide:!!document.querySelector('.tour-header-badge'),story:!!document.querySelector('.tour-story')})");await shot('tour')
 await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("document.querySelector('.shell.overview')&&document.querySelectorAll('.map-landmark-pin').length>7",80);results.returnMap=true
 await ev("document.querySelector('.map-landmark-pin').click()");await wait("document.querySelector('.shell.walking')&&document.querySelector('.minimap-player')",80);results.landmark=await ev("({pose:[document.querySelector('.minimap-player').dataset.playerX,document.querySelector('.minimap-player').dataset.playerZ]})")
 await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("document.querySelector('.shell.overview')",80);await delay(400)
 await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:705,y:520});await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:705,y:520});await wait("document.querySelector('.shell.walking')",80);results.directMap=true
 await ev("document.querySelector('.modes button:nth-child(3)').click()");await wait("document.querySelector('.shell.flying')",80);results.fly=!!await ev("Boolean(document.querySelector('.flight-status'))")
 await ev("document.querySelector('.modes button:nth-child(1)').click()");await wait("document.querySelector('.shell.overview')",80)
 await ev("document.querySelector('.modes button:nth-child(2)').click()");await wait("document.querySelector('.shell.walking')",80);results.freeRoam=true
 results.runtimeRequests=[...requests.values()].filter(r=>r.url.includes('.glb')).length
}
await c('Browser.close');console.log(stage,results.usableMS,results.initial.length,results.initial.reduce((a,b)=>a+b.bytes,0))
}finally{await writeFile('assets/qa-home-'+stage+'.json',JSON.stringify({results,errors},null,2));ws?.close();chrome.kill()}
