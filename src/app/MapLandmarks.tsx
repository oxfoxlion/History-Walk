import {useMobileDisclosure} from './MobileLayout'
import { useEffect, useRef, useState } from 'react'
import { STOPS } from './TourCatalog'
import {piazzaleView,boboliSummit} from '../content/overview-points'
import botanicalEntrance from '../content/florence-botanical-entrance.json'
import novellaBasilica from '../content/novella-basilica.json'
import sanLorenzo from '../content/san-lorenzo-exterior.json'
import './map-landmarks.css'

export type MapLandmark = {id:string;name:string;short:string;italian:string;x:number;z:number;kind:'historic'|'transport'|'market'|'garden'|'bridge';priority:number;source?:string;visit?:{x:number;z:number}}
const shortNames:Record<string,string>={duomo:'百花大教堂',orsanmichele:'奧爾桑米凱萊',signoria:'領主廣場・舊宮',uffizi:'烏菲茲美術館',ponte:'老橋',pitti:'碧提宮'}
const osm='https://www.openstreetmap.org/'
// Keep the Mercato pin at its mapped gate; stand back in its public forecourt to see the outdoor stalls.
export const MERCATO_VISIT={x:-143.8563,z:-749.7667}
export const BOTANICAL_VISIT={x:botanicalEntrance.visit[0],z:botanicalEntrance.visit[1],yaw:botanicalEntrance.yaw}
export const MAP_LANDMARKS:MapLandmark[] = ([
  // Local municipal/OSM coordinates are projected in EPSG:3003, same origin as city.
  {id:'station',name:'聖母新殿火車站',short:'SMN 火車站',italian:'Firenze Santa Maria Novella',x:-602.13,z:-655.35,visit:{x:-610,z:-595},kind:'transport',priority:100,source:osm+'way/1089029192'},
  {id:'mercato',name:'中央市場',short:'中央市場',italian:'Mercato Centrale',x:-149.585,z:-745.744,visit:MERCATO_VISIT,kind:'market',priority:98,source:osm+'way/480015428'},
  {id:'accademia',name:'學院美術館',short:'學院美術館',italian:'Galleria dell’Accademia',x:254.5,z:-772.8,kind:'historic',priority:95},
  {id:'giotto',name:'喬托鐘樓',short:'喬托鐘樓',italian:'Campanile di Giotto',x:27.90587,z:-309.970448,visit:{x:37.1,z:-312.053},kind:'historic',priority:96,source:'https://duomo.firenze.it/en/58/giotto-s-bell-tower'},
  ...STOPS.filter(s=>!['accademia','market','market-upper'].includes(s.id)).map((s):MapLandmark=>({id:s.id,name:s.name,short:shortNames[s.id]??s.name,italian:s.italian,x:s.id==='signoria'?57.807:s.x,z:s.id==='signoria'?92.312:s.z,visit:s.id==='signoria'?{x:54.3423,z:91.6811}:undefined,kind:s.id==='ponte'?'bridge':'historic',priority:({duomo:97,orsanmichele:72,signoria:96,uffizi:94,ponte:93,pitti:91} as Record<string,number>)[s.id]??70})),
  {id:'san-lorenzo',name:'聖洛倫佐教堂',short:'聖洛倫佐教堂',italian:'Basilica di San Lorenzo',x:-114.38,z:-534.47,visit:sanLorenzo.visit,kind:'historic',priority:72,source:osm+'way/599900778'},
  {id:'medici-chapels',name:'梅第奇家族禮拜堂',short:'梅第奇禮拜堂',italian:'Cappelle Medicee',x:-165.61,z:-546.27,visit:sanLorenzo.mediciVisit,kind:'historic',priority:70,source:osm+'node/5705862422'},
  {id:'smn-basilica',name:'新聖母大殿（教堂）',short:'新聖母大殿',italian:'Basilica di Santa Maria Novella',x:-485.49,z:-501.65,visit:novellaBasilica.visit,kind:'historic',priority:90,source:osm+'way/449369047'},
  {id:'alle-grazie',name:'感恩橋',short:'感恩橋',italian:'Ponte alle Grazie',x:291.7,z:422.72,kind:'bridge',priority:82,source:osm+'way/167368139'},
  {id:'boboli',name:'波波里花園（露天劇場）',short:'波波里花園',italian:'Giardino di Boboli · Anfiteatro',x:-329.97,z:669.83,kind:'garden',priority:89,source:osm+'way/473825738'},
  {id:'piazzale',name:'米開朗基羅廣場・城市全景',short:'米開朗基羅廣場',italian:'Piazzale Michelangelo',x:piazzaleView.x,z:piazzaleView.z,kind:'historic',priority:99,source:'https://www.openstreetmap.org/node/2730685185'},
  {id:'boboli-summit',name:'波波里花園・騎士花園',short:'波波里高處',italian:'Giardino del Cavaliere',x:boboliSummit.x,z:boboliSummit.z,kind:'garden',priority:88,source:'https://www.openstreetmap.org/way/473825741',visit:{x:-220.58,z:910.48}},
  {id:'bardini',name:'巴爾迪尼花園・山坡步道',short:'巴爾迪尼花園',italian:'Giardino Bardini',x:150,z:650,visit:{x:135.41,z:699.16},kind:'garden',priority:84,source:'https://www.villabardini.it/en/an-enchanted-garden/'},
  {id:'semplici',name:'佛羅倫斯植物園',short:'植物園',italian:'Giardino dei Semplici',x:494.96,z:-1051.84,visit:BOTANICAL_VISIT,kind:'garden',priority:82,source:'https://www.openstreetmap.org/node/2361797193'},
  {id:'strozzi',name:'斯特羅齊宮',short:'斯特羅齊宮',italian:'Palazzo Strozzi',x:-288.46,z:-114.57,kind:'historic',priority:74,source:osm+'node/3063152182'},
] satisfies MapLandmark[]).sort((a,b)=>b.priority-a.priority)

