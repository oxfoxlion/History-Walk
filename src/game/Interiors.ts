import type {TowerSpec} from './TowerClimb'

import duomo from '../content/duomo-interior.json'
export type IndoorHighlight={id:string;name:string;x:number;z:number;radius:number;story:string;source:string;step?:number}
export type InteriorSpec={
  id:string;name:string;model:string;entrance:{x:number;z:number;radius:number};
  spawn:number[];exit:number[];yaw:number;floor:number[][];
  obstacles:{x:number;z:number;radius:number}[];
  highlights:IndoorHighlight[];
  sources:{title:string;url:string}[];accuracyNote:string;
  otherExit?:{x:number;z:number;worldX:number;worldZ:number;radius:number;name:string};
  // In-building portals are optional; separate floor scenes share a public entrance.
  portalOnly?:boolean;portalSpawn?:number[];portals?:{x:number;z:number;radius:number;name:string;targetId:string}[];
  /** Additional independent GLBs (e.g. licensed sculpture assets). */
  extraModels?:string[];
  entranceYaw?:number;
  centerline?:number[][];lengthM?:number;
  tower?:TowerSpec;
}
export const DUOMO:InteriorSpec={
  id:'duomo',name:'聖母百花大教堂',model:'florence-duomo-interior.glb',
  entrance:{x:15,z:-342.5,radius:4.2},spawn:duomo.spawn,exit:duomo.spawn,yaw:-Math.PI/2,
  floor:duomo.floor,obstacles:duomo.pillars.map(([x,y,radius])=>({x,z:-y,radius})),
  highlights:[
    {id:'duomo-clock',name:'烏切洛的二十四小時鐘',x:10,z:0,radius:5,story:'進門回頭看西牆上方。1443年，保羅・烏切洛設計了這座色彩鮮明的二十四小時時鐘。它按照義大利傳統的時刻計法，指針以逆時針方向移動，日落時刻對應一天的終了。鐘面四角的人像通常被解讀為先知或福音書作者。大教堂不只是一座禮拜空間，也長期以鐘聲與時間標記事市的日常節奏。',source:'https://duomo.firenze.it/en/discover/cathedral'},
    {id:'duomo-nave',name:'中殿、石柱與哥德式空間',x:50,z:0,radius:9,story:'1296年開始興建的新座堂取代了原有聖雷帕拉塔教堂。這座由阿諾爾福・迪・坎比奧規劃、後續幾代建築師接手的宏大工程，用寬闊高聳的柱列和拱頂，將城市的信仰與公共生活匯集於一處。走在中央長廊，留意兩側束柱、不同深度的拱券與彩色大理石地板。這種空間尺度不僅為儀式服務，也表明城市當年的財力及工藝。',source:'https://duomo.firenze.it/en/discover/cathedral'},
    {id:'duomo-dome',name:'布魯內萊斯基穹頂與最後的審判',x:102,z:0,radius:10,story:'1420年開始興建的八角穹頂，在沒有傳統大型木支架托住整個穹面之下完成。菲利波・布魯內萊斯基以雙層殼體、砌磚方式和施工機具面對跨度巨大的挑戰。1436年大教堂祝聖。十六世紀，喬爾喬・瓦薩里開始構思穹頂壁畫，費德里科・祖卡里等人後續完成《最後的審判》。抬頭看從下方逐層向上聚合的人物與色彩，這是工程、繪畫和宗教象徵交會的地方。',source:'https://duomo.firenze.it/en/discover/dome'},
  ],sources:[{title:'Opera del Duomo 官方教堂介紹',url:'https://duomo.firenze.it/en/discover/cathedral'}],
  accuracyNote:duomo.status
}
const imported=import.meta.glob<InteriorSpec>('../content/*-interior.json',{eager:true,import:'default'})
export const INTERIORS:InteriorSpec[]=[DUOMO,...Object.entries(imported).filter(([k,v])=>!k.endsWith('/duomo-interior.json')&&v&&typeof v.id==='string'&&Array.isArray(v.floor)&&v.model&&v.entrance).map(([,v])=>v)]
export const interiorById=(id:string)=>INTERIORS.find(p=>p.id===id)
export function indoorWalkable(place:InteriorSpec,x:number,z:number,margin=.40){
  if(!Number.isFinite(x)||!Number.isFinite(z))return false
  const y=-z,ring=place.floor;let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[i],[bx,by]=ring[j]
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside
    const dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy
    if(den>1e-8){const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/den));if((x-ax-t*dx)**2+(y-ay-t*dy)**2<margin*margin)return false}
  }
  if(!inside)return false
  for(const p of place.obstacles??[])if(Math.hypot(x-p.x,z-p.z)<p.radius+.30)return false
  // The original cathedral's pews are deliberately protected as a continuous bank.
  if(place.id==='duomo')for(let px=15;px<77;px+=4)for(const py of [-5.7,5.7])if(Math.abs(x-px)<.85&&Math.abs(y-py)<2.8)return false
  return true
}

