import * as THREE from 'three'

// A cheap, intentionally schematic facade for an ordinary GIS shell when
// its actual near-field Blender tile is not resident on a handheld.
export type ShellFacadeRecord={id:string;key:string;rings:number[][][];height:number;bounds:[number,number,number,number]}
type Point={x:number;z:number}
type Solid=(x:number,north:number)=>boolean
type Panel={x:number;y:number;z:number;width:number;height:number;yaw:number;color:number}
export const MOBILE_FACADE_MAX_INSTANCES=7200
export const MOBILE_FACADE_RANGE=190
export const MOBILE_FACADE_BUFFER_BYTES=MOBILE_FACADE_MAX_INSTANCES*(16+3)*4
const windowColor=0x5c5548,trimColor=0xc4ab8b,doorColor=0x55483e
export function makeShellFacadeRecord(id:string,key:string,rings:number[][][],height:number):ShellFacadeRecord{
  const outer=rings[0]
  return {id,key,rings,height,bounds:[Math.min(...outer.map(p=>p[0])),Math.min(...outer.map(p=>-p[1])),Math.max(...outer.map(p=>p[0])),Math.max(...outer.map(p=>-p[1]))]}
}
const distance=(p:Point,b:ShellFacadeRecord['bounds'])=>Math.hypot(Math.max(b[0]-p.x,0,p.x-b[2]),Math.max(b[1]-p.z,0,p.z-b[3]))
/** Build only for visible inexpensive shells, never over detailed tiles.
 * The location and number of storeys come from the actual footprint/height;
 * window/door sizes are simplified representative ornament, not a claim of
 * surveyed openings. A strict instance count bounds CPU/GPU work. */
export function forEachShellFacade(records:ReadonlyArray<ShellFacadeRecord>,visible:ReadonlySet<string>,anchor:Point,solid:Solid,emit:(panel:Panel,id:string)=>void,limit=MOBILE_FACADE_MAX_INSTANCES){
  let count=0,buildings=0
  const nearby=records.filter(r=>visible.has(r.key)&&r.height>2.7&&distance(anchor,r.bounds)<MOBILE_FACADE_RANGE).sort((a,b)=>distance(anchor,a.bounds)-distance(anchor,b.bounds))
  for(const record of nearby){
    if(count>=limit)break
    const first=count,h=record.height,nearTrim=distance(anchor,record.bounds)<110,outer=record.rings[0],signed=outer.reduce((sum,a,i)=>{const b=outer[(i+1)%outer.length];return sum+a[0]*b[1]-b[0]*a[1]},0),side=signed>0?1:-1
    const floors=Math.max(1,Math.round(h/3.25)),floorHeight=h/floors
    for(const ring of record.rings)for(let i=0;i<ring.length&&count<limit;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)
      if(L<2.4)continue
      const tx=dx/L,ty=dy/L,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2
      // The distance to the edge (not its midpoint) allows long blocks and
      // corners to remain decorated when walking along one end of a facade.
      const t=Math.max(0,Math.min(L,(anchor.x-a[0])*tx+(-anchor.z-a[1])*ty))
      if(Math.hypot(anchor.x-(a[0]+tx*t),anchor.z+a[1]+ty*t)>MOBILE_FACADE_RANGE)continue
      let nx=ty*side,ny=-tx*side
      const front=solid(mx+nx*.45,my+ny*.45),back=solid(mx-nx*.45,my-ny*.45)
      if(front&&back)continue // shared wall buried inside its neighbour
      if(front&&!back){nx=-nx;ny=-ny}
      const yaw=Math.atan2(nx,-ny)
      const panel=(u:number,base:number,w:number,height:number,offset:number,color:number)=>{
        if(count>=limit)return
        emit({x:a[0]+tx*u+nx*offset,y:base+height/2,z:-(a[1]+ty*u+ny*offset),width:w,height,yaw,color},record.id);count++
      }
      const bays=Math.max(1,Math.round(L/3.6)),spacing=L/bays,w=Math.min(1.12,spacing*.52),winH=Math.min(1.5,floorHeight*.52)
      for(let floor=0;floor<floors&&count<limit;floor++){
        const base=floor===0?.85:floor*floorHeight+.62
        if(base+winH>h-.14)continue
        for(let j=0;j<bays&&count<limit;j++){
          const u=(j+.5)*spacing
          // A single schematic street entrance on the ground floor; all
          // actual entrances remain controlled by the existing collision data.
          if(floor===0&&j===Math.floor(bays/2)&&L>=4.6&&h>=3.0){
            panel(u,.035,Math.min(1.4,spacing*.62),Math.min(2.35,floorHeight*.79),.095,doorColor)
          }else{
            // Two thin planes near the player, one at a distance. Both stand
            // off the actual wall; detailed GLBs suppress them atomically.
            if(nearTrim)panel(u,base-.07,w+.15,winH+.14,.065,trimColor)
            panel(u,base,w,winH,.09,windowColor)
          }
        }
      }
    }
    if(count>first)buildings++
  }
  return {count,buildings}
}
export class MobileShellFacades{
  private readonly geometry=new THREE.PlaneGeometry(1,1)
  private readonly material=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide})
  private readonly mesh=new THREE.InstancedMesh(this.geometry,this.material,MOBILE_FACADE_MAX_INSTANCES)
  private readonly dummy=new THREE.Object3D()
  private readonly color=new THREE.Color()
  constructor(parent:THREE.Scene,private readonly records:ReadonlyArray<ShellFacadeRecord>,private readonly solid:Solid){
    this.mesh.name='Mobile nearby ordinary shell facades (schematic windows/doors)'
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.visible=false
    parent.add(this.mesh)
  }
  update(anchor:Point,visible:ReadonlySet<string>){
    let i=0
    const stats=forEachShellFacade(this.records,visible,anchor,this.solid,p=>{
      this.dummy.position.set(p.x,p.y,p.z);this.dummy.rotation.set(0,p.yaw,0);this.dummy.scale.set(p.width,p.height,1);this.dummy.updateMatrix()
      this.mesh.setMatrixAt(i,this.dummy.matrix);this.mesh.setColorAt(i,this.color.setHex(p.color));i++
    })
    this.mesh.count=i;this.mesh.visible=i>0;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true
    return stats
  }
  hide(){this.mesh.count=0;this.mesh.visible=false}
  dispose(){this.mesh.removeFromParent();this.mesh.dispose();this.geometry.dispose();this.material.dispose()}
}
