import type {ReactNode} from 'react'
import './MobileFlightHud.css'
const FLIGHT_SPEEDS=[5,10,25,45,65,90]
type Props={altitude:number;speed:number;onAltitude:(direction:-1|1)=>void;onSpeed:(speed:number)=>void;onReset:()=>void}
function TouchAction({label,title,children,onAction}:{label:string;title:string;children:ReactNode;onAction:()=>void}){
 // Pointer release is explicit: a completed pinch may cause WebKit/Chrome
 // to suppress the following synthesized click. Keyboard/screen reader
 // activation still works through its detail-zero click, without doubling.
 return <button type="button" aria-label={label} title={title}
  onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)}}
  onPointerUp={e=>{if(e.button===0)onAction()}}
  onClick={e=>{if(e.detail===0)onAction()}}>{children}</button>
}
export function MobileFlightHud({altitude,speed,onAltitude,onSpeed,onReset}:Props){
 return <section className="mobile-flight-hud flight-status" aria-label="空拍高度與速度" data-altitude={altitude} data-speed={speed}>
  <div className="mobile-flight-altitude">
   <TouchAction label="降低空拍高度" title="降低高度" onAction={()=>onAltitude(-1)}>−</TouchAction>
   <span><small>高度</small><strong>{altitude} m</strong></span>
   <TouchAction label="升高空拍高度" title="升高高度" onAction={()=>onAltitude(1)}>+</TouchAction>
  </div>
  <div className="mobile-flight-speed">
   <label><span>速度</span><select aria-label="飛行速度" value={speed} onChange={e=>{onSpeed(Number(e.target.value));e.currentTarget.blur()}}>{FLIGHT_SPEEDS.map(n=><option key={n} value={n}>{n} m/s</option>)}</select></label>
   <TouchAction label="重設空拍" title="重設空拍" onAction={onReset}>⟳</TouchAction>
  </div>
 </section>
}
