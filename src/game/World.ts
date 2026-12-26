import {MapTouchGesture,type ScreenPoint} from './MapTouchGesture'
import {DEFAULT_ORBIT_DISTANCE,zoomWalkLens,zoomWalkOrbit,pinchFlightWheelDelta,flightAltitudeStepDelta} from './CameraGesture'
import {TowerClimb,type TowerProgress} from './TowerClimb'
import {nearCornerFactor,walkCameraNear,distanceToEdges} from './WalkCameraClearance'
import * as THREE from 'three'
import {vasariReplacedBuildingIds} from './VasariExterior'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import RAPIER from '@dimforge/rapier3d-compat'
import raw from '../content/florence.json'
import life from '../content/florence-city-life.json'
import tiles from '../content/florence-tiles.json'
import interior from '../content/duomo-interior.json'
import { CityLandscape,isDryLand,landscapeGround,riverParapets,nearRiverParapet } from './Landscape'
import {signoriaStalls,nearSignoriaStall} from './SignoriaMarket'
import {arnoGardenWalls,arnoGardenTrees,nearArnoGardenBarrier} from './ArnoGardens'
import landmarks from '../content/florence-landmarks.json'
import uffiziExterior from '../content/uffizi-exterior.json'
import arnoFacades from '../content/arno-facades.json'
import pitti from '../content/pitti-palace.json'
import novellaBasilica from '../content/novella-basilica.json'
import sanLorenzo from '../content/san-lorenzo-exterior.json'
import {stationId,stationModel,stationWallCollisionPolygons,stationTrainCollisionPolygons,stationRailRestricted,stationInsideBuilding} from './StationAccess'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { PlayerAvatar } from './Avatar'
import {DUOMO,indoorWalkable,type InteriorSpec} from './Interiors'
import {plazaHeight,PITTI_RAISE,groundHeight,hillTerrainGeometry} from './Terrain'
import {VasariWindowView,stripVasariLegacyExterior,vasariWorldXZ} from './VasariWindowView'
import {addHeritageSecrets} from './HeritageSecrets'
import {hillBuildings,piazzaleBarriers,nearPiazzaleBarrier} from './HillDistrict'
import {gardenBarrierSegments,nearGardenBarrier} from './GardenBarriers'
import {FlightCamera,FLIGHT_KEYS} from './Flight'
import {CityWeather,type WeatherState} from './Weather'
import {festiveTrees,nearFestiveTree,setFestiveTreeActivity,festiveFlightHeight} from './FestiveDecor'
import {outdoorSeating,indoorSeating,nearestUsableSeat,type SeatChoice,type SeatSpec} from './Seats'
import {CityPeople,outdoorPeople,interiorPeople} from './CityPeople'
import {HistoricCharacters} from './HistoricCharacters'
import {dialogueLook,dialogueShoulders,dialogueFrameTarget,dialogueShoulderClear} from './ConversationView'
import {clickWalkRoute,validateClickWalk,type ClickPoint} from './ClickWalk'
import {indoorRoute} from './IndoorRoute'
import {manualSpeed,movementStep,routeMovementStep,moveInsideSwept,type MoveSpeed} from './Movement'
import {isMobileResourceDevice,renderRatio,mobileDetailPlan,modelStats,MOBILE_PROFILE_BASELINE} from './MobileResources'
import {MobileShellFacades,makeShellFacadeRecord,MOBILE_FACADE_BUFFER_BYTES,type ShellFacadeRecord} from './MobileFacade'
export {MOVE_SPEEDS,type MoveSpeed} from './Movement'

