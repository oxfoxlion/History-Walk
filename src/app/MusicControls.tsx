import {useEffect,useRef,useState} from 'react'
import './MusicControls.css'

// Exact PD-self original recordings; see public/audio/credits.json.
// Files are local; no remote requests, analytics, microphone or AudioContext.
const tracks=[
 {title:'Ecco la primavera',src:import.meta.env.BASE_URL+'audio/landini-ecco-la-primavera.ogg'},
 {title:'Sì dolce non sono',src:import.meta.env.BASE_URL+'audio/landini-si-dolce-non-sono.ogg'}
]
const prefKey='history-walk:music-v1'
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
function preference(){
 try{const p=JSON.parse(localStorage.getItem(prefKey)||'{}');return {volume:typeof p.volume==='number'&&Number.isFinite(p.volume)?clamp(p.volume):.18,muted:p.muted===true}}
 catch{return {volume:.18,muted:false}}
}
export function MusicControls(){
 const [prefs,setPrefs]=useState(preference),[track,setTrack]=useState(0),[playing,setPlaying]=useState(false),[open,setOpen]=useState(false),[failure,setFailure]=useState(false)
 const audio=useRef<HTMLAudioElement>(null),root=useRef<HTMLDivElement>(null),settingsButton=useRef<HTMLButtonElement>(null),desired=useRef(false),trackRef=useRef(0)
 const prefRef=useRef(prefs);prefRef.current=prefs
 function applyVolume(){
  const a=audio.current;if(!a)return
  const d=a.duration,remaining=Number.isFinite(d)?Math.max(0,d-a.currentTime):2
  const fade=Math.min(1,Math.max(.02,a.currentTime/.9),remaining/1.25)
  a.muted=prefRef.current.muted
  a.volume=clamp(prefRef.current.volume*(a.paused?1:fade))
 }
 useEffect(()=>{try{localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{}applyVolume()},[prefs])
 useEffect(()=>{const a=audio.current;if(!a)return;applyVolume();return()=>{desired.current=false;a.pause()}},[])
 useEffect(()=>{
  if(!open)return
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false)}
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);settingsButton.current?.focus()}}
  window.addEventListener('pointerdown',outside);window.addEventListener('keydown',escape)
  return()=>{window.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',escape)}
 },[open])
 function start(){
  const a=audio.current;if(!a)return
  desired.current=true;setFailure(false);applyVolume()
  if(a.currentTime<.1)a.volume=clamp(prefRef.current.volume*.02)
  void a.play().catch(()=>{if(!desired.current)return;desired.current=false;setPlaying(false);setFailure(true);setOpen(true)})
 }
 function toggle(){
  const a=audio.current;if(!a)return
  if(desired.current||!a.paused){desired.current=false;a.pause();setPlaying(false)}
  else start()
 }
 function next(){
  const a=audio.current;if(!a)return
  const advance=(trackRef.current+1)%tracks.length,shouldPlay=desired.current
  trackRef.current=advance;setTrack(advance);setFailure(false)
  a.src=tracks[advance].src;a.load()
  if(shouldPlay)start()
 }
 const song=tracks[track]
 return <div className="music-control" ref={root} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){setOpen(false);settingsButton.current?.focus()}}}>
  <audio ref={audio} data-game-music="true" src={tracks[0].src} preload="metadata" onLoadedMetadata={applyVolume} onTimeUpdate={applyVolume} onEnded={()=>{if(desired.current)next()}} onPlaying={()=>{if(!desired.current){audio.current?.pause();return}setPlaying(true);setFailure(false)}} onPause={()=>setPlaying(false)} onError={()=>{if(desired.current){desired.current=false;setPlaying(false);setFailure(true);setOpen(true)}}}/>
  <div className="music-buttons">
   <button className={'music-toggle'+(playing?' is-playing':'')} type="button" title={playing?'暫停背景音樂：'+song.title:'播放佛羅倫斯背景音樂'} aria-label={playing?'暫停背景音樂':'播放背景音樂'} aria-pressed={playing} onClick={toggle}><span aria-hidden="true">{playing&&!prefs.muted?'♫':'♪'}</span>{playing&&<i aria-hidden="true"/>}</button>
   <button ref={settingsButton} className="music-expand" type="button" aria-label="背景音樂設定" aria-expanded={open} aria-controls="music-settings" onClick={()=>setOpen(v=>!v)}>⌄</button>
  </div>
  {open&&<section id="music-settings" className="music-popover" aria-label="背景音樂設定">
   <div className="music-heading"><strong>佛羅倫斯的旋律</strong><button type="button" aria-label="關閉音樂設定" onClick={()=>{setOpen(false);settingsButton.current?.focus()}}>×</button></div>
   <div className="music-track"><span>Francesco Landini · 14 世紀</span><strong>{song.title}</strong><small>{track+1} / {tracks.length} · Tetraktys MIDI 錄音</small></div>
   <div className="music-actions"><button type="button" onClick={toggle}>{playing?'暫停':'播放'}</button><button type="button" onClick={next}>下一首 ›</button><button type="button" aria-pressed={prefs.muted} onClick={()=>setPrefs(p=>({...p,muted:!p.muted}))}>{prefs.muted?'解除靜音':'靜音'}</button></div>
   <label className="music-volume">音量 <output>{Math.round(prefs.volume*100)}%</output><input type="range" min="0" max="100" step="1" aria-label="背景音樂音量" value={Math.round(prefs.volume*100)} onChange={e=>setPrefs(p=>({...p,volume:Number(e.target.value)/100}))}/></label>
   {failure?<p className="music-note" role="status">音樂暫時無法播放，請再按一次播放。</p>:<p className="music-note">公有領域錄音 · 兩首輪流播放。<a href={import.meta.env.BASE_URL+'credits.html'} target="_blank" rel="noreferrer">來源與授權 ↗</a></p>}
  </section>}
 </div>
}