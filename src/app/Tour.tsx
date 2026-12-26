import {useCompactLayout,useMobileDisclosure,MobileReadingModal} from './MobileLayout'
import { useEffect,useMemo,useRef,useState,type ReactNode } from 'react'
import {isWalkable,type Mode,type PlayerPose} from '../game/World'
import {landscape} from '../game/Landscape'
import {TOUR_STORIES} from '../content/tour-stories'
import './tour.css'

import {STOPS, type Point,type Stop,type Itinerary,type TourStyle} from './TourCatalog'
export {STOPS,ITINERARIES,TourSetup,type Itinerary,type TourStyle} from './TourCatalog'
// Build a street-network graph from the city's actual street centre lines.
// Endpoints are joined at a half-metre tolerance; no cross-building shortcuts.
const nodes:Point[]=[]
const neighbors:{i:number;cost:number}[][]=[]
const segments:{a:number;b:number;cost:number}[]=[]
const keys=new Map<string,number>()
function nodeAt(x:number,z:number){
  const key=`${Math.round(x*2)}:${Math.round(z*2)}`
  let i=keys.get(key)
  if(i===undefined){i=nodes.length;keys.set(key,i);nodes.push({x,z});neighbors.push([])}
  return i
}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
function safePoint(x:number,z:number){return isWalkable(x,z,.72)}
function safeLeg(a:Point,b:Point,skipStart=false){const steps=Math.max(1,Math.ceil(dist(a,b)/.8));for(let i=skipStart?1:0;i<=steps;i++){const t=i/steps;if(!safePoint(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true}
const safeEdges=new Map<string,boolean>()
function edgeSafe(a:number,b:number){const key=a<b?`${a}:${b}`:`${b}:${a}`;let v=safeEdges.get(key);if(v===undefined){v=safeLeg(nodes[a],nodes[b]);safeEdges.set(key,v)}return v}

for(const street of landscape.streets){
  for(let i=1;i<street.points.length;i++){
    const p=street.points[i-1],q=street.points[i]
    const a=nodeAt(p[0],-p[1]),b=nodeAt(q[0],-q[1]);if(a===b)continue
    const cost=dist(nodes[a],nodes[b]);neighbors[a].push({i:b,cost});neighbors[b].push({i:a,cost});segments.push({a,b,cost})
  }
}
function projectToStreet(p:Point,validated=false){
  let best=Infinity,result:{point:Point;a:number;b:number;t:number;cost:number}|null=null
  for(const s of segments){
    const a=nodes[s.a],b=nodes[s.b],dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(s.cost*s.cost)))
    const point={x:a.x+dx*t,z:a.z+dz*t},d=dist(p,point)
    if(d<best&&(!validated||edgeSafe(s.a,s.b)&&safeLeg(p,point,true))){best=d;result={...s,point,t}}
  }
  return result
}
// Binary heap for Dijkstra, recalculated only when the player has moved a few
// metres. Route starts/ends at projected points on known mapped centre lines;
// the HUD arrow covers the short off-network leg without drawing a fake route.
type QueueEntry=[number,number]
function heapPush(q:QueueEntry[],e:QueueEntry){let i=q.length;q.push(e);while(i>0){const p=(i-1)>>1;if(q[p][0]<=e[0])break;q[i]=q[p];i=p}q[i]=e}
function heapPop(q:QueueEntry[]){const first=q[0],e=q.pop()!;if(q.length){let i=0;while(i*2+1<q.length){let c=i*2+1;if(c+1<q.length&&q[c+1][0]<q[c][0])c++;if(q[c][0]>=e[0])break;q[i]=q[c];i=c}q[i]=e}return first}
export function streetRoute(start:Point,target:Point,validated=true):Point[]{
  const s=projectToStreet(start,validated),t=projectToStreet(target,validated);if(!s||!t)return []
  if((s.a===t.a&&s.b===t.b)||(s.a===t.b&&s.b===t.a))return [s.point,t.point]
  const costs=new Float64Array(nodes.length).fill(Infinity),parents=new Int32Array(nodes.length).fill(-1)
  const q:QueueEntry[]=[]
  for(const [i,cost] of [[s.a,s.cost*s.t],[s.b,s.cost*(1-s.t)]] as const){costs[i]=cost;heapPush(q,[cost,i])}
  let end=-1,best=Infinity
  while(q.length){
    const [cost,i]=heapPop(q);if(cost!==costs[i])continue;if(cost>=best)break
    if(i===t.a||i===t.b){const total=cost+t.cost*(i===t.a?t.t:1-t.t);if(total<best){best=total;end=i}}
    for(const n of neighbors[i]){if(validated&&!edgeSafe(i,n.i))continue;const c=cost+n.cost;if(c<costs[n.i]){costs[n.i]=c;parents[n.i]=i;heapPush(q,[c,n.i])}}
  }
  if(end===-1)return []
  const path:Point[]=[];for(let i=end;i!==-1;i=parents[i])path.push(nodes[i]);path.reverse()
  return [s.point,...path,t.point]
}
export function autoStreetRoute(start:Point,target:Point):Point[]{const street=streetRoute(start,target,true);if(!street.length)return [];return [...street,target].filter((p,i,a)=>i===0||dist(p,a[i-1])>.3)}

export function useTour(pose:PlayerPose,mode:Mode,inside:boolean,ready:boolean){
  const [plan,setPlan]=useState<Itinerary|null>(null)
  const [style,setStyle]=useState<TourStyle>('manual')
  const [index,setIndex]=useState(0)
  const [arrived,setArrived]=useState(false)
  const [finished,setFinished]=useState(false)
  const [cardOpen,setCardOpen]=useState(true)
  const active=!!plan
  const stop=plan?.stops[index]??null
  const next=active&&!arrived&&!finished?stop:null
  // Only the scheduled stop can advance this itinerary; crossing other POIs is inert.
  useEffect(()=>{
    if(!next||!ready||mode!=='walk'||inside)return
    if(dist(next,pose)<=next.radius){setArrived(true);setCardOpen(true)}
  },[next,ready,mode,inside,pose.x,pose.z])
  const routeX=Math.round((pose.walkOrigin??pose).x/5)*5,routeZ=Math.round((pose.walkOrigin??pose).z/5)*5
  const route=useMemo(()=>{
    if(!next||inside||mode!=='walk')return []
    const points=autoStreetRoute(pose.walkOrigin??pose,next)
    return points.length?[{x:(pose.walkOrigin??pose).x,z:(pose.walkOrigin??pose).z},...points]:[]
  },[next,inside,mode,routeX,routeZ])
  const visited=plan?.stops.slice(0,finished?plan.stops.length:index+(arrived?1:0)).map(s=>s.id)??[]
  function begin(p:Itinerary,s:TourStyle){setPlan(p);setStyle(s);setIndex(0);setArrived(true);setFinished(false);setCardOpen(true)}
  function advance(){if(!plan||!arrived||finished)return;if(index===plan.stops.length-1){setFinished(true);setArrived(false)}else{setIndex(index+1);setArrived(false)}}
  function end(){setPlan(null);setIndex(0);setArrived(false);setFinished(false);setCardOpen(true)}
  // The latest visited story stays available while walking; upcoming stops
  // never reveal their story before arrival. Closing a story only hides that card.
  const storyStop=arrived||finished?stop:plan&&index>0?plan.stops[index-1]:null
  return {active,plan,style,setStyle,index,arrived,finished,visited,stop,next,route,distance:next?Math.round(dist(pose,next)):0,storyStop,card:cardOpen?storyStop:null,begin,advance,end,dismiss:()=>setCardOpen(false),reopen:()=>setCardOpen(true)}
}
export type TourState=ReturnType<typeof useTour>
export function TourMap({tour,zoom=1}:{tour:TourState,zoom?:number}){
  if(!tour.plan)return null
  const line=tour.route.map(p=>`${p.x},${p.z}`).join(' ')
  return <g pointerEvents="none" aria-label="導覽指定路線">
    {tour.route.length>1&&<><polyline points={line} fill="none" stroke="#fff9df" strokeWidth={19/zoom} strokeLinejoin="round" strokeLinecap="round"/><polyline points={line} fill="none" stroke="#238f91" strokeWidth={11/zoom} strokeLinejoin="round" strokeLinecap="round"/></>}
    {tour.plan.stops.map((s,i)=><g key={s.id} transform={`translate(${s.x} ${s.z})`}>
      {tour.next?.id===s.id&&<circle r={44/zoom} fill="#0ca9a955" stroke="#137d80" strokeWidth={4/zoom}/>}
      <circle r={30/zoom} fill={tour.visited.includes(s.id)?'#216f78':'#99532a'} stroke="#fff8dd" strokeWidth={6/zoom}/>
      <text textAnchor="middle" dominantBaseline="central" fontSize={36/zoom} fill="#fff8dd" fontWeight="800">{tour.visited.includes(s.id)?'✓':i+1}</text>
    </g>)}
  </g>
}
function StoryContent({stop}:{stop:Stop}){const content=TOUR_STORIES[stop.id];if(!content)return null;return <>
      <p className="tour-story-intro">{content.intro}</p>
      {content.sections.map(section=><section className="tour-story-section" key={section.title}><h3>{section.title}</h3><p>{section.text}</p></section>)}
      <div className="tour-look"><b>觀察重點</b><p>{content.look}</p></div>
      <div className="tour-sources"><h3>資料來源</h3><ul>{content.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.name} ↗</a></li>)}</ul></div>
