export type TowerSpec={segments:{a:number[];b:number[];from:number;to:number}[];rests:number[];rise:number;entry?:number[];doorZ?:number}
export type TowerProgress={step:number;height:number;rest:number|null}
type Seg=TowerSpec['segments'][number]&{start:number;end:number}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
export class TowerClimb {
  x=0;z=0;y=0;step=0;rest:number|null=0;s=0
  readonly segments:Seg[];readonly gates:number[]
  constructor(readonly spec:TowerSpec){
    this.x=spec.entry?.[0]??0;this.z=spec.entry?.[1]??0
    let length=0
    this.segments=spec.segments.map(v=>{const start=length;length+=Math.hypot(v.b[0]-v.a[0],v.b[1]-v.a[1]);return {...v,start,end:length}})
    this.gates=spec.rests.map((_,i)=>i===4?length:this.segments[i*12].start)
  }
  get progress():TowerProgress{return {step:this.step,height:this.y,rest:this.rest}}
  private deck(x:number,z:number){
    if(this.rest===4)return Math.abs(x)<=5.65&&Math.abs(z)<=5.65&&!(x>-4.98&&x<-3.02&&z>-3.1&&z<1.72)
    if(this.rest===0&&this.spec.doorZ!==undefined&&x>=2.45&&x<=6.30&&Math.abs(z-this.spec.doorZ)<=.61)return true
    return (Math.abs(x)<=2.83&&Math.abs(z)<=2.83)||(x>=-4.6&&x<=-2.4&&z>=-4.6&&z<=-2.4)
      ||(Math.abs(x)<=5.05&&Math.abs(z)<=.6)||(Math.abs(z)<=5.05&&Math.abs(x)<=.6)
  }
  private project(s:Seg,x:number,z:number){
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],t=clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/(dx*dx+dz*dz),0,1)
    return {s:s.start+t*(s.end-s.start),d:Math.hypot(x-s.a[0]-dx*t,z-s.a[1]-dz*t),segment:s,t}
  }
  walkable(x:number,z:number){
    if(this.rest!==null)return this.deck(x,z)
    return this.segments.some(v=>v.end>=this.s-1.2&&v.start<=this.s+1.2&&this.project(v,x,z).d<=.58)
  }
  move(dx:number,dz:number){
    const dist=Math.hypot(dx,dz);if(dist<1e-7)return
    const scale=Math.min(1,.11/dist);dx*=scale;dz*=scale
    const nx=this.x+dx,nz=this.z+dz,travel=Math.hypot(dx,dz)
    if(this.rest!==null){
      const level=this.rest
      // At the physical corner landing, east leads upstairs and south downstairs.
      const gateDist=Math.hypot(this.x+4,this.z+4)
      const up=level<4&&dx>Math.abs(dz)*1.8&&nx>-4
      const down=level>0&&dz>Math.abs(dx)*1.8&&nz>-4
      if(gateDist<.64&&(up||down)){
        this.rest=null;this.s=this.gates[level]
        this.x=-4;this.z=-4
        this.move(up?travel:0,down?travel:0);return
      }
      if(this.deck(nx,nz)){this.x=nx;this.z=nz}
      else if(this.deck(nx,this.z))this.x=nx
      else if(this.deck(this.x,nz))this.z=nz
      return
    }
    const lastS=this.s
    const options=this.segments.filter(v=>v.start<=lastS+1.15&&v.end>=lastS-1.15).map(v=>this.project(v,nx,nz))
      .filter(v=>v.d<=.58&&Math.abs(v.s-lastS)<=travel+.09)
      .sort((a,b)=>a.d-b.d||Math.abs(a.s-lastS)-Math.abs(b.s-lastS))
    const best=options[0];if(!best)return
    this.s=best.s;this.x=nx;this.z=nz
    this.step=clamp(Math.ceil(best.segment.from+(best.segment.to-best.segment.from)*best.t-1e-7),0,414)
    this.y=this.step*this.spec.rise
    for(let i=0;i<this.gates.length;i++){
      const g=this.gates[i]
      if(Math.abs(this.s-g)<.025&&Math.abs(lastS-g)>.025){
        this.s=g;this.rest=i;this.step=this.spec.rests[i];this.y=this.step*this.spec.rise;this.x=-4;this.z=-4;return
      }
    }
  }
}


