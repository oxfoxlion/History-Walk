import {MapTouchGesture,type ScreenPoint} from '../game/MapTouchGesture'
import {ResponsivePanel,MobileHelp,useCompactLayout} from './MobileLayout'
import {MobileFlightHud} from './MobileFlightHud'
import {FreeStoryGuide} from './FreeStoryGuide'
import {HistoricalPrompt,HistoricalDialogue} from './HistoricalDialogue'
import {characterById} from '../content/historic-characters'
import {hillBuildings,piazzaleView,boboliSummit} from '../game/HillDistrict'
import { memo, useEffect,useMemo,useRef,useState,useCallback,type MouseEvent } from 'react'
import { WalkWorld,city,MOVE_SPEEDS,type Mode,type Quality,type Direction,type MoveSpeed,type PlayerPose,type FlightInfo } from '../game/World'
import life from '../content/florence-city-life.json'
import gardenData from '../content/florence-gardens.json'
import vasariData from '../content/vasari-exterior.json'
import {TourMap,TourSetup,TourOverlay,useTour,autoStreetRoute,type TourState,type Itinerary} from './Tour'
import {landscape,streetNameAt} from '../game/Landscape'
import {INTERIORS,interiorById,type InteriorSpec,type IndoorHighlight} from '../game/Interiors'
import {indoorRoute} from '../game/IndoorRoute'
import {MapLandmarks,MiniMapLandmarks,MiniMapPlayer,MiniMapPositionLabel,MERCATO_VISIT,BOTANICAL_VISIT} from './MapLandmarks'
import {CityHistoryScroll} from './CityHistoryScroll'
import novellaBasilica from '../content/novella-basilica.json'
import sanLorenzo from '../content/san-lorenzo-exterior.json'
const directions: Array<{d:Direction,label:string,cls:string}>=[
  {d:'forward',label:'↑',cls:'up'},{d:'left',label:'←',cls:'left'},{d:'back',label:'↓',cls:'down'},{d:'right',label:'→',cls:'right'}
]
const [minX,minY,maxX,maxY]=city.bounds
function ringPath(ring:number[][]){
  return ring.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+','+(-y).toFixed(1)).join(' ')+' Z'
}
function footprintRing(r:number[][],hole:boolean){
  const area=r.reduce((sum,a,i)=>{const b=r[(i+1)%r.length];return sum+a[0]*b[1]-a[1]*b[0]},0)
  return ringPath((area>=0)!==hole?r:r.slice().reverse())
}
// Allocate the large SVG path only when a visible minimap/standalone
// preview actually needs it. The phone's closed minimap has no SVG DOM.
let footprintPathCache:string|undefined
function mapFootprintPath(){
  return footprintPathCache??=( [...city.buildings,...hillBuildings.filter(b=>!b.existing)].map(b=>b.polygons.flatMap(p=>p.map((r,i)=>footprintRing(r,i>0))).join(' ')).join(' ') )
}
const MapFootprints=memo(function MapFootprints(){
  return <g fill="#b99474" stroke="#92745d" strokeWidth=".7" fillRule="nonzero">
    <path d={mapFootprintPath()}/>
  </g>
})
// The native world builds original city shells before asynchronous materials
// and the expanded district. Never expose this incomplete intermediate frame.
// A synchronous vector overview uses exactly the same full footprint data as
// the minimap, including the refined expansion and restored cross-boundary parts.
const InitialMapPreview=memo(function InitialMapPreview(){
const initialMapRoads=landscape.streets.map(r=>r.points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+','+(-y).toFixed(1)).join(' ')).join(' ')
const initialMapGreens=landscape.green.map(r=>r.rings.map((q,i)=>footprintRing(q,i>0)).join(' ')).join(' ')
const initialMapWater=landscape.water.map(ringPath).join(' ')
const initialMapBridges=landscape.bridges.flatMap(b=>b.rings.map(ringPath)).join(' ')

  const w=maxX-minX,h=maxY-minY,cx=(minX+maxX)/2,cz=-(minY+maxY)/2
  const angle=19*Math.PI/180,spanX=w*Math.cos(angle)+h*Math.sin(angle),spanZ=w*Math.sin(angle)+h*Math.cos(angle)
  return <div className="initial-map-preview" aria-hidden="true">
    <svg viewBox={[cx-spanX/2-65,cz-spanZ/2-65,spanX+130,spanZ+130].join(' ')} preserveAspectRatio="xMidYMid meet" data-footprint-count={city.buildings.length+hillBuildings.filter(b=>!b.existing).length} data-expanded-count={hillBuildings.filter(b=>!b.existing).length}>
      <defs><clipPath id="loading-map-extent"><rect x={minX} y={-maxY} width={w} height={h}/></clipPath></defs>
      <g transform={`translate(${cx} ${cz}) rotate(19) translate(${-cx} ${-cz})`} clipPath="url(#loading-map-extent)">
        <rect x={minX} y={-maxY} width={w} height={h} fill="#e7d8bd"/>
        <path d={initialMapGreens} fill="#a8ad83" fillRule="nonzero"/>
        <path d={initialMapRoads} fill="none" stroke="#c3b49b" strokeWidth="4.2" strokeLinejoin="round" strokeLinecap="round"/>
        <path d={initialMapWater} fill="#729ba1"/>
        <path d={initialMapBridges} fill="#dccbae" stroke="#9a876d" strokeWidth="1"/>
        <MapFootprints/>
      </g>
    </svg>
  </div>
})
function MiniMap({pose,onTeleport,tour}:{pose:PlayerPose,onTeleport:(x:number,z:number)=>void,tour:TourState}){
  const [zoom,setZoom]=useState(tour.active?4:1),[focus,setFocus]=useState<{x:number;z:number}|null>(null)
  const svg=useRef<SVGSVGElement>(null),latest=useRef({pose,tour,onTeleport})
  latest.current={pose,tour,onTeleport}
  useEffect(()=>{if(tour.active){setZoom(4);setFocus(null)}},[tour.active])
  const clampView=(z:number,center:{x:number;z:number})=>{const w=(maxX-minX)/z,h=(maxY-minY)/z;return{zoom:z,w,h,x:Math.max(minX,Math.min(maxX-w,center.x-w/2)),z:Math.max(-maxY,Math.min(-minY-h,center.z-h/2))}}
  const view=clampView(zoom,focus??pose),viewRef=useRef(view);viewRef.current=view
  const {w:width,h:height,x:vx,z:vz}=view,localView=[vx,vz,width,height].join(' ')
  function zoomBy(d:number){setFocus(null);setZoom(z=>Math.max(1,Math.min(8,z*d)))}
  function tapMap(clientX:number,clientY:number){
    if(latest.current.tour.active||!svg.current)return
    const matrix=svg.current.getScreenCTM();if(!matrix)return
    const p=new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse())
    if(p.x<minX||p.x>maxX||p.y < -maxY||p.y > -minY)return
    latest.current.onTeleport(p.x,p.y)
  }
  function clickMap(e:MouseEvent<SVGSVGElement>){tapMap(e.clientX,e.clientY)}
  useEffect(()=>{
    const e=svg.current;if(!e)return
    const update=(previous:ScreenPoint,next:ScreenPoint,factor:number)=>{
      const r=e.getBoundingClientRect(),v=viewRef.current,unit=Math.min(r.width/v.w,r.height/v.h);if(unit<=0)return
      const cx=r.left+r.width/2,cy=r.top+r.height/2,anchor={x:v.x+v.w/2+(previous.x-cx)/unit,z:v.z+v.h/2+(previous.y-cy)/unit}
      const z=Math.max(1,Math.min(8,v.zoom*factor)),w=(maxX-minX)/z,h=(maxY-minY)/z,newUnit=Math.min(r.width/w,r.height/h)
      const center={x:anchor.x-(next.x-cx)/newUnit,z:anchor.z-(next.y-cy)/newUnit},nextView=clampView(z,center)
      viewRef.current=nextView;setZoom(z);setFocus({x:nextView.x+w/2,z:nextView.z+h/2})
    }
    const gesture=new MapTouchGesture(e,{enabled:()=>true,pan:(dx,dy)=>{const r=e.getBoundingClientRect(),c={x:r.left+r.width/2,y:r.top+r.height/2};update(c,{x:c.x+dx,y:c.y+dy},1)},pinch:update,tap:tapMap})
    return()=>gesture.dispose()
  },[])
  return <div className="mini-map">
    <div className="mini-map-heading"><span>小地圖</span><span className="minimap-tools"><button onClick={()=>zoomBy(.5)} aria-label="縮小小地圖" disabled={zoom===1}>−</button><button onClick={()=>{setFocus(null);setZoom(1)}} title="顯示全區">全區</button><button onClick={()=>zoomBy(2)} aria-label="放大小地圖" disabled={zoom===8}>＋</button></span></div>
    <svg ref={svg} viewBox={localView} onClick={clickMap} onWheel={e=>zoomBy(e.deltaY<0?2:.5)} className="mini-map-svg pinch-map-svg" role="img" aria-label={tour.active?"佛羅倫斯小地圖，導覽路線":"佛羅倫斯小地圖，點擊地圖中的位置進行快速傳送"}>
      <rect x={minX} y={-maxY} width={maxX-minX} height={maxY-minY} fill="#efe4ce"/>
      {landscape.green?.map((p,i)=><path key={'park'+i} d={p.rings.map(ringPath).join(' ')} fill="#b6c994" fillRule="evenodd"/>)}
      <g fill='none' stroke='#f4e5c6' strokeLinecap='round' strokeLinejoin='round' pointerEvents='none'>{gardenData.paths.map((r,i)=><polyline key={'gardenpath'+i} points={r.points.map(([x,y])=>x+','+(-y)).join(' ')} strokeWidth={Math.max(r.widthM,1.5/zoom)}/>)}</g>
      {landscape.water.map((r,i)=><path key={'water'+i} d={ringPath(r)} fill="#78a5af" stroke="#588a98" strokeWidth="1"/>)}
      {landscape.bridges.flatMap((b,i)=>b.rings.map((r,j)=><path key={'bridge'+i+'-'+j} d={ringPath(r)} fill="#ded0ad" stroke="#927b60" strokeWidth="1"/>))}
      <MapFootprints/>
      <g pointerEvents="none" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <title>瓦薩里空中走廊：舊宮經烏菲茲、老橋至碧提宮的歷史連接；不是地面步道</title>
        <polyline points={vasariData.trace.map(([x,y])=>x+','+(-y)).join(' ')} stroke="#fff8e9" strokeWidth="4.5" strokeDasharray="5 3" vectorEffect="non-scaling-stroke"/>
        <polyline points={vasariData.trace.map(([x,y])=>x+','+(-y)).join(' ')} stroke="#88406f" strokeWidth="2.6" strokeDasharray="5 3" vectorEffect="non-scaling-stroke"/>
      </g>
      <g stroke="#216f78" strokeWidth={4/zoom} fill="#216f78" pointerEvents="none">
        {life.tram.routeSegments.map(([a,b],i)=><line key={i} x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]}/>)}
        {life.tram.stops.map((s,i)=><circle key={i} cx={s.x} cy={-s.y} r={9/zoom} fill="#216f78" stroke="#fff9e9" strokeWidth={3/zoom}/>)}
      </g>
      <MiniMapLandmarks view={[vx,vz,width,height]} pose={pose}/>
      <TourMap tour={tour} zoom={zoom}/>
      <MiniMapPlayer view={[vx,vz,width,height]} pose={pose}/>
    </svg>
    <MiniMapPositionLabel location={streetNameAt(pose.x,pose.z)}/>
  </div>
}