</>}
function StoryCard({stop,isCurrent,onDismiss}:{stop:Stop;isCurrent:boolean;onDismiss:()=>void}){
  const content=TOUR_STORIES[stop.id]
  if(!content)return null
  return <article className="tour-card tour-story" aria-label={stop.name+' 歷史解說'}>
    <header className="tour-story-header">
      <span className="tour-kicker">{isCurrent?'本站解說':'已走訪景點'} · {stop.era}</span>
      <button className="tour-close" type="button" aria-label="收起景點解說" onClick={onDismiss}>×</button>
      <h2>{stop.name}</h2><div className="tour-italian">{stop.italian}</div>
    </header>
    <div className="tour-story-body" tabIndex={0} aria-label={stop.name+' 完整歷史故事，可捲動閱讀'} onKeyDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
      <StoryContent stop={stop}/>
    </div>
  </article>
}
export function TourOverlay({tour,inside,autoWalking,autoNotice,onAuto,onAdvance,onEnd,onChangeRoute,indoorStory,indoorNavigation,onVisitInterior,interiorLabel,onReadingChange}:{tour:TourState;inside:boolean;autoWalking:boolean;autoNotice:string;onAuto:()=>void;onAdvance:()=>void;onEnd:()=>void;onChangeRoute:()=>void;indoorStory?:ReactNode;indoorNavigation?:ReactNode;onVisitInterior?:()=>void;interiorLabel?:string;onReadingChange?:(reading:boolean)=>void}){
  const compact=useCompactLayout(),mobile=useMobileDisclosure('tour',compact)
  const [showList,setShowList]=useState(false),[reading,setReading]=useState(false)
  useEffect(()=>{setShowList(false);setReading(false)},[tour.plan?.id])
  const readable=!!(inside?indoorStory:tour.arrived||tour.finished?tour.storyStop:null)
  useEffect(()=>{if(!compact||!readable)setReading(false)},[compact,readable])
  if(!tour.plan)return null
  return <aside className={'tour-overlay tour-stack'+(compact?' mobile-tour':'')+(compact&&mobile.open?' is-open':'')} aria-label="行程導覽">
    {compact&&<button type="button" className="mobile-tour-toggle" aria-expanded={mobile.open} onClick={mobile.toggle}><strong>導覽 {tour.visited.length}/{tour.plan.stops.length}{mobile.open?' · 收合':' · 展開'}</strong><span>{tour.finished?'行程完成':tour.next?tour.next.name+' · '+tour.distance+'m':tour.stop?.name??'行程'}</span></button>}
    {compact&&readable&&<button type="button" className="mobile-tour-reading" onClick={()=>setReading(true)}>介紹</button>}
    {compact&&reading&&readable&&<MobileReadingModal title={inside?(interiorLabel??'室內介紹'):(tour.storyStop?.name??'景點介紹')} kicker={inside?'室內解說':'導覽 · 景點介紹'} onClose={()=>setReading(false)} onReadingChange={onReadingChange}>{inside?indoorStory:tour.storyStop&&<StoryContent stop={tour.storyStop}/>}</MobileReadingModal>}
    <div className="tour-mobile-content" hidden={compact&&!mobile.open}>
    <section className="tour-controls" aria-label="導覽選單">
      <div className="tour-heading"><span>{tour.plan.name}</span><strong>{tour.visited.length}/{tour.plan.stops.length}</strong><button type="button" onClick={()=>setShowList(v=>!v)} aria-expanded={showList}>{showList?'收起':'行程'}</button></div>
      <div className="tour-progress" aria-label={`已到訪 ${tour.visited.length} 站`}><i style={{width:`${tour.visited.length/tour.plan.stops.length*100}%`}}/></div>
      {showList&&<ol className="tour-list" tabIndex={0} aria-label="指定順序的導覽景點" onKeyDown={e=>e.stopPropagation()}>{tour.plan.stops.map((s,i)=><li key={s.id} className={tour.visited.includes(s.id)?'visited':tour.next?.id===s.id?'next':''}><span>{tour.visited.includes(s.id)?'✓':i+1}</span>{s.name}</li>)}</ol>}
      {tour.finished?<div className="tour-instruction"><strong>旅程完成！</strong><p>你已走完本次行程，可以繼續閱讀故事或自由探索。</p></div>:inside?<p className="tour-instruction">你正在室內，返回室外後可繼續導覽。</p>:tour.arrived?<div className="tour-instruction"><strong>{tour.index===0?'已到達集合地點':'已抵達指定景點'} · 第 {tour.index+1} 站</strong><p>{tour.stop?.name}</p></div>:tour.next&&<div className="tour-guide"><div><span className="tour-kicker">指定第 {tour.index+1} 站 · {tour.distance} 公尺</span><strong>{tour.next.name}</strong><small>{tour.route.length?'沿地面箭頭及小地圖前進；浮動三角形標示目的地':'暫無安全連通路線，請先走到街道'}</small></div></div>}
      {indoorNavigation}
      {!tour.finished&&<div className="tour-style"><button type="button" aria-pressed={tour.style==='manual'} onClick={()=>tour.setStyle('manual')}>自行步行</button><button type="button" aria-pressed={tour.style==='auto'} onClick={()=>tour.setStyle('auto')}>自動導航</button></div>}
      {!inside&&tour.next&&tour.style==='auto'&&<button type="button" className={'tour-auto'+(autoWalking?' is-active':'')} onClick={onAuto}>{autoWalking?'Ⅱ 暫停自動步行':'▶ 自動前往指定景點'}</button>}
      {autoNotice&&tour.next&&<p className="tour-auto-notice" role="status">{autoNotice}</p>}
      {tour.arrived&&!inside&&onVisitInterior&&interiorLabel&&<button type="button" className="tour-visit-interior" aria-label={`參觀${interiorLabel}室內`} onClick={onVisitInterior}>參觀室內</button>}
      {tour.arrived&&!tour.finished&&!inside&&<button type="button" className="tour-primary" onClick={onAdvance}>{tour.index===tour.plan.stops.length-1?'完成本次導覽':tour.style==='auto'?'繼續 · 自動前往下一站':'繼續 · 自行步行下一站'}</button>}
      {!compact&&!indoorStory&&tour.storyStop&&!tour.card&&<button className="tour-reopen" type="button" onClick={tour.reopen}>閱讀{tour.arrived?'本站':'已走訪景點'}解說</button>}
      <div className="tour-action-row"><button type="button" className="tour-switch" onClick={onChangeRoute}>切換導覽</button><button type="button" className="tour-exit" onClick={onEnd}>{tour.finished?'自由漫遊':'退出導覽'}</button></div>
    </section>
    {!compact&&(indoorStory!=null?<article key={interiorLabel??'inside'} className="tour-card tour-story tour-indoor-story" aria-label={`${interiorLabel??'室內'}解說`}><header className="tour-story-header"><span className="tour-kicker">室內解說</span><h2>{interiorLabel??'室內參觀'}</h2></header><div className="tour-story-body" tabIndex={0} aria-label="室內完整歷史故事，可捲動閱讀" onKeyDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>{indoorStory}</div></article>:tour.card&&<StoryCard key={tour.card.id} stop={tour.card} isCurrent={tour.arrived} onDismiss={tour.dismiss}/>)}
    </div>
  </aside>
}