type Box={left:number;top:number;right:number;bottom:number}
type Marker={place:MapLandmark;x:number;y:number;label?:Box}
type Projector=(x:number,z:number)=>{x:number;y:number;visible:boolean}|undefined
const overlap=(a:Box,b:Box)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
const inside=(a:Box,b:Box)=>a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom
const textWidth=(s:string)=>Array.from(s).reduce((n,c)=>n+(/[\x00-\x7f]/.test(c)?7:12),0)+14
function labelPositions(x:number,y:number,w:number,h:number,gap:number):Box[]{
 return [{left:x+gap,top:y-h/2,right:x+gap+w,bottom:y+h/2},{left:x-gap-w,top:y-h/2,right:x-gap,bottom:y+h/2},
 {left:x-w/2,top:y-gap-h,right:x+w/2,bottom:y-gap},{left:x-w/2,top:y+gap,right:x+w/2,bottom:y+gap+h}]
}
const glyph=(kind:MapLandmark['kind'])=>({historic:'◆',transport:'▰',market:'▦',garden:'✿',bridge:'▬'})[kind]

/** DOM layer in the overview: labels follow the actual camera projection. */
export function MapLandmarks({project,onSelect,revision,compact=false}:{project:Projector;onSelect:(x:number,z:number)=>void;revision?:number;compact?:boolean}){
 const picker=useMobileDisclosure('landmarks',compact)
 const [names,setNames]=useState(()=>{try{return localStorage.getItem('history-walk:mobile-map-names')!=='off'}catch{return true}})
 function toggleNames(){setNames(value=>{const next=!value;try{localStorage.setItem('history-walk:mobile-map-names',next?'on':'off')}catch{}return next})}
 const host=useRef<HTMLDivElement>(null)
 const [markers,setMarkers]=useState<Marker[]>([])
 const last=useRef('')
 useEffect(()=>{
  let raf=0,previous=0
  function tick(now:number){
   if(revision===undefined)raf=requestAnimationFrame(tick)
   if((revision===undefined&&now-previous<80)||!host.current)return
   previous=now
   const r=host.current.getBoundingClientRect(),w=r.width,h=r.height
   // All overview labels remain present, even when buildings occlude the
   // point or another label overlaps. The shell clips offscreen positions.
   // A fixed side by ID prevents labels swapping sides during panning.
   const leftLabels=new Set(['duomo','ponte','medici-chapels','smn-basilica'])
   const points:Marker[]=MAP_LANDMARKS.flatMap(place=>{
    const q=project(place.x,place.z)
    return q?[{place,x:q.x*w,y:q.y*h}]:[]
   })
   // Separate neighboring pins using their continuous *relative* projection.
   // No collision thresholds tied to absolute screen/UI positions.
   for(const [anchorId,offsetId,gap] of [['duomo','giotto',24],['san-lorenzo','medici-chapels',22]] as const){
    const anchor=points.find(m=>m.place.id===anchorId),offset=points.find(m=>m.place.id===offsetId)
    if(!anchor||!offset)continue
    const dx=offset.x-anchor.x,dy=offset.y-anchor.y,length=Math.hypot(dx,dy)
    if(length<gap){const ux=length>.001?dx/length:1,uy=length>.001?dy/length:0;offset.x=anchor.x+ux*gap;offset.y=anchor.y+uy*gap}
   }
   for(const m of points){
    m.x=Math.round(m.x);m.y=Math.round(m.y)
    m.label=labelPositions(m.x,m.y,textWidth(m.place.short),22,12)[leftLabels.has(m.place.id)?1:0]
    if(m.place.id==='medici-chapels'){m.label.top+=15;m.label.bottom+=15} // fixed stagger, never collision-driven
   }
   const signature=JSON.stringify(points.map(m=>[m.place.id,m.x,m.y,m.label]))
   if(signature!==last.current){last.current=signature;setMarkers(points)}
  }
  raf=requestAnimationFrame(tick)
  const observer=revision===undefined?undefined:new ResizeObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)})
  if(observer&&host.current){observer.observe(host.current);for(const el of host.current.parentElement!.querySelectorAll('.brand,.panel,.zoom,footer,.city-history-scroll'))observer.observe(el)}
  return()=>{cancelAnimationFrame(raf);observer?.disconnect()}
 },[project,revision])
 return <><div ref={host} className="map-landmarks" aria-label="重要地點">
  {markers.map(m=><div key={m.place.id} className={'map-landmark '+m.place.kind} data-landmark-id={m.place.id}>
   <button type="button" className="map-landmark-pin" style={{left:m.x,top:m.y}} title={m.place.name+' · '+m.place.italian+'（點擊前往）'} aria-label={'前往'+m.place.name+' '+m.place.italian} onClick={()=>onSelect(m.place.visit?.x??m.place.x,m.place.visit?.z??m.place.z)}>{glyph(m.place.kind)}</button>
   {(!compact||names)&&m.label&&<button type="button" tabIndex={-1} aria-hidden="true" className="map-landmark-label" style={{left:m.label.left,top:m.label.top,width:m.label.right-m.label.left,height:m.label.bottom-m.label.top}} onClick={()=>onSelect(m.place.visit?.x??m.place.x,m.place.visit?.z??m.place.z)}>{m.place.short}</button>}
  </div>)}
 </div>
 {compact&&<aside className="mobile-landmark-picker">
  <button type="button" className="mobile-landmark-toggle" aria-label="景點清單" aria-expanded={picker.open} onClick={picker.toggle}>{picker.open?'× 景點':'⌖ 景點'}</button>
  <div className="mobile-landmark-list" hidden={!picker.open} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')picker.close()}}>
   <button type="button" className="mobile-map-names-toggle" role="switch" aria-checked={names} onClick={toggleNames}><strong>{names?'隱藏景點名稱':'顯示景點名稱'}</strong><small>{names?'名稱：開':'名稱：關'}</small></button>
   {MAP_LANDMARKS.map(place=><button key={place.id} type="button" data-visit-id={place.id} onClick={()=>{picker.close();onSelect(place.visit?.x??place.x,place.visit?.z??place.z)}}><strong>{place.name}</strong><small>{place.italian}</small></button>)}
  </div>
 </aside>}
 </>
}

