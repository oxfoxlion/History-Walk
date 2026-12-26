import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react'
import {DEFAULT_WEATHER,WEATHER_OPTIONS,weatherClock,type WeatherState} from '../game/WeatherState'
import './WeatherControls.css'

const presets=[{label:'清晨',hour:6.5},{label:'午後',hour:14},{label:'日落',hour:18.8},{label:'夜晚',hour:22}]
export function WeatherControls({state,onChange,map,indoor}:{state:WeatherState;onChange:Dispatch<SetStateAction<WeatherState>>;map:boolean;indoor:boolean}){
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null)
  const condition=WEATHER_OPTIONS.find(w=>w.id===state.kind)??WEATHER_OPTIONS[0]
  useEffect(()=>{
    if(!state.cycle)return
    let previous=performance.now()
    const id=window.setInterval(()=>{
      const now=performance.now(),delta=Math.min(5000,now-previous);previous=now
      // A whole simulated day takes 12 real minutes, manual time stops playback.
      onChange(s=>({...s,hour:(s.hour+delta/30000)%24}))
    },1000)
    return()=>window.clearInterval(id)
  },[state.cycle,onChange])
  useEffect(()=>{
    if(!open)return
    const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false)}
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus()}}
    window.addEventListener('pointerdown',outside);window.addEventListener('keydown',escape)
    return()=>{window.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',escape)}
  },[open])
  const chooseHour=(hour:number)=>onChange(s=>({...s,hour,cycle:false}))
  return <div className="weather-control" ref={root} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){setOpen(false);button.current?.focus()}}}>
    <button ref={button} type="button" className="weather-trigger" aria-label="天氣與時間" aria-expanded={open} aria-controls="weather-settings" onClick={()=>setOpen(v=>!v)}>
      <span className="weather-icon" aria-hidden="true">{state.kind==='clear'&&(state.hour<5.8||state.hour>=20)?'☾':condition.icon}</span>
      <span className="weather-clock">{weatherClock(state.hour)}</span><span aria-hidden="true" className="weather-chevron">⌄</span>
    </button>
    {open&&<section className="weather-popover" id="weather-settings" aria-label="天氣與時間設定">
      <div className="weather-heading"><strong>城市天氣與時間</strong><button type="button" aria-label="關閉天氣設定" onClick={()=>{setOpen(false);button.current?.focus()}}>×</button></div>
      <div className="weather-label">天氣 <span>{condition.label}</span></div>
      <div className="weather-options">{WEATHER_OPTIONS.map(w=><button key={w.id} type="button" aria-pressed={state.kind===w.id} onClick={()=>onChange(s=>({...s,kind:w.id}))}><span aria-hidden="true">{w.icon}</span>{w.label}</button>)}</div>
      <label className="weather-label" htmlFor="weather-time">時間 <output>{weatherClock(state.hour)}</output></label>
      <input type="range" id="weather-time" aria-label="時間" min="0" max="23.9833333333" step={1/60} value={state.hour} onChange={e=>chooseHour(Number(e.target.value))}/>
      <div className="weather-presets">{presets.map(p=><button type="button" key={p.label} onClick={()=>chooseHour(p.hour)} aria-pressed={Math.abs(state.hour-p.hour)<.02}>{p.label}</button>)}</div>
      <div className="weather-bottom"><label><input type="checkbox" checked={state.cycle} onChange={e=>onChange(s=>({...s,cycle:e.target.checked}))}/> 自動日夜循環</label><button type="button" onClick={()=>onChange({...DEFAULT_WEATHER,reset:Date.now()})}>恢復預設</button></div>
      <p className="weather-note">{map?'地圖保持清晰日間顯示；切換漫遊或空拍即可感受天氣。':indoor?'室內保留適度照明；降雨或下雪僅在戶外顯示。':'模擬天氣，非即時預報。雨後地面與屋頂會維持濕潤；積雪會逐漸增加，晴天融化。'}</p>
    </section>}
  </div>
}
