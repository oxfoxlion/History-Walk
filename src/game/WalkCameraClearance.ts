/** Keep the complete perspective near rectangle in front of nearby surfaces.
 * Its farthest corner is farther from the eye than camera.near, particularly
 * on wide landscape displays. A reduced near plane is local to the walk camera.
 */
export function nearCornerFactor(fov:number,aspect:number,zoom:number){
  const t=Math.tan(fov*Math.PI/360)/Math.max(.05,zoom)
  return Math.hypot(1,t,t*Math.max(.05,aspect))
}
export function walkCameraNear(base:number,clearance:number,fov:number,aspect:number,zoom:number){
  // Leave 6 cm for wall decoration and collider-vs-render discrepancies;
  // only reduce precision in immediate proximity. Round down, never up,
  // to avoid projection matrix churn from millimeter movement.
  const maxSafe=(clearance-.06)/nearCornerFactor(fov,aspect,zoom)
  if(!Number.isFinite(clearance)||maxSafe>=base)return base
  return Math.max(.025,Math.floor(maxSafe*100)/100)
}
export function distanceToEdges(x:number,y:number,ring:number[][]){
  let best=Infinity
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1]
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/Math.max(1e-12,dx*dx+dy*dy)))
    best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy))
  }
  return best
}
