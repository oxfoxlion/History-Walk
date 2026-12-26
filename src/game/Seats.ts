import {signoriaStalls} from './SignoriaMarket'
import type {PersonSpec} from './CityPeople'

export type SeatPoint={x:number;z:number}
export type SeatSpec=SeatPoint&{id:string;label:string;yaw:number;height:number;forwardOffset:number;approaches:readonly SeatPoint[]}
export type SeatChoice={seat:SeatSpec;stand:SeatPoint}
export type SeatBench=SeatPoint&{yaw:number;height:number}
type Walkable=(x:number,z:number)=>boolean
export const SEAT_REACH=2.45
const point=(x:number,z:number,yaw:number,lx:number,lz:number):SeatPoint=>({x:x+Math.cos(yaw)*lx+Math.sin(yaw)*lz,z:z-Math.sin(yaw)*lx+Math.cos(yaw)*lz})
const forward=(s:SeatPoint&{yaw:number},distance:number)=>point(s.x,s.z,s.yaw,0,-distance)
const distance=(a:SeatPoint,b:SeatPoint)=>Math.hypot(a.x-b.x,a.z-b.z)

/** Only an authored furniture seat is eligible. Approach points are outside
 * the corresponding physical obstacle, on the accessible side of its table,
 * pew or shelter. The avatar can sit within furniture without moving its
 * physical walking capsule into a table or a broad collision proxy. */
function tramSeats(benches:readonly SeatBench[]):SeatSpec[]{
  return benches.flatMap((b,i)=>[-.91,0,.91].map((lx,j)=>{
    const p=point(b.x,b.z,b.yaw,lx,0),s={...p,yaw:b.yaw}
    return {...s,id:'tram-'+i+'-'+j,label:'路面電車候車長椅',height:b.height,forwardOffset:.08,approaches:[forward(s,.95),forward(s,1.20),forward(s,1.50)]}
  }))
}
const cafeSeats:SeatSpec[]=signoriaStalls.filter(s=>s.kind==='cafe').flatMap(s=>[-1.45,1.45].flatMap((tx,i)=>Array.from({length:4},(_,k)=>{
  // Matches SignoriaMarket chair geometry (seat centre y=.46, thickness .071).
  const q=k*Math.PI/2,dx=Math.sin(q),dz=Math.cos(q),cx=tx+dx*.91,cz=dz*.91
  let approach:SeatPoint[]
  if(k===0||k===2)approach=[2.42,2.64].map(z=>point(s.x,s.z,s.yaw,cx,Math.sign(dz)*z))
  else if(Math.sign(dx)===Math.sign(tx))approach=[3.63,3.82].map(x=>point(s.x,s.z,s.yaw,Math.sign(dx)*x,cz))
  else approach=[-2.42,2.42].map(z=>point(s.x,s.z,s.yaw,cx,z))
  return {...point(s.x,s.z,s.yaw,cx,cz),id:s.id+'-chair-'+i+'-'+k,label:'領主廣場咖啡座',yaw:s.yaw+q,height:.4955,forwardOffset:.11,approaches:approach}
})))
export const outdoorSeating=(benches:readonly SeatBench[]):SeatSpec[]=>[...tramSeats(benches),...cafeSeats]

const upperSeats:SeatSpec[]=[]
// tools/build_blender_mercato_centrale.py communal_table: 24 tables, four
// chairs on each side, 0.52 x 0.52m seats, world z=-Blender north.
for(const x of [-9.8,-3.2,3.2,9.8])for(const y of [12,23,33,52.5,63,73])for(let j=0;j<4;j++)for(const side of [-1,1]){
  const xx=x-1.56+j*1.04,z=-(y+side*1.30),yaw=side===1?Math.PI:0
  upperSeats.push({x:xx,z,yaw,id:`market-${x}-${y}-${j}-${side}`,label:'中央市場二樓餐椅',height:.525,forwardOffset:.12,
    approaches:[1.22,1.42,1.60].map(d=>({x:xx,z:z-side*d}))})
}
const orsanSeats:SeatSpec[]=[]
// tools/build_blender_orsanmichele_interior.py: ten 2.72m benches, backs west.
for(const x of [6.1,7.8,12,13.7,15.4])for(const y of [-5,5])for(const offset of [-.81,0,.81]){
  const z=-(y+offset)
  orsanSeats.push({x,z,yaw:-Math.PI/2,id:`orsan-${x}-${y}-${offset}`,label:'奧爾桑米凱萊教堂木長椅',height:.595,forwardOffset:.10,
    approaches:[.9,1.02,1.16].map(d=>({x:x+d,z}))})
}
const duomoSeats:SeatSpec[]=[]
// tools/build_blender_duomo_interior.py: five-seat nave pew rows, backs west; the high altar is east (+X at x=120).
for(let x=15;x<77;x+=4)for(const y of [-5.7,5.7])for(let j=0;j<5;j++){
  const z=-(y+(j-2)*.88)
  duomoSeats.push({x,z,yaw:-Math.PI/2,id:`duomo-${x}-${y}-${j}`,label:'百花大教堂木椅',height:.53,forwardOffset:.18,
    approaches:[1.15,1.35,1.55].map(d=>({x:x+d,z}))})
}
export function indoorSeating(id:string):readonly SeatSpec[]{
  if(id==='market-upper')return upperSeats
  if(id==='orsanmichele')return orsanSeats
  if(id==='duomo')return duomoSeats
  return []
}
export function seatOccupied(seat:SeatSpec,people:readonly Pick<PersonSpec,'role'|'x'|'z'>[]):boolean{
  // Diners remain seated at their authored anchor. Passing pedestrians do not
  // reserve a chair; a vendor stationed on the chair would reserve it too.
  return people.some(p=>p.role!=='walker'&&distance(p,seat)<.40)
}
export function walkableSegment(a:SeatPoint,b:SeatPoint,walkable:Walkable):boolean{
  const n=Math.max(1,Math.ceil(distance(a,b)/.18))
  for(let i=0;i<=n;i++){
    const t=i/n
    if(!walkable(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false
  }
  return true
}
export function nearestUsableSeat(player:SeatPoint,seats:readonly SeatSpec[],walkable:Walkable,people:readonly Pick<PersonSpec,'role'|'x'|'z'>[]=[]):SeatChoice|null{
  let best:SeatChoice|null=null,score=Infinity
  // A physical player embedded in an obstacle cannot snap through its wall.
  if(!walkable(player.x,player.z))return null
  for(const seat of seats){
    const d=distance(player,seat)
    if(d>SEAT_REACH||seatOccupied(seat,people))continue
    for(const stand of seat.approaches){
      const a=distance(player,stand),s=d+a*.30
      if(a>1.65||s>=score||!walkableSegment(player,stand,walkable))continue
      best={seat,stand};score=s
    }
  }
  return best
}
