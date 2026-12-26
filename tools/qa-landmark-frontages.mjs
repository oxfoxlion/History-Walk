import {spawn} from 'node:child_process'
import {writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
const phase=process.argv[2]??'before', delay=ms=>new Promise(r=>setTimeout(r,ms))
const regions=[
 ['duomo','Santa Maria del Fiore',65,-301,79,-283],
 ['signoria','Palazzo Vecchio',44,32,22,7],
 ['market','Mercato Centrale',-236,-746,-217,-764],
 ['smn','Firenze Santa Maria Novella',-565,-675,-476,-702],
 ['accademia',"Galleria dell’Accademia",253,-775,269,-807],
 ['pitti','Palazzo Pitti',-426.237,520.331,-415,460],
 ['orsanmichele','Orsanmichele',3,-83,-2,-111],
]
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--remote-debugging-port=9257','--user-data-dir='+join(process.env.TEMP,'frontage-'+phase+'-'+Date.now()),'--window-size=1100,720','about:blank'],{windowsHide:true,stdio:'ignore'})
let ws,results=[]
try{
 let page;for(let i=0;i<100;i++){try{page=(await(await fetch('http://127.0.0.1:9257/json')).json()).find(x=>x.type==='page');if(page)break}catch{}await delay(200)}
 if(!page)throw Error('No QA browser')
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let id=0,m=new Map(),errors=[]
 ws.onmessage=e=>{let x=JSON.parse(e.data);if(x.id){m.get(x.id)?.(x);m.delete(x.id)}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.text);else if(x.method==='Runtime.consoleAPICalled'&&x.params.type==='error')errors.push(x.params.args.map(a=>a.value??a.description).join(' '))}
 const c=(method,params={})=>new Promise((r,j)=>{m.set(++id,a=>a.error?j(Error(JSON.stringify(a.error))):r(a.result));ws.send(JSON.stringify({id,method,params}))})
 const j=async expression=>{let r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 await c('Runtime.enable');await c('Page.enable');await c('Page.navigate',{url:'http://127.0.0.1:5167/'})
 let ready=false;for(let i=0;i<100;i++){await delay(700);if(await j("document.querySelectorAll('.map-landmark-pin').length>5")){ready=true;break}}
 if(!ready)throw Error('Game not ready')
 for(const [id,n,x,z,tx,tz] of regions){
  await j("document.querySelector('.modes button').click()");await delay(450)
  await j("document.querySelector('.city-history-handle[aria-expanded=true]')?.click()")
  let readyPin=false;for(let tries=0;tries<7&&!readyPin;tries++){readyPin=await j("(()=>{const els=[...document.querySelectorAll('.map-landmark-pin')],q=els.find(e=>e.title.includes("+JSON.stringify(n)+"));if(q){q.click();return true}return false})()");if(!readyPin)await delay(500)}
  if(!readyPin)await j("document.querySelectorAll('.modes button')[1].click()")
  const r=await j("(()=>{let el=document.querySelector('main'),f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(f&&f.type?.name!=='App')f=f.return;let q=f.memoizedState;while(q){let v=q.memoizedState?.current;if(v&&typeof v.teleport==='function'){window.qaFrontage=v;return v.teleport("+x+","+z+",{yaw:"+Math.atan2(x-tx,z-tz)+",pitch:.11,zoom:1})}q=q.next}})()")
  await delay(3500)
  await writeFile('assets/qa-frontage-'+id+'-'+phase+'.png',Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'))
  results.push({id,pin:readyPin,pose:r,mode:await j("document.querySelector('main').className"),footer:await j("document.querySelector('footer').innerText"),tiles:await j("Array.from(qaFrontage.tileAssets.keys())")})
  console.log(JSON.stringify(results.at(-1)))
  await writeFile('assets/frontage-'+phase+'-qa.json',JSON.stringify({results,errors},null,2))
 }
 console.log('errors',errors)
 await writeFile('assets/frontage-'+phase+'-qa.json',JSON.stringify({results,errors},null,2))
 await c('Browser.close').catch(()=>{})
}finally{ws?.close();chrome.kill()}
