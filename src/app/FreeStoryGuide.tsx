import {MobileReadingModal,useCompactLayout} from './MobileLayout'
import {useEffect,useState,type ReactNode} from 'react'
import type {PlayerPose} from '../game/World'
import type {IndoorHighlight,InteriorSpec} from '../game/Interiors'
import {absoluteTerrainElevation} from '../game/Terrain'
import {STOPS} from './Tour'
import {MAP_LANDMARKS} from './MapLandmarks'
import {HILL_STOPS} from './HillStory'
import {TOUR_STORIES,type HistoricalStory} from '../content/tour-stories'
import {FREE_LANDMARK_STORIES} from '../content/free-landmark-stories'
import {nearbyHeritage} from '../content/heritage-secrets'
import './free-story-guide.css'

type Target={id:string;name:string;italian?:string;kicker:string;body:ReactNode;secret?:boolean}
const linkedSources=(sources:HistoricalStory['sources'])=><div className="tour-sources"><h3>資料來源</h3><ul>{sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.name} ↗</a></li>)}</ul></div>
function storyContent(story:HistoricalStory){
 return <><p className="tour-story-intro">{story.intro}</p>{story.sections.map(section=><section className="tour-story-section" key={section.title}><h3>{section.title}</h3><p>{section.text}</p></section>)}<div className="tour-look"><b>觀察重點</b><p>{story.look}</p></div>{linkedSources(story.sources)}</>
}
function outdoorTarget(pose:PlayerPose):Target|null{
 // Hidden plaque retains highest priority and never gains a map marker.
 const secret=nearbyHeritage(pose.x,pose.z)
 if(secret)return {id:secret.id,name:secret.name,italian:secret.italian,kicker:'街角歷史 · 隱藏紀念物 · '+secret.date,secret:true,body:<>{secret.paragraphs.map(p=><p key={p}>{p}</p>)}<p className="tour-kicker">{secret.accuracyNote}</p>{linkedSources(secret.sources.map(s=>({name:s.title,url:s.url})))}</>}
 const distance=(p:{x:number;z:number})=>Math.hypot(p.x-pose.x,p.z-pose.z)
 // The stop and visual landmark pin may use different walkable approach
 // points. Both are valid context anchors; none change the formal itinerary.
 const candidates:{id:string;name:string;italian:string;era:string;d:number;story?:HistoricalStory;hill?:typeof HILL_STOPS[number]}[]=[]
 const alias=(id:string)=>id==='mercato'?'market':id
 for(const s of STOPS){
  const marker=MAP_LANDMARKS.find(m=>alias(m.id)===s.id)
  const d=Math.min(distance(s),marker?distance(marker):Infinity,marker?.visit?distance(marker.visit):Infinity)
  if(d<=s.radius&&TOUR_STORIES[s.id])candidates.push({id:s.id,name:s.name,italian:s.italian,era:s.era,d,story:TOUR_STORIES[s.id]})
 }
 for(const m of MAP_LANDMARKS){
  const extra=FREE_LANDMARK_STORIES[m.id];if(!extra)continue
  const d=Math.min(distance(m),m.visit?distance(m.visit):Infinity)
  if(d<=extra.radius)candidates.push({id:m.id,name:m.name,italian:m.italian,era:extra.era,d,story:extra.story})
 }
 for(const h of HILL_STOPS){const m=MAP_LANDMARKS.find(p=>p.id===(h.id==='cavaliere'?'boboli-summit':h.id)),d=Math.min(distance(h),m?distance(m):Infinity,m?.visit?distance(m.visit):Infinity)
  if(d<=h.r)candidates.push({id:h.id,name:h.name,italian:h.italian,era:h.era,d,hill:h})
 }
 candidates.sort((a,b)=>a.d-b.d)
 const selected=candidates[0];if(!selected)return null
 const h=selected.hill,asl=h?absoluteTerrainElevation(pose.x,pose.z):null
 return {id:selected.id,name:selected.name,italian:selected.italian,kicker:'自由漫遊 · '+selected.era,body:selected.story?storyContent(selected.story):h?<><p className="tour-story-intro">{h.intro}</p><section className="tour-story-section"><h3>歷史與景觀</h3><p>{h.story}</p></section>{asl!==null&&<p className="tour-look"><b>地面海拔</b> · 約 {asl.toFixed(1)} 公尺（市府實測 DTM 取樣）</p>}{linkedSources([{name:'官方歷史參考',url:h.source},{name:'延伸閱讀',url:h.extra}])}</>:null}
}
function indoorTarget(place:InteriorSpec,highlight:IndoorHighlight|null,pose:PlayerPose):Target|null{
 // Show only a locally reachable observation point; never advertise distant
 // highlights. An explicit entry overview is reserved for spaces without any.
 if(!highlight&&(place.highlights.length||Math.hypot(pose.x-place.spawn[0],pose.z-place.spawn[1])>5))return null
 const overview=TOUR_STORIES[place.id==='market-upper'?'market':place.id]
 const body=highlight?<><p className="tour-story-intro">{highlight.story}</p>{highlight.source&&linkedSources([{name:'歷史資料來源',url:highlight.source}])}</>:overview?storyContent(overview):<>{linkedSources(place.sources.map(s=>({name:s.title,url:s.url})))}</>
 return {id:place.id+':'+(highlight?.id??'overview'),name:highlight?.name??place.name,kicker:'自由漫遊 · '+(highlight?'室內觀察':'室內簡介'),body:<>{body}{place.accuracyNote&&<p className="tour-kicker">{place.accuracyNote}</p>}</>}
}
/** Independent non-modal free-roam history panel. It never changes tour state,
 * locks movement, or forces focus away from the walking viewport. */
