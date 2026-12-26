import {useEffect,useRef,useState,useCallback,type ComponentType} from 'react'
import {OverviewMap,type MapQuality} from '../game/OverviewMap'
import {MapLandmarks} from './MapLandmarks'
import {CityHistoryScroll} from './CityHistoryScroll'
import {TourSetup,type Itinerary} from './TourCatalog'
import {WeatherControls} from './WeatherControls'
import {MusicControls} from './MusicControls'
import {DEFAULT_WEATHER,type WeatherState} from '../game/WeatherState'

export type EntryIntent={kind:'walk'|'fly'}|{kind:'point';x:number;z:number}|{kind:'tour';plan:Itinerary}
export type GameEntryProps={initialIntent:EntryIntent;initialQuality:MapQuality;initialWeather:WeatherState;onEntryReady:()=>void;onEntryError:(error:string)=>void}
export function Home(){
 const host=useRef<HTMLDivElement>(null),map=useRef<OverviewMap|null>(null)
 const [mapReady,setMapReady]=useState(false),[revision,setRevision]=useState(0),[mapError,setMapError]=useState(''),[attempt,setAttempt]=useState(0)
 const [quality,setQuality]=useState<MapQuality>('eco'),[weather,setWeather]=useState<WeatherState>({...DEFAULT_WEATHER}),[chooser,setChooser]=useState(false)
 const [pending,setPending]=useState<EntryIntent|null>(null),[failure,setFailure]=useState(''),[runtime,setRuntime]=useState<ComponentType<GameEntryProps>|null>(null),[entered,setEntered]=useState(false)
 const currentIntent=useRef<EntryIntent|null>(null),entrySequence=useRef(0)
 const enter=useCallback(async (intent:EntryIntent)=>{
  if(currentIntent.current)return;currentIntent.current=intent;setChooser(false);setFailure('');setPending(intent)
  const seq=++entrySequence.current
  try{const {App}=await import('./App');if(seq===entrySequence.current)setRuntime(()=>App)}
  catch(e){if(seq===entrySequence.current){currentIntent.current=null;setPending(null);setFailure('無法載入遊戲：'+String(e))}}
 },[])
 const pick=useCallback((x:number,z:number)=>void enter({kind:'point',x,z}),[enter])
 useEffect(()=>{
  if(entered)return
  let m:OverviewMap|undefined,alive=true
  try{m=new OverviewMap(host.current!,pick,()=>{if(alive)setRevision(v=>v+1)});map.current=m
   m.init().then(()=>{if(alive){setMapReady(true);performance.mark('home-map-ready')}}).catch(e=>{if(alive)setMapError(String(e))})
  }catch(e){setMapError(String(e))}
  return()=>{alive=false;m?.dispose();map.current=null}
 },[attempt,entered,pick])
 useEffect(()=>{map.current?.setQuality(quality)},[quality,mapReady])
 const project=useCallback((x:number,z:number)=>map.current?.projectMapPoint(x,z),[revision])
 const entryReady=useCallback(()=>{setEntered(true);setFailure('')},[])
 const entryError=useCallback((error:string)=>{entrySequence.current++;currentIntent.current=null;setRuntime(null);setPending(null);setFailure(error)},[])
 const retryMap=()=>{setMapReady(false);setMapError('');setAttempt(n=>n+1)}
 return <>
 {!entered&&<main className="shell overview" data-home-overview="true">
  <div ref={host} className="viewport"/>
  {mapReady&&<MapLandmarks project={project} onSelect={pick} revision={revision}/>}
  <header className="brand"><div className="mark">HW</div><div><span className="eyebrow">HISTORY WALK · 01</span><h1>Firenze <em>佛羅倫斯</em></h1></div><WeatherControls state={weather} onChange={setWeather} map={true} indoor={false}/><MusicControls/></header>
  <section className="panel">
   <div className="modes">
    <button className={!chooser?'selected':''} onClick={()=>map.current?.resetMap()}>▧ 地圖概覽</button>
    <button disabled={!mapReady||!!pending} onClick={()=>void enter({kind:'walk'})}>↗ 自由漫遊</button>
    <button disabled={!mapReady||!!pending} onClick={()=>void enter({kind:'fly'})}>◉ 空拍模式</button>
    <button disabled={!mapReady||!!pending} className={chooser?'selected':''} onClick={()=>setChooser(true)} aria-haspopup="dialog" aria-expanded={chooser}>◇ 導覽模式</button>
   </div>
   <div className="quality"><span>畫質</span><button onClick={()=>setQuality('eco')} className={quality==='eco'?'on':''}>省電 30</button><button onClick={()=>setQuality('balanced')} className={quality==='balanced'?'on':''}>平衡 60</button></div>
  </section>
  <CityHistoryScroll/>
  {mapReady&&<div className="zoom"><button aria-label="放大" onClick={()=>map.current?.mapZoom(1.25)}>＋</button><button aria-label="縮小" onClick={()=>map.current?.mapZoom(.8)}>−</button><button aria-label="重置地圖" onClick={()=>map.current?.resetMap()}>⌂</button></div>}
  {chooser&&<TourSetup currentPlan={null} onStart={plan=>void enter({kind:'tour',plan})} onCancel={()=>setChooser(false)}/>}
  {!mapReady&&!mapError&&<div className="loading">正在載入城市地圖…</div>}
  {mapError&&<div className="loading error"><div>無法載入城市地圖：{mapError}<br/><button onClick={retryMap}>重試</button></div></div>}
  {pending&&<div className="home-entry-status" role="status"><span className="home-entry-spinner" aria-hidden="true"/>正在準備{pending.kind==='fly'?'空拍':pending.kind==='tour'?'導覽':'漫遊'}，地圖仍可瀏覽…</div>}
  {failure&&<div className="home-entry-status home-entry-error" role="alert">{failure} <button onClick={()=>setFailure('')}>關閉</button><span> 請重新選擇模式重試。</span></div>}
  <footer><span>點擊地圖景點漫遊 · 按住拖曳平移 · 滾輪縮放</span><a href={import.meta.env.BASE_URL+'credits.html'} target="_blank" rel="noreferrer">資料與素材來源</a></footer>
 </main>}
 {runtime&&pending&&<div className={entered?'runtime-shell':'runtime-shell runtime-staging'} aria-hidden={!entered} inert={!entered}><RuntimeView Component={runtime} intent={pending} quality={quality} weather={weather} onReady={entryReady} onError={entryError}/></div>}
 </>
}
function RuntimeView({Component,intent,quality,weather,onReady,onError}:{Component:ComponentType<GameEntryProps>;intent:EntryIntent;quality:MapQuality;weather:WeatherState;onReady:()=>void;onError:(error:string)=>void}){
 return <Component initialIntent={intent} initialQuality={quality} initialWeather={weather} onEntryReady={onReady} onEntryError={onError}/>
}
