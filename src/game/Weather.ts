import * as THREE from 'three'
import city from '../content/florence.json'
import {pointInWater} from './Landscape'
import {planRiverLampSites,type RiverLampSite,type BankParapet} from './RiverLampSites'
import {FestiveDecor} from './FestiveDecor'

import {DEFAULT_WEATHER,type WeatherState,type WeatherKind} from './WeatherState'
export {DEFAULT_WEATHER,WEATHER_OPTIONS,weatherClock,type WeatherState,type WeatherKind} from './WeatherState'
type ExteriorMode='map'|'walk'|'fly'
type LitMaterial=THREE.MeshLambertMaterial|THREE.MeshStandardMaterial
type HueStop={h:number;top:string;horizon:string;sun:string;hemi:string;ground:string;ambient:string;sunPower:number;hemiPower:number;ambientPower:number}
// Deliberately approximate seasons: east at dawn, west at sunset, Florence latitude ~44°.
const STOPS:HueStop[]=[
  {h:0,top:'#07152c',horizon:'#263c59',sun:'#adc8ff',hemi:'#7598d0',ground:'#514638',ambient:'#98b4da',sunPower:.18,hemiPower:.48,ambientPower:.34},
  {h:5,top:'#101d3a',horizon:'#8a778c',sun:'#ffc5a1',hemi:'#a1aacb',ground:'#655342',ambient:'#c2bdcf',sunPower:.3,hemiPower:.65,ambientPower:.35},
  {h:6.5,top:'#6c9bc7',horizon:'#ffb989',sun:'#ffbb83',hemi:'#deefff',ground:'#d6b594',ambient:'#fff3df',sunPower:1.55,hemiPower:1.45,ambientPower:.55},
  {h:10,top:'#86b7e4',horizon:'#e7eff1',sun:'#fff3da',hemi:'#f7fbff',ground:'#d7cfc1',ambient:'#ffffff',sunPower:2.1,hemiPower:2.25,ambientPower:.8},
  {h:14,top:'#87b7e3',horizon:'#cddfe9',sun:'#fff1d9',hemi:'#f7fbff',ground:'#d7cfc1',ambient:'#ffffff',sunPower:2.1,hemiPower:2.25,ambientPower:.8},
  {h:17.5,top:'#87a9d5',horizon:'#f9cd9b',sun:'#ffd19d',hemi:'#e3edf5',ground:'#d1ad8e',ambient:'#fff3e5',sunPower:1.85,hemiPower:1.65,ambientPower:.65},
  {h:18.8,top:'#455b99',horizon:'#ffab79',sun:'#ff986c',hemi:'#b2c2ea',ground:'#b99585',ambient:'#e7c9c4',sunPower:1.3,hemiPower:1.22,ambientPower:.52},
  {h:20,top:'#132844',horizon:'#766989',sun:'#e8b9be',hemi:'#8ca8d2',ground:'#635548',ambient:'#afb7d7',sunPower:.24,hemiPower:.64,ambientPower:.36},
  {h:24,top:'#07152c',horizon:'#263c59',sun:'#adc8ff',hemi:'#7598d0',ground:'#514638',ambient:'#98b4da',sunPower:.18,hemiPower:.48,ambientPower:.34},
]
const tint=(a:string,b:string,t:number)=>new THREE.Color(a).lerp(new THREE.Color(b),t)
const light=(a:number,b:number,t:number)=>THREE.MathUtils.lerp(a,b,t)
function sample(hour:number,kind:WeatherKind){
  const h=((hour%24)+24)%24
  const index=Math.max(1,STOPS.findIndex(s=>s.h>h)),a=STOPS[index-1],b=STOPS[index]
  const t=THREE.MathUtils.smoothstep(h,a.h,b.h)
  const cloud=kind==='clear'?0:kind==='cloudy'?.72:kind==='rain'?.94:kind==='fog'?.87:.92
  const dark=1-THREE.MathUtils.smoothstep(h,5,7)* (1-THREE.MathUtils.smoothstep(h,18,21))
  const top=tint(a.top,b.top,t).lerp(new THREE.Color('#788998').multiplyScalar(1-dark*.76),cloud*.85)
  const horizon=tint(a.horizon,b.horizon,t).lerp(new THREE.Color(kind==='fog'?'#c3c9c8':'#b6c0c7').multiplyScalar(1-dark*.68),cloud*.86)
  const sun=tint(a.sun,b.sun,t),hemi=tint(a.hemi,b.hemi,t).lerp(new THREE.Color('#d7e1eb'),cloud*.32),ground=tint(a.ground,b.ground,t)
  // Solar noon approximately 12:30; lower angle emphasizes evening river reflections.
  const angle=(h-6)/13*Math.PI
  const direction=new THREE.Vector3(Math.cos(angle),Math.max(.035,Math.sin(angle)*.94),.38).normalize()
  return {top,horizon,sun,hemi,ground,ambient:tint(a.ambient,b.ambient,t),direction,
    sunshine:light(a.sunPower,b.sunPower,t)*(1-cloud*.82),
    hemiPower:light(a.hemiPower,b.hemiPower,t)*(1-cloud*.22),
    ambientPower:light(a.ambientPower,b.ambientPower,t),
    cloud,dark,wet:kind==='rain'?1:kind==='snow'?.38:0,
  }
}

