import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {HistoricalCharacter} from '../content/historic-characters'
import './historical-dialogue.css'

export function HistoricalPrompt({character,onTalk}:{character:HistoricalCharacter;onTalk:()=>void}){
 return <button type="button" className="historic-talk-prompt" onClick={onTalk} aria-label={'與'+character.name+'交談'}><kbd className="desktop-key">T</kbd><span className="mobile-touch-label">對話</span><span className="historic-prompt-icon" aria-hidden="true">◆</span><span><strong>與{character.name}交談</strong><small>歷史人物・情境重現</small></span></button>
}
type Phase='speech'|'choices'
const seals:Record<string,string>={'cosimo-i':'C',michelangelo:'M',brunelleschi:'B',giotto:'G',vasari:'V',dante:'D'}
export function HistoricalDialogue({character,onClose}:{character:HistoricalCharacter;onClose:()=>void}){
 const [topic,setTopic]=useState<string|null>(null),[phase,setPhase]=useState<Phase>('speech'),[activeChoice,setActiveChoice]=useState(0)
 const dialog=useRef<HTMLElement>(null),body=useRef<HTMLDivElement>(null),continueButton=useRef<HTMLButtonElement>(null),choiceButtons=useRef<Array<HTMLButtonElement|null>>([])
 const selected=character.topics.find(q=>q.id===topic)
 useEffect(()=>{
   setTopic(null);setPhase('speech');setActiveChoice(0)
   return()=>{const canvas=document.querySelector<HTMLCanvasElement>('canvas.world-canvas');if(canvas){canvas.tabIndex=-1;canvas.focus({preventScroll:true})}}
 },[character.id])
 // Put focus on the one available next action. A held Enter is ignored until
 // release; suppressing the native simulated button click avoids two turns.
 useLayoutEffect(()=>{
   if(body.current)body.current.scrollTop=0
   if(phase==='speech')continueButton.current?.focus({preventScroll:true})
   else choiceButtons.current[activeChoice]?.focus({preventScroll:true})
 },[phase,topic,character.id])
 function advance(){
   if(!character.topics.length){onClose();return}
   const last=character.topics.findIndex(q=>q.id===topic)
   setActiveChoice(last>=0?last:0);setPhase('choices')
 }
 function choose(i:number){
   const q=character.topics[i];if(!q)return
   setActiveChoice(i);setTopic(q.id);setPhase('speech')
 }
 function highlight(i:number){
   const n=character.topics.length;if(!n)return
   const index=(i+n)%n;setActiveChoice(index)
   choiceButtons.current[index]?.focus({preventScroll:true})
   choiceButtons.current[index]?.scrollIntoView({block:'nearest'})
 }
 function keydown(e:React.KeyboardEvent<HTMLElement>){
   if(e.key==='Escape'||e.code==='KeyT'){e.preventDefault();e.stopPropagation();if(!e.repeat)onClose();return}
   if(e.key==='Tab'){
    const f=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]')??[])
    if(!f.length)return
    const first=f[0],last=f[f.length-1]
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    e.stopPropagation();return
   }
   if(e.key==='Enter'){
    e.stopPropagation()
    // Enter still activates a deliberately focused source or close control.
    // All conversational Enter presses have one explicit phase transition.
    if(e.target instanceof HTMLElement&&e.target.closest('a[href],.historic-close,.historic-end')){
      if(e.repeat)e.preventDefault()
      return
    }
    e.preventDefault()
    if(e.repeat||e.nativeEvent.isComposing)return
    if(phase==='speech')advance();else choose(activeChoice)
    return
   }
   if(phase==='choices'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();e.stopPropagation()
    if(e.key==='Home')highlight(0)
    else if(e.key==='End')highlight(character.topics.length-1)
    else highlight(activeChoice+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1))
    return
   }
   if(phase==='choices'&&/^[1-9]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    e.preventDefault();e.stopPropagation();const i=Number(e.key)-1;if(i<character.topics.length)highlight(i);return
   }
   if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyR','KeyF','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&!(e.code==='Space'&&e.target instanceof HTMLButtonElement))e.stopPropagation()
 }
 return <div className="historic-dialogue-overlay" onPointerDown={e=>{if(e.target===e.currentTarget)onClose()}}>
   <section ref={dialog} className="historic-dialogue" data-phase={phase} role="dialog" aria-modal="true" aria-labelledby="historic-dialogue-title" onKeyDown={keydown} onPointerDown={e=>e.stopPropagation()}>
    <header className="historic-dialogue-header">
      <div className="historic-seal" aria-hidden="true">{seals[character.id]??'H'}</div>
      <div className="historic-heading"><h2 id="historic-dialogue-title">{character.name}</h2><p>{character.italian} <span>·</span> {character.life}</p><div className="historic-role">{character.role}</div></div>
      <button type="button" className="historic-close" aria-label="關閉歷史對話" onClick={onClose}>×</button>
    </header>
    <div className="historic-dialogue-body" ref={body}>
      {phase==='speech'?<div className="historic-dialogue-main">
        <div className="historic-speech" aria-live="polite">
          <p className="historic-response">{selected?.answer??character.greeting}</p>
        </div>
        <div className="historic-notes">
          {selected&&<div className="historic-sources"><strong>史料來源：</strong>{selected.sources.map(s=><a href={s.url} target="_blank" rel="noreferrer" key={s.url}>{s.title} <span aria-hidden="true">↗</span></a>)}</div>}
          <div className="historic-caption">歷史情境重現 · {character.place}</div>
          <p className="historic-disclaimer">依博物館史料創作第一人稱對話，並非人物原話，也不是曾在現今場景發生的真實會面。</p>
        </div>
      </div>:<div className="historic-dialogue-options">
        <h3 className="historic-choices-heading" id="historic-choices-title">{selected?'你還想問什麼？':'你想如何回答？'}</h3>
        <div className="historic-choices" role="group" aria-labelledby="historic-choices-title">
         {character.topics.map((q,i)=><button key={q.id} ref={el=>{choiceButtons.current[i]=el}} type="button" aria-pressed={i===activeChoice} onFocus={()=>setActiveChoice(i)} onClick={()=>choose(i)}><span className="historic-choice-num" aria-hidden="true">{i+1}</span><span className="historic-choice-label">{q.question}</span><span className="historic-choice-arrow" aria-hidden="true">›</span></button>)}
        </div>
      </div>}
    </div>
    <footer className="historic-dialogue-footer">
      <span className="historic-footer-hint">{phase==='choices'?<><kbd>↑</kbd> <kbd>↓</kbd> 或 <kbd>1–{character.topics.length}</kbd> 選擇　<kbd>Enter</kbd> 回答</>:<><kbd>Esc</kbd> 離開</>}</span>
      <div className="historic-footer-actions">
        <button type="button" className="historic-end" onClick={onClose}>結束對話</button>
        {phase==='speech'&&<button ref={continueButton} className="historic-continue" type="button" onClick={advance}><kbd>Enter</kbd> 繼續 <span aria-hidden="true">▾</span></button>}
      </div>
    </footer>
   </section>
 </div>
}