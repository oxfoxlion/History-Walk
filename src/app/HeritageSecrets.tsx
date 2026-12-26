import {useEffect,useRef,useState} from 'react'
import {nearbyHeritage,type HeritageSecret} from '../content/heritage-secrets'
import './heritage-secrets.css'
type Props={enabled:boolean;x:number;z:number;onReadingChange:(reading:boolean)=>void}
export function HeritageSecrets({enabled,x,z,onReadingChange}:Props){
 const near=enabled?nearbyHeritage(x,z):null
 const [selected,setSelected]=useState<HeritageSecret|null>(null),close=useRef<HTMLButtonElement>(null),opener=useRef<HTMLButtonElement>(null)
 const active=enabled&&selected&&near?.id===selected.id?selected:null
 function show(){if(near){setSelected(near);onReadingChange(true)}}
 function hide(){setSelected(null);onReadingChange(false);requestAnimationFrame(()=>opener.current?.focus({preventScroll:true}))}
 useEffect(()=>{if(selected&&!active){setSelected(null);onReadingChange(false)}},[selected,active,onReadingChange])
 useEffect(()=>{if(active)close.current?.focus({preventScroll:true})},[active])
 useEffect(()=>{
  function keydown(e:KeyboardEvent){
   if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
   if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return
   if(active&&(e.code==='KeyH'||e.key==='Escape')){e.preventDefault();e.stopImmediatePropagation();hide()}
   else if(!active&&near&&e.code==='KeyH'){e.preventDefault();e.stopImmediatePropagation();show()}
  }
  window.addEventListener('keydown',keydown,true);return()=>window.removeEventListener('keydown',keydown,true)
 },[active,near])
 if(!enabled)return null
 return <>
 {near&&!active&&<button type="button" className="heritage-secret-prompt" ref={opener} onClick={show} title={near.name}><kbd>H</kbd><span>查看歷史</span></button>}
 {active&&<div className="heritage-secret-overlay" onPointerDown={e=>{if(e.target===e.currentTarget)hide()}}><section className="heritage-secret-story" role="dialog" aria-modal="true" aria-labelledby="heritage-secret-title" onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyR','KeyF','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.stopPropagation()}}>
  <header><div className="heritage-secret-seal" aria-hidden="true">✦</div><div><small>街角歷史 · 隱藏紀念物</small><h2 id="heritage-secret-title">{active.name}</h2><p>{active.italian} · {active.date}</p></div><button ref={close} onClick={hide} aria-label="關閉歷史介紹" type="button">×</button></header>
  <div className="heritage-secret-body" tabIndex={0}>{active.paragraphs.map(p=><p key={p}>{p}</p>)}<p className="heritage-secret-accuracy">{active.accuracyNote}</p><div className="heritage-secret-sources"><b>資料來源</b>{active.sources.map(s=><a href={s.url} target="_blank" rel="noreferrer" key={s.url}>{s.title} ↗</a>)}</div></div>
  <div className="heritage-secret-footer"><span>按 H 或 Esc 關閉</span><button type="button" onClick={hide}>繼續探索</button></div>
 </section></div>}
 </>
}
