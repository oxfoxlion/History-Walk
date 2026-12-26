import * as THREE from 'three'

export type AvatarAction = 'walk' | 'sit' | 'jump'

/** Original, lightweight contemporary explorer. Negative Z is forward. */
export class PlayerAvatar extends THREE.Group {
  private readonly resources: Array<THREE.BufferGeometry | THREE.Material> = []
  private readonly torso = new THREE.Group()
  private readonly head=new THREE.Group()
  private readonly backpack=new THREE.Group()
  private readonly shins:THREE.Mesh[]=[]
  private readonly leftLeg = new THREE.Group()
  private readonly rightLeg = new THREE.Group()
  private readonly leftKnee = new THREE.Group()
  private readonly rightKnee = new THREE.Group()
  private readonly leftFoot = new THREE.Group()
  private readonly rightFoot = new THREE.Group()
  private readonly leftArm = new THREE.Group()
  private readonly rightArm = new THREE.Group()
  private readonly leftElbow = new THREE.Group()
  private readonly rightElbow = new THREE.Group()
  private action:AvatarAction='walk'
  private seatHeight=0
  private previous = new THREE.Vector2(Infinity,Infinity)
  private phase = 0
  private stride = 0
  private runBlend=0
  constructor(){
    super()
    this.name='Original Explorer Character'
    const mat=(color:string)=>{
      const m=new THREE.MeshStandardMaterial({color,roughness:.86,flatShading:true})
      this.resources.push(m);return m
    }
    const jacket=mat('#637567'),undershirt=mat('#ded2b7'),pants=mat('#3d5157'),leather=mat('#473b32'),pack=mat('#8d5842'),trim=mat('#ad7853'),skin=mat('#cda58d'),hair=mat('#42362d'),hat=mat('#bdad91'),eye=mat('#41372f')
    const mesh=(parent:THREE.Object3D,g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{
      this.resources.push(g)
      const v=new THREE.Mesh(g,m);v.position.set(x,y,z);parent.add(v);return v
    }
    const box=(parent:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>mesh(parent,new THREE.BoxGeometry(w,h,d),m,x,y,z)
    const tapered=(parent:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,rTop:number,rBottom:number,h:number,scaleZ=.8)=>{
      const v=mesh(parent,new THREE.CylinderGeometry(rTop,rBottom,h,8),m,x,y,z);v.scale.z=scaleZ;return v
    }
    const rounded=(parent:THREE.Object3D,m:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
      const v=mesh(parent,new THREE.IcosahedronGeometry(1,1),m,x,y,z);v.scale.set(sx,sy,sz);return v
    }
    this.add(this.torso,this.leftLeg,this.rightLeg)
    // Hips, tailored jacket, front zipper, rolled collar, neck and face.
    tapered(this.torso,pants,0,.88,0,.19,.185,.19,.76)
    tapered(this.torso,jacket,0,1.17,0,.235,.175,.49,.75)
    box(this.torso,undershirt,0,1.29,-.143,.068,.30,.018)
    tapered(this.torso,skin,0,1.45,0,.072,.083,.13,.92)
    // Local neck pivot: the seated body remains facing the chair direction,
    // while the head can follow a modest portion of the independent view.
    this.head.position.y=1.50;this.head.rotation.order='YXZ';this.torso.add(this.head)
    rounded(this.head,skin,0,.11,0,.131,.168,.121)
    rounded(this.head,hair,0,.195,.018,.137,.103,.126)
    rounded(this.head,skin,-.127,.10,.006,.025,.046,.026)
    rounded(this.head,skin,.127,.10,.006,.025,.046,.026)
    rounded(this.head,skin,0,.10,-.117,.029,.038,.036)
    box(this.head,eye,-.05,.135,-.113,.017,.012,.008)
    box(this.head,eye,.05,.135,-.113,.017,.012,.008)
    tapered(this.head,hat,0,.241,.006,.119,.14,.087,.9)
    const brim=mesh(this.head,new THREE.CylinderGeometry(.15,.15,.018,12),hat,0,.201,-.075);brim.scale.set(.83,1,.68)
    // Small backpack with a contrasting flap, straps and buckle.
    this.torso.add(this.backpack)
    rounded(this.backpack,pack,0,1.19,.207,.179,.255,.104)
    rounded(this.backpack,trim,0,1.336,.261,.17,.108,.081)
    box(this.backpack,leather,0,1.235,.306,.041,.155,.017)
    box(this.backpack,undershirt,0,1.226,.317,.048,.038,.009)
    for(const x of [-.139,.139]){
      const strap=box(this.backpack,pack,x,1.265,-.146,.045,.33,.023);strap.rotation.z=x>0?.11:-.11
      box(this.backpack,pack,x,1.405,.067,.051,.05,.29)
    }
    // Independent hip / knee / ankle pivots preserve the tailored silhouette while
    // allowing planted sitting feet and an asymmetric airborne action pose.
    const leg=(group:THREE.Group,knee:THREE.Group,foot:THREE.Group,x:number)=>{
      group.position.set(x,.86,0)
      tapered(group,pants,0,-.20,0,.097,.076,.42,.85)
      knee.position.set(0,-.40,0);group.add(knee)
      rounded(knee,pants,0,0,0,.075,.075,.065)
      const shin=tapered(knee,pants,0,-.175,0,.072,.058,.36,.9);this.shins.push(shin)
      foot.position.set(0,-.35,0);knee.add(foot)
      rounded(foot,leather,0,-.028,-.048,.085,.068,.147)
      box(foot,leather,0,-.08,-.04,.155,.057,.224)
    }
    leg(this.leftLeg,this.leftKnee,this.leftFoot,-.101)
    leg(this.rightLeg,this.rightKnee,this.rightFoot,.101)
    const arm=(group:THREE.Group,elbow:THREE.Group,x:number)=>{
      group.position.set(x,1.36,0);this.torso.add(group)
      tapered(group,jacket,0,-.13,0,.086,.069,.27,1)
      elbow.position.set(0,-.265,0);group.add(elbow)
      rounded(elbow,jacket,0,0,0,.067,.069,.066)
      tapered(elbow,jacket,0,-.095,0,.065,.048,.21,1)
      box(elbow,undershirt,0,-.195,0,.089,.045,.082)
      rounded(elbow,skin,0,-.245,0,.052,.076,.046)
      group.rotation.z=x>0?.09:-.09
    }
    arm(this.leftArm,this.leftElbow,-.226);arm(this.rightArm,this.rightElbow,.226)
    this.visible=false
  }
  /**
   * Choose an animation without moving the world-space avatar root.
   * seatHeight is metres above the current ground/root, 0 for sitting on the
   * ground or about .45 for a chair/bench. Jump elevation belongs to WalkWorld.
   * Idempotent: the same action can be supplied on every simulation step.
   */
  setAction(action:AvatarAction,seatHeight=0){
    const height=action==='sit'&&Number.isFinite(seatHeight)?THREE.MathUtils.clamp(seatHeight,0,.72):0
    if(action===this.action&&height===this.seatHeight)return
    this.action=action;this.seatHeight=height;this.stride=0;this.runBlend=0;this.phase=0
    this.applyPose()
  }
  getAction():AvatarAction{return this.action}
  setLook(yaw:number,pitch:number){
    // Avoid an unnatural neck twist when the view orbits fully around.
    const relative=Math.atan2(Math.sin(yaw),Math.cos(yaw))
    this.head.rotation.set(THREE.MathUtils.clamp(pitch,-.48,.40),THREE.MathUtils.clamp(relative,-1.15,1.15),0,'YXZ')
  }
  /** Reset the gait on teleports or scene swaps instead of playing a sprint. */
  snap(x:number,z:number){this.previous.set(x,z);this.stride=0;this.runBlend=0;this.phase=0;this.applyPose()}
  animate(x:number,z:number,dt:number){
    const distance=Math.hypot(x-this.previous.x,z-this.previous.y)
    if(!Number.isFinite(distance)||distance>1.8){this.snap(x,z);return}
    this.previous.set(x,z)
    if(this.action!=='walk')return
    const speed=dt>0?distance/dt:0
    const response=1-Math.exp(-dt*13)
    this.stride=THREE.MathUtils.lerp(this.stride,THREE.MathUtils.clamp(speed/3,0,1),response)
    this.runBlend=THREE.MathUtils.lerp(this.runBlend,THREE.MathUtils.smoothstep(speed,4.5,12.5),response)
    // Cadence increases with actual motion but is bounded. At sprint speed
    // longer strides and a running silhouette replace rapidly flicking limbs.
    const cycles=Math.min(2.55,speed<=3?speed*.55:1.65+(speed-3)*.09)
    if(distance>.001)this.phase=(this.phase+cycles*Math.PI*2*dt)%(Math.PI*2)
    else if(this.stride<.025)this.phase=0
    this.setGait(Math.sin(this.phase)*this.stride,this.runBlend)
  }
  private applyPose(){
    if(this.action==='sit')this.setSit(this.seatHeight)
    else if(this.action==='jump')this.setJump()
    else this.setGait(0)
  }
  private resetRig(){
    this.torso.position.set(0,0,0);this.torso.rotation.set(0,0,0)
    this.head.rotation.set(0,0,0);this.backpack.visible=this.action!=='sit'
    this.shins.forEach(m=>{m.scale.y=1;m.position.y=-.175});this.leftFoot.position.y=this.rightFoot.position.y=-.35
    this.leftLeg.position.set(-.101,.86,0);this.rightLeg.position.set(.101,.86,0)
    for(const joint of [this.leftLeg,this.rightLeg,this.leftKnee,this.rightKnee,this.leftFoot,this.rightFoot,this.leftArm,this.rightArm,this.leftElbow,this.rightElbow])joint.rotation.set(0,0,0)
    this.leftArm.rotation.z=-.09;this.rightArm.rotation.z=.09
  }
  private setGait(wave:number,run=0){
    this.resetRig()
    const legs=.64+run*.32,knees=.31+run*.34,arms=.48+run*.29
    this.leftLeg.rotation.x=wave*legs;this.rightLeg.rotation.x=-wave*legs
    this.leftKnee.rotation.x=-Math.max(0,-wave)*knees
    this.rightKnee.rotation.x=-Math.max(0,wave)*knees
    this.leftFoot.rotation.x=-this.leftLeg.rotation.x*.24
    this.rightFoot.rotation.x=-this.rightLeg.rotation.x*.24
    this.leftArm.rotation.x=-wave*arms;this.rightArm.rotation.x=wave*arms
    this.leftElbow.rotation.x=.12+run*.52+Math.max(0,-wave)*.16
    this.rightElbow.rotation.x=.12+run*.52+Math.max(0,wave)*.16
    this.torso.position.y=Math.abs(wave)*(.035+run*.015)
    this.torso.rotation.x=-run*.10
    this.torso.position.z=Math.sin(run*.10)*.86
    this.torso.rotation.y=wave*.055
  }
  private setSit(seatHeight:number){
    this.resetRig()
    const hipY=THREE.MathUtils.clamp(seatHeight+.09,.18,.805)
    this.torso.position.y=hipY-.86
    this.leftLeg.position.y=this.rightLeg.position.y=hipY
    // Keep thighs near horizontal so their volumes do not cut down through
    // the chair cushion. Match shin length to normal seat heights; on a high
    // station bench the feet naturally hang rather than deforming the hips.
    const thigh=Math.max(1.26,Math.acos(THREE.MathUtils.clamp((hipY-.458)/.40,0,.985)))
    const kneeHeight=hipY-.40*Math.cos(thigh)
    const shinLength=THREE.MathUtils.clamp(kneeHeight-.1085,.35,.43)
    this.leftLeg.rotation.x=this.rightLeg.rotation.x=thigh
    this.leftLeg.rotation.z=this.rightLeg.rotation.z=0
    this.leftKnee.rotation.x=this.rightKnee.rotation.x=-thigh
    this.leftFoot.rotation.x=this.rightFoot.rotation.x=0
    this.shins.forEach(m=>{m.scale.y=shinLength/.35;m.position.y=-shinLength/2})
    this.leftFoot.position.y=this.rightFoot.position.y=-shinLength
    this.torso.rotation.x=-.012
    // Relaxed shoulders, forearms on the lap; the backpack is taken off
    // while seated to avoid piercing the backrest and restored on standing.
    this.leftArm.rotation.set(.20,0,-.055);this.rightArm.rotation.set(.20,0,.055)
    this.leftElbow.rotation.x=this.rightElbow.rotation.x=.83
  }
  private setJump(){
    this.resetRig()
    this.torso.rotation.x=-.075
    this.leftLeg.rotation.x=.64;this.rightLeg.rotation.x=-.18
    this.leftLeg.rotation.z=-.08;this.rightLeg.rotation.z=.08
    this.leftKnee.rotation.x=-1.08;this.rightKnee.rotation.x=-.76
    this.leftFoot.rotation.x=.22;this.rightFoot.rotation.x=.30
    this.leftArm.rotation.set(.73,0,-.30);this.rightArm.rotation.set(.52,0,.29)
    this.leftElbow.rotation.x=.62;this.rightElbow.rotation.x=.81
  }
  dispose(){this.removeFromParent();for(const resource of this.resources)resource.dispose()}
}