export function FreeStoryGuide({enabled,pose,place,highlight,onReadingChange}:{enabled:boolean;pose:PlayerPose;place:InteriorSpec|null;highlight:IndoorHighlight|null;onReadingChange?:(reading:boolean)=>void}){
 const compact=useCompactLayout()
 const scope=place?'inside:'+place.id:'outside'
 const target=enabled?(place?indoorTarget(place,highlight,pose):outdoorTarget(pose)):null
 const [openScope,setOpenScope]=useState<string|null>(null)
 const open=!!(enabled&&target&&openScope===scope)
 useEffect(()=>{if(openScope&&(!enabled||!target||openScope!==scope))setOpenScope(null)},[enabled,!!target,scope,openScope])
 const toggle=()=>{if(enabled&&target)setOpenScope(open?null:scope)}
 useEffect(()=>{
   if(!enabled)return
   function keydown(e:KeyboardEvent){
     if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return
     if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable=true],dialog,[role=dialog]'))return
     // T and all movement keys keep their existing behavior. H/Esc never
     // reach a guided tour or the modal historical-person dialogue.
     if((e.code==='KeyH'&&target)||(e.key==='Escape'&&open)){e.preventDefault();e.stopPropagation();setOpenScope(open?null:scope)}
   }
   window.addEventListener('keydown',keydown,true);return()=>window.removeEventListener('keydown',keydown,true)
 },[enabled,scope,target?.id,open])
 if(!target)return null
 if(compact&&open)return <MobileReadingModal title={target.name} kicker={target.kicker} onClose={()=>setOpenScope(null)} onReadingChange={onReadingChange}>{target.italian&&<p className="tour-italian">{target.italian}</p>}{target.body}</MobileReadingModal>
 return open?<aside className="tour-overlay tour-stack free-story-stack" aria-label="自由漫遊歷史解說">
   <article className="tour-card tour-story" key={target.id} aria-label={target.name+' 歷史解說'}>
    <header className="tour-story-header"><span className="tour-kicker">{target.kicker}</span><button className="tour-close" type="button" aria-label="收起歷史解說 (H)" onClick={()=>setOpenScope(null)}>×</button><h2>{target.name}</h2>{target.italian&&<div className="tour-italian">{target.italian}</div>}</header>
    <div className="tour-story-body" tabIndex={0} aria-label="歷史故事，可捲動閱讀" onWheel={e=>e.stopPropagation()} onKeyDown={e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))e.stopPropagation()}}>{target.body}</div>
   </article>
  </aside>:<button className={'free-story-prompt'+(target.secret?' is-secret':'')} type="button" title={target.secret?'查看附近歷史線索':target.name} aria-label={target.secret?'查看歷史 (H)':'查看'+target.name+'歷史解說 (H)'} aria-expanded={false} onClick={toggle}><kbd className="desktop-key">H</kbd><span>{target.secret?'查看歷史':'歷史解說'}</span></button>
}
