import index from '../content/mobile-model-index.json'
import tileIndex from '../content/florence-tiles.json'

type Point={x:number;z:number}
type Asset={file:string;decoded:number;bytes:number;triangles:number}
export const MOBILE_LANDMARK_BUDGET=32_000_000
export const MOBILE_TILE_BUDGET=14_000_000
const M=1_000_000
export const MOBILE_PROFILE_BASELINE=index.landmarks.reduce((sum,a)=>sum+a.decoded,0)
const files=new Map<string,Asset>([...index.landmarks,...index.tiles].map(a=>[a.file,a]))
const boxDistance=(p:Point,b:number[])=>Math.hypot(Math.max(b[0]-p.x,0,p.x-b[2]),Math.max(b[1]-p.z,0,p.z-b[3]))
const landmarkDistance=(p:Point,a:typeof index.landmarks[number])=>Math.min(...a.boxes.map(b=>boxDistance(p,b)))
const priority=(name:string)=>name==='florence-arno-facades.glb'?30:name==='florence-street-shops.glb'?18:0
const STATION_FRONT='florence-smn-station.glb',STATION_TERMINAL='florence-smn-terminal.glb'
const stationFiles=index.landmarks.filter(a=>a.file===STATION_FRONT||a.file===STATION_TERMINAL)
export function isMobileResourceDevice(){
  return (navigator.maxTouchPoints>0||window.matchMedia('(pointer: coarse)').matches)&&Math.min(window.innerWidth,window.innerHeight)<=900
}
export function renderRatio(w:number,h:number,dpr:number,quality:'eco'|'balanced',mobile:boolean){
  if(!mobile)return Math.min(dpr,quality==='eco'?1:1.5)
  return Math.min(dpr,quality==='eco'?.85:1.0,Math.sqrt((quality==='eco'?430_000:650_000)/Math.max(1,w*h)))
}
export function modelStats(names:Iterable<string>){
  let decoded=0,bytes=0,triangles=0,count=0
  for(const name of names){const a=files.get(name);if(a){count++;decoded+=a.decoded;bytes+=a.bytes;triangles+=a.triangles}}
  return {count,decoded,bytes,triangles}
}
/** Bounded world-relative detail selection, retaining nearby admitted cells
 * through short turns/boundary crossings. Map and high-altitude flight use
 * municipal building shells. The guide target is a preference, not a pin
 * that forces loading an entire remote district. */
export function mobileDetailPlan(p:Point,previous:ReadonlySet<string>,mode:'map'|'walk'|'fly',altitude:number,vasari:boolean,target:Point|null){
  if(mode==='map'||mode==='fly'&&altitude>85)return {landmarks:[] as string[],tiles:[] as string[]}
  const old=(file:string)=>previous.has(file),bias=(file:string)=>old(file)?-22:0
  const nearTarget=target&&Math.hypot(p.x-target.x,p.z-target.z)<170?target:null
  // A station is a connected building, hall and platform network, not
  // optional street ornament. Reserve both existing models first from its
  // forecourt through the platforms; the small front loads before the hall.
  const stationDistance=Math.min(...stationFiles.map(a=>landmarkDistance(p,a)))
  const stationNearby=!vasari&&stationDistance<(old(STATION_FRONT)||old(STATION_TERMINAL)?140:105)
  const candidates=index.landmarks.filter(a=>a.file!=='florence-city-roofs.glb').map(a=>{
    const distance=landmarkDistance(p,a),required=stationNearby&&(a.file===STATION_FRONT||a.file===STATION_TERMINAL)
    const targetBias=nearTarget&&landmarkDistance(nearTarget,a)<25?-18:0
    return {...a,distance,required,score:required?(a.file===STATION_FRONT?-1000:-999):distance+priority(a.file)+bias(a.file)+targetBias}
  }).filter(a=>a.required||a.distance<(old(a.file)?175:110)).sort((a,b)=>a.score-b.score||a.decoded-b.decoded)
  const landmarks:string[]=[];let landmarkCost=0,heavy=0
  const budget=vasari?24*M:MOBILE_LANDMARK_BUDGET
  for(const a of candidates){
    const big=a.decoded>6*M
    if(landmarks.length>=4||landmarkCost+a.decoded>budget||big&&heavy>=2)continue
    landmarks.push(a.file);landmarkCost+=a.decoded;if(big)heavy++
  }
  const tiles:string[]=[];let tileCost=0
  const cells=tileIndex.tiles.map(t=>{
    const [x0,y0,x1,y1]=t.bounds,distance=boxDistance(p,[x0,-y1,x1,-y0])
    return {file:t.file,distance,score:distance+bias(t.file),decoded:files.get(t.file)?.decoded??Infinity}
  }).filter(t=>t.distance<(old(t.file)?150:80)).sort((a,b)=>a.score-b.score)
  for(const t of cells){
    if(tiles.length>=(vasari?1:2)||tileCost+t.decoded>(vasari?10*M:MOBILE_TILE_BUDGET))continue
    tiles.push(t.file);tileCost+=t.decoded
  }
  return {landmarks,tiles}
}
