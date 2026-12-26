const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const validFactor=(factor:number)=>Number.isFinite(factor)&&factor>0
export const DEFAULT_ORBIT_DISTANCE=3.85
/** First person uses the same bounded focal zoom as the mouse wheel. */
export function zoomWalkLens(zoom:number,factor:number){
  return validFactor(factor)?clamp(zoom*clamp(factor,.5,2),.65,2.5):zoom
}
/** Pinch out brings the third-person camera nearer; its position is still
 * constrained by the existing collision-aware camera boom in WalkWorld. */
export function zoomWalkOrbit(scale:number,factor:number){
  return validFactor(factor)?clamp(scale/clamp(factor,.5,2),.52,1.7):scale
}
/** Flying pinch out means a closer aerial view (descend), pinch in means
 * farther from the city (ascend). Use the existing wheel's safety-preserving
 * altitude change rather than moving the camera or player independently. */
export function pinchFlightWheelDelta(factor:number){
  return validFactor(factor)?clamp(Math.log(factor)*900,-240,240):0
}
export function flightAltitudeStepDelta(direction:-1|1){return -direction*120}