const skyVertex=`
  varying vec3 vSky;
  void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`
const skyFragment=`
  uniform vec3 skyTop,skyHorizon,sunDirection,sunColor;
  uniform float cloudiness,night;
  varying vec3 vSky;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
  void main(){
    vec3 d=normalize(vSky);float y=max(0.,d.y);
    vec3 col=mix(skyHorizon,skyTop,pow(y,.46));
    float sd=max(0.,dot(d,sunDirection));
    float glow=pow(sd,11.)*.32+pow(sd,65.)*.18;
    col+=sunColor*glow*(1.-cloudiness)* (1.-night);
    float disc=smoothstep(.99928,.99965,sd)*(1.-cloudiness)*(1.-night);
    col=mix(col,sunColor*1.5,disc);
    vec2 plane=d.xz/(max(.22,d.y)+.22);
    float clouds=noise(plane*4.3)+.47*noise(plane*10.7+17.);
    float cover=smoothstep(.63,1.14,clouds)*cloudiness*smoothstep(.035,.22,d.y);
    col=mix(col,mix(skyHorizon,vec3(.76,.79,.83)*(1.-night*.8),.4),cover*.7);
    vec2 star=vec2(atan(d.z,d.x)*230.,d.y*500.);
    float s=hash(floor(star));float grain=1.-smoothstep(.015,.10,length(fract(star)-.5));
    col+=vec3(.65,.76,1.)*grain*step(.996,s)*night*(1.-cloudiness)*smoothstep(.05,.22,d.y);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
type LightSetup={hemi:THREE.HemisphereLight;ambient:THREE.AmbientLight;sun:THREE.DirectionalLight}
type LampSite=RiverLampSite
type DrainSite={x:number;y:number;z:number;phase:number}
const lit=(m:THREE.Material):m is LitMaterial=>m instanceof THREE.MeshLambertMaterial||m instanceof THREE.MeshStandardMaterial
const rgb=(hex:string)=>{const c=new THREE.Color(hex);return `vec3(${c.r.toFixed(6)},${c.g.toFixed(6)},${c.b.toFixed(6)})`}

/** Outdoor visual system. All effects share uniforms; no per-window lights and
 * no extra render passes. Map retains its original daylight and logical colors. */
export class CityWeather {
  private settings:WeatherState={...DEFAULT_WEATHER}
  private map=true
  private exteriorMode:ExteriorMode='map'
  private highView=false
  private lastHour=14
  private cache=sample(14,'clear')
  private readonly night={value:0}
  private readonly outdoor={value:0}
  private readonly wet={value:0}
  private readonly snowCover={value:0}
  private wetAccum=0
  private snowAccum=0
  private lastAccumulation=performance.now()
  private readonly drainGrid=new Map<string,DrainSite[]>()
  private readonly drainPositions=new Float32Array(120*6)
  private readonly drain:THREE.LineSegments<THREE.BufferGeometry,THREE.LineBasicMaterial>
  private drains:DrainSite[]=[]
  private drainAnchor=new THREE.Vector2(Infinity,Infinity)

  private readonly sunDirection={value:new THREE.Vector3()}
  private readonly sunlight={value:new THREE.Color()}
  private readonly horizon={value:new THREE.Color()}
  private readonly cloud={value:0}
  private readonly elapsed={value:0}
  private readonly fog=new THREE.Fog('#cddfe9',130,850)
  private readonly sky:THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>
  private readonly tracked=new WeakSet<THREE.Material>()
  private readonly group=new THREE.Group()
  private readonly festive=new FestiveDecor()
  setFestiveSuppressed(ids:ReadonlySet<string>){this.festive.setSuppressed(ids)}
  private readonly rainPositions=new Float32Array(1400*6)
  private readonly snowPositions=new Float32Array(560*3)
  private readonly rain:THREE.LineSegments<THREE.BufferGeometry,THREE.LineBasicMaterial>
  private readonly snow:THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>
  private readonly drops=new Float32Array(1400*3)
  private readonly flakes=new Float32Array(560*3)
  private readonly lanterns=new THREE.Group()
  private readonly lampMaterial=new THREE.MeshLambertMaterial({color:'#e9cf9e',emissive:'#ffc46d',emissiveIntensity:0})
  private readonly nearestLights=[new THREE.PointLight('#ffc280',0,18,2),new THREE.PointLight('#ffc280',0,18,2)]
  private sites:LampSite[]=[]
  private lastLampUpdate=0
  private indoor=new WeakMap<THREE.Scene,{color:THREE.Color;lights:{light:THREE.Light,intensity:number}[]}>()
  constructor(private scene:THREE.Scene,private renderer:THREE.WebGLRenderer,private lights:LightSetup,sites:readonly BankParapet[]){
    this.group.name='City weather and atmosphere'
    const skyMat=new THREE.ShaderMaterial({
      uniforms:{skyTop:{value:new THREE.Color()},skyHorizon:this.horizon,sunDirection:this.sunDirection,sunColor:this.sunlight,cloudiness:{value:0},night:this.night},
      vertexShader:skyVertex,fragmentShader:skyFragment,side:THREE.BackSide,depthWrite:false,
    })
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(1,40,24),skyMat);this.sky.frustumCulled=false;this.sky.renderOrder=-1000
    const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(this.rainPositions,3).setUsage(THREE.DynamicDrawUsage))
    this.rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:'#d4e5ee',opacity:.42,transparent:true,depthWrite:false,fog:false}))
    this.rain.frustumCulled=false;this.rain.renderOrder=8
    const drainGeo=new THREE.BufferGeometry();drainGeo.setAttribute('position',new THREE.BufferAttribute(this.drainPositions,3).setUsage(THREE.DynamicDrawUsage))
    this.drain=new THREE.LineSegments(drainGeo,new THREE.LineBasicMaterial({color:'#cbdfe7',opacity:.72,transparent:true,depthWrite:false,fog:false}))
    this.drain.frustumCulled=false;this.drain.renderOrder=7;this.drain.visible=false
    this.buildDrainGrid()

    const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(this.snowPositions,3).setUsage(THREE.DynamicDrawUsage))
    // Tiny original procedural radial texture, not a sourced photo.
    const data=new Uint8Array(16*16*4)
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){const i=(y*16+x)*4;data.set([255,255,255,Math.round(255*Math.max(0,1-Math.hypot(x-7.5,y-7.5)/7.6))],i)}
    const snowMap=new THREE.DataTexture(data,16,16);snowMap.needsUpdate=true
    this.snow=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:'#f2f7ff',size:.16,map:snowMap,transparent:true,opacity:.9,depthWrite:false,alphaTest:.05,fog:false}));this.snow.frustumCulled=false;this.snow.renderOrder=8
    for(const arr of [this.drops,this.flakes])for(let i=0;i<arr.length;i+=3){arr[i]=(Math.random()-.5)*30;arr[i+1]=(Math.random()-.5)*26;arr[i+2]=(Math.random()-.5)*30}
    this.sites=planRiverLampSites(sites)
    this.createLanterns();this.createReflections()
    this.nearestLights.forEach(l=>{l.visible=false;this.group.add(l)})
    this.group.add(this.sky,this.rain,this.snow,this.drain,this.lanterns,this.festive.group);this.scene.add(this.group)
    this.apply('map')
  }
  private createLanterns(){
    const n=this.sites.length;if(!n)return
    this.lanterns.name='Arno lamp posts — documented parapet mounts and dry-ground bases'
    const pole=new THREE.MeshLambertMaterial({color:'#424340'}),cap=new THREE.MeshLambertMaterial({color:'#393733'})
    const row=(geometry:THREE.BufferGeometry,material:THREE.Material,y:number)=>{
      const mesh=new THREE.InstancedMesh(geometry,material,n)
      this.sites.forEach((p,i)=>mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.baseY+y,p.z)));mesh.instanceMatrix.needsUpdate=true;this.lanterns.add(mesh)
    }
    // A flared cast-iron foot and anchor plate sit directly on the stone cap
    // (historic recorded stretches) or on the dry walkway surface.
    // All rows, the night light and glow share the same support elevation.
    row(new THREE.CylinderGeometry(.14,.18,.06,12),pole,.03)
    row(new THREE.CylinderGeometry(.09,.15,.23,10),pole,.145)
    row(new THREE.CylinderGeometry(.046,.075,2.35,8),pole,1.16)
    row(new THREE.CylinderGeometry(.18,.12,.42,4),this.lampMaterial,2.54)
    row(new THREE.CylinderGeometry(.045,.22,.20,4),cap,2.85)
    row(new THREE.CylinderGeometry(.19,.12,.08,4),pole,2.29)
  }
  private updateAccumulation(){
    const now=performance.now(),dt=Math.min(120,Math.max(0,(now-this.lastAccumulation)/1000));this.lastAccumulation=now
    const kind=this.settings.kind,h=this.settings.hour
    const warmth=THREE.MathUtils.smoothstep(h,6,10)*(1-THREE.MathUtils.smoothstep(h,17,21))
    if(kind==='rain')this.wetAccum=Math.min(1,this.wetAccum+dt*.055)
    else this.wetAccum=Math.max(0,this.wetAccum-dt*(.004+.023*warmth)*(kind==='clear'?1:.45))
    if(kind==='snow')this.snowAccum=Math.min(1,this.snowAccum+dt*.04)
    else {
      const previous=this.snowAccum
      const melt=(kind==='rain'?.035:kind==='clear'?.002+.028*warmth:.002+.012*warmth)
      this.snowAccum=Math.max(0,this.snowAccum-melt*dt)
      this.wetAccum=Math.min(1,this.wetAccum+(previous-this.snowAccum)*.65)
    }
    this.wet.value=this.map?0:this.wetAccum;this.snowCover.value=this.map?0:this.snowAccum
  }
  setState(state:WeatherState,mode:ExteriorMode){
    this.updateAccumulation()
    if(state.reset!==undefined&&state.reset!==this.settings.reset){this.wetAccum=0;this.snowAccum=0}
    if(state.kind!==this.settings.kind){
      if(state.kind==='rain')this.wetAccum=Math.max(this.wetAccum,.18)
      if(state.kind==='snow')this.snowAccum=Math.max(this.snowAccum,.06)
    }
    this.settings={...state,hour:((state.hour%24)+24)%24};this.apply(mode)
  }
  setMode(mode:ExteriorMode){this.updateAccumulation();this.apply(mode)}
  setHighView(high:boolean){
    if(this.highView===high)return
    this.highView=high
    if(this.exteriorMode==='walk')this.setFogRange('walk')
  }
  private setFogRange(mode:ExteriorMode){
    const range=this.settings.kind==='fog'?[8,105]:this.settings.kind==='rain'?[35,320]:this.settings.kind==='snow'?[55,430]:this.settings.kind==='cloudy'?[100,720]:mode==='fly'?[550,2900]:this.highView?[450,3000]:[130,850]
    this.fog.near=range[0];this.fog.far=range[1]
  }

  private apply(mode:ExteriorMode){
    this.exteriorMode=mode;this.map=mode==='map';const s=sample(this.settings.hour,this.settings.kind);this.cache=s;this.lastHour=this.settings.hour
    this.group.visible=!this.map
    this.outdoor.value=this.map?0:1
    this.night.value=this.map?0:s.dark
    this.wet.value=this.map?0:this.wetAccum;this.snowCover.value=this.map?0:this.snowAccum
    this.sunDirection.value.copy(s.direction);this.sunlight.value.copy(s.sun);this.horizon.value.copy(s.horizon)
    this.sky.material.uniforms.skyTop.value.copy(s.top);this.sky.material.uniforms.cloudiness.value=s.cloud;this.cloud.value=s.cloud
    const {hemi,ambient,sun}=this.lights
    if(this.map){
      hemi.color.set('#f7fbff');hemi.groundColor.set('#d7cfc1');hemi.intensity=2.25
      ambient.color.set('#ffffff');ambient.intensity=.8
      sun.color.set('#fff1d9');sun.intensity=2.1;sun.position.set(-450,800,500)
      this.scene.fog=null;this.renderer.setClearColor('#eadfc9')
    }else{
      hemi.color.copy(s.hemi);hemi.groundColor.copy(s.ground);hemi.intensity=s.hemiPower
      ambient.color.copy(s.ambient);ambient.intensity=s.ambientPower
      sun.color.copy(s.sun);sun.intensity=s.sunshine;sun.position.copy(s.direction).multiplyScalar(1000)
      this.fog.color.copy(s.horizon);this.setFogRange(mode);this.scene.fog=this.fog;this.renderer.setClearColor(s.horizon)
    }
    this.rain.visible=!this.map&&this.settings.kind==='rain';this.snow.visible=!this.map&&this.settings.kind==='snow'
    this.festive.setEnabled(!this.map&&this.settings.kind==='snow')
    this.lampMaterial.emissiveIntensity=this.night.value*1.7
    this.nearestLights.forEach(l=>{l.visible=!this.map&&s.dark>.25;l.intensity=0})
    this.lastLampUpdate=0
  }
  /** Indoor geometry retains its authored lighting. Only already windowed /
   * sky-exposed scenes get a mild daylight change; no precipitation is added. */
  applyInterior(scene:THREE.Scene,skyExposed:boolean){
    if(!skyExposed)return
    let entry=this.indoor.get(scene)
    if(!entry){
      entry={color:scene.background instanceof THREE.Color?scene.background.clone():new THREE.Color('#c6d9e5'),lights:[]}
      scene.traverse(o=>{if(o instanceof THREE.Light)entry!.lights.push({light:o,intensity:o.intensity})});this.indoor.set(scene,entry)
    }
    scene.background=this.cache.horizon.clone()
    for(const {light,intensity} of entry.lights)light.intensity=intensity*(1-.26*this.cache.dark-.12*this.cache.cloud)
  }
  /** Mark selected surface or window shaders just once. Keeps loaded tile
   * resources collectible; shader uniforms are shared, not material lists. */
  registerMaterial(m:THREE.Material,role?:'ground'|'water'|'farWindow'){
    if(this.tracked.has(m)||!lit(m))return
    const name=m.name
    const tag=role??m.userData.weatherSurface
    const glass=/^Glass bluegrey$|^Shop \| Window(?: glint)?$/.test(name)
    const vertexTarget=tag==='farWindow'?'#5c5548':name==='Batched facade colors'?'#506065':['Arno facade colors and original geometry','Landmark frontage geometry'].includes(name)?'#40515c':null
    // Every authored outdoor Lambert/Standard surface receives the same upward-face wet/snow mask; inside assets are never registered.
    this.tracked.add(m)
    const prior=m.onBeforeCompile.bind(m),oldKey=m.customProgramCacheKey.bind(m)
    const variant=tag??(glass?'glass':vertexTarget?'glassVertex':'outdoor')
    m.customProgramCacheKey=()=>oldKey()+'|weather-'+variant+'-'+vertexTarget+'-'+(name==='Landmark frontage geometry'?'retail':'')
    m.onBeforeCompile=(shader,renderer)=>{
      prior(shader,renderer)
      Object.assign(shader.uniforms,{weatherNight:this.night,weatherOutdoor:this.outdoor,weatherWet:this.wet,weatherSnow:this.snowCover,weatherCloud:this.cloud,weatherSun:this.sunDirection,weatherSunColor:this.sunlight,weatherHorizon:this.horizon,weatherTime:this.elapsed})
      shader.vertexShader='varying vec3 weatherPos;\n'+shader.vertexShader
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nweatherPos=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader=`uniform float weatherNight,weatherOutdoor,weatherWet,weatherSnow,weatherCloud,weatherTime;uniform vec3 weatherSun,weatherSunColor,weatherHorizon;varying vec3 weatherPos;
        float weatherHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float weatherNoise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(weatherHash(i),weatherHash(i+vec2(1.,0.)),u.x),mix(weatherHash(i+vec2(0.,1.)),weatherHash(i+vec2(1.,1.)),u.x),u.y);}
      `+shader.fragmentShader
      if(glass||vertexTarget){
        const mask=glass?'1.0':`(1.-smoothstep(.004,.014,length(vColor.rgb-${rgb(vertexTarget!)})))`+(name==='Landmark frontage geometry'?`+(1.-smoothstep(.004,.014,length(vColor.rgb-${rgb('#4b5050')})))`:'')
        const body=`if(weatherNight>.001){float weatherWindow=${mask};float windowVariation=.52+.48*smoothstep(-.4,.6,sin(weatherPos.x*.42+weatherPos.z*.38+weatherPos.y*.63));totalEmissiveRadiance+=vec3(1.,.55,.19)*weatherNight*weatherWindow*windowVariation*.84;}`
        shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(glass?body:'#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)\n'+body+'\n#endif'))
      }
      if(tag!=='water'){
        // World-up normal mask prevents vertical facade, painted windows, and
        // undersides acquiring snow. Sloping roof tiles collect less than flat paving.
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 weatherNormal=vec3(0.,1.,0.);float weatherPuddle=0.;float weatherSnowMask=0.;
          if(weatherWet>.001||weatherSnow>.001){
            weatherNormal=inverseTransformDirection(normal,viewMatrix);
            float weatherUp=smoothstep(.32,.88,weatherNormal.y);
            float weatherPatch=.76*weatherNoise(weatherPos.xz*.43)+.24*weatherNoise(weatherPos.xz*1.73+19.7);
            weatherPuddle=weatherUp*weatherWet*(.58+.42*smoothstep(.32,.72,weatherPatch));
            diffuseColor.rgb*=1.-weatherPuddle*.43;
            weatherSnowMask=weatherUp*smoothstep(.07,.87,weatherSnow+weatherPatch*.22);
            weatherSnowMask*=smoothstep(0.,.20,weatherSnow);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.88,.92),weatherSnowMask*.91);
          }
        `)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          if(weatherPuddle>.001){
            vec3 groundView=normalize(cameraPosition-weatherPos);
            float shallow=pow(1.-clamp(abs(dot(groundView,weatherNormal)),0.,1.),5.);
            float groundSpec=pow(max(0.,dot(normalize(reflect(-weatherSun,weatherNormal)),groundView)),13.);
            outgoingLight+=weatherPuddle*(1.-weatherSnowMask)*(weatherHorizon*shallow*.09+weatherSunColor*groundSpec*.16*(1.-weatherNight)*(1.-weatherCloud*.9));
          }
          #include <opaque_fragment>`)
      }
      if(tag==='water'){
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 wView=normalize(cameraPosition-weatherPos);
          float fresnel=pow(1.-clamp(abs(wView.y),0.,1.),3.);
          float wave=.87+.13*sin(weatherPos.x*.51+weatherPos.z*1.08+sin(weatherPos.z*.35+weatherTime*1.1)*.7+weatherTime);
          float sunStripe=pow(max(0.,dot(normalize(reflect(-weatherSun,vec3(0.,1.,0.))),wView)),17.);
          outgoingLight=mix(outgoingLight,weatherHorizon*.56, (.28+fresnel*.37)*weatherOutdoor);
          outgoingLight+=weatherSunColor*sunStripe*wave*(1.-weatherNight)*(.41-weatherWet*.17)*weatherOutdoor*(1.-weatherCloud*.91);
          #include <opaque_fragment>`)
      }
    }
    m.needsUpdate=true
  }
  registerObject(root:THREE.Object3D){
    root.traverse(o=>{if(o instanceof THREE.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])this.registerMaterial(m)}})
  }
  tick(dt:number,camera:THREE.Camera,quality:'eco'|'balanced',mode:ExteriorMode){
    if(this.map)return
    this.elapsed.value+=dt;this.updateAccumulation()
    const p=camera.position;this.sky.position.copy(p);this.sky.scale.setScalar(mode==='fly'?2000:700)
    const particles=(src:Float32Array,dst:Float32Array,isRain:boolean,count:number)=>{
      const extent=15,height=13;const speed=isRain?17:1.8,wind=isRain?2:.55
      for(let i=0;i<count;i++){
        const a=i*3;let x=src[a]+wind*dt,y=src[a+1]-speed*dt,z=src[a+2]
        if(y<-height){y=height-(Math.random()*1.2);x=(Math.random()-.5)*extent*2;z=(Math.random()-.5)*extent*2}
        if(x>extent)x-=extent*2
        src[a]=x;src[a+1]=y;src[a+2]=z
        const b=i*(isRain?6:3)
        dst[b]=x+p.x;dst[b+1]=y+p.y;dst[b+2]=z+p.z
        if(isRain){dst[b+3]=dst[b]-.055;dst[b+4]=dst[b+1]+.44;dst[b+5]=dst[b+2]+.012}
      }
    }
    if(this.rain.visible){const count=quality==='eco'?750:1400;particles(this.drops,this.rainPositions,true,count);this.rain.geometry.setDrawRange(0,count*2);this.rain.geometry.attributes.position.needsUpdate=true}
    if(this.snow.visible){const count=quality==='eco'?300:560;particles(this.flakes,this.snowPositions,false,count);this.snow.geometry.setDrawRange(0,count);this.snow.geometry.attributes.position.needsUpdate=true}
    this.updateDrains(p,quality)
    this.lastLampUpdate+=dt
    if(this.lastLampUpdate>.35||this.lastLampUpdate===dt){
      this.lastLampUpdate=.0001
      if(this.night.value>.25){
        const sites=this.sites.map(s=>({s,d:Math.hypot(s.x-p.x,s.z-p.z)})).sort((a,b)=>a.d-b.d)
        this.nearestLights.forEach((l,i)=>{const site=sites[i];if(site&&site.d<34){l.position.set(site.s.x,site.s.baseY+2.54,site.s.z);l.intensity=22*this.night.value}else l.intensity=0})
      }
    }
  }
  private buildDrainGrid(){
    // Samples from actual municipal/OSM exterior roof edges. These are
    // representative gutter runoff, not measured downspout locations.
    for(const b of city.buildings){
      if(b.height<3.0||b.height>50)continue
      for(const polygon of b.polygons){
        const ring=polygon[0]
        const signed=ring.reduce((sum,a,i)=>{const z=ring[(i+1)%ring.length];return sum+a[0]*z[1]-z[0]*a[1]},0)
        const side=signed>0?1:-1
        for(let i=0;i<ring.length;i++){
          const a=ring[i],z=ring[(i+1)%ring.length],dx=z[0]-a[0],dy=z[1]-a[1],length=Math.hypot(dx,dy)
          if(length<5)continue
          const n=Math.min(3,Math.max(1,Math.floor(length/12)))
          for(let j=0;j<n;j++){
            const u=(j+.65)/n
            const x=a[0]+dx*u+dy/length*side*.3,worldZ=-(a[1]+dy*u-dx/length*side*.3)
            const site={x,y:b.height-.10,z:worldZ,phase:((Math.sin(x*12.9898+worldZ*78.233)*43758.5453)%1+1)%1}
            const key=Math.floor(x/32)+':'+Math.floor(worldZ/32);const list=this.drainGrid.get(key)??[];list.push(site);this.drainGrid.set(key,list)
          }
        }
      }
    }
  }
  private updateDrains(p:THREE.Vector3,quality:'eco'|'balanced'){
    const dripping=this.settings.kind==='rain'||(this.settings.kind==='clear'&&this.snowAccum>.05&&this.wetAccum>.10&&this.settings.hour>=7&&this.settings.hour<=19)
    this.drain.visible=dripping
    if(!dripping)return
    if(Math.hypot(p.x-this.drainAnchor.x,p.z-this.drainAnchor.y)>6){
      this.drainAnchor.set(p.x,p.z)
      const candidates:DrainSite[]=[]
      const ix=Math.floor(p.x/32),iz=Math.floor(p.z/32)
      for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++)candidates.push(...(this.drainGrid.get(x+':'+z)??[]))
      this.drains=candidates.filter(s=>Math.hypot(s.x-p.x,s.z-p.z)<34).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,40)
    }
    const n=Math.min(this.drains.length,quality==='eco'?24:40),multiplicity=this.settings.kind==='rain'?3:1
    let count=0
    for(let i=0;i<n;i++){
      const s=this.drains[i],period=Math.max(.65,(s.y-.12)/11.5)
      for(let j=0;j<multiplicity;j++){
        const phase=(this.elapsed.value/period+s.phase+j/multiplicity)%1
        const y=s.y-phase*(s.y-.12),o=count++*6
        this.drainPositions[o]=s.x;this.drainPositions[o+1]=y;this.drainPositions[o+2]=s.z
        this.drainPositions[o+3]=s.x;this.drainPositions[o+4]=Math.min(s.y,y+.21);this.drainPositions[o+5]=s.z
      }
    }
    this.drain.geometry.setDrawRange(0,count*2);this.drain.geometry.attributes.position.needsUpdate=true
  }
  private createReflections(){
    const valid:{x:number;z:number;yaw:number}[]=[]
    for(const site of this.sites){
      if(site.yaw===undefined)continue
      let nx=Math.sin(site.yaw),nz=Math.cos(site.yaw)
      if(!pointInWater(site.x+nx*2,site.z+nz*2)){nx=-nx;nz=-nz}
      if(!pointInWater(site.x+nx*3,site.z+nz*3)||!pointInWater(site.x+nx*12,site.z+nz*12))continue
      valid.push({x:site.x+nx*7.5,z:site.z+nz*7.5,yaw:Math.atan2(nx,nz)})
    }
    if(!valid.length)return
    const geo=new THREE.PlaneGeometry(2.7,9);geo.rotateX(-Math.PI/2)
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{night:this.night,t:this.elapsed},
      vertexShader:`varying vec2 vRipple;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){vRipple=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`uniform float night,t;varying vec2 vRipple;
        #include <logdepthbuf_pars_fragment>
        void main(){
        #include <logdepthbuf_fragment>
        float streak=pow(max(0.,1.-2.*abs(vRipple.x-.5)),2.)*sin(vRipple.y*3.14159);
        float waves=smoothstep(.35,.9,sin(vRipple.y*123.+sin(vRipple.x*13.)*2.+t*2.)*.5+.5);
        gl_FragColor=vec4(1.,.62,.24,streak*waves*night*.23);
        #include <colorspace_fragment>
        }`})
    const mesh=new THREE.InstancedMesh(geo,mat,valid.length);mesh.renderOrder=4
    valid.forEach((v,i)=>{const m=new THREE.Matrix4().makeRotationY(v.yaw);m.setPosition(v.x,-4.765,v.z);mesh.setMatrixAt(i,m)})
    mesh.instanceMatrix.needsUpdate=true;this.group.add(mesh)
  }
  dispose(){
    this.group.removeFromParent()
    const materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>()
    this.group.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points||o instanceof THREE.LineSegments){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}})
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.snow.material.map?.dispose()
  }
}