export type Mode = 'map' | 'walk' | 'fly'
export type FlightInfo={altitude:number;speed:number;x:number;z:number}
export type Quality = 'eco' | 'balanced'
export type Direction = 'forward' | 'back' | 'left' | 'right'
export type PlayerPose = {x:number,z:number,yaw:number,tower?:TowerProgress,nearSeat?:string,walkOrigin?:{x:number;z:number}}
export type AutoRouteEnd = 'arrived'|'stopped'|'blocked'
type AutoRoute={points:Array<{x:number,z:number}>,index:number,lastDistance:number,blockedTime:number,onEnd:(reason:AutoRouteEnd)=>void}
type VisualResource=THREE.Material|THREE.BufferGeometry|THREE.Texture
type VisualAsset={object:THREE.Group,resources:Set<VisualResource>}
export const city = raw
export const duomoInterior=interior
const DT = 1/60
const clearance=.65
const mapCenterX=(city.bounds[0]+city.bounds[2])/2, mapCenterZ=-(city.bounds[1]+city.bounds[3])/2
const MAP_BASE_X=mapCenterX+250,MAP_BASE_Z=mapCenterZ+700
const raisedBuildingBase=new Map(hillBuildings.filter(b=>b.existing).map(b=>[b.id,b.base]))
const collisionPolygons=[...city.buildings.flatMap(b=>(b.id===stationId?stationWallCollisionPolygons:((b as {collisionPolygons?:number[][][][]}).collisionPolygons??b.polygons)).map(rings=>({rings,height:b.height+(b.id===pitti.building.id?PITTI_RAISE:raisedBuildingBase.get(b.id)??0)}))),...hillBuildings.filter(b=>!b.existing).flatMap(b=>b.polygons.map(rings=>({rings,height:b.base+b.height}))),...stationTrainCollisionPolygons.map(rings=>({rings,height:4.2}))].map(({rings,height})=>{
  const outer=rings[0]
  return {rings,height,minX:Math.min(...outer.map(p=>p[0])),maxX:Math.max(...outer.map(p=>p[0])),minY:Math.min(...outer.map(p=>p[1])),maxY:Math.max(...outer.map(p=>p[1]))}
})
const collisionGrid=new Map<string,typeof collisionPolygons>()
for(const poly of collisionPolygons)for(let i=Math.floor((poly.minX-1)/32);i<=Math.floor((poly.maxX+1)/32);i++)for(let j=Math.floor((poly.minY-1)/32);j<=Math.floor((poly.maxY+1)/32);j++){
  const k=i+':'+j,a=collisionGrid.get(k)??[];a.push(poly);collisionGrid.set(k,a)
}
const nearbyFootprints=(x:number,y:number)=>collisionGrid.get(Math.floor(x/32)+':'+Math.floor(y/32))??[]
function flightSurface(x:number,z:number){
  let h=Math.max(plazaHeight(x,z),festiveFlightHeight(x,z))
  if(stationInsideBuilding(x,z))h=Math.max(h,12.8)
  for(const p of nearbyFootprints(x,-z))if(inRing(x,-z,p.rings[0])&&!p.rings.slice(1).some(r=>inRing(x,-z,r)))h=Math.max(h,p.height+2.5)
  return h
}
function insideSolid(x:number,y:number){return nearbyFootprints(x,y).some(p=>x>=p.minX&&x<=p.maxX&&y>=p.minY&&y<=p.maxY&&inRing(x,y,p.rings[0])&&!p.rings.slice(1).some(r=>inRing(x,y,r)))}
function inRing(x:number,y:number,ring:number[][]){
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[i], [bx,by]=ring[j]
    if((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside
  }
  return inside
}
export function isWalkable(x:number,z:number,margin=clearance){
  const y=-z, [minX,minY,maxX,maxY]=city.bounds
  if(!isDryLand(x,z)||nearRiverParapet(x,z,margin)||stationRailRestricted(x,z,margin)||nearFestiveTree(x,z,margin))return false
  if(Math.hypot(x-61.25,z-52.1)<5.3+margin)return false
  if(nearSignoriaStall(x,z,margin)||nearArnoGardenBarrier(x,z,margin)||nearPiazzaleBarrier(x,z,margin)||nearGardenBarrier(x,z,margin))return false
  if(x<minX+1||x>maxX-1||y<minY+1||y>maxY-1)return false
  for(const poly of nearbyFootprints(x,y)){
    if(x<poly.minX-margin||x>poly.maxX+margin||y<poly.minY-margin||y>poly.maxY+margin)continue
    if(inRing(x,y,poly.rings[0])&&!poly.rings.slice(1).some(r=>inRing(x,y,r)))return false
    for(const ring of poly.rings)for(let i=0;i<ring.length;i++){
      const [ax,ay]=ring[i], [bx,by]=ring[(i+1)%ring.length], dx=bx-ax,dy=by-ay
      const t=THREE.MathUtils.clamp(((x-ax)*dx+(y-ay)*dy)/Math.max(1e-12,dx*dx+dy*dy),0,1)
      if((x-ax-t*dx)**2+(y-ay-t*dy)**2<margin*margin)return false
    }
  }
  return true
}
function nearestWalkable(x:number,z:number):{x:number,z:number,snapped:boolean}|null{
  if(isWalkable(x,z))return {x,z,snapped:false}
  for(let radius=2;radius<=100;radius+=2){
    const n=Math.max(12,Math.ceil(2*Math.PI*radius/3))
    for(let i=0;i<n;i++){
      const phi=i*2*Math.PI/n, px=x+radius*Math.cos(phi), pz=z+radius*Math.sin(phi)
      if(isWalkable(px,pz))return {x:px,z:pz,snapped:true}
    }
  }
  return null
}
const palette = ['#c59b7a','#dfbc91','#b99176','#ddc9a4','#ba8873','#e1cec0']
const KEY_MAP: Record<string,Direction> = {
  KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back',
  KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right'
}
function makeShape(rings:number[][][]) {
  const shape = new THREE.Shape()
  function draw(path:THREE.Path, points:number[][]) {
    path.moveTo(points[0][0], points[0][1])
    for (const [x,y] of points.slice(1)) path.lineTo(x,y)
    path.closePath()
  }
  draw(shape,rings[0])
  for (const ring of rings.slice(1)) {
    const hole=new THREE.Path(); draw(hole,ring); shape.holes.push(hole)
  }
  return shape
}
// Low-cost facade LOD on distant GIS shells; detailed Blender tiles replace
// these quads in the near field. This keeps distant streets from becoming
// undecorated blocks even on the 30 FPS power-saving mode.
function farFacade(rings:number[][][],h:number){
  const pos:number[]=[],norm:number[]=[],uv:number[]=[],colors:number[]=[]
  const shade=new THREE.Color('#5c5548'),trim=new THREE.Color('#c4ab8b')
  const signed=rings[0].reduce((v,a,i)=>{const b=rings[0][(i+1)%rings[0].length];return v+a[0]*b[1]-b[0]*a[1]},0),side=signed>0?1:-1
  for(const ring of rings)for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)
    if(L<2.0)continue
    const tx=dx/L,ty=dy/L,nx=ty*side,ny=-tx*side
    if(insideSolid(a[0]+dx*.5+nx*.5,a[1]+dy*.5+ny*.5))continue
    const point=(u:number,y:number,d:number)=>[a[0]+u*tx+nx*d,y,-(a[1]+u*ty+ny*d)]
    function quad(u0:number,u1:number,y0:number,y1:number,d:number,c:THREE.Color){
      const v=[point(u0,y0,d),point(u1,y0,d),point(u1,y1,d),point(u0,y1,d)]
      for(const q of [0,1,2,0,2,3]){pos.push(...v[q]);norm.push(nx,0,-ny);uv.push(q===0||q===3?0:1,q<2?0:1);colors.push(c.r,c.g,c.b)}
    }
    const count=Math.max(1,Math.round(L/3.15)),step=L/count,floors=Math.max(1,Math.round(h/3.25))
    for(let level=0;level<floors;level++){
      const btm=level===0?1.1:level*h/floors+.62,top=Math.min(h-.22,btm+Math.min(1.5,h/floors*.57))
      if(top-btm<.48)continue
      for(let j=0;j<count;j++){
        const center=(j+.5)*step,w=Math.min(1.02,step*.54)
        quad(center-w*.55,center+w*.55,btm-.08,top+.06,.065,trim)
        quad(center-w*.48,center+w*.48,btm,top,.085,shade)
      }
    }
  }
  if(!pos.length)return null
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return g
}
export class WalkWorld {
  private renderer: THREE.WebGLRenderer
  private readonly mobileResources=isMobileResourceDevice()
  private webglLost=false
  private mobileLandmarks=new Map<string,VisualAsset>()
  private mobileShellFacades?:MobileShellFacades
  private desiredLandmarks=new Set<string>()
  private mobilePending?:Promise<void>
  private mobileRequest?:AbortController
  private mobileLoadingName?:string
  private mobileFailed=new Set<string>()
  private mobileWasHighFlight=false
  private mobileTextureResizes=new WeakMap<object,HTMLCanvasElement>()
  private scene=new THREE.Scene()
  private weather?:CityWeather
  private festiveColliders:RAPIER.Collider[]=[]
  private festiveSnow=false
  private updateFestiveCollision(snow:boolean){
    if(!this.world||!this.body||snow===this.festiveSnow)return
    this.festiveSnow=snow
    for(const c of this.festiveColliders)this.world.removeCollider(c,true)
    this.festiveColliders=[]
    const active=new Set<string>(),suppressed=new Set<string>(),p=this.body.translation()
    if(snow)for(const t of festiveTrees){
      // If the player occupies a temporary tree site, omit that specific tree
      // for this snowfall rather than trapping or teleporting the player.
      if(Math.hypot(t.x-p.x,t.z-p.z)<t.radius+.95){suppressed.add(t.id);continue}
      active.add(t.id)
      this.festiveColliders.push(this.world.createCollider(RAPIER.ColliderDesc.cylinder(1.25,t.radius).setTranslation(t.x,groundHeight(t.x,t.z)+1.25,t.z)))
    }
    setFestiveTreeActivity(active);this.weather?.setFestiveSuppressed(suppressed)
    this.world.step()
  }
  setWeather(state:WeatherState){this.updateFestiveCollision(state.kind==='snow');this.weather?.setState(state,this.mode);if(this.insideScene&&this.insidePlace)this.weather?.applyInterior(this.insideScene,this.insidePlace.id==='uffizi'||!!this.insidePlace.tower);this.dirty=true}
  private walkCamera=new THREE.PerspectiveCamera(65,1,.35,900)
  private flight=new FlightCamera(city.bounds,flightSurface)
  private flightKeys=new Set<string>()
  private lastFlightReport=0
  private reportFlight(){
    const p=this.flight.camera.position,altitude=Math.round(this.flight.altitude),speed=Math.round(this.flight.speed),d=this.renderer.domElement.dataset
    d.flightAltitude=String(this.flight.altitude);d.flightSpeed=String(speed);d.flightX=String(p.x);d.flightZ=String(p.z);d.flightYaw=String(this.flight.yaw);d.flightPitch=String(this.flight.pitch)
    this.onFlightChange?.({altitude,speed,x:p.x,z:p.z})
  }
  setFlightKey(code:string,pressed:boolean){if(pressed){if(this.cameraInputAllowed())this.flightKeys.add(code)}else this.flightKeys.delete(code)}
  private applyFlightAltitude(delta:number){
    if(this.mode!=='fly'||!this.cameraInputAllowed())return false
    const changed=this.flight.changeAltitude(delta)
    if(changed){this.refreshTiles();this.reportFlight();this.dirty=true}
    return changed
  }
  adjustFlightAltitude(direction:-1|1){return this.applyFlightAltitude(flightAltitudeStepDelta(direction))}
  setFlightSpeed(speed:number){this.flight.setSpeed(speed);this.reportFlight()}
  resetFlight(){this.flight.reset();this.flightKeys.clear();this.refreshTiles(true);this.reportFlight()}
  private avatar=new PlayerAvatar()
  private thirdPerson=false
  private touchOrbitScale=1
  private autoRoute:AutoRoute|null=null
  private cameraBoom=new THREE.Vector3()
  private cameraCollisionBall?:RAPIER.Ball
  private cameraAnchor=new THREE.Vector3()
  private cameraOrbit=new THREE.Euler(0,0,0,'YXZ')
  private mapCamera=new THREE.OrthographicCamera(-1,1,1,-1,0.1,5000)
  private world!: RAPIER.World
  private body!: RAPIER.RigidBody
  private collider!: RAPIER.Collider
  private character!: RAPIER.KinematicCharacterController
  private keys=new Set<Direction>()
  private shiftKeys=new Set<string>()
  private lookKeys=new Set<string>()
  private moveSpeed:MoveSpeed='normal'
  private poseTimer=0
  private lastPose:PlayerPose|null=null
  private frame=0
  private last=0
  private accumulator=0
  private active=true
  private disposed=false
  private mode:Mode='map'
  private quality:Quality='eco'
  private yaw=0
  private pitch=0
  private mapTouch:MapTouchGesture
  private pointer:number|null=null
  private pointerStarted=0
  private clickWalking=false
  private clickWalkEnabled=false
  private clickWalkNotice?:(message:string)=>void
  private clickWalkNetwork?:(start:ClickPoint,target:ClickPoint)=>ClickPoint[]
  private clickWalkMarker?:THREE.Mesh
  private clickWalkRay=new THREE.Raycaster()
  private clickWalkBall?:RAPIER.Ball
  private lastX=0
  private lastY=0
  private downX=0
  private downY=0
  private mapDragged=false
  private spacePan=false
  private buildingMesh?:THREE.Mesh
  private shellMeshes=new Map<string,THREE.Mesh>()
  private farDetailMeshes=new Map<string,THREE.Mesh>()
  private mapRaycaster=new THREE.Raycaster()
  private groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0)
  private groundMat?:THREE.MeshLambertMaterial
  private dirty=true
  private zoom=1
  private resizeObserver:ResizeObserver
  private geometry!:THREE.BufferGeometry
  private transitMap=new THREE.Group()
  private landscape?:CityLandscape
  private outdoorCrowd?:CityPeople
  private indoorCrowd?:CityPeople
  private historicCharacters?:HistoricCharacters
  private outdoorHistoricCharacters?:HistoricCharacters
  private dialogueView?:{zoom:number;scene:THREE.Scene}
  private activeHistoricCharacters(){return this.insideScene?this.historicCharacters:this.outdoorHistoricCharacters}
  getNearbyHistoricalCharacter(){return this.mode==='walk'&&!this.enteringInside&&!this.heritageReading?this.activeHistoricCharacters()?.getNear(this.avatar.position)??null:null}
  historicalDialogueActive(){return this.activeHistoricCharacters()?.active??false}
  setHistoricalConversation(id:string|null){
    if(id===null){
      this.historicCharacters?.setConversation(null);this.outdoorHistoricCharacters?.setConversation(null);this.clearKeys()
      if(this.dialogueView&&this.mode==='walk'&&this.dialogueView.scene===(this.insideScene??this.scene)){
        this.walkCamera.zoom=this.dialogueView.zoom;this.walkCamera.updateProjectionMatrix()
      }
      this.dialogueView=undefined;this.updateCamera();this.dirty=true;return true
    }
    if(!this.body||this.getNearbyHistoricalCharacter()?.id!==id||this.jumpHeight>.001||this.jumpVelocity>0)return false
    const actors=this.activeHistoricCharacters(),target=actors?.getConversationFocus(id)
    if(!actors||!target)return false
    this.cancelAutoRoute()
    // Keep a seated visitor on the real chair. Neither perspective teleports.
    if(!this.sitting)this.resetAction()
    this.clearKeys();this.pointer=null;this.mapTouch.reset()
    this.renderer.domElement.classList.remove('dragging')
    const player=this.avatar.position,eye=new THREE.Vector3(player.x,player.y+(this.sitting?this.seatHeight+.86:1.71),player.z)
    const look=dialogueLook(eye,dialogueFrameTarget(eye,target,this.walkCamera.fov,1),this.yaw)
    if(!actors.setConversation(id,player))return false
    this.yaw=look.yaw;this.pitch=THREE.MathUtils.clamp(look.pitch,-1.35,1.35)
    this.dialogueView={zoom:this.walkCamera.zoom,scene:this.insideScene??this.scene}
    this.walkCamera.zoom=1;this.walkCamera.updateProjectionMatrix()
    this.updateCamera();this.publishPose(true);this.dirty=true;return true
  }
  private insideScene:THREE.Scene|null=null
  private insideAsset:VisualAsset|null=null
  private vasariView?:VasariWindowView
  private exteriorTileAnchor(){return this.vasariView&&this.insideScene?vasariWorldXZ(this.insidePos.x,this.insidePos.z):this.mode==='fly'?this.flight.camera.position:this.body?.translation()}
  private insidePos={x:interior.spawn[0],z:interior.spawn[1]}
  private enteringInside=false
  private insidePlace:InteriorSpec|null=null
  private towerClimb:TowerClimb|null=null
  getInterior(){return this.insidePlace}
  private interiorWalkable(x:number,z:number){return this.towerClimb?.walkable(x,z)??indoorWalkable(this.insidePlace??DUOMO,x,z)}
  async enterInterior(place:InteriorSpec=DUOMO,throughPortal=false){
    // Retain the old floor and its resources until the entire new asset set
    // has loaded. A failed portal transition leaves the visitor in place.
    if(this.disposed||this.enteringInside||(this.insideScene&&!throughPortal))return false
    this.cancelAutoRoute();this.resetAction();this.enteringInside=true;this.clearKeys()
    // Do not decode an interior on top of an entire exterior district. Wait
    // for the single mobile request to finish abort/cleanup before loading.
    if(this.mobileResources){this.releaseMobileExterior();await this.mobilePending;if(this.disposed||this.webglLost){this.enteringInside=false;return false}}
    const loaded=await Promise.all([place.model,...(place.extraModels??[])].map(file=>this.loadStreetDetail(file,false)))
    this.enteringInside=false
    if(this.disposed||this.webglLost||loaded.some(a=>!a)){for(const a of loaded)if(a)this.releaseAsset(a);this.refreshTiles(true);return false}
    const object=new THREE.Group(),resources=new Set<VisualResource>()
    for(const a of loaded){if(a){object.add(a.object);for(const resource of a.resources)resources.add(resource)}}
    const asset={object,resources}
    const vasariView=place.id==='uffizi'?new VasariWindowView(stripVasariLegacyExterior(object,resources)):undefined
    if(this.insideAsset)this.releaseAsset(this.insideAsset)
    this.historicCharacters?.dispose();this.historicCharacters=undefined;this.indoorCrowd?.dispose();this.indoorCrowd=undefined
    this.vasariView?.dispose();this.insideAsset=asset;this.vasariView=vasariView
    const s=new THREE.Scene();s.background=new THREE.Color((place.id==='uffizi'||place.tower)?'#c6d9e5':'#6f6b62')
    s.add(new THREE.HemisphereLight('#faf5e8','#b0a392',place.tower?1.45:2.1),new THREE.AmbientLight('#fff4db',place.tower?.42:.75))
    const light=new THREE.DirectionalLight('#fff0d0',place.tower?2.0:1.6);light.position.set(25,60,10);s.add(light)
    const light2=new THREE.DirectionalLight('#dce9fa',place.tower?.65:.85);light2.position.set(115,70,-25);s.add(light2)
    s.add(asset.object);this.insideScene=s;this.insidePlace=place;this.towerClimb=place.tower?new TowerClimb(place.tower):null
    this.weather?.applyInterior(s,place.id==='uffizi'||!!place.tower)
    const crowd=interiorPeople(place);if(crowd.length)this.indoorCrowd=new CityPeople(s,crowd)
    this.historicCharacters=new HistoricCharacters(s,place);this.outdoorHistoricCharacters?.setConversation(null);this.outdoorHistoricCharacters?.setVisible(false)
    this.outdoorCrowd?.setVisible(false)
    // The Vasari windows use the same bounded exterior tiles. Other interiors
    // continue releasing outdoor detail, as before.
    if(!vasariView){if(this.mobileResources)this.releaseMobileExterior();else{for(const a of this.tileAssets.values())this.releaseAsset(a);this.tileAssets.clear();this.desiredTiles.clear()}}
    this.lastTilePose=null;this.updateShellVisibility()
    const spawn=throughPortal&&place.portalSpawn?place.portalSpawn:place.spawn
    this.insidePos={x:spawn[0],z:spawn[1]};this.avatar.snap(this.insidePos.x,this.insidePos.z);this.yaw=place.yaw;this.pitch=.08;this.touchOrbitScale=1;this.walkCamera.zoom=1;this.walkCamera.updateProjectionMatrix()
    this.updateCamera();this.publishPose(true);this.last=0;return true
  }
  exitInterior(other=false){
    if(!this.insideScene)return
    this.cancelAutoRoute();this.clearKeys()
    const place=this.insidePlace??DUOMO,otherExit=other?place.otherExit:undefined
    if(this.insideAsset)this.releaseAsset(this.insideAsset)
    this.historicCharacters?.dispose();this.historicCharacters=undefined;this.indoorCrowd?.dispose();this.indoorCrowd=undefined;this.outdoorCrowd?.setVisible(this.mode!=='map');this.outdoorHistoricCharacters?.setVisible(this.mode==='walk')
    this.insideScene=null;this.insideAsset=null;this.insidePlace=null;this.towerClimb=null;this.vasariView?.dispose();this.vasariView=undefined;this.lastTilePose=null
    const dest=otherExit?{x:otherExit.worldX,z:otherExit.worldZ}:place.entrance
    this.avatar.snap(dest.x,dest.z)
    this.teleport(dest.x,dest.z,{yaw:place.tower?-Math.PI/2:Math.PI/2,pitch:0,zoom:1})
  }
  teleportInterior(x:number,z:number){
    if(!this.insideScene||this.towerClimb||this.historicalDialogueActive())return false
    if(!this.interiorWalkable(x,z)){
      let found=false
      for(let rad=1;rad<=7&&!found;rad++)for(let i=0;i<16;i++){
        const a=i*Math.PI/8,px=x+rad*Math.cos(a),pz=z+rad*Math.sin(a)
        if(this.interiorWalkable(px,pz)){x=px;z=pz;found=true;break}
      }
      if(!found)return false
    }
    this.cancelAutoRoute();this.resetAction();this.clearKeys();this.insidePos={x,z};this.updateCamera();this.publishPose(true);return true
  }
  private assets=new Map<string,THREE.Group>()
  private tileAssets=new Map<string,VisualAsset>()
  private tilePending=new Set<string>()
  private desiredTiles=new Set<string>()
  private lastTilePose:{x:number,z:number}|null=null
  private sharedTextures:Partial<Record<'plaster'|'roof'|'paving',THREE.Texture>>={}
  private walkFog=new THREE.Fog('#cddfe9',130,850)
  private timer=0
  private disposables: Array<THREE.Material|THREE.BufferGeometry|THREE.Texture>=[]
  private onFps:(n:number)=>void
  private onError:(message:string)=>void
  constructor(private host:HTMLElement, onFps:(n:number)=>void,onError:(message:string)=>void,private onPose:(pose:PlayerPose)=>void,private onMapSelect:(x:number,z:number)=>void, private onPerspectiveChange?:(thirdPerson:boolean)=>void,private onActionChange?:(action:"walk"|"sit"|"jump")=>void,private onFlightChange?:(info:FlightInfo)=>void) {
    this.onFps=onFps; this.onError=onError
    this.renderer=new THREE.WebGLRenderer({antialias:!this.mobileResources,logarithmicDepthBuffer:true,powerPreference:'low-power',alpha:false})
    this.renderer.outputColorSpace=THREE.SRGBColorSpace
    this.renderer.setClearColor('#eadfc9')
    this.renderer.domElement.className='world-canvas map-mode'
    this.renderer.domElement.dataset.resourceProfile=this.mobileResources?'mobile':'desktop'
    this.renderer.domElement.setAttribute('aria-label','佛羅倫斯街區 3D 原型')
    host.appendChild(this.renderer.domElement)
    this.resizeObserver=new ResizeObserver(()=>this.resize())
    this.resizeObserver.observe(host)
    this.walkCamera.rotation.order='YXZ'
    this.mapCamera.position.set(MAP_BASE_X,1850,MAP_BASE_Z)
    this.mapCamera.lookAt(mapCenterX,0,mapCenterZ)
    this.resize()
    window.addEventListener('keydown',this.keydown)
    window.addEventListener('keyup',this.keyup)
    window.addEventListener('blur',this.clearKeys)
    document.addEventListener('visibilitychange',this.onVisibility)
    const canvas=this.renderer.domElement
    this.mapTouch=new MapTouchGesture(canvas,{
      enabled:()=>this.cameraInputAllowed(),
      pan:(dx,dy)=>this.dragCamera(dx,dy),
      pinch:(previous,next,factor)=>this.pinchCamera(previous,next,factor),
      tap:(x,y)=>{if(this.mode==='map')this.selectMapPoint(x,y);else if(this.mode==='walk'&&!this.sitting)this.clickWalkAt(x,y)},
      panAfterPinch:()=>this.mode==='map',
      tapMaxMs:()=>this.mode==='walk'?600:Infinity
    },host.parentElement??host)
    canvas.addEventListener('pointerdown',this.pointerDown)
    canvas.addEventListener('pointermove',this.pointerMove)
    canvas.addEventListener('pointerup',this.pointerUp)
    canvas.addEventListener('pointercancel',this.pointerUp)
    canvas.addEventListener('wheel',this.wheel,{passive:false})
    canvas.addEventListener('webglcontextlost',this.contextLost)
  }
  async init() {
    await RAPIER.init()
    if(this.disposed)return
    this.world=new RAPIER.World({x:0,y:-9.81,z:0})
    this.world.timestep=DT
    const hemi=new THREE.HemisphereLight('#f7fbff','#d7cfc1',2.25),ambient=new THREE.AmbientLight('#ffffff',.8),sun=new THREE.DirectionalLight('#fff1d9',2.1)
    sun.position.set(-450,800,500);this.scene.add(hemi,ambient,sun)
    this.weather=new CityWeather(this.scene,this.renderer,{hemi,ambient,sun},riverParapets)
    const parts:THREE.BufferGeometry[]=[],visualOnly:THREE.BufferGeometry[]=[]
    const shellParts=new Map<string,THREE.BufferGeometry[]>(),farParts=new Map<string,THREE.BufferGeometry[]>()
    const shellMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});this.disposables.push(shellMat)
    type ShellJob={polygon:number[][][];depth:number;color:THREE.Color;collision:boolean}
    const mobileJobs=new Map<string,ShellJob[]>(),collisionChunks:Float32Array[]=[],mobileFacadeRecords:ShellFacadeRecord[]=[]
    const mobileRoofColor=new THREE.Color('#b88b71')
    const extrude=(polygon:number[][][],depth:number)=>{
      const g=new THREE.ExtrudeGeometry(makeShape(polygon),{depth,bevelEnabled:false,steps:1,curveSegments:1})
      g.rotateX(-Math.PI/2);return g
    }
    const collisionOnly=(polygon:number[][][],depth:number,color:number)=>{
      const g=extrude(polygon,depth)
      if(this.mobileResources){collisionChunks.push(g.getAttribute('position').array as Float32Array);g.dispose()}
      else{g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count*3).fill(color),3));parts.push(g)}
    }
    const visual=(job:ShellJob)=>{
      const g=extrude(job.polygon,job.depth),count=g.getAttribute('position').count,normal=g.getAttribute('normal')
      const colors=this.mobileResources?new Uint8Array(count*3):new Float32Array(count*3)
      const colorScale=this.mobileResources?255:1
      for(let i=0;i<count;i++){const c=this.mobileResources&&normal.getY(i)>.65?mobileRoofColor:job.color;colors[i*3]=c.r*colorScale;colors[i*3+1]=c.g*colorScale;colors[i*3+2]=c.b*colorScale}
      g.setAttribute('color',new THREE.BufferAttribute(colors,3,this.mobileResources))
      if(this.mobileResources){g.deleteAttribute('uv');if(job.collision)collisionChunks.push(g.getAttribute('position').array as Float32Array)}
      else if(job.collision)parts.push(g);else visualOnly.push(g)
      return g
    }
    const attachShell=(name:string,group:THREE.BufferGeometry[])=>{
      const geometry=mergeGeometries(group)
      if(!geometry)return
      const mesh=new THREE.Mesh(geometry,shellMat);this.shellMeshes.set(name,mesh);this.scene.add(mesh);this.disposables.push(geometry)
    }
    city.buildings.forEach((building,index)=>{
      // These mapped parts are elevated corridor-only geometry, not solid ground buildings.
      if(vasariReplacedBuildingIds.has(building.id))return
      const alternateCollision=building.id===stationId?stationWallCollisionPolygons:(building as {collisionPolygons?:number[][][][]}).collisionPolygons
      if(alternateCollision)for(const polygon of alternateCollision)collisionOnly(polygon,building.height,.7)
      for(const polygon of building.polygons){
        const colorTag=(building as {['building:colour']?:string})['building:colour'];const rgb=new THREE.Color(colorTag&&/^#[0-9a-f]{6}$/i.test(colorTag)?colorTag:palette[index%palette.length])
        const job={polygon,depth:building.height+(building.id===pitti.building.id?PITTI_RAISE:0),color:rgb,collision:!alternateCollision}
        const ring=polygon[0],x0=Math.min(...ring.map(p=>p[0])),x1=Math.max(...ring.map(p=>p[0])),y0=Math.min(...ring.map(p=>p[1])),y1=Math.max(...ring.map(p=>p[1]))
        const key=sanLorenzo.buildingIds.includes(building.id)?'san-lorenzo':novellaBasilica.buildingIds.includes(building.id)?'novella-basilica':building.id===pitti.building.id?'pitti':building.id==='osmStation3324492'?'station':building.id==='osmW480015428'?'market':arnoFacades.renderIds.includes(building.id)?'arno-facades':uffiziExterior.renderIds.includes(building.id)?'uffizi':landmarks.buildingIds.includes(building.id)?'historic-landmarks':building.id==='csEdiId_397'||building.id==='csEdiId_362'||building.id==='osmW251650632'?'duomo':x0<82&&x1>-82&&y0<82&&y1>-82?'pilot':'florence-tile-'+Math.floor((x0+x1)/400)+'-'+Math.floor((y0+y1)/400)+'.glb'
        if(this.mobileResources){
          const jobs=mobileJobs.get(key)??[];jobs.push(job);mobileJobs.set(key,jobs)
          // Keep polygon references only; generate bounded façade instances
          // near the active camera, never allocate city-wide window geometry.
          if(key==='pilot'||key.startsWith('florence-tile-'))mobileFacadeRecords.push(makeShellFacadeRecord(building.id,key,polygon,job.depth))
        }
        else{
          const group=shellParts.get(key)??[];group.push(visual(job));shellParts.set(key,group)
          if(!['duomo','historic-landmarks','pitti','station','uffizi','market','arno-facades','novella-basilica','san-lorenzo'].includes(key)){const lod=farFacade(polygon,building.height);if(lod){const list=farParts.get(key)??[];list.push(lod);farParts.set(key,list);visualOnly.push(lod)}}
        }
      }
    })
    for(const polygon of stationTrainCollisionPolygons)collisionOnly(polygon,4.2,.4)
    // On handhelds merge each cell as it is authored, and free its source
    // normals/colors before building the next cell. Keep only the positions
    // needed by exact existing physics (no weakened/coarse collision).
    if(this.mobileResources){
      let batch=0
      for(const [name,jobs] of mobileJobs){
        const group=jobs.map(visual)
        attachShell(name,group);group.forEach(g=>g.dispose());group.length=0
        mobileJobs.delete(name)
        if(++batch%5===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(this.disposed||this.webglLost)return}
      }
    }
    if(this.mobileResources)this.mobileShellFacades=new MobileShellFacades(this.scene,mobileFacadeRecords,insideSolid)
    const merged=this.mobileResources?(()=>{
      const length=collisionChunks.reduce((sum,array)=>sum+array.length,0)
      if(!length)return null
      const position=new Float32Array(length);let offset=0
      for(const array of collisionChunks){position.set(array,offset);offset+=array.length}
      collisionChunks.length=0
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(position,3));return geometry
    })():mergeGeometries(parts)
    for(const [name,group] of shellParts)attachShell(name,group)
    const farMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});this.disposables.push(farMat);this.weather.registerMaterial(farMat,'farWindow')
    for(const [name,group] of farParts){const geometry=mergeGeometries(group);if(!geometry)continue;const mesh=new THREE.Mesh(geometry,farMat);mesh.visible=false;this.farDetailMeshes.set(name,mesh);this.scene.add(mesh);this.disposables.push(geometry)}
    parts.forEach(g=>g.dispose());visualOnly.forEach(g=>g.dispose());parts.length=0;visualOnly.length=0;shellParts.clear();farParts.clear()
    if(!merged)throw new Error('建築幾何合併失敗')
    this.geometry=merged
    this.renderer.domElement.dataset.collisionBufferBytes=String(Object.values(merged.attributes).reduce((sum,a)=>sum+a.array.byteLength,0))
    this.renderer.domElement.dataset.shellBufferBytes=String([...this.shellMeshes.values()].reduce((sum,m)=>sum+Object.values(m.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),0))
    const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
    this.disposables.push(merged,mat)
    this.buildingMesh=new THREE.Mesh(merged,mat);this.buildingMesh.visible=false;this.scene.add(this.buildingMesh)
    // Keep the scene small: one building draw call, flat ground, no real-time shadows.
    const pos=merged.getAttribute('position').array as Float32Array
    const indices=new Uint32Array(pos.length/3)
    for(let i=0;i<indices.length;i++)indices[i]=i
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(pos,indices))
    // Measured slope used by physics, avatar and camera; no arbitrary elevated plane.
    const hillCollider=hillTerrainGeometry();this.world.createCollider(RAPIER.ColliderDesc.trimesh(hillCollider.getAttribute('position').array as Float32Array,new Uint32Array(hillCollider.index!.array)));hillCollider.dispose()
    for(const p of piazzaleBarriers)this.world.createCollider(RAPIER.ColliderDesc.cuboid(p.length/2,p.height/2,p.width/2).setTranslation(p.x,p.y+p.height/2,p.z).setRotation({x:0,y:Math.sin(p.yaw/2),z:0,w:Math.cos(p.yaw/2)}))
    for(const p of gardenBarrierSegments)this.world.createCollider(RAPIER.ColliderDesc.cuboid(p.length/2,p.height/2,p.width/2).setTranslation(p.x,p.y+p.height/2,p.z).setRotation({x:0,y:Math.sin(p.yaw/2),z:0,w:Math.cos(p.yaw/2)}))
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(2.1,5.0).setTranslation(807.72,groundHeight(807.72,782.9)+2.1,782.9))
    for(const p of riverParapets)this.world.createCollider(RAPIER.ColliderDesc.cuboid(p.length/2,.56,.28).setTranslation(p.x,.56,p.z).setRotation({x:0,y:Math.sin(p.yaw/2),z:0,w:Math.cos(p.yaw/2)}))
    for(const wall of arnoGardenWalls)this.world.createCollider(RAPIER.ColliderDesc.cuboid(wall.length/2,wall.height/2,wall.width/2).setTranslation(wall.x,wall.height/2,wall.z).setRotation({x:0,y:Math.sin(wall.yaw/2),z:0,w:Math.cos(wall.yaw/2)}))
    for(const tree of arnoGardenTrees)this.world.createCollider(RAPIER.ColliderDesc.cylinder(tree.height*.22,tree.trunkRadius).setTranslation(tree.x,tree.height*.22,tree.z))
    for(const stall of signoriaStalls)this.world.createCollider(RAPIER.ColliderDesc.cuboid(stall.width/2,1.15,stall.depth/2).setTranslation(stall.x,1.15,stall.z).setRotation({x:0,y:Math.sin(stall.yaw/2),z:0,w:Math.cos(stall.yaw/2)}))
    const width=city.bounds[2]-city.bounds[0], length=city.bounds[3]-city.bounds[1]
    const ground=landscapeGround(city.bounds)
    const groundMat=new THREE.MeshLambertMaterial({color:'#e9e0c9'});this.groundMat=groundMat;this.weather.registerMaterial(groundMat,'ground')
    this.projectUV(ground,true,3.0)
    this.disposables.push(ground,groundMat); this.scene.add(new THREE.Mesh(ground,groundMat))
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(width/2+60,.15,length/2+60).setTranslation(mapCenterX,-.15,mapCenterZ))
    const [xMin,yMin,xMax,yMax]=city.bounds,limitX=width/2+20,limitZ=length/2+20
    for(const x of [xMin-20,xMax+20])this.world.createCollider(RAPIER.ColliderDesc.cuboid(.5,3,limitZ).setTranslation(x,3,mapCenterZ))
    for(const z of [-yMax-20,-yMin+20])this.world.createCollider(RAPIER.ColliderDesc.cuboid(limitX,3,.5).setTranslation(mapCenterX,3,z))
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(.72,5.25).setTranslation(61.25,.72,52.1))
    this.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(city.spawn[0],1.01,city.spawn[1]))
    this.collider=this.world.createCollider(RAPIER.ColliderDesc.capsule(.65,.3),this.body)
    this.character=this.world.createCharacterController(.04)
    this.character.enableSnapToGround(.15)
    this.world.step()
    this.reset()
    this.resize()
    this.frame=requestAnimationFrame(this.tick)
    this.addTransitMap()
    await this.loadTextures()
    this.updateGroundStyle()
    this.landscape=new CityLandscape(this.scene,this.sharedTextures.paving,this.mobileResources);this.landscape.mode(this.mode==="map")
    this.hiddenMemorials=addHeritageSecrets(this.scene,this.disposables);this.hiddenMemorials.visible=this.mode==='walk'
    this.weather.registerObject(this.scene)
    this.outdoorCrowd=new CityPeople(this.scene,outdoorPeople(isWalkable),plazaHeight);this.outdoorCrowd.setVisible(this.mode!=='map')
    this.outdoorHistoricCharacters=new HistoricCharacters(this.scene,null,isWalkable,groundHeight);this.outdoorHistoricCharacters.setVisible(false)
    if(!this.mobileResources)await Promise.all(['florence-street-pilot.glb','florence-street-shops.glb','florence-duomo-exterior.glb',landmarks.file,uffiziExterior.model,arnoFacades.model,pitti.model,novellaBasilica.model,sanLorenzo.model,'florence-smn-station.glb',stationModel,'florence-mercato-centrale.glb','florence-accademia-exterior.glb','florence-signoria-statues.glb','florence-signoria-edicola.glb','florence-smn-edicola.glb','florence-piazzale-david.glb','florence-david.glb',tiles.roof.file].map(name=>this.loadStreetDetail(name)))
    // Piazza Duomo is classified from its real road/plaza outlines in RoadSurface.
    this.refreshTiles(true);this.reportResourceStats()
  }
  private addTransitMap(){
    const positions:number[]=[]
    for(const [a,b] of life.tram.routeSegments)positions.push(a[0],.15,-a[1],b[0],.15,-b[1])
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    const mat=new THREE.LineBasicMaterial({color:'#216f78',depthTest:false})
    const lines=new THREE.LineSegments(g,mat);lines.renderOrder=5;this.transitMap.add(lines);this.disposables.push(g,mat)
    const stopGeo=new THREE.SphereGeometry(3.8,12,6),stopMat=new THREE.MeshBasicMaterial({color:'#216f78',depthTest:false})
    this.disposables.push(stopGeo,stopMat)
    for(const stop of life.tram.stops){const marker=new THREE.Mesh(stopGeo,stopMat);marker.position.set(stop.x,1,-stop.y);marker.renderOrder=6;this.transitMap.add(marker)}
    this.transitMap.visible=this.mode==='map';this.scene.add(this.transitMap);this.dirty=true
  }
  private async loadTextures(){
    const loader=new THREE.TextureLoader()
    await Promise.all((['plaster','roof','paving'] as const).map(async name=>{
      try{
        const t=await loader.loadAsync(import.meta.env.BASE_URL+'textures/'+(name==='paving'?'paving-soft':name)+'.jpg')
        if(this.disposed){t.dispose();return}
        t.colorSpace=THREE.SRGBColorSpace
        t.wrapS=t.wrapT=THREE.RepeatWrapping
        t.anisotropy=Math.min(this.mobileResources?2:4,this.renderer.capabilities.getMaxAnisotropy())
        this.limitMobileTexture(t,512)
        this.sharedTextures[name]=t;this.disposables.push(t)
      }catch(e){console.warn('Texture fallback',name,e)}
    }))
  }
  private updateGroundStyle(){
    if(!this.groundMat)return
    // Exact classified road surfaces have their own textures; unclassified ground is neutral.
    this.groundMat.map=null
    this.groundMat.color.set(this.mode!=='map'?'#bfbab0':'#c8b9a8')
    this.groundMat.needsUpdate=true
  }
  private projectUV(g:THREE.BufferGeometry,horizontal:boolean,scale:number){
    const p=g.getAttribute('position'),n=g.getAttribute('normal')
    if(!p)return
    const uv=new Float32Array(p.count*2)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const h=horizontal||(n&&Math.abs(n.getY(i))>.68)
      uv[i*2]=h?x/scale:n&&Math.abs(n.getX(i))>Math.abs(n.getZ(i))?z/scale:x/scale
      uv[i*2+1]=h?z/scale:y/scale
    }
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2))
  }
  private textureMesh(mesh:THREE.Mesh,name:string){
    const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material]
    for(const m of mats){
      if(!(m instanceof THREE.MeshStandardMaterial))continue
      let texture:THREE.Texture|undefined
      if(m.name==='Stone paving'){
        texture=this.sharedTextures.paving;m.color.set('#dedbd3');this.projectUV(mesh.geometry,true,3)
      }else if(/^(Roof (tile|warm|weathered)|Terracotta)/.test(m.name)){
        texture=this.sharedTextures.roof
        if(texture){this.projectUV(mesh.geometry,true,4.0);if(!m.vertexColors)m.color.set('#f4e5d9')}
      }else if(!m.name.startsWith('Landmark frontage geometry')&&(/^(Plaster|Pietra rustica)/.test(m.name)||name.startsWith('florence-tile-'))){
        texture=this.sharedTextures.plaster
        if(texture){this.projectUV(mesh.geometry,false,2.7);m.color.multiplyScalar(2.0)}
      }
      if(texture){m.map=texture;m.needsUpdate=true}
      // Real facade geometry has physical stand-off; slope-based offsets on every
      // surface caused unstable depth ordering at grazing viewing angles.
      m.polygonOffset=m.name==='Stone paving';m.polygonOffsetFactor=0;m.polygonOffsetUnits=m.polygonOffset?-1:0
    }
  }
  private addDuomoPlaza(){
    const paving=this.sharedTextures.paving
    if(paving){
      const g=new THREE.PlaneGeometry(232,112);g.rotateX(-Math.PI/2);g.translate(64,.085,-343)
      this.projectUV(g,true,3.0)
      const m=new THREE.MeshLambertMaterial({map:paving,color:'#dedbd3',polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
      const o=new THREE.Mesh(g,m);const group=new THREE.Group();group.add(o);this.scene.add(group);this.assets.set('duomo-plaza',group);this.disposables.push(g,m)
    }
    this.dirty=true
  }
  private limitMobileTexture(texture:THREE.Texture,max=768){
    if(!this.mobileResources)return
    const image=texture.image as (CanvasImageSource&{width:number;height:number})|undefined
    if(!image||Math.max(image.width,image.height)<=max)return
    const cached=this.mobileTextureResizes.get(image)
    if(cached){texture.image=cached;texture.needsUpdate=true;return}
    const canvas=document.createElement('canvas'),scale=max/Math.max(image.width,image.height)
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    try{ctx.drawImage(image,0,0,canvas.width,canvas.height);this.mobileTextureResizes.set(image,canvas);texture.image=canvas;texture.needsUpdate=true}catch{/* retain a usable original texture */}
  }
  private async loadStreetDetail(name:string,resident=true,signal?:AbortSignal):Promise<VisualAsset|null>{
    try{
      const base=import.meta.env.BASE_URL+'models/',loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      // Mobile streaming cancels obsolete network transfers after a teleport.
      // Decode itself may finish, but stale results will never enter the scene.
      const gltf=signal?await (async()=>{const response=await fetch(base+name,{signal});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.arrayBuffer();if(signal.aborted)throw new DOMException('Aborted','AbortError');return loader.parseAsync(data,base)})():await loader.loadAsync(base+name)
      const resources=new Set<VisualResource>()
      gltf.scene.traverse(o=>{
        if(!(o instanceof THREE.Mesh))return
        resources.add(o.geometry)
        const mats=Array.isArray(o.material)?o.material:[o.material]
        for(const m of mats){
          resources.add(m)
          for(const value of Object.values(m))if(value instanceof THREE.Texture)resources.add(value)
        }
        if(!this.disposed)this.textureMesh(o,name)
        if(name==='florence-street-pilot.glb'&&o.name==='Pilot paving')o.visible=false
      })
      if(this.mobileResources){
        const resized=new Set<ImageBitmap>()
        resources.forEach(r=>{if(r instanceof THREE.Texture){const before=r.image;this.limitMobileTexture(r);if(before!==r.image&&typeof ImageBitmap!=='undefined'&&before instanceof ImageBitmap)resized.add(before)}})
        resized.forEach(image=>image.close())
      }
      if(this.disposed||this.webglLost||signal?.aborted){this.releaseAsset({object:gltf.scene,resources});return null}
      if(name===pitti.model)gltf.scene.position.y=PITTI_RAISE
      const asset={object:gltf.scene,resources}
      if(resident||name.startsWith('florence-tile-'))this.weather?.registerObject(gltf.scene)
      if(resident){this.disposables.push(...resources);this.assets.set(name,gltf.scene);this.scene.add(gltf.scene);this.dirty=true}
      return asset
    }catch(e){if(!signal?.aborted&&!this.disposed&&!this.webglLost)console.warn('Street detail fallback',name,e);return null}
  }
  private releaseAsset(asset:VisualAsset){
    asset.object.removeFromParent()
    const images=new Set<ImageBitmap>()
    asset.resources.forEach(r=>{if(r instanceof THREE.Texture&&typeof ImageBitmap!=='undefined'&&r.image instanceof ImageBitmap)images.add(r.image);r.dispose()})
    images.forEach(image=>image.close())
  }
  private reportResourceStats(){
    const canvas=this.renderer.domElement,d=canvas.dataset,landmarks=modelStats(this.assets.keys()),tiles=modelStats(this.tileAssets.keys())
    d.residentLandmarks=String(landmarks.count);d.residentTiles=String(tiles.count)
    d.residentDecodedBytes=String(landmarks.decoded+tiles.decoded);d.residentTriangles=String(landmarks.triangles+tiles.triangles)
    d.baselineDecodedBytes=String(MOBILE_PROFILE_BASELINE)
    d.residentModels=[...this.assets.keys(),...this.tileAssets.keys()].join(',')
    d.gpuGeometries=String(this.renderer.info.memory.geometries);d.gpuTextures=String(this.renderer.info.memory.textures);d.drawCalls=String(this.renderer.info.render.calls)
  }
  private releaseMobileExterior(){
    this.desiredLandmarks.clear();this.desiredTiles.clear();this.mobileFailed.clear();this.mobileRequest?.abort()
    for(const [name,asset] of this.mobileLandmarks){this.releaseAsset(asset);this.assets.delete(name)}
    this.mobileLandmarks.clear()
    for(const asset of this.tileAssets.values())this.releaseAsset(asset)
    this.tileAssets.clear();this.updateShellVisibility();this.reportResourceStats();this.dirty=true
  }
  private pumpMobileDetails(){
    if(this.mobilePending||this.disposed||this.webglLost||this.enteringInside)return
    const landmark=[...this.desiredLandmarks].find(n=>!this.mobileLandmarks.has(n)&&!this.mobileFailed.has(n))
    const name=landmark??[...this.desiredTiles].find(n=>!this.tileAssets.has(n)&&!this.mobileFailed.has(n))
    if(!name)return
    const request=new AbortController();this.mobileRequest=request;this.mobileLoadingName=name
    this.mobilePending=this.loadStreetDetail(name,false,request.signal).then(asset=>{
      const wanted=landmark?this.desiredLandmarks.has(name):this.desiredTiles.has(name)
      if(!asset){if(!request.signal.aborted&&wanted)this.mobileFailed.add(name);return}
      if(this.disposed||this.webglLost||request.signal.aborted||!wanted||this.enteringInside){this.releaseAsset(asset);return}
      if(landmark){this.weather?.registerObject(asset.object);this.mobileLandmarks.set(name,asset);this.assets.set(name,asset.object)}
      else this.tileAssets.set(name,asset)
      this.scene.add(asset.object);this.updateShellVisibility();this.reportResourceStats();this.dirty=true
    }).finally(()=>{
      this.mobilePending=undefined;this.mobileRequest=undefined;this.mobileLoadingName=undefined
      this.pumpMobileDetails()
    })
  }
  private refreshMobileDetails(p:{x:number,z:number}){
    const previous=new Set([...this.desiredLandmarks,...this.desiredTiles]),plan=mobileDetailPlan(p,previous,this.mode,this.flight.altitude,!!this.vasariView,this.guideTarget)
    this.desiredLandmarks=new Set(plan.landmarks);this.desiredTiles=new Set(plan.tiles)
    for(const name of this.mobileFailed)if(!this.desiredLandmarks.has(name)&&!this.desiredTiles.has(name))this.mobileFailed.delete(name)
    if(this.mobileLoadingName&&!this.desiredLandmarks.has(this.mobileLoadingName)&&!this.desiredTiles.has(this.mobileLoadingName))this.mobileRequest?.abort()
    for(const [name,asset] of this.mobileLandmarks)if(!this.desiredLandmarks.has(name)){this.releaseAsset(asset);this.mobileLandmarks.delete(name);this.assets.delete(name);this.dirty=true}
    for(const [name,asset] of this.tileAssets)if(!this.desiredTiles.has(name)){this.releaseAsset(asset);this.tileAssets.delete(name);this.dirty=true}
    this.updateShellVisibility();this.reportResourceStats();this.pumpMobileDetails()
  }
  private updateMobileShellFacades(){
    const facade=this.mobileShellFacades
    if(!facade)return
    const canvas=this.renderer.domElement,p=this.exteriorTileAnchor()
    canvas.dataset.mobileFacadeBufferBytes=String(MOBILE_FACADE_BUFFER_BYTES)
    if(!p||this.disposed||this.webglLost||this.enteringInside||this.mode==='map'||this.mode==='fly'&&this.flight.altitude>85||this.insideScene&&!this.vasariView){
      facade.hide();canvas.dataset.mobileFacadeInstances='0';canvas.dataset.mobileFacadeBuildings='0';return
    }
    const visible=new Set([...this.shellMeshes].filter(([name,mesh])=>mesh.visible&&(name==='pilot'||name.startsWith('florence-tile-'))).map(([name])=>name))
    const stats=facade.update(p,visible);canvas.dataset.mobileFacadeInstances=String(stats.count);canvas.dataset.mobileFacadeBuildings=String(stats.buildings)
  }
  private updateShellVisibility(){
    for(const [name,mesh] of this.shellMeshes){
      if(name==='pilot')mesh.visible=!this.assets.get('florence-street-pilot.glb')?.visible
      else if(name==='duomo')mesh.visible=!this.assets.has('florence-duomo-exterior.glb')
      else if(name==='historic-landmarks')mesh.visible=!this.assets.has(landmarks.file)
      else if(name==='uffizi')mesh.visible=!this.assets.has(uffiziExterior.model)
      else if(name==='arno-facades')mesh.visible=!this.assets.has(arnoFacades.model)
      else if(name==='market')mesh.visible=!this.assets.has('florence-mercato-centrale.glb')
      else if(name==='pitti')mesh.visible=!this.assets.has(pitti.model)
      else if(name==='novella-basilica')mesh.visible=!this.assets.has(novellaBasilica.model)
      else if(name==='san-lorenzo')mesh.visible=!this.assets.has(sanLorenzo.model)
      else if(name==='station')mesh.visible=!this.assets.has('florence-smn-station.glb')
      else mesh.visible=!this.tileAssets.has(name)
      const lod=this.farDetailMeshes.get(name),p=this.exteriorTileAnchor();if(lod&&p){const tile=tiles.tiles.find(t=>t.file===name);let distance=name==='pilot'?Math.hypot(p.x,p.z):Infinity;if(tile){const [a,b,c,d]=tile.bounds;distance=Math.hypot(Math.max(a-p.x,0,p.x-c),Math.max(b+p.z,0,-p.z-d))}lod.visible=mesh.visible&&this.mode!=='map'&&distance<420}
    }
    if(this.mobileResources)this.updateMobileShellFacades()
  }
  private refreshTiles(force=false){
    if(this.disposed||this.webglLost||!this.body||(this.insideScene&&!this.vasariView)||this.mobileResources&&this.enteringInside)return
    const p=this.exteriorTileAnchor();if(!p)return
    const highFlight=this.mode==='fly'&&this.flight.altitude>85
    if(this.mobileResources&&highFlight!==this.mobileWasHighFlight){force=true;this.mobileWasHighFlight=highFlight}
    if(!force&&this.lastTilePose&&Math.hypot(p.x-this.lastTilePose.x,p.z-this.lastTilePose.z)<18)return
    this.lastTilePose={x:p.x,z:p.z}
    if(this.mobileResources){this.refreshMobileDetails(p);return}
    const pilot=this.assets.get('florence-street-pilot.glb'),shops=this.assets.get('florence-street-shops.glb')
    // The small pilot is permanently resident. No near/far threshold can flicker.
    if(pilot)pilot.visible=true
    if(shops)shops.visible=this.mode!=='map'
    const plaza=this.assets.get('duomo-plaza');if(plaza)plaza.visible=this.mode!=='map'
    const loadRadius=this.quality==='eco'?155:210,releaseRadius=this.quality==='eco'?270:340
    const candidates=tiles.tiles.map(t=>{
      const [x0,y0,x1,y1]=t.bounds,dx=Math.max(x0-p.x,0,p.x-x1),dy=Math.max(y0+p.z,0,-p.z-y1)
      return {file:t.file,d:Math.hypot(dx,dy)}
    }).sort((a,b)=>a.d-b.d)
    // Hysteresis: admitted cells stay resident well past the entry radius, so
    // walking across seams or briefly turning back doesn't unload/reload a facade.
    // Prefetch within the entry radius, never replace an already-visible cell just
    // because another cell becomes slightly nearer. Bound active GPU work.
    const retained=candidates.filter(t=>t.d<releaseRadius&&(this.desiredTiles.has(t.file)||this.tileAssets.has(t.file)))
    const entering=candidates.filter(t=>t.d<loadRadius&&!retained.some(r=>r.file===t.file))
    this.desiredTiles=new Set(this.mode==='map'?[]:[...retained,...entering].map(t=>t.file))
    for(const [name,asset] of this.tileAssets){
      if(!this.desiredTiles.has(name)){this.releaseAsset(asset);this.tileAssets.delete(name);this.dirty=true}
    }
    this.updateShellVisibility()
    for(const name of this.desiredTiles){
      if(this.tileAssets.has(name)||this.tilePending.has(name))continue
      this.tilePending.add(name)
      void this.loadStreetDetail(name,false).then(asset=>{
        this.tilePending.delete(name)
        if(!asset)return
        if(this.disposed||!this.desiredTiles.has(name)){this.releaseAsset(asset);return}
        this.tileAssets.set(name,asset);this.scene.add(asset.object);this.updateShellVisibility();this.dirty=true
      })
    }
  }
  setMode(mode:Mode){
    this.cancelAutoRoute();this.resetAction();const old=this.mode
    this.mode=mode;this.transitMap.visible=mode==='map';this.landscape?.mode(mode==='map')
    const hillVisual=this.scene.getObjectByName('Measured southern hills and OSM southern district');if(hillVisual)this.weather?.registerObject(hillVisual)
    this.weather?.setMode(mode)
    if(this.hiddenMemorials)this.hiddenMemorials.visible=mode==='walk'
    this.outdoorCrowd?.setVisible(mode!=='map'&&!this.insideScene);this.indoorCrowd?.setVisible(mode==='walk');this.outdoorHistoricCharacters?.setConversation(null);this.outdoorHistoricCharacters?.setVisible(mode==='walk'&&!this.insideScene)
    this.updateGroundStyle();this.renderer.domElement.classList.toggle('map-mode',mode==='map')
    this.clearKeys();this.pointer=null;this.mapTouch.reset();this.renderer.domElement.classList.remove('dragging');this.dirty=true;this.last=0
    if(mode==='fly'&&old!=='fly'){const p=this.body.translation();this.flight.enter(p.x,p.z,this.yaw);this.reportFlight()}
    this.updateCamera();this.publishPose(true);this.refreshTiles(true)
  }
  private hiddenMemorials?:THREE.Group
  private heritageReading=false
  setHeritageReading(reading:boolean){this.heritageReading=reading;if(reading){this.cancelAutoRoute();this.clearKeys();this.mapTouch.reset()}}
  private guideArrows?:THREE.InstancedMesh
  private guideMarker?:HTMLDivElement
  private guideTarget:{x:number,z:number,name:string}|null=null
  setGuideRoute(points:Array<{x:number,z:number}>,target:{x:number,z:number,name:string}|null){
    this.guideTarget=target
    if(!this.guideMarker){
      this.guideMarker=document.createElement('div');this.guideMarker.className='world-guide-marker';this.guideMarker.hidden=true
      this.guideMarker.setAttribute('aria-hidden','true')
      this.guideMarker.innerHTML='<i></i><span></span><small></small>'
      this.host.appendChild(this.guideMarker)
    }
    if(!this.guideArrows){
      const shape=new THREE.Shape()
      // Solid arrow with generous shaft so it remains legible from eye level.
      shape.moveTo(0,-1.65);shape.lineTo(1.25,-.1);shape.lineTo(.46,-.1);shape.lineTo(.46,1.25);shape.lineTo(-.46,1.25);shape.lineTo(-.46,-.1);shape.lineTo(-1.25,-.1);shape.closePath()
      const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2)
      const m=new THREE.MeshBasicMaterial({color:'#10c8bf',side:THREE.DoubleSide,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,fog:false})
      this.guideArrows=new THREE.InstancedMesh(g,m,160);this.guideArrows.count=0;this.guideArrows.frustumCulled=false;this.guideArrows.renderOrder=8
      this.scene.add(this.guideArrows);this.disposables.push(g,m)
    }
    const mesh=this.guideArrows
    let n=0,carry=2.8
    const dummy=new THREE.Object3D()
    if(target)for(let i=1;i<points.length&&n<160;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
      if(len<.01)continue
      for(let d=carry;d<len&&n<160;d+=5.5){
        const x=a.x+dx*d/len,z=a.z+dz*d/len
        if(!(this.insideScene?this.interiorWalkable(x,z):isWalkable(x,z,.55)))continue
        dummy.position.set(x,this.insideScene?.10:plazaHeight(x,z)+.22,z);dummy.rotation.y=Math.atan2(dx,dz);dummy.scale.set(this.insideScene?.43:.75,1,this.insideScene?.43:.75);dummy.updateMatrix();mesh.setMatrixAt(n++,dummy.matrix)
      }
      carry=((carry-len)%5.5+5.5)%5.5
    }
    const scene=this.insideScene??this.scene;if(mesh.parent!==scene)scene.add(mesh)
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.visible=!!target&&this.mode==='walk'
    if(!target)this.guideMarker.hidden=true
    this.dirty=true
  }
  faceGuideRoute(points:Array<{x:number,z:number}>){
    if(this.mode!=='walk'||!this.body)return
    const p=this.insideScene?this.insidePos:this.body.translation(),next=points.find(q=>Math.hypot(q.x-p.x,q.z-p.z)>4)
    if(!next)return
    this.yaw=Math.atan2(p.x-next.x,p.z-next.z);this.pitch=-.13
    this.updateCamera();this.publishPose(true);this.dirty=true
  }
  private syncGuideMarker(){
    const marker=this.guideMarker,target=this.guideTarget
    if(!marker)return
    if(!target||this.mode!=='walk'){marker.hidden=true;return}
    marker.hidden=false
    this.walkCamera.updateMatrixWorld(true)
    const v=new THREE.Vector3(target.x,this.insideScene?2.3:plazaHeight(target.x,target.z)+4.2,target.z),local=v.clone().applyMatrix4(this.walkCamera.matrixWorldInverse),projected=v.clone().project(this.walkCamera)
    const behind=local.z>=0,w=this.host.clientWidth,h=this.host.clientHeight
    const loX=w<650?.40:.28,hiX=w<650?.60:.69,loY=.19,hiY=.78
    let x=(projected.x+1)/2,y=(1-projected.y)/2
    if(behind){x=local.x>=0?hiX:loX;y=.5}
    const off=behind||x<loX||x>hiX||y<loY||y>hiY
    x=THREE.MathUtils.clamp(x,loX,hiX);y=THREE.MathUtils.clamp(y,loY,hiY)
    marker.style.left=(x*100)+'%';marker.style.top=(y*100)+'%'
    marker.classList.toggle('offscreen',off)
    const angle=off?Math.atan2(behind?0:-local.y,local.x)*180/Math.PI+90:180
    marker.style.setProperty('--direction',angle+'deg')
    const p=this.insideScene?this.insidePos:this.body.translation(),d=Math.round(Math.hypot(target.x-p.x,target.z-p.z))
    marker.querySelector('span')!.textContent=target.name
    marker.querySelector('small')!.textContent=(behind?'轉身 · ':off?'方向 · ':'目標 · ')+d+' m'
  }

  private jumpHeight=0
  private jumpVelocity=0
  private sitting=false
  private seatedSeat:SeatChoice|null=null
  private outdoorSeats:SeatSpec[]|null=null
  private seatHeight=0
  private avatarAction:'walk'|'sit'|'jump'='walk'
  private changeAvatarAction(action:'walk'|'sit'|'jump'){
    this.avatarAction=action;this.avatar.setAction(action,this.seatHeight);this.onActionChange?.(action)
  }
  private resetAction(){
    this.jumpHeight=0;this.jumpVelocity=0;this.sitting=false;this.seatedSeat=null;this.seatHeight=0;this.changeAvatarAction('walk')
  }
  requestJump(){
    if(this.mode!=='walk'||this.enteringInside||this.sitting||this.jumpHeight>.001||this.jumpVelocity>0)return false
    this.cancelAutoRoute();this.seatHeight=0;this.jumpVelocity=4.35;this.jumpHeight=.001
    this.changeAvatarAction('jump');this.publishPose(true);return true
  }
  private availableSeat():SeatChoice|null{
    if(this.mode!=='walk'||!this.body||this.enteringInside||this.sitting||this.avatarAction!=='walk'||this.jumpHeight>.001)return null
    const inside=this.insidePlace
    const seats=inside?indoorSeating(inside.id):this.landscape?(this.outdoorSeats??=outdoorSeating(this.landscape.seats)):[]
    const p=this.insideScene?this.insidePos:this.body.translation()
    const people=(inside?this.indoorCrowd:this.outdoorCrowd)?.people??[]
    return nearestUsableSeat(p,seats,(x,z)=>inside?this.interiorWalkable(x,z):isWalkable(x,z),people)
  }
  private standUp(){
    if(!this.sitting)return
    this.resetAction();this.updateCamera();this.publishPose(true);this.dirty=true
  }
  toggleSit(){
    if(this.mode!=='walk'||this.enteringInside||this.jumpHeight>.001||!this.body)return false
    if(this.sitting){this.standUp();return false}
    const choice=this.availableSeat()
    if(!choice)return false
    this.cancelAutoRoute();this.clearKeys()
    const {seat,stand}=choice
    // The collision capsule remains on the validated approach point, not
    // inside the furniture. The rendered body/camera align to the actual seat.
    if(this.insideScene)this.insidePos={...stand}
    else{
      const y=plazaHeight(stand.x,stand.z)+1.01
      this.body.setTranslation({x:stand.x,y,z:stand.z},true)
      this.body.setNextKinematicTranslation({x:stand.x,y,z:stand.z});this.world.step()
    }
    this.seatedSeat=choice;this.sitting=true;this.seatHeight=seat.height;this.yaw=seat.yaw;this.pitch=0
    this.avatar.snap(seat.x,seat.z)
    this.changeAvatarAction('sit');this.updateCamera();this.publishPose(true);this.dirty=true;return true
  }
  private updateJump(){
    if(this.jumpHeight<=0&&this.jumpVelocity<=0)return
    this.jumpVelocity-=9.81*DT;this.jumpHeight+=this.jumpVelocity*DT
    const landed=this.jumpHeight<=0
    if(landed){this.jumpHeight=0;this.jumpVelocity=0;this.changeAvatarAction('walk')}
    this.updateCamera();if(landed)this.publishPose(true);this.dirty=true
  }
  setMoveSpeed(speed:MoveSpeed){this.moveSpeed=speed}
  canWalkAt(x:number,z:number){return isWalkable(x,z)}
  setClickWalk(enabled:boolean,onNotice?:(message:string)=>void,network?:(start:ClickPoint,target:ClickPoint)=>ClickPoint[]){
    this.clickWalkEnabled=enabled;this.clickWalkNotice=onNotice;this.clickWalkNetwork=network
    if(!enabled&&this.clickWalking)this.cancelAutoRoute()
  }
  private clickPassable(x:number,z:number){
    if(this.insideScene)return this.interiorWalkable(x,z)
    if(!isWalkable(x,z,.80))return false
    // Additional physics query catches mapped tree trunks and solid furniture
    // not already in the footprint/barrier grid. Exclude only the player.
    const y=groundHeight(x,z)
    if(z>335&&(y>.10||x>600||z>700)){
      // Same maximum slope as the walking controller; avoid trying to
      // navigate an inaccessible steep terrain triangle or terrace drop.
      for(const [dx,dz] of [[.42,0],[-.42,0],[0,.42],[0,-.42]])if(Math.abs(groundHeight(x+dx,z+dz)-y)>.80)return false
    }
    this.clickWalkBall??=new RAPIER.Ball(.35)
    if(this.world.intersectionWithShape({x,y:y+.8,z},{x:0,y:0,z:0,w:1},this.clickWalkBall,undefined,undefined,this.collider))return false
    return true
  }
  private clickWalkAt(clientX:number,clientY:number){
    if(!this.clickWalkEnabled||this.mode!=='walk'||this.enteringInside||this.historicalDialogueActive()||!this.body)return
    if(this.towerClimb){this.clickWalkNotice?.('塔樓階梯請使用方向鍵步行。');return}
    if(this.jumpHeight>.001){this.clickWalkNotice?.('落地後再點選地面。');return}
    if(this.clickWalking)this.cancelAutoRoute()
    const fail=()=>this.clickWalkNotice?.('此處無法安全步行，請點選可通行的地面。')
    const rect=this.renderer.domElement.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    const ndc=new THREE.Vector2((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2)
    if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)return
    const scene=this.insideScene??this.scene
    this.walkCamera.updateMatrixWorld(true);scene.updateMatrixWorld(true)
    this.clickWalkRay.setFromCamera(ndc,this.walkCamera)
    this.clickWalkRay.near=this.walkCamera.near;this.clickWalkRay.far=250
    if(this.clickWalkRay.ray.direction.y>-.015){fail();return}
    const meshes:THREE.Mesh[]=[]
    scene.traverseVisible(o=>{
      if(!(o instanceof THREE.Mesh)||o===this.clickWalkMarker||o===this.guideArrows)return
      // Own avatar, particles and weather overlays are not selection blockers.
      for(let a:THREE.Object3D|null=o;a;a=a.parent)if(a===this.avatar)return
      const materials=Array.isArray(o.material)?o.material:[o.material]
      if(materials.every(m=>!m.visible||m.transparent&&!m.depthWrite))return
      meshes.push(o)
    })
    // Only the closest visible surface may be used; never click through
    // a wall, window, tree, roof or stair into the ground beneath it.
    const hit=this.clickWalkRay.intersectObjects(meshes,false)[0]
    if(!hit||!hit.face){fail();return}
    const p=hit.point,normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize()
    if(!this.insideScene){
      // A collision-only parapet or tree trunk can block line of sight even
      // if its mesh is absent at this LOD distance. Check the physical ray too.
      const ray=this.clickWalkRay.ray
      const blocked=this.world.castRayAndGetNormal(new RAPIER.Ray(ray.origin,ray.direction),Math.max(0,hit.distance-.12),true,undefined,undefined,this.collider)
      if(blocked&&blocked.timeOfImpact>.05){
        const q=ray.at(blocked.timeOfImpact,new THREE.Vector3())
        if(blocked.normal.y<.45||q.y>groundHeight(q.x,q.z)+.42){fail();return}
      }
    }
    const y=this.insideScene?0:groundHeight(p.x,p.z)
    if(normal.y<.45||Math.abs(p.y-y)>.42||!this.clickPassable(p.x,p.z)){fail();return}
    const from=this.insideScene?this.insidePos:this.body.translation(),start={x:from.x,z:from.z},target={x:p.x,z:p.z}
    if(Math.hypot(target.x-start.x,target.z-start.z)<.45)return
    const canWalk=(x:number,z:number)=>this.clickPassable(x,z)
    const path=this.insidePlace?indoorRoute(this.insidePlace,start,target):clickWalkRoute(start,target,canWalk,this.clickWalkNetwork?()=>this.clickWalkNetwork!(start,target):undefined)
    if(!path.length||!validateClickWalk(start,path.filter(q=>Math.hypot(q.x-start.x,q.z-start.z)>.1),canWalk)){fail();return}
    const started=this.setAutoRoute(path,reason=>{
      this.clickWalking=false
      if(this.clickWalkMarker)this.clickWalkMarker.visible=false
      this.dirty=true
      if(reason==='blocked')this.clickWalkNotice?.('路線受阻，請重新點選地面。')
    })
    if(!started){fail();return}
    this.clickWalkNotice?.('')
    this.clickWalking=true
    if(!this.clickWalkMarker){
      const g=new THREE.RingGeometry(.33,.47,40),m=new THREE.MeshBasicMaterial({color:'#43d6c3',side:THREE.DoubleSide,transparent:true,opacity:.95,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
      this.clickWalkMarker=new THREE.Mesh(g,m);this.clickWalkMarker.name='click-walk-destination';this.disposables.push(g,m)
    }
    const marker=this.clickWalkMarker;scene.add(marker);marker.position.copy(p).addScaledVector(normal,.035)
    marker.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);marker.visible=true;this.dirty=true
  }
  setAutoRoute(waypoints:Array<{x:number,z:number}>,onEnd:(reason:AutoRouteEnd)=>void):boolean{
    if(this.disposed||!this.body||this.mode!=='walk'||this.enteringInside||this.historicalDialogueActive()||!waypoints.length)return false
    const points:Array<{x:number,z:number}>=[]
    for(const p of waypoints){
      if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return false
      const target=this.insideScene?(this.interiorWalkable(p.x,p.z)?p:null):isWalkable(p.x,p.z)?p:nearestWalkable(p.x,p.z)
      if(!target||Math.hypot(target.x-p.x,target.z-p.z)>2.05)return false
      const last=points[points.length-1]
      if(!last||Math.hypot(last.x-target.x,last.z-target.z)>.12)points.push({x:target.x,z:target.z})
    }
    if(!points.length)return false
    this.resetAction();this.cancelAutoRoute();this.clearKeys()
    this.autoRoute={points,index:0,lastDistance:Infinity,blockedTime:0,onEnd}
    return true
  }
  cancelAutoRoute(){this.finishAutoRoute('stopped')}
  private finishAutoRoute(reason:AutoRouteEnd){
    const route=this.autoRoute;this.autoRoute=null
    if(route&&!this.disposed)route.onEnd(reason)
  }
  private autoStep(speed:number):{x:number,y:number,z:number}|null{
    const route=this.autoRoute
    if(!route)return null
    const p=this.insideScene?this.insidePos:this.body.translation()
    let target=route.points[route.index],dx=target.x-p.x,dz=target.z-p.z,distance=Math.hypot(dx,dz)
    while(distance<.35){
      route.index++;route.lastDistance=Infinity;route.blockedTime=0
      if(route.index>=route.points.length){this.finishAutoRoute('arrived');return null}
      target=route.points[route.index];dx=target.x-p.x;dz=target.z-p.z;distance=Math.hypot(dx,dz)
    }
    // Stop instead of pushing against walls if an obstructed path fails to make progress.
    if(distance>=route.lastDistance-.006)route.blockedTime+=DT
    else route.blockedTime=Math.max(0,route.blockedTime-DT*2)
    route.lastDistance=distance
    if(route.blockedTime>1.8){this.finishAutoRoute('blocked');return null}
    const targetYaw=Math.atan2(-dx,-dz),turn=Math.atan2(Math.sin(targetYaw-this.yaw),Math.cos(targetYaw-this.yaw))
    this.yaw+=THREE.MathUtils.clamp(turn,-3.2*DT,3.2*DT)
    return routeMovementStep(dx,dz,speed,DT)
  }
  togglePerspective(){
    if(this.disposed||this.mode!=='walk'||!this.body)return this.thirdPerson
    this.thirdPerson=!this.thirdPerson
    const p=this.seatedSeat?.seat??(this.insideScene?this.insidePos:this.body.translation());this.avatar.snap(p.x,p.z)
    this.walkCamera.zoom=1;this.walkCamera.updateProjectionMatrix()
    this.updateCamera();this.dirty=true;this.onPerspectiveChange?.(this.thirdPerson)
    return this.thirdPerson
  }
  teleport(x:number,z:number,view?:{yaw:number,pitch:number,zoom?:number}){
    if(this.disposed||!this.body||this.insideScene||!Number.isFinite(x)||!Number.isFinite(z))return null
    const dest=nearestWalkable(x,z)
    if(!dest)return null
    this.cancelAutoRoute();this.resetAction();this.clearKeys();this.body.setTranslation({x:dest.x,y:plazaHeight(dest.x,dest.z)+1.01,z:dest.z},true)
    this.body.setNextKinematicTranslation({x:dest.x,y:plazaHeight(dest.x,dest.z)+1.01,z:dest.z})
    this.world.step();if(view){this.yaw=view.yaw;this.pitch=view.pitch;this.touchOrbitScale=1;this.walkCamera.zoom=view.zoom??1;this.walkCamera.updateProjectionMatrix()}this.updateCamera();this.publishPose(true);this.dirty=true
    return dest
  }
  setQuality(quality:Quality){this.quality=quality;this.resize();this.refreshTiles(true)}
  setDirection(d:Direction,pressed:boolean){if(pressed&&!this.cameraInputAllowed())return;if(pressed){if(this.sitting)this.standUp();this.cancelAutoRoute();this.keys.add(d)}else this.keys.delete(d)}
  reset(){this.cancelAutoRoute();this.resetAction();this.touchOrbitScale=1;if(this.insideScene){const place=this.insidePlace??DUOMO;this.towerClimb=place.tower?new TowerClimb(place.tower):null;this.insidePos={x:place.spawn[0],z:place.spawn[1]};this.yaw=place.yaw;this.pitch=.08;this.walkCamera.zoom=1;this.walkCamera.updateProjectionMatrix();this.updateCamera();this.publishPose(true);return}if(this.body){this.body.setTranslation({x:city.spawn[0],y:1.01,z:city.spawn[1]},true);this.body.setNextKinematicTranslation({x:city.spawn[0],y:1.01,z:city.spawn[1]});this.world.step()}this.yaw=0;this.pitch=0;this.walkCamera.zoom=1;this.walkCamera.updateProjectionMatrix();this.updateCamera();this.publishPose(true);this.dirty=true}
  mapZoom(factor:number){this.zoom=THREE.MathUtils.clamp(this.zoom*factor,.6,8);this.resize()}
  private pinchMap(previous:ScreenPoint,next:ScreenPoint,factor:number){
    const rect=this.renderer.domElement.getBoundingClientRect();if(!rect.width||!rect.height)return
    const ndc=(p:ScreenPoint)=>new THREE.Vector2((p.x-rect.left)/rect.width*2-1,1-(p.y-rect.top)/rect.height*2)
    this.mapCamera.updateMatrixWorld(true);this.mapRaycaster.setFromCamera(ndc(previous),this.mapCamera)
    const before=this.mapRaycaster.ray.intersectPlane(this.groundPlane,new THREE.Vector3())
    if(!before)return
    const ray=this.mapRaycaster.ray;if(Math.abs(ray.direction.y)>.01)for(let i=0;i<3;i++)ray.at((groundHeight(before.x,before.z)-ray.origin.y)/ray.direction.y,before)
    const old=this.zoom;this.zoom=THREE.MathUtils.clamp(old*factor,.6,8)
    // Orthographic fit scales linearly. Avoid resizing the WebGL framebuffer
    // with every finger move; change the projection only.
    const ratio=old/this.zoom,camera=this.mapCamera
    camera.left*=ratio;camera.right*=ratio;camera.top*=ratio;camera.bottom*=ratio;camera.updateProjectionMatrix()
    this.mapRaycaster.setFromCamera(ndc(next),camera)
    const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-before.y),after=this.mapRaycaster.ray.intersectPlane(plane,new THREE.Vector3())
    if(after){const bx=(city.bounds[2]-city.bounds[0])*.7,bz=(city.bounds[3]-city.bounds[1])*.7;camera.position.x=THREE.MathUtils.clamp(camera.position.x+before.x-after.x,MAP_BASE_X-bx,MAP_BASE_X+bx);camera.position.z=THREE.MathUtils.clamp(camera.position.z+before.z-after.z,MAP_BASE_Z-bz,MAP_BASE_Z+bz)}
    camera.updateMatrixWorld(true);this.dirty=true
  }
  projectMapPoint(x:number,z:number,y=0){
    this.mapCamera.updateMatrixWorld(true)
    const p=new THREE.Vector3(x,y||groundHeight(x,z),z).project(this.mapCamera)
    return {x:(p.x+1)/2,y:(1-p.y)/2,visible:Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1}
  }
  resetMap(){this.mapCamera.position.set(MAP_BASE_X,1850,MAP_BASE_Z);this.mapCamera.lookAt(mapCenterX,0,mapCenterZ);this.zoom=1;this.resize()}
  private panMap(dx:number,dy:number){
    const el=this.renderer.domElement,unit=(this.mapCamera.top-this.mapCamera.bottom)/Math.max(1,el.clientHeight)
    const right=new THREE.Vector3(1,0,0).applyQuaternion(this.mapCamera.quaternion);right.y=0;right.normalize()
    const up=new THREE.Vector3(0,1,0).applyQuaternion(this.mapCamera.quaternion);up.y=0;up.normalize()
    const delta=right.multiplyScalar(-dx*unit).add(up.multiplyScalar(dy*unit))
    this.mapCamera.position.add(delta)
    const bx=(city.bounds[2]-city.bounds[0])*.7,bz=(city.bounds[3]-city.bounds[1])*.7
    this.mapCamera.position.x=THREE.MathUtils.clamp(this.mapCamera.position.x,MAP_BASE_X-bx,MAP_BASE_X+bx)
    this.mapCamera.position.z=THREE.MathUtils.clamp(this.mapCamera.position.z,MAP_BASE_Z-bz,MAP_BASE_Z+bz)
    this.dirty=true
  }
  private resize() {
    if(this.disposed)return
    const w=this.host.clientWidth,h=this.host.clientHeight
    if(!w||!h)return
    this.renderer.setPixelRatio(renderRatio(w,h,window.devicePixelRatio,this.quality,this.mobileResources))
    this.renderer.setSize(w,h,false)
    this.walkCamera.aspect=w/h;this.walkCamera.updateProjectionMatrix();this.flight.resize(w,h)
    if(this.mode==='walk'&&this.body)this.updateCamera()
    // Fit the actual tilted/rotated city rectangle rather than its unprojected
    // width and height. Reserve a small gutter for the desktop panels so
    // the enlarged playable extent is framed, not clipped by the history card.
    const width=city.bounds[2]-city.bounds[0]+120,height=city.bounds[3]-city.bounds[1]+120,aspect=w/h
    const right=new THREE.Vector3(1,0,0).applyQuaternion(this.mapCamera.quaternion)
    const up=new THREE.Vector3(0,1,0).applyQuaternion(this.mapCamera.quaternion)
    const spanX=width*Math.abs(right.x)+height*Math.abs(right.z)+140*Math.abs(right.y)
    const spanY=width*Math.abs(up.x)+height*Math.abs(up.z)+140*Math.abs(up.y)
    const sideGutter=w>=1120?Math.min(580,w*.45):w>=760?Math.min(175,w*.20):0
    const availableW=Math.max(w*.56,w-sideGutter),availableH=Math.max(h*.75,h-108)
    const half=Math.max(spanY*h/(2*availableH),spanX*w/(2*aspect*availableW))*1.04/this.zoom
    const shift=w>=1120?half*aspect*2*(55/w):0
    this.mapCamera.left=-half*aspect+shift;this.mapCamera.right=half*aspect+shift;this.mapCamera.top=half;this.mapCamera.bottom=-half
    this.mapCamera.updateProjectionMatrix();this.dirty=true
  }
  private clearKeys=()=>{this.flightKeys.clear();this.keys.clear();this.shiftKeys.clear();this.lookKeys.clear();this.spacePan=false;this.renderer.domElement.classList.remove('space-pan')}
  private keydown=(e:KeyboardEvent)=>{
    if(!this.cameraInputAllowed())return
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement||e.metaKey||e.altKey)return
    if(this.mode==='fly'){if(FLIGHT_KEYS.has(e.code)){e.preventDefault();this.flightKeys.add(e.code)}return}
    if(e.ctrlKey)return
    if(this.mode==='walk'&&e.code==='Space'){e.preventDefault();if(!e.repeat)this.requestJump();return}
    if(this.mode==='walk'&&e.code==='KeyC'){e.preventDefault();if(!e.repeat)this.toggleSit();return}
    if(this.mode==='walk'&&e.code==='KeyV'){e.preventDefault();if(!e.repeat)this.togglePerspective();return}
    if(this.mode==='walk'&&['KeyQ','KeyE','KeyR','KeyF'].includes(e.code)){e.preventDefault();this.cancelAutoRoute();this.lookKeys.add(e.code);return}
    if(e.code==='Space'&&this.mode==='map'){e.preventDefault();this.spacePan=true;if(this.pointer!==null)this.mapDragged=true;this.renderer.domElement.classList.add('space-pan');return}
    if(this.mode==='walk'&&e.code.startsWith('Shift')){this.shiftKeys.add(e.code);return}
    const d=KEY_MAP[e.code];if(!d)return
    e.preventDefault()
    if(this.mode==='walk'){if(this.sitting)this.standUp();this.cancelAutoRoute();this.keys.add(d)}
    else this.panMap(d==='left'?26:d==='right'?-26:0,d==='forward'?26:d==='back'?-26:0)
  }
  private keyup=(e:KeyboardEvent)=>{this.flightKeys.delete(e.code);const d=KEY_MAP[e.code];if(d)this.keys.delete(d);this.shiftKeys.delete(e.code);this.lookKeys.delete(e.code);if(e.code==='Space'){this.spacePan=false;this.renderer.domElement.classList.remove('space-pan')}}
  private cameraInputAllowed(){
    return this.active&&!this.disposed&&!this.webglLost&&!!this.body&&!this.enteringInside&&!this.historicalDialogueActive()&&!this.heritageReading&&!document.querySelector('dialog[open]')
  }
  private changeWalkLens(factor:number){
    const next=zoomWalkLens(this.walkCamera.zoom,factor)
    if(next===this.walkCamera.zoom)return
    this.walkCamera.zoom=next;this.walkCamera.updateProjectionMatrix();this.updateCamera();this.dirty=true
  }
  private pinchCamera(previous:ScreenPoint,next:ScreenPoint,factor:number){
    if(!this.cameraInputAllowed())return
    if(this.mode==='map'){this.pinchMap(previous,next,factor);return}
    if(this.mode==='fly'){this.applyFlightAltitude(pinchFlightWheelDelta(factor));return}
    // Never cancel automatic guidance or change the player's position when
    // pinching. Only a deliberate new one-finger look/steering gesture does.
    if(this.thirdPerson&&!(this.towerClimb&&this.towerClimb.rest===null)){
      this.touchOrbitScale=zoomWalkOrbit(this.touchOrbitScale,factor);this.updateCamera();this.dirty=true
    }else this.changeWalkLens(factor)
  }
  private dragCamera(dx:number,dy:number){
    if(!this.cameraInputAllowed())return
    if(this.mode==='map'){this.panMap(dx,dy);return}
    if(this.mode==='fly'){if(this.flight.look(dx,dy)){this.reportFlight();this.dirty=true}return}
    if(dx||dy)this.cancelAutoRoute()
    this.yaw-=dx*.003;this.pitch=THREE.MathUtils.clamp(this.pitch-dy*.003,-1.35,1.35);this.updateCamera();this.publishPose();this.dirty=true
  }
  private pointerDown=(e:PointerEvent)=>{
    if(!this.cameraInputAllowed())return
    if(this.pointer!==null||e.button!==0)return
    this.pointer=e.pointerId;this.pointerStarted=performance.now();this.downX=this.lastX=e.clientX;this.downY=this.lastY=e.clientY
    this.mapDragged=this.spacePan
    this.renderer.domElement.setPointerCapture(e.pointerId)
    this.renderer.domElement.classList.add('dragging')
  }
  private pointerMove=(e:PointerEvent)=>{
    if(e.pointerId!==this.pointer||!this.cameraInputAllowed())return
    if(!this.mapDragged){
      if(Math.hypot(e.clientX-this.downX,e.clientY-this.downY)<6)return
      this.mapDragged=true
    }
    const dx=e.clientX-this.lastX,dy=e.clientY-this.lastY;this.lastX=e.clientX;this.lastY=e.clientY
    this.dragCamera(dx,dy)
  }
  private pointerUp=(e:PointerEvent)=>{
    if(e.pointerId!==this.pointer)return
    this.pointer=null;this.renderer.domElement.classList.remove('dragging')
    if(!this.cameraInputAllowed())return
    if(this.mode==='map'&&e.type==='pointerup'&&!this.mapDragged&&!this.spacePan&&Math.hypot(e.clientX-this.downX,e.clientY-this.downY)<6){
      this.selectMapPoint(e.clientX,e.clientY)
    }else if(this.mode==='walk'&&!this.sitting&&e.type==='pointerup'&&!this.mapDragged&&performance.now()-this.pointerStarted<600&&Math.hypot(e.clientX-this.downX,e.clientY-this.downY)<6){
      this.clickWalkAt(e.clientX,e.clientY)
    }
  }
  private selectMapPoint(clientX:number,clientY:number){
    if(!this.world||!this.body)return
    const rect=this.renderer.domElement.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    const ndc=new THREE.Vector2((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2)
    this.mapCamera.updateMatrixWorld(true)
    this.mapRaycaster.setFromCamera(ndc,this.mapCamera)
    const hit=this.buildingMesh?this.mapRaycaster.intersectObject(this.buildingMesh,false)[0]:undefined
    const point=hit?.point??this.mapRaycaster.ray.intersectPlane(this.groundPlane,new THREE.Vector3())
    if(!point)return
    if(!hit&&Math.abs(this.mapRaycaster.ray.direction.y)>.01){const ray=this.mapRaycaster.ray;for(let i=0;i<4;i++){const y=groundHeight(point.x,point.z),t=(y-ray.origin.y)/ray.direction.y;ray.at(t,point)}}
    const [minX,minY,maxX,maxY]=city.bounds
    if(point.x<minX||point.x>maxX||-point.z<minY||-point.z>maxY)return
    this.onMapSelect(point.x,point.z)
  }
  private wheel=(e:WheelEvent)=>{
    if(!this.cameraInputAllowed())return
    if(e.deltaY===0)return
    e.preventDefault()
    if(this.mode==='map'){this.mapZoom(e.deltaY<0?1.1:1/1.1);return}
    if(this.mode==='fly'){const unit=e.deltaMode===1?16:e.deltaMode===2?this.host.clientHeight:1;this.applyFlightAltitude(e.deltaY*unit);return}
    // Zoom the lens, not the player, so observing buildings cannot bypass collisions.
    const unit=e.deltaMode===1?16:e.deltaMode===2?this.host.clientHeight:1
    const delta=THREE.MathUtils.clamp(e.deltaY*unit,-240,240)
    this.changeWalkLens(Math.exp(-delta*.002))
  }
  private onVisibility=()=>{this.active=!document.hidden&&!this.webglLost;this.clearKeys();this.mapTouch.reset();this.last=0;this.accumulator=0;this.dirty=true}
  private contextLost=(e:Event)=>{
    e.preventDefault();this.webglLost=true;this.active=false;this.clearKeys();this.mapTouch.reset();this.cancelAutoRoute()
    if(this.mobileResources)this.releaseMobileExterior()
    this.renderer.domElement.dataset.contextLost='true'
    this.onError(this.mobileResources?'3D 圖形資源已中斷。手機已採用精簡資源模式，請重新載入再試一次。':'3D 圖形資源已中斷，請重新載入再試一次。')
  }
  /** Fit the full near-plane rectangle in free space, not merely its midpoint.
   * The local query is skipped in open streets. Keep the original near/far
   * planes there, and never touch the map or flying camera projections. */
  private setWalkCameraNear(base:number){
    const camera=this.walkCamera,pos=camera.position
    let distance=Infinity
    if(this.mode==='walk'){
      const radius=base*nearCornerFactor(camera.fov,camera.aspect,camera.zoom)+.15
      if(this.insideScene){
        // Tower steps already use a dedicated .08 m near plane; decks and
        // normal rooms retain their real floor perimeter and furniture bounds.
        if(this.insidePlace&&!this.towerClimb){
          distance=distanceToEdges(pos.x,-pos.z,this.insidePlace.floor)
          for(const o of this.insidePlace.obstacles??[])distance=Math.min(distance,Math.hypot(pos.x-o.x,pos.z-o.z)-o.radius)
        }
      }else if(this.world&&!isWalkable(pos.x,pos.z,Math.min(1.0,Math.max(.72,radius)))){
        const hit=this.world.projectPoint(pos,false,undefined,undefined,this.collider)
        if(hit)distance=Math.hypot(pos.x-hit.point.x,pos.y-hit.point.y,pos.z-hit.point.z)
      }
    }
    const near=walkCameraNear(base,distance,camera.fov,camera.aspect,camera.zoom)
    if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  }
  private updateCamera(){
    if(!this.body)return
    const seated=this.seatedSeat?.seat,p=seated??(this.insideScene?this.insidePos:this.body.translation())
    const x=p.x-(seated?Math.sin(seated.yaw)*seated.forwardOffset:0),z=p.z-(seated?Math.cos(seated.yaw)*seated.forwardOffset:0)
    const scene=this.insideScene??this.scene
    if(this.avatar.parent!==scene)scene.add(this.avatar)
    const groundY=this.insideScene?(this.towerClimb?.y??0):plazaHeight(x,z)
    const highView=!this.insideScene&&groundY>20
    const farView=highView?3200:900
    if(this.walkCamera.far!==farView){this.walkCamera.far=farView;this.walkCamera.updateProjectionMatrix()}
    this.weather?.setHighView(highView)
    this.avatar.position.set(x,groundY+this.jumpHeight,z);this.avatar.rotation.y=seated?.yaw??this.yaw
    if(seated)this.avatar.setLook(this.yaw-seated.yaw,this.pitch)
    const updateNear=(near:number)=>{
      this.setWalkCameraNear(near)
      const d=this.renderer.domElement.dataset,c=this.walkCamera
      d.walkZoom=String(c.zoom);d.walkOrbitRequested=String(DEFAULT_ORBIT_DISTANCE*this.touchOrbitScale)
      d.walkCameraDistance=String(this.avatar.visible?Math.hypot(c.position.x-x,c.position.z-z):0)
      d.walkYaw=String(this.yaw);d.walkPitch=String(this.pitch)
    }
    const conversationTarget=this.activeHistoricCharacters()?.getConversationFocus()??null
    const firstPerson=()=>{
      this.avatar.visible=false
      this.walkCamera.position.set(x,groundY+this.jumpHeight+(this.sitting?this.seatHeight+.86:1.71),z)
      if(conversationTarget){const aim=dialogueFrameTarget(this.walkCamera.position,conversationTarget,this.walkCamera.fov,this.walkCamera.zoom);this.walkCamera.lookAt(aim.x,aim.y,aim.z)}
      else this.walkCamera.rotation.set(this.pitch,this.yaw,0,'YXZ')
      updateNear(this.towerClimb ? .08 : conversationTarget?.08:this.sitting?.20:.35)
    }
    if(!this.thirdPerson||this.mode!=='walk'||(this.towerClimb&&this.towerClimb.rest===null)){firstPerson();return}
    if(conversationTarget){
      // At intimate range the NPC's face must not be covered by the avatar.
      // Temporarily use the eye camera without changing the V preference.
      if(Math.hypot(conversationTarget.x-x,conversationTarget.z-z)<1.3){firstPerson();return}
      // Frame the selected person's face from an over-the-shoulder angle.
      // Validate both the camera approach and the actual line of sight; a
      // narrow passage falls back to the usual safe first-person view.
      const from=this.seatedSeat?.stand??{x,z}
      const clear=(cx:number,cz:number)=>this.insideScene?this.interiorWalkable(cx,cz):isWalkable(cx,cz,.40)
      for(const p of dialogueShoulders({x,y:groundY,z},this.yaw,this.sitting)){
        if(!clear(p.x,p.z))continue
        let valid=true,emerged=false
        const steps=Math.max(1,Math.ceil(Math.hypot(p.x-from.x,p.z-from.z)/.18))
        for(let i=0;i<=steps;i++){
          const t=i/steps,open=clear(THREE.MathUtils.lerp(from.x,p.x,t),THREE.MathUtils.lerp(from.z,p.z,t))
          if(open)emerged=true;else if(emerged){valid=false;break}
        }
        if(!valid)continue
        const camera=new THREE.Vector3(p.x,this.insideScene?p.y:Math.max(p.y,plazaHeight(p.x,p.z)+1.45),p.z)
        const aim=conversationTarget.clone().sub(camera),length=aim.length()
        if(length<.30)continue
        aim.normalize()
        // Exclude the entire projected silhouette, not just its center.
        if(!dialogueShoulderClear({x,y:groundY,z},camera,conversationTarget,this.sitting?this.seatHeight:null))continue
        if(this.insideAsset){
          const ray=new THREE.Raycaster(camera,aim,.08,Math.max(.08,length-.16))
          if(ray.intersectObject(this.insideAsset.object,true).length)continue
        }else if(this.world&&this.world.castRay(new RAPIER.Ray(camera,aim),Math.max(.08,length-.16),true,undefined,undefined,this.collider))continue
        this.avatar.visible=true;this.walkCamera.position.copy(camera);const framed=dialogueFrameTarget(camera,conversationTarget,this.walkCamera.fov,this.walkCamera.zoom);this.walkCamera.lookAt(framed.x,framed.y,framed.z);updateNear(.10);return
      }
      firstPerson();return
    }
    // Orbit around the body; shorten the camera boom before a wall, column or pew.
    this.cameraAnchor.set(x,groundY+this.jumpHeight+(this.sitting?this.seatHeight+(seated?.id.startsWith('duomo-')?.72:.62):1.12),z)
    this.cameraOrbit.set(THREE.MathUtils.clamp(this.pitch-.22,-1.20,1.12),this.yaw,0,'YXZ')
    this.cameraBoom.set(0,0,1).applyEuler(this.cameraOrbit)
    const maximum=DEFAULT_ORBIT_DISTANCE*this.touchOrbitScale
    let distance=maximum
    const valid=(cx:number,cz:number)=>this.insideScene?this.interiorWalkable(cx,cz):isWalkable(cx,cz)
    if(this.seatedSeat){
      // The body is fixed to the chair, but yaw/pitch are independent view
      // controls. Find the closest viable orbit angle rather than pinning
      // the camera behind the standing approach. A camera may pass above
      // chair/table proxies, but cannot end in or cross a wall.
      const stand=this.seatedSeat.stand,seat=this.seatedSeat.seat,place=this.insidePlace
      const angles=[0,.24,-.24,.48,-.48,.76,-.76,1.03,-1.03,1.3,-1.3,1.65,-1.65,2.15,-2.15,Math.PI].map(d=>this.yaw+d)
      for(const angle of angles)for(const radius of [2.65,2.1,3.15,1.65,3.75,4.3].map(r=>THREE.MathUtils.clamp(r*this.touchOrbitScale,1.25,6.55))){
        const cx=x+Math.sin(angle)*radius,cz=z+Math.cos(angle)*radius
        if(!valid(cx,cz))continue
        // Walkability can be false at the seat itself. Once clear of its
        // furniture, never allow the orbit ray to enter another obstacle.
        let emerged=false,blocked=false
        for(let d=.20;d<=radius;d+=.20){
          const vx=x+Math.sin(angle)*d,vz=z+Math.cos(angle)*d
          if(place&&!inRing(vx,-vz,place.floor)){blocked=true;break}
          const clear=valid(vx,vz)
          if(clear)emerged=true
          else if(emerged&&!this.insideScene){blocked=true;break}
        }
        if(blocked)continue
        const base=this.insideScene?0:plazaHeight(cx,cz)
        const cap=seat.id.startsWith('cafe-')?2.15:2.85
        const orbitHeight=seat.id.startsWith('duomo-')?2.24:1.84
        const cy=Math.max(base+1.3,groundY+THREE.MathUtils.clamp(orbitHeight-Math.sin(this.pitch)*.85,1.25,cap))
        // Actual indoor model ray starts above the chair back and excludes
        // the player. Shorten the orbit if nearby masonry would obscure it.
        if(this.insideAsset){
          const anchor=new THREE.Vector3(x,groundY+this.seatHeight+.92,z),candidate=new THREE.Vector3(cx,cy,cz)
          const dir=candidate.clone().sub(anchor),length=dir.length()
          const ray=new THREE.Raycaster(anchor,dir.normalize(),.03,Math.max(.05,length-.25))
          if(ray.intersectObject(this.insideAsset.object,true).length)continue
        }
        this.avatar.visible=true;this.walkCamera.position.set(cx,cy,cz)
        this.walkCamera.lookAt(this.cameraAnchor);updateNear(.16);return
      }
      // Narrow alcove: the validated approach remains a safe fallback.
      this.avatar.visible=true;this.walkCamera.position.set(stand.x,groundY+1.72,stand.z)
      this.walkCamera.lookAt(this.cameraAnchor);updateNear(.12);return
    }
    for(let d=Math.min(.22,maximum);;d=Math.min(maximum,d+.22)){
      if(!valid(x+this.cameraBoom.x*d,z+this.cameraBoom.z*d)){distance=Math.max(0,d-.30);break}
      if(d>=maximum)break
    }
    if(!this.insideScene&&this.world){
      // Sweep a camera-sized volume, not an infinitely thin center ray.
      // This prevents lateral wall corners from reaching the space the lens uses.
      this.cameraCollisionBall??=new RAPIER.Ball(.28)
      const hit=this.world.castShape(this.cameraAnchor,{x:0,y:0,z:0,w:1},this.cameraBoom,this.cameraCollisionBall,.03,distance,false,undefined,undefined,this.collider)
      if(hit)distance=Math.min(distance,Math.max(0,hit.time_of_impact-.04))
    }
    // Tight alley/doorway: use eye height temporarily, restoring the avatar as soon as clear.
    if(distance<1.18){firstPerson();return}
    this.avatar.visible=true
    this.walkCamera.position.copy(this.cameraAnchor).addScaledVector(this.cameraBoom,distance)
    this.walkCamera.position.y=Math.max(.28,this.walkCamera.position.y)
    this.walkCamera.rotation.copy(this.cameraOrbit);updateNear(.16)
  }
  private publishPose(force=false){
    if(!this.body)return
    const now=performance.now();if(!force&&now-this.poseTimer<100)return
    const p=this.seatedSeat?.seat??(this.insideScene?this.insidePos:this.body.translation()),nearSeat=this.availableSeat()?.seat.label
    const pose:PlayerPose={x:p.x,z:p.z,yaw:this.yaw,...(this.towerClimb?{tower:this.towerClimb.progress}:{}),...(nearSeat?{nearSeat}:{}),...(this.seatedSeat?{walkOrigin:this.seatedSeat.stand}:{})}
    if(!force&&this.lastPose&&Math.abs(pose.x-this.lastPose.x)+Math.abs(pose.z-this.lastPose.z)<.04&&Math.abs(pose.yaw-this.lastPose.yaw)<.015&&pose.tower?.step===this.lastPose.tower?.step&&pose.nearSeat===this.lastPose.nearSeat)return
    this.poseTimer=now;this.lastPose=pose;this.onPose(pose);this.refreshTiles(force)
  }
  private move(){
    this.updateJump()
    if(!this.cameraInputAllowed()){this.clearKeys();return}
    const turn=(this.lookKeys.has('KeyQ')?1:0)-(this.lookKeys.has('KeyE')?1:0)
    const tilt=(this.lookKeys.has('KeyR')?1:0)-(this.lookKeys.has('KeyF')?1:0)
    if(turn||tilt){
      this.yaw+=turn*1.85*DT
      this.pitch=THREE.MathUtils.clamp(this.pitch+tilt*1.35*DT,-1.35,1.35)
      this.updateCamera();this.publishPose();this.dirty=true
    }
    const z=(this.keys.has('forward')?1:0)-(this.keys.has('back')?1:0)
    const x=(this.keys.has('right')?1:0)-(this.keys.has('left')?1:0)
    // Both guided routes and free/manual walking honor the live speed
    // selection, including a change mid-route. Keep the tower's safety cap.
    const speed=manualSpeed(this.moveSpeed,this.shiftKeys.size>0,!!this.towerClimb)
    const autoDesired=this.autoStep(speed)
    if(!x&&!z&&!autoDesired)return
    const desired=autoDesired??movementStep(x,z,this.yaw,speed,DT)
    if(this.insideScene){
      if(this.towerClimb){this.towerClimb.move(desired.x,desired.z);this.insidePos={x:this.towerClimb.x,z:this.towerClimb.z};this.updateCamera();this.publishPose();this.dirty=true;return}
      const p=this.insidePos
      moveInsideSwept(p,desired.x,desired.z,(x,z)=>this.interiorWalkable(x,z))
      this.updateCamera();this.publishPose();this.dirty=true;return
    }
    const p=this.body.translation()
    const hillside=p.z>335&&(groundHeight(p.x,p.z)>.10||p.x>600||p.z>700)
    const dy=hillside?groundHeight(p.x+desired.x,p.z+desired.z)-groundHeight(p.x,p.z):0
    if(hillside&&Math.abs(dy)>Math.hypot(desired.x,desired.z)*1.8+.025)return
    this.character.computeColliderMovement(this.collider,{...desired,y:dy})
    const delta=this.character.computedMovement()
    let nx=p.x+delta.x,nz=p.z+delta.z
    // Scenic hill meshes may extend outside the play bounds; no walking off the model.
    nx=THREE.MathUtils.clamp(nx,city.bounds[0]+1,city.bounds[2]-1)
    nz=THREE.MathUtils.clamp(nz,-city.bounds[3]+1,-city.bounds[1]-1)
    // New/raised footprints and terrace barriers participate in the same walk test.
    // A platform warning edge uses the same conservative clearance as click-
    // walking and map teleports, not only the smaller physical capsule radius.
    if(stationRailRestricted(nx,nz,clearance)){
      if(isWalkable(nx,p.z,clearance))nz=p.z
      else if(isWalkable(p.x,nz,clearance))nx=p.x
      else{nx=p.x;nz=p.z}
    }
    if((hillside||nx>600||nz>700)&&!isWalkable(nx,nz,.35)){
      if(isWalkable(nx,p.z,.35))nz=p.z;else if(isWalkable(p.x,nz,.35))nx=p.x;else{nx=p.x;nz=p.z}
    }
    if(!isDryLand(nx,nz)){
      if(isDryLand(nx,p.z))nz=p.z
      else if(isDryLand(p.x,nz))nx=p.x
      else{nx=p.x;nz=p.z}
    }
    this.body.setNextKinematicTranslation({x:nx,y:plazaHeight(nx,nz)+1.01,z:nz})
    this.world.step();this.updateCamera();this.publishPose();this.dirty=true
  }
  private tick=(now:number)=>{
    if(this.disposed)return
    this.frame=requestAnimationFrame(this.tick)
    if(!this.active||!this.world)return
    const interval=this.quality==='eco'?1000/30:1000/60
    if(this.mode==='map'){
      if(this.guideMarker)this.guideMarker.hidden=true;if(this.guideArrows)this.guideArrows.visible=false;
      if(this.dirty){this.renderer.render(this.scene,this.mapCamera);this.dirty=false}
      return
    }
    if(!this.last){this.last=now;return}
    const elapsed=now-this.last
    if(elapsed<interval-1)return
    this.last=now;
    if(this.mode==='fly'){
      if(this.guideMarker)this.guideMarker.hidden=true
      if(this.guideArrows)this.guideArrows.visible=false
      if(this.flightKeys.size&&!this.cameraInputAllowed())this.flightKeys.clear()
      if(this.flight.step(Math.min(elapsed/1000,.05),this.flightKeys))this.refreshTiles()
      if(now-this.lastFlightReport>200){this.lastFlightReport=now;this.reportFlight()}
      this.landscape?.tick(Math.min(elapsed/1000,.05),Math.min(elapsed/1000,.5));this.weather?.tick(Math.min(elapsed/1000,.05),this.flight.camera,this.quality,'fly');this.outdoorCrowd?.update(Math.min(elapsed/1000,.05),this.flight.camera,undefined,this.quality==='eco',true);this.renderer.render(this.scene,this.flight.camera)
      if(now-this.timer>500){this.onFps(Math.round(1000/Math.max(elapsed,1)));this.renderer.domElement.dataset.observedFps=String(Math.round(1000/Math.max(elapsed,1)));this.reportResourceStats();this.timer=now}
      return
    }
    this.accumulator+=Math.min(elapsed/1000,.05)
    let steps=0
    while(this.accumulator>=DT&&steps<3){this.move();this.accumulator-=DT;steps++}
    if(this.thirdPerson&&this.avatarAction==='walk'){const position=this.insideScene?this.insidePos:this.body.translation();this.avatar.animate(position.x,position.z,Math.min(elapsed/1000,.05))}
    if(!this.insideScene){this.landscape?.tick(Math.min(elapsed/1000,.05),Math.min(elapsed/1000,.5));this.weather?.tick(Math.min(elapsed/1000,.05),this.walkCamera,this.quality,'walk')}
    if(this.guideArrows)this.guideArrows.visible=!!this.guideTarget
    this.activeHistoricCharacters()?.update(Math.min(elapsed/1000,.05),this.avatar.position,this.walkCamera)
    const activeCrowd=this.insideScene?this.indoorCrowd:this.outdoorCrowd;activeCrowd?.update(Math.min(elapsed/1000,.05),this.walkCamera,this.avatar.position,this.quality==='eco')
    this.syncGuideMarker();
    if(this.vasariView&&this.insideScene){
      const dt=Math.min(elapsed/1000,.05)
      this.vasariView.render(this.renderer,this.scene,this.insideScene,this.walkCamera,this.insidePos,this.quality,camera=>{
        this.landscape?.tick(dt);this.weather?.tick(dt,camera,this.quality,'walk')
      })
    }else this.renderer.render(this.insideScene??this.scene,this.walkCamera)
    if(now-this.timer>500){this.onFps(Math.round(1000/Math.max(elapsed,1)));this.renderer.domElement.dataset.observedFps=String(Math.round(1000/Math.max(elapsed,1)));this.reportResourceStats();this.timer=now}
  }
  dispose(){
    setFestiveTreeActivity(new Set());this.vasariView?.dispose();this.autoRoute=null;this.mapTouch.dispose();this.disposed=true;this.mobileRequest?.abort();cancelAnimationFrame(this.frame);this.resizeObserver.disconnect()
    window.removeEventListener('keydown',this.keydown);window.removeEventListener('keyup',this.keyup);window.removeEventListener('blur',this.clearKeys);document.removeEventListener('visibilitychange',this.onVisibility)
    const c=this.renderer.domElement;c.removeEventListener('pointerdown',this.pointerDown);c.removeEventListener('pointermove',this.pointerMove);c.removeEventListener('pointerup',this.pointerUp);c.removeEventListener('pointercancel',this.pointerUp);c.removeEventListener('wheel',this.wheel);c.removeEventListener('webglcontextlost',this.contextLost)
    if(this.mobileResources)this.releaseMobileExterior()
    else{for(const asset of this.tileAssets.values())this.releaseAsset(asset);this.tileAssets.clear();this.desiredTiles.clear()}
    if(this.insideAsset){this.releaseAsset(this.insideAsset);this.insideAsset=null;this.insideScene=null}
    this.historicCharacters?.dispose();this.outdoorHistoricCharacters?.dispose();this.indoorCrowd?.dispose();this.outdoorCrowd?.dispose();this.avatar.dispose();this.weather?.dispose();this.landscape?.dispose();this.disposables.forEach(d=>d.dispose())
    this.mobileShellFacades?.dispose();this.world?.free();this.renderer.dispose();if(this.mobileResources&&!this.webglLost)this.renderer.forceContextLoss();this.guideMarker?.remove();c.remove()
  }
}







