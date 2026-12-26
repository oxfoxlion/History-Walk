export type ScreenPoint={x:number;y:number}
type Contact=ScreenPoint&{startX:number;startY:number;startTime:number;marker:boolean;target:Element}
type GestureCallbacks={
 enabled:()=>boolean
 pan:(dx:number,dy:number)=>void
 pinch:(previous:ScreenPoint,next:ScreenPoint,factor:number)=>void
 tap:(x:number,y:number)=>void
 // Maps may continue panning after one finger leaves. Camera gestures
 // require a fresh one-finger drag so the end of a pinch cannot look/tap.
 panAfterPinch?:()=>boolean
 tapMaxMs?:()=>number
}
/** Shared touch tracker for maps and the 3D camera. Both map touches are tracked even over POI labels.
 *  Capture from the shell, so legacy mouse handlers and native synthetic
 *  clicks cannot turn a pinch or drag into a teleport. */
export class MapTouchGesture{
 private contacts=new Map<number,Contact>()
 private dragged=false
 private multi=false
 private blockClickUntil=0
 private root:Element
 constructor(private surface:Element,private callbacks:GestureCallbacks,root?:Element){
  this.root=root??surface
  this.root.addEventListener('pointerdown',this.down as EventListener,true)
  this.root.addEventListener('pointermove',this.move as EventListener,true)
  this.root.addEventListener('pointerup',this.up as EventListener,true)
  this.root.addEventListener('pointercancel',this.cancel as EventListener,true)
  this.root.addEventListener('lostpointercapture',this.cancel as EventListener,true)
  this.root.addEventListener('click',this.click as EventListener,true)
  window.addEventListener('blur',this.reset)
 }
 private surfaceTarget(target:EventTarget|null){return target instanceof Element&&(this.surface===target||this.surface.contains(target)||!!target.closest('.map-landmark-pin,.map-landmark-label'))}
 private pair():[Contact,Contact]|null{if(this.contacts.size<2)return null;const [a,b]=this.contacts.values();return[a,b]}
 private center(pair:[Contact,Contact]){return{x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2}}
 private distance(pair:[Contact,Contact]){return Math.max(4,Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y))}
 private down=(e:PointerEvent)=>{
  if(e.pointerType!=='touch'||!this.callbacks.enabled()||!this.surfaceTarget(e.target))return
  if(!this.contacts.size){this.dragged=false;this.multi=false;this.blockClickUntil=0}
  const target=e.target as Element,marker=!!target.closest('.map-landmark-pin,.map-landmark-label')
  this.contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,startTime:performance.now(),marker,target})
  if(this.contacts.size>1){this.multi=true;this.dragged=true}
  try{target.setPointerCapture(e.pointerId)}catch{}
  // Existing mouse/pointer drag code must not also see the same touch.
  e.stopPropagation()
 }
 private move=(e:PointerEvent)=>{
  const p=this.contacts.get(e.pointerId);if(!p)return
  e.stopPropagation();if(e.cancelable)e.preventDefault()
  if(!this.callbacks.enabled()){this.reset();return}
  const oldPair=this.pair(),oldCenter=oldPair&&this.center(oldPair),oldDistance=oldPair&&this.distance(oldPair),dx=e.clientX-p.x,dy=e.clientY-p.y
  p.x=e.clientX;p.y=e.clientY
  const pair=this.pair()
  if(pair&&oldCenter&&oldDistance){this.multi=true;this.dragged=true;this.callbacks.pinch(oldCenter,this.center(pair),this.distance(pair)/oldDistance);return}
  if(this.multi&&this.callbacks.panAfterPinch?.()===false)return
  if(!this.dragged&&Math.hypot(p.x-p.startX,p.y-p.startY)<5)return
  this.dragged=true;this.callbacks.pan(dx,dy)
 }
 private up=(e:PointerEvent)=>this.end(e,false)
 private cancel=(e:PointerEvent)=>this.end(e,true)
 private end(e:PointerEvent,canceled:boolean){
  const p=this.contacts.get(e.pointerId);if(!p)return
  e.stopPropagation()
  const tap=!canceled&&!this.dragged&&!this.multi&&this.contacts.size===1&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<6&&performance.now()-p.startTime<(this.callbacks.tapMaxMs?.()??Infinity)
  this.contacts.delete(e.pointerId)
  if(canceled||!tap)this.blockClickUntil=performance.now()+500
  if(tap&&!p.marker&&this.callbacks.enabled()){this.blockClickUntil=performance.now()+500;this.callbacks.tap(e.clientX,e.clientY)}
  // Rebase the remaining contact(s) automatically: future move starts from
  // its last screen position. Multi remains true until every finger leaves.
  if(!this.contacts.size){this.dragged=false;this.multi=false}
 }
 private click=(e:MouseEvent)=>{
  if(performance.now()<this.blockClickUntil&&this.surfaceTarget(e.target)){e.preventDefault();e.stopImmediatePropagation()}
 }
 reset=()=>{if(this.contacts.size)this.blockClickUntil=performance.now()+500;this.contacts.clear();this.dragged=false;this.multi=false}
 dispose(){this.reset();this.root.removeEventListener('pointerdown',this.down as EventListener,true);this.root.removeEventListener('pointermove',this.move as EventListener,true);this.root.removeEventListener('pointerup',this.up as EventListener,true);this.root.removeEventListener('pointercancel',this.cancel as EventListener,true);this.root.removeEventListener('lostpointercapture',this.cancel as EventListener,true);this.root.removeEventListener('click',this.click as EventListener,true);window.removeEventListener('blur',this.reset)}
}
