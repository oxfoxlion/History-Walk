export type ConversationPoint={x:number;y:number;z:number}
/** Three's walking avatar/camera are authored with forward = local -Z. */
export function dialogueLook(from:ConversationPoint,target:ConversationPoint,currentYaw=0){
  const dx=target.x-from.x,dz=target.z-from.z,horizontal=Math.hypot(dx,dz)
  return {yaw:horizontal>1e-4?Math.atan2(-dx,-dz):currentYaw,pitch:Math.atan2(target.y-from.y,Math.max(1e-4,horizontal))}
}
/** Dialogue UI occupies the lower half of the viewport. Aim slightly below
 * the actor's face, proportional to distance/FOV, so the face and shoulders
 * appear in the unobscured upper portion while horizontal targeting remains
 * exact. The physical player/camera position does not move. */
export function dialogueFrameTarget(camera:ConversationPoint,focus:ConversationPoint,fovDegrees:number,zoom=1):ConversationPoint{
  const distance=Math.hypot(camera.x-focus.x,camera.z-focus.z)
  const drop=Math.min(1.10,distance*Math.tan(fovDegrees*Math.PI/360)*.44/Math.max(.1,zoom))
  return {...focus,y:focus.y-drop}
}
/** Candidate shoulder views, prioritized so the avatar remains beside the
 * actual NPC rather than occluding them. World applies collision/LOS checks. */
export function dialogueShoulders(origin:ConversationPoint,yaw:number,seated:boolean):ConversationPoint[]{
  const points:ConversationPoint[]=[],sin=Math.sin(yaw),cos=Math.cos(yaw)
  for(const back of [2.65,2.1,1.65,1.20,.90])for(const side of [.78,-.78,.48,-.48]){
    points.push({x:origin.x+sin*back+cos*side,y:origin.y+(seated?1.72:1.96),z:origin.z+cos*back-sin*side})
  }
  // At very close talking distance a side-on view clears the player's head.
  for(const back of [.55,.25])for(const side of [1.12,-1.12,.92,-.92]){
    points.push({x:origin.x+sin*back+cos*side,y:origin.y+(seated?1.72:1.96),z:origin.z+cos*back-sin*side})
  }
  return points
}

/** Close conversations need an unobstructed face, not an oversized avatar.
 * For longer ranges, require clearance from both player head and shoulders
 * including a small projected margin around the NPC face. */
export function dialogueShoulderClear(origin:ConversationPoint,camera:ConversationPoint,focus:ConversationPoint,seatedHeight:number|null){
  if(Math.hypot(focus.x-origin.x,focus.z-origin.z)<1.3)return false
  const dx=focus.x-camera.x,dy=focus.y-camera.y,dz=focus.z-camera.z,length2=dx*dx+dy*dy+dz*dz
  if(length2<.09)return false
  const head=seatedHeight===null?1.66:seatedHeight+.84
  const levels=[[head,.25],[head-.34,.37]] as const
  for(const [height,radius] of levels){
    const y=origin.y+height,t=Math.max(0,Math.min(1,((origin.x-camera.x)*dx+(y-camera.y)*dy+(origin.z-camera.z)*dz)/length2))
    if(Math.hypot(camera.x+dx*t-origin.x,camera.y+dy*t-y,camera.z+dz*t-origin.z)<radius+.17*t)return false
  }
  return true
}
