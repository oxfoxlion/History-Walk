import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-port=9257','--user-data-dir='+join(process.env.TEMP,'arno-latest-qa-'+Date.now()),'--window-size=1365,850','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
 let page;
 for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:9257/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(200)}
 if(!page)throw Error('No QA browser');
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map(),errors=[];
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text)};
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))});
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async name=>writeFile('assets/'+name+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5173/'});
 let ready=false;for(let i=0;i<100;i++){await delay(1000);if(await j("[...document.querySelectorAll('.map-landmark-pin')].some(e=>e.title.includes('Ponte alle Grazie'))")){ready=true;break}}
 if(!ready)throw Error('Game not ready');
 await j("[...document.querySelectorAll('.map-landmark-pin')].find(e=>e.title.includes('Ponte alle Grazie')).click()");await delay(3000);
 console.log('map label click',await j("document.querySelector('main').className"));
 const result=await j("(()=>{let el=document.querySelector('main'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaBridge=v;return v.teleport(294.2495,424.8007,{yaw:1.348,pitch:0,zoom:1})}q=q.next}})()");
 console.log('exact user view',result);
 await delay(10000);await shot('qa-arno-facades-after');
 console.log('asset',await j("({resident:qaBridge.assets.has('florence-arno-facades.glb'),shellVisible:qaBridge.shellMeshes.get('arno-facades').visible,gardenNames:qaBridge.landscape.group.children.map(x=>x.name).filter(x=>x.startsWith('Arno garden')),fps:document.querySelector('footer').innerText})"));
 const test=await j("({wall:qaBridge.canWalkAt(109.5625,434.6475),tree:qaBridge.canWalkAt(135,450.5),formerSolid:qaBridge.canWalkAt(139,447),bridge:qaBridge.canWalkAt(294.2495,424.8007)})");
 console.log('garden collision',test);
 await j("qaBridge.teleport(147,-(-318),{yaw:0,pitch:.12,zoom:1})");await delay(2500);await shot('qa-arno-game-borsa');
 await j("qaBridge.teleport(86,414,{yaw:Math.PI,pitch:.15,zoom:1})");await delay(4500);await shot('qa-arno-game-capponi');
 await j("qaBridge.teleport(250.1087,486.6047,{yaw:-.57,pitch:-.11,zoom:1})");await delay(3500);await shot('qa-arno-game-southbank');
 console.log('errors',errors);
 if(errors.length)throw Error('JavaScript exceptions');
 await c('Browser.close').catch(()=>{});
}finally{ws?.close();chrome.kill()}
