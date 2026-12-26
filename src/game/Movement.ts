export type MoveSpeed='slow'|'normal'|'run'|'sprint'
export const MOVE_SPEEDS:Readonly<Record<MoveSpeed,number>>={slow:2.2,normal:4.2,run:7.2,sprint:60/3.6}
// TowerClimb already limits each 60 Hz step to .11 m. Keep that effective
// upper bound explicit here even when the selected outdoor speed is sprint.
export const TOWER_SPEED_LIMIT=.11*60
export const manualSpeed=(preset:MoveSpeed,boost:boolean,tower=false)=>{
  const speed=boost?MOVE_SPEEDS.sprint:MOVE_SPEEDS[preset]
  return tower?Math.min(speed,TOWER_SPEED_LIMIT):speed
}
export function movementStep(x:number,z:number,yaw:number,speed:number,dt:number){
  const norm=Math.max(1,Math.hypot(x,z)),scale=speed*dt/norm
  return{x:(Math.cos(yaw)*x-Math.sin(yaw)*z)*scale,y:0,z:(-Math.sin(yaw)*x-Math.cos(yaw)*z)*scale}
}
/** Follow the selected movement speed while clamping the last step to the
 * actual waypoint. The caller still uses the same swept collision as manual
 * walking and advances the route only after reaching its waypoint. */
export function routeMovementStep(dx:number,dz:number,speed:number,dt:number){
  const distance=Math.hypot(dx,dz)
  if(distance<=1e-9)return{x:0,y:0,z:0}
  const scale=Math.min(distance,speed*dt)/distance
  return{x:dx*scale,y:0,z:dz*scale}
}
type Point={x:number;z:number}
/** Split fast indoor steps into short samples using the same authored collision
 * rules as ordinary walking. Preserve wall sliding, never skip a thin boundary. */
export function moveInsideSwept(p:Point,dx:number,dz:number,walkable:(x:number,z:number)=>boolean){
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.095))
  dx/=steps;dz/=steps
  for(let i=0;i<steps;i++){
    if(walkable(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz}
    else{
      if(walkable(p.x+dx,p.z))p.x+=dx
      if(walkable(p.x,p.z+dz))p.z+=dz
    }
  }
}