/** Position is always anchored to the live player; near a clipped edge,
 * move the visible arrow inward a few pixels and draw a short tether. */
type MiniPose={x:number;z:number;yaw:number}
const mapUnit=(view:readonly number[])=>Math.max(view[2]/185,view[3]/160)
function playerAnchor(view:readonly number[],pose:MiniPose){
 const [x,z,w,h]=view,u=mapUnit(view),pad=8.8*u
 const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
 return {x:clamp(pose.x,x+pad,x+w-pad),z:clamp(pose.z,z+pad,z+h-pad),u}
}
export function MiniMapPlayer({view,pose}:{view:readonly number[];pose:MiniPose}){
 const {x,z,u}=playerAnchor(view,pose)
 return <g className="minimap-player" role="img" aria-label="你在這裡" data-player-x={pose.x} data-player-z={pose.z} data-player-yaw={pose.yaw} pointerEvents="none">
  <title>你在這裡 · 目前方向</title>
  {(x!==pose.x||z!==pose.z)&&<line x1={pose.x} y1={pose.z} x2={x} y2={z} stroke="#124fc7" strokeWidth={u} strokeLinecap="round"/>}
  <g transform={'translate('+x+' '+z+') rotate('+(-pose.yaw*180/Math.PI)+') scale('+u+')'}>
    <circle r="6.6" fill="#fff" stroke="#124fc7" strokeWidth="1.4"/>
    <path d="M0,-8 L4.6,4.2 L0,2.2 L-4.6,4.2 Z" fill="#124fc7" stroke="#fff" strokeWidth="1.1" strokeLinejoin="round"/>
  </g>
 </g>
}
export function MiniMapPositionLabel({location}:{location?:string}){
 return <div className="minimap-position" aria-label={'你在這裡'+(location?' · '+location:'')}><span className="minimap-position-icon" aria-hidden="true">▲</span><strong>你在這裡</strong>{location&&<span className="minimap-position-location" title={location}>{location}</span>}</div>
}

