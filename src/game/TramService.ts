import operations from '../content/tram-operations.json'

type Stop=(typeof operations.routes)[number]['stops'][number]
type Route=(typeof operations.routes)[number]
type Track={route:Route;arcs:number[];targets:{s:number;stop:Stop|undefined;terminal:boolean}[]}
type State={track:Track;distance:number;direction:1|-1;speed:number;wait:number;stop:string|null}
export const TRAM_MODULE_PITCH=6.38
export const TRAM_SPEED=6.4 // m/s, local demonstration speed; not operator schedule.
const ACCEL=.95,BRAKE=1.25,DWELL=6.5,TURN_DWELL=4.5
export class TramService {
  readonly states:State[]
  constructor(){
    this.states=operations.routes.map(route=>{
      const arcs=[0];for(let i=1;i<route.points.length;i++){const a=route.points[i-1],b=route.points[i];arcs.push(arcs[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
      const [lo,hi]=route.range
      const targets=route.stops.map(stop=>({s:stop.platformDistance,stop:stop as Stop|undefined,terminal:Math.abs(stop.platformDistance-lo)<.02||Math.abs(stop.platformDistance-hi)<.02}))
      for(const s of [lo,hi])if(!targets.some(t=>Math.abs(t.s-s)<.02))targets.push({s,stop:undefined,terminal:true})
      targets.sort((a,b)=>a.s-b.s)
      const initial=route.stops.find(s=>s.id===route.initialStop)!
      return {track:{route,arcs,targets},distance:initial.platformDistance,direction:route.initialDirection<0?-1 as const:1 as const,speed:0,wait:DWELL+1,stop:initial.id}
    })
  }
  private step(state:State,dt:number){
    if(state.wait>0){state.wait=Math.max(0,state.wait-dt);state.speed=0;return}
    state.stop=null
    const {targets}=state.track
    const next=state.direction>0?targets.find(t=>t.s>state.distance+.018):[...targets].reverse().find(t=>t.s<state.distance-.018)
    if(!next){state.direction=state.direction===1?-1:1;state.speed=0;state.wait=TURN_DWELL;return}
    const remaining=Math.abs(next.s-state.distance)
    // Brake against the next real stop or clipped turnaround, then dwell.
    const desired=Math.min(TRAM_SPEED,Math.sqrt(2*BRAKE*remaining))
    state.speed=Math.min(desired,state.speed+ACCEL*dt)
    const travel=state.speed*dt
    if(travel>=remaining-.022){state.distance=next.s;state.speed=0;state.stop=next.stop?.id??null;state.wait=next.stop?DWELL:TURN_DWELL;if(next.terminal)state.direction=state.direction===1?-1:1}
    else state.distance+=travel*state.direction
  }
  advance(seconds:number){
    // Frame-rate independent service timing; no catch-up on a long suspended tab.
    let dt=Math.max(0,Math.min(Number.isFinite(seconds)?seconds:0,.5))
    while(dt>1e-6){const step=Math.min(.05,dt);for(const state of this.states)this.step(state,step);dt-=step}
  }
  private at(track:Track,s:number){
    const {route,arcs}=track;s=Math.max(0,Math.min(arcs[arcs.length-1],s))
    let i=1;while(i<arcs.length-1&&arcs[i]<s)i++
    const a=route.points[i-1],b=route.points[i],t=(s-arcs[i-1])/Math.max(arcs[i]-arcs[i-1],.0001)
    return {x:a[0]+(b[0]-a[0])*t,z:-(a[1]+(b[1]-a[1])*t)}
  }
  modulePose(index:number,module:number){
    const state=this.states[index],s=state.distance+(module-2)*TRAM_MODULE_PITCH
    // The two-ended train reverses motion, not geometry: module order stays fixed.
    const p=this.at(state.track,s),a=this.at(state.track,s-2.8),b=this.at(state.track,s+2.8)
    return {...p,yaw:Math.atan2(-(b.z-a.z),b.x-a.x)}
  }
  report(){return this.states.map(state=>({id:state.track.route.id,line:state.track.route.line,distance:state.distance,direction:state.direction,speed:state.speed,wait:state.wait,stop:state.stop,range:state.track.route.range,center:this.at(state.track,state.distance)}))}
}
