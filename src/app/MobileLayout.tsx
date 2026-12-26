import {useEffect,useId,useRef,useState,type ReactNode} from 'react'

const compactQuery='(max-width: 680px), (max-width: 1100px) and (pointer: coarse), (max-width: 1000px) and (max-height: 500px)'
const panelEvent='history-walk:mobile-panel'
export function useCompactLayout(){
 const [compact,setCompact]=useState(()=>window.matchMedia(compactQuery).matches)
 useEffect(()=>{const m=window.matchMedia(compactQuery),change=()=>setCompact(m.matches);m.addEventListener('change',change);return()=>m.removeEventListener('change',change)},[])
 return compact
}
export function announceMobilePanel(id:string){window.dispatchEvent(new CustomEvent(panelEvent,{detail:id}))}
export function useMobileDisclosure(id:string,compact:boolean){
 const [open,setOpen]=useState(false)
 useEffect(()=>{setOpen(false);if(!compact)return;const close=(event:Event)=>{if((event as CustomEvent<string>).detail!==id)setOpen(false)};window.addEventListener(panelEvent,close);return()=>window.removeEventListener(panelEvent,close)},[id,compact])
 function toggle(){if(!open)announceMobilePanel(id);setOpen(!open)}
 return {open,toggle,close:()=>setOpen(false)}
}