function InteriorMap({place,pose,onTeleport,allowTeleport,route,target}:{place:InteriorSpec;pose:PlayerPose;onTeleport:(x:number,z:number)=>void;allowTeleport:boolean;route:{x:number;z:number}[];target:IndoorHighlight|null}){
  const floor=place.floor,path=ringPath(floor),xs=floor.map(p=>p[0]),zs=floor.map(p=>-p[1])
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
  const pad=Math.max(1.5,Math.max(maxX-minX,maxZ-minZ)*.035),scale=Math.max(.5,Math.max(maxX-minX,maxZ-minZ)/100)
  const bounds={x:minX-pad,z:minZ-pad,w:maxX-minX+pad*2,h:maxZ-minZ+pad*2}
  const [zoom,setZoom]=useState(1),[focus,setFocus]=useState<{x:number;z:number}|null>(null),svg=useRef<SVGSVGElement>(null)
  const latest=useRef({allowTeleport,onTeleport,bounds});latest.current={allowTeleport,onTeleport,bounds}
  const fit=(z:number,center:{x:number;z:number},b=latest.current.bounds)=>{const w=b.w/z,h=b.h/z;return{zoom:z,x:Math.max(b.x,Math.min(b.x+b.w-w,center.x-w/2)),z:Math.max(b.z,Math.min(b.z+b.h-h,center.z-h/2)),w,h}}
  const view=fit(zoom,focus??{x:bounds.x+bounds.w/2,z:bounds.z+bounds.h/2}),viewRef=useRef(view);viewRef.current=view
  useEffect(()=>{setZoom(1);setFocus(null)},[place.id])
  function tapMap(x:number,y:number){if(!latest.current.allowTeleport||!svg.current)return;const matrix=svg.current.getScreenCTM();if(!matrix)return;const p=new DOMPoint(x,y).matrixTransform(matrix.inverse());latest.current.onTeleport(p.x,p.y)}
  function clickMap(e:MouseEvent<SVGSVGElement>){tapMap(e.clientX,e.clientY)}
  useEffect(()=>{
    const e=svg.current;if(!e)return
    const update=(previous:ScreenPoint,next:ScreenPoint,factor:number)=>{
      const r=e.getBoundingClientRect(),v=viewRef.current,b=latest.current.bounds,unit=Math.min(r.width/v.w,r.height/v.h);if(unit<=0)return
      const cx=r.left+r.width/2,cy=r.top+r.height/2,anchor={x:v.x+v.w/2+(previous.x-cx)/unit,z:v.z+v.h/2+(previous.y-cy)/unit}
      const z=Math.max(1,Math.min(8,v.zoom*factor)),w=b.w/z,h=b.h/z,newUnit=Math.min(r.width/w,r.height/h)
      const nextView=fit(z,{x:anchor.x-(next.x-cx)/newUnit,z:anchor.z-(next.y-cy)/newUnit},b)
      viewRef.current=nextView;setZoom(z);setFocus({x:nextView.x+w/2,z:nextView.z+h/2})
    }
    const gesture=new MapTouchGesture(e,{enabled:()=>true,pan:(dx,dy)=>{const r=e.getBoundingClientRect(),c={x:r.left+r.width/2,y:r.top+r.height/2};update(c,{x:c.x+dx,y:c.y+dy},1)},pinch:update,tap:tapMap})
    return()=>gesture.dispose()
  },[place.id,!!(place.tower&&pose.tower)])
  if(place.tower&&pose.tower){const t=pose.tower;return <div className="mini-map">
    <div className="mini-map-heading"><span>喬托鐘樓</span><span>{t.step} / 414 階</span></div>
    <div style={{padding:'6px 9px',fontSize:12}}>高度 {t.height.toFixed(1)} m · {t.rest===null?'攀爬中':t.rest===0?'入口':t.rest===4?'屋頂觀景台':'休息平台 '+t.rest}</div>
    <progress value={t.step} max={414} style={{width:'90%',margin:'0 5%'}}/>
    <svg viewBox="-7 -7 14 14" className="mini-map-svg" role="img" aria-label="鐘樓環形樓梯">
      <rect x="-5.4" y="-5.4" width="10.8" height="10.8" fill="#cfbea5" stroke="#8f795d" strokeWidth=".25"/>
      <rect x="-4" y="-4" width="8" height="8" fill="none" stroke="#916f46" strokeWidth="1.3"/>
      <rect x="-2.9" y="-2.9" width="5.8" height="5.8" fill={t.rest===null?'#bba888':'#e6d7bd'}/>
      <circle cx="-4" cy="-4" r=".5" fill="#288d82"/><path d="M-3.4 -4 L-2 -4 M-2.5 -4.4 L-2 -4 L-2.5 -3.6" fill="none" stroke="#fff" strokeWidth=".2"/>
      <MiniMapPlayer view={[-7,-7,14,14]} pose={pose}/>
    </svg>
    <MiniMapPositionLabel location={place.name}/>
    <div style={{fontSize:11,padding:'0 8px 8px'}}>綠點為樓梯轉接處；面向東方上樓、南方下樓。WASD 行走、Q/E 轉向。</div>
  </div>}
  return <div className="mini-map">
    <div className="mini-map-heading"><span>室內平面圖</span><span className="minimap-tools">{zoom>1&&<button type="button" onClick={()=>{setZoom(1);setFocus(null)}}>全圖</button>}{allowTeleport?'點擊傳送':'沿路參觀'}</span></div>
    <svg ref={svg} viewBox={[view.x,view.z,view.w,view.h].join(' ')} className="mini-map-svg pinch-map-svg" role="img" aria-label={place.name+'室內平面圖'} onClick={clickMap}>
      <path d={path} fill="#e0ccb0" stroke="#907960" strokeWidth={scale*.55}/>
      {route.length>1&&<polyline points={route.map(p=>p.x+","+p.z).join(" ")} fill="none" stroke="#138c89" strokeWidth={scale*.75} strokeLinejoin="round" strokeLinecap="round"/>}
      {target&&<circle cx={target.x} cy={target.z} r={scale*3.5} fill="#35c4b633" stroke="#138c89" strokeWidth={scale*.65}/>}
      {place.obstacles.map((o,i)=><circle key={i} cx={o.x} cy={o.z} r={o.radius} fill="#a89072"/>)}
      {(place.portals??[]).map(p=><g key={p.targetId}><circle cx={p.x} cy={p.z} r={scale*2.0} fill="#437b99" stroke="#fff9e7" strokeWidth={scale*.5}/><text x={p.x} y={p.z} fontSize={scale*2.2} textAnchor="middle" dominantBaseline="central" fill="white">↕</text><title>{p.name}</title></g>)}
      {place.highlights.map((o,i)=><g key={o.id}><circle cx={o.x} cy={o.z} r={scale*1.8} fill="#ba773d" stroke="#fff9e7" strokeWidth={scale*.5}/><text x={o.x} y={o.z} fontSize={scale*2.2} textAnchor="middle" dominantBaseline="central" fill="white">{i+1}</text></g>)}
      {[{x:place.exit[0],z:place.exit[1]},...(place.otherExit?[place.otherExit]:[])].map((p,i)=><rect key={i} x={p.x-scale} y={p.z-scale} width={scale*2} height={scale*2} fill="#287b79"/>)}
      <MiniMapPlayer view={[view.x,view.z,view.w,view.h]} pose={pose}/>
    </svg>
    <MiniMapPositionLabel location={place.name}/>
  </div>
}
function IndoorStory({place,highlight,pose}:{place:InteriorSpec,highlight:IndoorHighlight|null,pose:PlayerPose}){
  const nearby=place.highlights.filter(h=>!place.tower&&h.id!==highlight?.id).sort((a,b)=>Math.hypot(a.x-pose.x,a.z-pose.z)-Math.hypot(b.x-pose.x,b.z-pose.z))[0]
  return <>
    <strong className="tour-kicker">{place.name} · 室內導覽</strong>
    <h2>{highlight?.name??'館內參觀'}</h2>
    <p>{highlight?.story??'走到平面圖上的歷史標記附近，即可閱讀室內的故事。'}</p>
    {highlight&&<a href={highlight.source} target="_blank" rel="noreferrer">歷史資料來源 ↗</a>}
    {nearby&&<p className="tour-look">其他觀察點：{nearby.name} · {Math.round(Math.hypot(nearby.x-pose.x,nearby.z-pose.z))} 公尺</p>}
    <p className="tour-kicker">{place.accuracyNote}</p>
  </>
}
import {WeatherControls} from './WeatherControls'
import {MusicControls} from './MusicControls'
import {DEFAULT_WEATHER,type WeatherState} from '../game/Weather'
import type {GameEntryProps} from './Home'
export function App({initialIntent,initialQuality,initialWeather,onEntryReady,onEntryError}:Partial<GameEntryProps>={}){
  const compact=useCompactLayout()
  const container=useRef<HTMLDivElement>(null)
  const world=useRef<WalkWorld|null>(null)
  const onMobileReading=useCallback((reading:boolean)=>world.current?.setHeritageReading(reading),[])
  const [mode,setMode]=useState<Mode>('map')
  const [tourChooser,setTourChooser]=useState(false)
  const resumeAfterTourChooser=useRef(false)
  const [inside,setInside]=useState(false)
  const [insidePlace,setInsidePlace]=useState<InteriorSpec|null>(null)
  const [nearHistoricId,setNearHistoricId]=useState<string|null>(null)
  const [historicDialogue,setHistoricDialogue]=useState<string|null>(null)
  const [thirdPerson,setThirdPerson]=useState(false)
  const [action,setAction]=useState<"walk"|"sit"|"jump">("walk")
  const [autoWalking,setAutoWalking]=useState(false)
  const [autoNotice,setAutoNotice]=useState('')
  const autoReason=useRef('')
  const [entering,setEntering]=useState(false)
  const [quality,setQuality]=useState<Quality>(initialQuality??'eco')
  const [weather,setWeather]=useState<WeatherState>(initialWeather??{...DEFAULT_WEATHER})
  const [speed,setSpeed]=useState<MoveSpeed>('normal')
  const [pose,setPose]=useState<PlayerPose>({x:city.spawn[0],z:city.spawn[1],yaw:0})
  const [notice,setNotice]=useState('')
  const timeout=useRef<ReturnType<typeof setTimeout>|null>(null)
  const [fps,setFps]=useState(0)
  const [flightInfo,setFlightInfo]=useState<FlightInfo>({altitude:100,speed:25,x:0,z:0})
  const [ready,setReady]=useState(false)
  const [error,setError]=useState('')
  const entryApplied=useRef(false)
  const tour=useTour(pose,mode,inside,ready)
  useEffect(()=>{
    let game:WalkWorld|undefined, cancelled=false
    try {
      game=new WalkWorld(container.current!,setFps,setError,setPose,selectMapPoint,setThirdPerson,setAction,setFlightInfo);world.current=game
      game.init().then(()=>{if(!cancelled)requestAnimationFrame(()=>{if(!cancelled){game?.setQuality(initialQuality??'eco');setReady(true)}})}).catch(e=>{if(!cancelled)setError(String(e))})
    }catch(e){setError('此裝置暫時無法啟動 3D：'+String(e))}
    return()=>{cancelled=true;game?.dispose();world.current=null;if(timeout.current)clearTimeout(timeout.current)}
  },[])
  useEffect(()=>{if(ready)world.current?.setWeather(weather)},[weather,ready])
  useEffect(()=>{
    const show=(message:string)=>{setNotice(message);if(timeout.current)clearTimeout(timeout.current);timeout.current=setTimeout(()=>setNotice(''),2800)}
    world.current?.setClickWalk(ready&&mode==='walk'&&!tour.active&&!tourChooser&&!historicDialogue&&!entering,show,autoStreetRoute)
  },[ready,mode,tour.active,tourChooser,historicDialogue,entering ])
  function changeMode(next:Mode){if(historicDialogue)closeHistoric();if(inside&&next!=='walk'){world.current?.exitInterior();setInside(false);setInsidePlace(null)}if(entering)return;setMode(next);world.current?.setMode(next)}
  function changeQuality(next:Quality){setQuality(next);world.current?.setQuality(next)}
  function changeSpeed(next:MoveSpeed){setSpeed(next);world.current?.setMoveSpeed(next)}
  function teleport(x:number,z:number,view?:{yaw:number,pitch:number,zoom?:number}){
    const actual=world.current?.teleport(x,z,view)
    setNotice(actual?(actual.snapped?'已移動至附近空地':'已傳送至選取位置'):'附近沒有可通行的空地，請選擇其他位置')
    if(timeout.current)clearTimeout(timeout.current)
    timeout.current=setTimeout(()=>setNotice(''),3200)
    return !!actual
  }

  const place=insidePlace
  const nearbyHistoric=characterById(nearHistoricId),activeHistoric=characterById(historicDialogue)
  function openHistoric(){
    if(!ready||mode!=='walk'||entering||tourChooser||historicDialogue)return
    const id=world.current?.getNearbyHistoricalCharacter()?.id
    if(id&&world.current?.setHistoricalConversation(id))setHistoricDialogue(id)
  }
  function closeHistoric(){world.current?.setHistoricalConversation(null);setHistoricDialogue(null)}
  useEffect(()=>{
    if(!ready||mode!=='walk'||entering){setNearHistoricId(null);if(historicDialogue)closeHistoric();return}
    const tick=()=>{const id=world.current?.getNearbyHistoricalCharacter()?.id??null;setNearHistoricId(prev=>prev===id?prev:id)}
    tick();const timer=window.setInterval(tick,250);return()=>window.clearInterval(timer)
  },[ready,inside,mode,entering,place?.id,historicDialogue ])
  useEffect(()=>{
    function onTalkKey(e:KeyboardEvent){
      if(e.code!=='KeyT'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return
      if(historicDialogue){e.preventDefault();closeHistoric();return}
      if(ready&&mode==='walk'&&!entering&&!tourChooser&&world.current?.getNearbyHistoricalCharacter()){e.preventDefault();openHistoric()}
    }
    window.addEventListener('keydown',onTalkKey);return()=>window.removeEventListener('keydown',onTalkKey)
  },[ready,inside,mode,entering,tourChooser,historicDialogue,place?.id ])
  const nearEntrance=ready&&mode==='walk'&&!inside?INTERIORS.filter(p=>!p.portalOnly&&Math.hypot(p.entrance.x-pose.x,p.entrance.z-pose.z)<=p.entrance.radius).sort((a,b)=>Math.hypot(a.entrance.x-pose.x,a.entrance.z-pose.z)-Math.hypot(b.entrance.x-pose.x,b.entrance.z-pose.z))[0]:undefined
  const activePortal=place?.portals?.find(p=>Math.hypot(p.x-pose.x,p.z-pose.z)<=p.radius)
  const outsideExit=!!(place&&!place.portalOnly&&(!place.tower||pose.tower?.rest===0)&&Math.hypot(pose.x-place.exit[0],pose.z-place.exit[1])<(place.tower?1.65:3.8))
  const corridorExit=!!(place?.otherExit&&Math.hypot(pose.x-place.otherExit.x,pose.z-place.otherExit.z)<place.otherExit.radius)
  const entrancePrompt=ready&&mode==='walk'&&(!!nearEntrance||outsideExit||corridorExit||!!activePortal)
  const activeHighlight=place?.highlights.filter(h=>(!place.tower||h.step===pose.tower?.step&&pose.tower?.rest!==null)&&Math.hypot(pose.x-h.x,pose.z-h.z)<=h.radius).sort((a,b)=>Math.hypot(pose.x-a.x,pose.z-a.z)-Math.hypot(pose.x-b.x,pose.z-b.z))[0]??null

  const [marketUpperVisited,setMarketUpperVisited]=useState(false)
  const [indoorIndex,setIndoorIndex]=useState(0)
  const [indoorArrived,setIndoorArrived]=useState(false)
  const guidedInside=!!place&&!place.tower&&tour.active&&inside
  const guidedPortal=place?.portals?.find(p=>place.portalOnly||!marketUpperVisited)
  const indoorTargets=useMemo(()=>place?[...place.highlights,guidedPortal?{
    id:'indoor-portal',name:guidedPortal.name,x:guidedPortal.x,z:guidedPortal.z,radius:guidedPortal.radius,
    story:place.portalOnly?'二樓參觀完成，從樓梯返回一樓，再接續戶外行程。':'一樓參觀完成，從樓梯前往二樓，繼續認識現代美食市集。',source:place.sources[0]?.url??''
  }:{
    id:'indoor-exit',name:place.otherExit?.name??'返回室外入口',
    x:place.otherExit?.x??place.exit[0],z:place.otherExit?.z??place.exit[1],radius:place.otherExit?.radius??3.2,
    story:'本次室內參觀已完成。可以離開室內，接續外面的行程。',source:place.sources[0]?.url??''
  }]:[],[place?.id,guidedPortal?.targetId])
  const indoorTarget=guidedInside?indoorTargets[indoorIndex]??null:null
  const indoorDistance=indoorTarget?Math.hypot(pose.x-indoorTarget.x,pose.z-indoorTarget.z):0
  useEffect(()=>{
    if(indoorTarget&&!indoorArrived&&indoorDistance<=indoorTarget.radius){setIndoorArrived(true);world.current?.cancelAutoRoute()}
  },[indoorTarget?.id,indoorDistance,indoorArrived])
  const indoorRoutePoints=useMemo(()=>{
    if(!place||!indoorTarget||indoorArrived)return []
    return indoorRoute(place,pose.walkOrigin??pose,indoorTarget)
  },[place?.id,indoorTarget?.id,indoorArrived,Math.round((pose.walkOrigin??pose).x/3),Math.round((pose.walkOrigin??pose).z/3)])
  const [lastIndoorHighlight,setLastIndoorHighlight]=useState<IndoorHighlight|null>(null)
  useEffect(()=>{
    if(!place)setLastIndoorHighlight(null)
    else if(guidedInside){if(indoorArrived&&indoorTarget)setLastIndoorHighlight(indoorTarget)}
    else if(activeHighlight)setLastIndoorHighlight(activeHighlight)
  },[place?.id,guidedInside,activeHighlight?.id,indoorArrived,indoorTarget?.id])
  const indoorStory=place?<IndoorStory place={place} highlight={guidedInside?(indoorArrived?indoorTarget:lastIndoorHighlight):(activeHighlight??lastIndoorHighlight)} pose={pose}/>:undefined
  function startIndoorAuto(){
    if(!place||!indoorTarget||indoorArrived||autoWalking||tourChooser)return
    const path=indoorRoute(place,pose.walkOrigin??pose,indoorTarget)
    if(!path.length){setAutoNotice('暫時找不到安全的室內路徑，請先移動到通道。');return}
    const started=world.current?.setAutoRoute(path,reason=>{setAutoWalking(false);setAutoNotice(reason==='blocked'?'室內路線暫時受阻。':'室內自動步行已停止。')})
    if(started){setAutoWalking(true);setAutoNotice('沿室內通道前往指定觀察點。')}
  }
  function nextIndoor(){
    world.current?.cancelAutoRoute();setAutoNotice('')
    if(indoorTarget?.id==='indoor-exit'){void leaveInterior();return}
    if(indoorTarget?.id==='indoor-portal'&&guidedPortal){void switchIndoorFloor(guidedPortal.targetId);return}
    setIndoorIndex(v=>v+1);setIndoorArrived(false)
  }
  const indoorNavigation=guidedInside&&indoorTarget?<div className="indoor-guide-nav">
    <span className="tour-kicker">室內觀察點 {Math.min(indoorIndex+1,indoorTargets.length)}/{indoorTargets.length}</span>
    <strong>{indoorTarget.name}</strong>
    <small>{indoorArrived?'已抵達，閱讀解說後繼續':Math.round(indoorDistance)+' 公尺 · 沿地面箭頭前進'}</small>
    {indoorArrived?<button type="button" className="tour-primary" onClick={nextIndoor}>{indoorTarget.id==='indoor-exit'?'離開室內並繼續行程':indoorTarget.id==='indoor-portal'?guidedPortal?.name??'前往另一樓層':'繼續室內導覽'}</button>:tour.style==='auto'?<button type="button" className="tour-auto" onClick={()=>autoWalking?world.current?.cancelAutoRoute():startIndoorAuto()}>{autoWalking?'Ⅱ 暫停室內自動步行':'▶ 自動前往室內觀察點'}</button>:null}
    {!indoorArrived&&autoNotice&&<small>{autoNotice}</small>}
  </div>:undefined
  function leaveInterior(){if(historicDialogue)closeHistoric();world.current?.exitInterior(corridorExit);setInside(false);setInsidePlace(null);setMarketUpperVisited(false)}
  async function switchIndoorFloor(id:string){
    const destination=interiorById(id)
    if(!destination||entering||!inside||historicDialogue)return
    setEntering(true)
    try{
      if(await world.current?.enterInterior(destination,true)){
        const returned=place?.id==='market-upper'&&destination.id==='market'
        if(returned)setMarketUpperVisited(true)
        setIndoorIndex(returned&&guidedInside?destination.highlights.length:0)
        setIndoorArrived(false);setLastIndoorHighlight(null);setInsidePlace(destination);setInside(true)
      }else setNotice('樓層載入失敗，請再試一次')
    }finally{setEntering(false)}
  }
  async function visitInterior(selected?:InteriorSpec){
    if(entering||historicDialogue)return
    if(inside){if(place?.tower&&!outsideExit)return;if(activePortal){void switchIndoorFloor(activePortal.targetId);return}leaveInterior();return}
    const destination=selected??nearEntrance
    if(!destination)return
    // Guided visitors may walk straight into the public representative interior.
    if(selected&&Math.hypot(pose.x-destination.entrance.x,pose.z-destination.entrance.z)>destination.entrance.radius){
      if(!teleport(destination.entrance.x,destination.entrance.z,{yaw:0,pitch:0,zoom:1}))return
    }
    changeMode('walk');setEntering(true)
    try{if(await world.current?.enterInterior(destination)){setMarketUpperVisited(false);setIndoorIndex(0);setIndoorArrived(false);setLastIndoorHighlight(null);setInsidePlace(destination);setInside(true)}else setNotice('室內載入失敗，請再試一次')}
    finally{setEntering(false)}
  }
  useEffect(()=>{
    function handleEnter(e:KeyboardEvent){
      if(e.code!=='Enter'||e.repeat||!entrancePrompt||entering||tourChooser||historicDialogue)return
      if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLButtonElement)return
      e.preventDefault();void visitInterior()
    }
    window.addEventListener('keydown',handleEnter)
    return()=>window.removeEventListener('keydown',handleEnter)
  },[entrancePrompt,inside,entering,nearEntrance?.id,corridorExit,activePortal?.targetId,tourChooser,historicDialogue])
  const scheduledInterior=tour.arrived&&!inside?interiorById(tour.stop?.id??''):undefined

  function startAuto(){
    if(!tour.next||inside||mode!=='walk'||autoWalking||tourChooser)return
    const waypoints=autoStreetRoute(pose.walkOrigin??pose,tour.next)
    if(!waypoints.length){setAutoNotice('這裡無法連接安全的步行路線，請先自行走到街道再試。');return}
    autoReason.current=''
    const started=world.current?.setAutoRoute(waypoints,reason=>{
      setAutoWalking(false);setAutoNotice(autoReason.current||(reason==='arrived'?'已到達指定景點。':reason==='blocked'?'路線暫時受阻，請自行走到街道再試。':'已暫停自動步行，你可以自行走動或繼續導航。'));autoReason.current=''
    })
    if(started){setAutoWalking(true);setAutoNotice('自動前往指定景點中，移動或轉頭即可接手。')}
    else setAutoNotice('路線暫時不可通行，請走到附近街道再試。')
  }
  function toggleAuto(){
    if(autoWalking){autoReason.current='已暫停自動步行，你可以自行走動。';world.current?.cancelAutoRoute()}
    else startAuto()
  }
  function openTourChooser(){
    // Opening the modal pauses automatic movement, without ending the itinerary.
    resumeAfterTourChooser.current=autoWalking
    if(autoWalking){autoReason.current='選擇行程中，自動步行暫停。';world.current?.cancelAutoRoute()}
    setTourChooser(true)
  }
  function cancelTourChooser(){setTourChooser(false)}
  useEffect(()=>{
    if(tourChooser||!resumeAfterTourChooser.current)return
    resumeAfterTourChooser.current=false
    if(tour.active&&tour.style==='auto'&&mode==='walk'){if(inside&&guidedInside&&!indoorArrived)startIndoorAuto();else if(tour.next&&!inside)startAuto()}
  },[tourChooser])
  function endTour(){
    resumeAfterTourChooser.current=false
    world.current?.cancelAutoRoute();world.current?.setGuideRoute([],null)
    tour.end();setTourChooser(false);setAutoNotice('')
  }
  function startTour(plan:Itinerary){
    if(!ready||entering)return
    if(inside){world.current?.exitInterior();setInside(false);setInsidePlace(null)}
    const meeting=plan.stops[0],following=plan.stops[1]
    // The Signoria tour starts by facing the square and its mapped kiosk.
    const yaw=meeting.id==='signoria'?0:following?Math.atan2(meeting.x-following.x,meeting.z-following.z):0
    if(!teleport(meeting.x,meeting.z,{yaw,pitch:0,zoom:1}))return
    resumeAfterTourChooser.current=false
    changeMode('walk');setTourChooser(false);setAutoNotice('');tour.begin(plan,'manual')
  }
  function advanceTour(){world.current?.cancelAutoRoute();setAutoNotice('');tour.advance()}
  useEffect(()=>{
    if(!autoWalking)return
    if((inside?indoorArrived:tour.arrived)||!tour.active||mode!=='walk'||tour.style==='manual'){
      autoReason.current=tour.arrived?'已抵達指定景點。':'已停止自動步行。';world.current?.cancelAutoRoute()
    }
  },[autoWalking,tour.arrived,tour.active,inside,mode,tour.style,indoorArrived])
  useEffect(()=>{
    if(tour.next&&tour.route.length&&!inside&&mode==='walk')world.current?.faceGuideRoute(tour.route)
  },[tour.next?.id])
  useEffect(()=>{
    if(tour.next&&tour.style==='auto'&&!inside&&mode==='walk')startAuto()
    // Auto-start exactly once for each newly selected leg or mode.
  },[tour.next?.id,tour.style,inside,mode])
  useEffect(()=>{
    if(guidedInside&&indoorTarget&&!indoorArrived&&tour.style==='auto'&&!tourChooser)startIndoorAuto()
  },[guidedInside,indoorTarget?.id,tour.style,indoorArrived])
  useEffect(()=>{
    if(guidedInside&&indoorTarget&&!indoorArrived&&indoorRoutePoints.length)world.current?.faceGuideRoute(indoorRoutePoints)
  },[guidedInside,indoorTarget?.id])
  useEffect(()=>{
    if(inside){world.current?.setGuideRoute(indoorRoutePoints,indoorTarget&&!indoorArrived?indoorTarget:null)}
    else world.current?.setGuideRoute(mode==='walk'?tour.route:[],mode==='walk'?tour.next:null)
  },[ready,tour.route,tour.next,mode,inside,indoorRoutePoints,indoorTarget,indoorArrived])
  function selectMapPoint(x:number,z:number){
    const basilicaVisit=[novellaBasilica.visit,sanLorenzo.visit,sanLorenzo.mediciVisit].find(v=>Math.hypot(v.x-x,v.z-z)<.15)
    const marketVisit=Math.hypot(MERCATO_VISIT.x-x,MERCATO_VISIT.z-z)<.15
    const botanicalVisit=Math.hypot(BOTANICAL_VISIT.x-x,BOTANICAL_VISIT.z-z)<.15
    const piazzale=Math.hypot(piazzaleView.x-x,piazzaleView.z-z)<.2
    const boboliHigh=Math.hypot(-220.58-x,910.48-z)<.2
    const landmark=INTERIORS.find(p=>!p.portalOnly&&p.entranceYaw!==undefined&&(Math.hypot(p.entrance.x-x,p.entrance.z-z)<1.5||(marketVisit&&p.id==='market')))
    if(teleport(x,z,{yaw:basilicaVisit?basilicaVisit.yaw:piazzale?piazzaleView.yaw:boboliHigh?boboliSummit.yaw:botanicalVisit?BOTANICAL_VISIT.yaw:landmark?.entranceYaw??0,pitch:basilicaVisit?basilicaVisit.pitch:piazzale ? .03 : 0,zoom:basilicaVisit?basilicaVisit.zoom:piazzale||marketVisit ? .72 : 1}))changeMode('walk')
  }
  useEffect(()=>{
    if(error&&!entryApplied.current)onEntryError?.(error)
  },[error])
  useEffect(()=>{
    if(!ready||!initialIntent||entryApplied.current)return
    entryApplied.current=true
    if(initialIntent.kind==='point')selectMapPoint(initialIntent.x,initialIntent.z)
    else if(initialIntent.kind==='tour')startTour(initialIntent.plan)
    else changeMode(initialIntent.kind)
    requestAnimationFrame(()=>onEntryReady?.())
  },[ready])
  return <main className={'shell '+(mode==='walk'?'walking':mode==='fly'?'flying':'overview')+(compact?' mobile-ui':'')}>
    <div ref={container} className={'viewport'+(!ready?' loading-preview':'')}/>
    {!ready&&!error&&!initialIntent&&<InitialMapPreview/>}
    {ready&&mode==='map'&&<MapLandmarks project={(x,z)=>world.current?.projectMapPoint(x,z)} onSelect={selectMapPoint} compact={compact}/>}
    <header className="brand">
      <div className="mark">HW</div>
      <div><span className="eyebrow">HISTORY WALK · 01</span><h1>Firenze <em>佛羅倫斯</em></h1></div>
      {tour.active&&<span className="tour-header-badge">導覽進行中</span>}
      {ready&&<WeatherControls state={weather} onChange={setWeather} map={mode==='map'} indoor={inside}/>}
      {ready&&<MusicControls/>}
    </header>
    <ResponsivePanel compact={compact} map={mode==='walk'&&ready?(inside&&place?<InteriorMap place={place} pose={pose} allowTeleport={!tour.active} route={indoorRoutePoints} target={indoorTarget} onTeleport={(x,z)=>world.current?.teleportInterior(x,z)}/>:<MiniMap pose={pose} onTeleport={teleport} tour={tour}/>):undefined}>
      <div className="modes">
        <button disabled={!ready} className={mode==='map'&&!tourChooser?'selected':''} onClick={()=>{endTour();changeMode('map')}}>▧ 地圖概覽</button>
        <button disabled={!ready} className={mode==='walk'&&!tour.active&&!tourChooser?'selected':''} onClick={()=>{endTour();changeMode('walk')}}>↗ 自由漫遊</button>
        <button disabled={!ready||entering} className={mode==='fly'?'selected':''} onClick={()=>{endTour();changeMode('fly')}}>◉ 空拍模式</button>
        <button disabled={!ready||entering} className={tour.active||tourChooser?"selected":""} onClick={openTourChooser} aria-haspopup="dialog" aria-expanded={tourChooser}>◈ 導覽模式</button>
      </div>

      {mode==="fly"&&!compact&&<div className="speed flight-status"><span aria-label="空拍資訊">淨高 {flightInfo.altitude} m</span><select aria-label="飛行速度" title="飛行速度（Shift 加速）" value={flightInfo.speed} onChange={e=>{world.current?.setFlightSpeed(Number(e.target.value));e.currentTarget.blur()}}>{[5,10,25,45,65,90].map(n=><option key={n} value={n}>{n} m/s</option>)}</select></div>}
      <div className="quality"><span>畫質</span><button onClick={()=>changeQuality('eco')} className={quality==='eco'?'on':''}>省電 30</button><button onClick={()=>changeQuality('balanced')} className={quality==='balanced'?'on':''}>平衡 60</button></div>
      {mode==='walk'&&<label className="speed"><span>移動速度</span><select aria-label="移動速度" value={speed} onChange={e=>{changeSpeed(e.target.value as MoveSpeed);e.currentTarget.blur()}}>
        <option value="slow">散步 · {MOVE_SPEEDS.slow} m/s</option>
        <option value="normal">快走 · {MOVE_SPEEDS.normal} m/s</option>
        <option value="run">跑步 · {MOVE_SPEEDS.run} m/s</option>
        <option value="sprint">衝刺 · {Math.round(MOVE_SPEEDS.sprint*3.6)} km/h（≈{MOVE_SPEEDS.sprint.toFixed(1)} m/s）</option>
      </select></label>}
    </ResponsivePanel>
    {compact&&<MobileHelp mode={mode}/>}
    {ready&&mode==='map'&&<CityHistoryScroll/>}
    {ready&&mode==='map'&&<div className="zoom"><button aria-label="放大" onClick={()=>world.current?.mapZoom(1.25)}>＋</button><button aria-label="縮小" onClick={()=>world.current?.mapZoom(.8)}>−</button><button aria-label="重置地圖" onClick={()=>world.current?.resetMap()}>⌂</button></div>}
    {ready&&mode==='fly'&&<>
      <div className="touchpad" aria-label="空拍移動">{directions.map(({d,label,cls})=>{const code={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD'}[d];return <button key={d} className={cls} aria-label={d} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);world.current?.setFlightKey(code,true)}} onPointerUp={()=>world.current?.setFlightKey(code,false)} onPointerCancel={()=>world.current?.setFlightKey(code,false)} onLostPointerCapture={()=>world.current?.setFlightKey(code,false)}>{label}</button>})}</div>
      {compact?<MobileFlightHud altitude={flightInfo.altitude} speed={flightInfo.speed} onAltitude={direction=>world.current?.adjustFlightAltitude(direction)} onSpeed={speed=>world.current?.setFlightSpeed(speed)} onReset={()=>world.current?.resetFlight()}/>: <div className="flight-actions">{[["Space","升高"],["ControlLeft","降低"]].map(([code,label])=><button key={code} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);world.current?.setFlightKey(code,true)}} onPointerUp={()=>world.current?.setFlightKey(code,false)} onPointerCancel={()=>world.current?.setFlightKey(code,false)} onLostPointerCapture={()=>world.current?.setFlightKey(code,false)}>{label}</button>)}<button onClick={()=>world.current?.resetFlight()}>重置空拍</button></div>}
    </>}
    {ready&&mode==='walk'&&<>
      <div className="touchpad" aria-label="觸控移動">
       {directions.map(({d,label,cls})=><button key={d} className={cls} aria-label={d} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);world.current?.setDirection(d,true)}} onPointerUp={()=>world.current?.setDirection(d,false)} onPointerCancel={()=>world.current?.setDirection(d,false)} onLostPointerCapture={()=>world.current?.setDirection(d,false)}>{label}</button>)}
      </div>
      <div className="avatar-actions"><button type="button" disabled={action==="sit"} onClick={()=>world.current?.requestJump()}>跳躍<span className="desktop-key"> (Space)</span></button>{(!entering&&(action==="sit"||pose.nearSeat))&&<button type="button" title={action==="sit"?"離開座位":pose.nearSeat} aria-pressed={action==="sit"} onClick={()=>world.current?.toggleSit()}>{action==="sit"?"站起":"坐下"}<span className="desktop-key"> (C)</span></button>}</div>
      <button className="perspective-toggle" aria-pressed={thirdPerson} onClick={()=>world.current?.togglePerspective()}>{thirdPerson?"隱藏角色":"顯示角色"}<span className="desktop-key"> (V)</span></button>
      {!tour.active&&<button className="reset" onClick={()=>world.current?.reset()}>返回起點</button>}

    </>}
    <TourOverlay tour={tour} inside={inside} autoWalking={autoWalking} autoNotice={autoNotice} onAuto={toggleAuto} onAdvance={advanceTour} onEnd={endTour} onChangeRoute={openTourChooser} indoorStory={indoorStory} indoorNavigation={indoorNavigation} onVisitInterior={scheduledInterior?()=>void visitInterior(scheduledInterior):undefined} interiorLabel={scheduledInterior?.name} onReadingChange={onMobileReading}/>
    <FreeStoryGuide enabled={ready&&mode==='walk'&&!tour.active&&!tourChooser&&!entering&&!historicDialogue} pose={pose} place={place} highlight={activeHighlight} onReadingChange={onMobileReading}/>
    {!historicDialogue&&(entrancePrompt||entering)&&<button className="entrance-prompt" disabled={entering} onClick={()=>void visitInterior()}>{!entering&&<span className="desktop-key">Enter　</span>}{entering?"室內載入中…":inside?activePortal?activePortal.name:corridorExit?"前往碧提宮":"離開室內":"進入"+(nearEntrance?.name??"室內")}</button>}
    {!historicDialogue&&nearbyHistoric&&mode==='walk'&&!entering&&!tourChooser&&<HistoricalPrompt character={nearbyHistoric} onTalk={openHistoric}/>} 
    {activeHistoric&&<HistoricalDialogue character={activeHistoric} onClose={closeHistoric}/>}

    {notice&&<div className="toast" role="status">{notice}</div>}
    {tourChooser&&<TourSetup currentPlan={tour.plan} onStart={startTour} onCancel={cancelTourChooser}/>}
    {!ready&&!error&&<div className="loading">正在建立佛羅倫斯街區…</div>}
    {error&&<div className="loading error"><div className="game-error-retry" role="alert"><p>{error}</p><button type="button" onClick={()=>location.reload()}>重新載入</button><small>重新載入會回到首頁，再選擇遊戲模式。</small></div></div>}
    <footer>
      {mode==='walk'&&!tour.active&&<span className="click-walk-help">{!place?.tower?'點擊地面自動步行 · 拖曳轉視角 · ':''}靠近景點按 H 解說</span>}
      {mode==="walk"&&<span className="street-name">{inside?(place?.name??"室內")+" · 室內":streetNameAt(pose.x,pose.z)}</span>}
      <span>{mode==='map'?'點擊地圖直達漫遊 · 按住拖曳平移 · 滾輪縮放':mode==='fly'?'WASD 平移 · Q/E 轉向 · R/F 俯仰 · Space/Ctrl 升降 · Shift 加速 · 滾輪升降':'WASD／箭頭移動 · Q/E 左右轉頭 · R/F 抬頭低頭 · V 顯示角色 · Space 跳躍 · C 靠近座位時坐下／站起 · Shift 衝刺 · 滾輪縮放'}{mode!=='map'&&fps>0?' · '+fps+' FPS':''}</span>
      <a href={import.meta.env.BASE_URL+'credits.html'} target="_blank" rel="noreferrer">資料與素材來源</a>
    </footer>
  </main>
}