/** Dots only. Keep point-of-interest names in tooltips/accessibility metadata,
 * not overlapping text; the overview map retains its full labeled markers. */
export function MiniMapLandmarks({view,pose}:{view:readonly number[];pose:MiniPose}){
 const [vx,vz,w,h]=view,{x:playerX,z:playerZ,u:unit}=playerAnchor(view,pose)
 const r=2.7*unit,bounds={left:vx,top:vz,right:vx+w,bottom:vz+h}
 const occupied:Box[]=[{left:playerX-7.7*unit,right:playerX+7.7*unit,top:playerZ-8.6*unit,bottom:playerZ+7.7*unit}]
 const items:Marker[]=[]
 for(const p of MAP_LANDMARKS){
  const original={left:p.x-r,right:p.x+r,top:p.z-r,bottom:p.z+r}
  if(!inside(original,bounds))continue
  // If standing on a landmark, fan its small dot away from the live marker
  // and connect it to the true position instead of obscuring the player.
  const candidates=[[0,0],[12,0],[-12,0],[0,12],[0,-12],[10,10],[-10,10],[10,-10],[-10,-10]]
  let pos:Box|undefined
  for(const [dx,dy] of candidates){const b={left:original.left+dx*unit,right:original.right+dx*unit,top:original.top+dy*unit,bottom:original.bottom+dy*unit};if(inside(b,bounds)&&!occupied.some(o=>overlap(b,o))){pos=b;break}}
  if(!pos)continue
  items.push({place:p,x:(pos.left+pos.right)/2,y:(pos.top+pos.bottom)/2});occupied.push(pos)
 }
 return <g className="minimap-landmarks">
  {items.map(m=><g key={m.place.id} className={'mini-landmark '+m.place.kind} aria-label={m.place.name+' · '+m.place.italian}>
   <title>{m.place.name} · {m.place.italian}</title>
   {(Math.abs(m.x-m.place.x)>.1||Math.abs(m.y-m.place.z)>.1)&&<line x1={m.place.x} y1={m.place.z} x2={m.x} y2={m.y} stroke="#775d48" strokeOpacity=".75" strokeWidth={unit*.7}/>}
   <circle cx={m.x} cy={m.y} r={r} stroke="#fff8e9" strokeWidth={unit*.85}/>
  </g>)}
 </g>
}