export function ResponsivePanel({compact,map,children}:{compact:boolean;map?:ReactNode;children:ReactNode}){
 const drawer=useMobileDisclosure('mode',compact),mini=useMobileDisclosure('mini-map',compact),drawerId=useId(),miniId=useId()
 const toggle=useRef<HTMLButtonElement>(null),body=useRef<HTMLDivElement>(null)
 // The mode drawer is a bounded overlay. Trap keyboard focus only while
 // open on compact layouts, and never pass the closing tap through to canvas.
 useEffect(()=>{
  if(!compact||!drawer.open)return
  const frame=requestAnimationFrame(()=>body.current?.querySelector<HTMLElement>('.modes button:not(:disabled)')?.focus({preventScroll:true}))
  return()=>cancelAnimationFrame(frame)
 },[compact,drawer.open])
 function close(restore=true){drawer.close();if(restore)requestAnimationFrame(()=>{if(!document.querySelector('dialog[open]'))toggle.current?.focus({preventScroll:true})})}
 return <>
  {compact&&drawer.open&&<button className="mobile-panel-scrim" type="button" aria-label="關閉模式選單" tabIndex={-1} onClick={()=>close()}/>}
  <section className={'panel'+(compact?' compact-panel':'')+(compact&&drawer.open?' drawer-open':'')}>
   {compact&&<button ref={toggle} className="mobile-panel-toggle" type="button" aria-label={drawer.open?'收合遊戲模式':'開啟遊戲模式'} aria-expanded={drawer.open} aria-controls={drawerId} onKeyDown={e=>{if(e.key==='Escape'&&drawer.open){e.preventDefault();e.stopPropagation();close()}}} onClick={()=>drawer.open?close():drawer.toggle()}><span aria-hidden="true">{drawer.open?'×':'☰'}</span> 模式</button>}
   {!compact&&map}
   <div ref={body} id={drawerId} className="panel-controls" hidden={compact&&!drawer.open} onKeyDown={e=>{
    if(!compact)return
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();close();return}
    if(e.key==='Tab'&&drawer.open){const list=[toggle.current,...Array.from(body.current?.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),a[href]')??[])].filter(Boolean) as HTMLElement[];if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0]?.focus()}}
   }} onClickCapture={e=>{if(compact&&e.target instanceof Element&&e.target.closest('.modes button:not(:disabled)'))close(false)}}>
    {children}
   </div>
  </section>
  {compact&&map&&<aside className={'compact-minimap'+(mini.open?' is-open':'')} aria-label="小地圖">
    <button type="button" className="mobile-mini-toggle" aria-expanded={mini.open} aria-controls={miniId} onClick={mini.toggle}>{mini.open?'× 收合小地圖':'▧ 小地圖'}</button>
    <div id={miniId} className="compact-minimap-body" hidden={!mini.open}>{mini.open?map:null}</div>
  </aside>}
 </>
}
export function MobileHelp({mode}:{mode:'map'|'walk'|'fly'}){
 const panel=useMobileDisclosure('help',true),id=useId()
 return <aside className="mobile-help">
  <button type="button" className="mobile-help-toggle" aria-label="操作說明" aria-expanded={panel.open} aria-controls={id} onClick={panel.toggle}>?</button>
  <div id={id} className="mobile-help-body" hidden={!panel.open} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')panel.close()}}>
   <strong>手機操作</strong>
   {mode==='map'?<p>拖曳地圖平移，右下角 ＋／− 縮放，點地標或地圖直接前往。</p>:mode==='fly'?<p>左下方向鍵飛行，單指拖動畫面轉向。兩指張開降低高度、合攏升高；右下 ＋／− 可調整高度，速度可直接選擇。</p>:<p>左下方向鍵移動，單指拖動畫面轉頭，兩指張開拉近視角、合攏拉遠。漫遊時可點地面自動走過去；靠近人物、景點或入口時可點對話、歷史解說或進入。</p>}
   <button type="button" onClick={panel.close}>知道了</button>
  </div>
 </aside>
}

type LockableOrientation=ScreenOrientation&{lock?:(orientation:'landscape')=>Promise<void>;unlock?:()=>void}
export function OrientationHint(){
 const [handheld,setHandheld]=useState(()=>navigator.maxTouchPoints>0&&Math.min(innerWidth,innerHeight)<=700)
 const [portrait,setPortrait]=useState(()=>matchMedia('(orientation: portrait)').matches)
 const [dismissed,setDismissed]=useState(false),[message,setMessage]=useState(''),[full,setFull]=useState(false),[busy,setBusy]=useState(false)
 const requested=useRef(false)
 useEffect(()=>{
  const resize=()=>{setHandheld(navigator.maxTouchPoints>0&&Math.min(innerWidth,innerHeight)<=700);setPortrait(matchMedia('(orientation: portrait)').matches)}
  const changed=()=>{const active=!!document.fullscreenElement;setFull(active&&requested.current);if(!active&&requested.current){requested.current=false;try{(screen.orientation as LockableOrientation|undefined)?.unlock?.()}catch{}}resize()}
  window.addEventListener('resize',resize);screen.orientation?.addEventListener?.('change',resize);document.addEventListener('fullscreenchange',changed)
  return()=>{window.removeEventListener('resize',resize);screen.orientation?.removeEventListener?.('change',resize);document.removeEventListener('fullscreenchange',changed)}
 },[])
 async function landscape(){
  if(busy)return;setBusy(true);setMessage('')
  const orientation=screen.orientation as LockableOrientation|undefined
  try{
   if(!document.fullscreenElement){
    if(!document.documentElement.requestFullscreen||document.fullscreenEnabled===false)throw Error('Fullscreen not available')
    requested.current=true
    await document.documentElement.requestFullscreen()
    setFull(true)
   }
   if(!orientation?.lock)throw Error('Orientation lock not available')
   await orientation.lock('landscape')
   setPortrait(matchMedia('(orientation: portrait)').matches)
  }catch{setMessage('請轉動手機為橫向；若畫面未旋轉，請確認系統旋轉鎖已解除。');if(!document.fullscreenElement)requested.current=false}
  finally{setBusy(false)}
 }
 async function exit(){
  try{(screen.orientation as LockableOrientation|undefined)?.unlock?.()}catch{}
  try{if(document.fullscreenElement)await document.exitFullscreen()}catch{}
  setFull(false);requested.current=false
 }
 if(!handheld||(!full&&(!portrait||dismissed)))return null
 return <div className={'mobile-orientation'+(full&&!portrait?' orientation-exit':'')} role="region" aria-label="手機橫向遊玩">
  {portrait&&!dismissed&&<><span>{message||'建議橫向遊玩，視野更寬。'}</span><button type="button" disabled={busy} onClick={()=>void landscape()}>{busy?'切換中…':'橫式全螢幕'}</button><button type="button" className="orientation-dismiss" aria-label="關閉橫向建議" onClick={()=>setDismissed(true)}>×</button></>}
  {full&&<button type="button" onClick={()=>void exit()}>退出全螢幕</button>}
 </div>
}

/** Native top-layer reading dialog: mobile touch can scroll, but can't reach
 * the 3D canvas/other controls underneath. Native cancel (including browser
 * close requests) and the always-visible close button restore focus. */
export function MobileReadingModal({title,kicker,children,onClose,onReadingChange,bodyRef}:{title:string;kicker?:string;children:ReactNode;onClose:()=>void;onReadingChange?:(reading:boolean)=>void;bodyRef?:React.RefObject<HTMLDivElement|null>}){
 const ref=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null),id=useId()
 useEffect(()=>{
  const dialog=ref.current!,previous=document.activeElement
  onReadingChange?.(true)
  if(!dialog.open)dialog.showModal()
  close.current?.focus({preventScroll:true})
  return()=>{if(dialog.open)dialog.close();onReadingChange?.(false);if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})}
 },[onReadingChange])
 return <dialog ref={ref} className="mobile-reading-modal" aria-labelledby={id} onCancel={e=>{e.preventDefault();onClose()}} onKeyDown={e=>e.stopPropagation()}>
  <header className="mobile-reading-header"><div>{kicker&&<small>{kicker}</small>}<h2 id={id}>{title}</h2></div><button ref={close} type="button" aria-label="關閉介紹" onClick={onClose}>× 關閉</button></header>
  <div ref={bodyRef} className="mobile-reading-body" tabIndex={0}>{children}</div>
 </dialog>
}
