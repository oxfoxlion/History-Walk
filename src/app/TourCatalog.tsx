import {useEffect,useRef} from 'react'
import './tour.css'
export type Point={x:number,z:number}
export type Stop=Point&{id:string;name:string;italian:string;era:string;radius:number}
// All coordinates are in the existing municipal EPSG:3003-derived local metre
// system; each visit point lies on a walkable street/plaza/bridge. The coordinate
// of Duomo is the established west portal, and the bridge uses the mapped deck.
export const STOPS:Stop[]=[
  {id:'duomo',name:'聖母百花大教堂',italian:'Santa Maria del Fiore',era:'1296 年奠基・1436 年祝聖',x:15,z:-342.5,radius:32},
  {id:'orsanmichele',name:'奧爾桑米凱萊教堂',italian:'Orsanmichele',era:'1337–1350 年',x:1.8,z:-70,radius:27},
  {id:'signoria',name:'領主廣場與舊宮',italian:'Piazza della Signoria · Palazzo Vecchio',era:'1299 年起',x:29,z:50,radius:36},
  {id:'uffizi',name:'烏菲茲美術館',italian:'Galleria degli Uffizi',era:'1560–1580 年',x:34.307,z:179.407,radius:30},
  {id:'ponte',name:'老橋',italian:'Ponte Vecchio',era:'1345 年完工・1565 年走廊',x:-166.875,z:242.614,radius:32},
  {id:'pitti',name:'碧提宮（新宮）',italian:'Palazzo Pitti',era:'15 世紀中葉・1550 年前後易手',x:-426.237,z:520.331,radius:38},
  {id:'accademia',name:'學院美術館',italian:'Galleria dell’Accademia di Firenze',era:'1784 年創立・1882 年 Tribuna 完工',x:254.5,z:-772.8,radius:13},
  {id:'market',name:'中央市場',italian:'Mercato Centrale',era:'1874 年開幕・2014 年上層重開',x:-149.585,z:-745.744,radius:17},
]

export type TourStyle='manual'|'auto'
export type Itinerary={id:string;name:string;description:string;stops:Stop[]}
export const ITINERARIES:Itinerary[]=[
  {id:'classic',name:'佛羅倫斯經典巡禮',description:'從百花大教堂經老城到碧提宮',stops:STOPS.slice(0,6)},
  {id:'medici',name:'美第奇家族與權力',description:'從舊宮、烏菲茲、老橋到碧提宮',stops:STOPS.filter(s=>['signoria','uffizi','ponte','pitti'].includes(s.id))},
  {id:'faith',name:'教堂與城市生活',description:'百花大教堂、聖米迦勒教堂、市政廣場',stops:STOPS.slice(0,3)},
  {id:'vasari',name:'瓦薩里空中走廊',description:'從烏菲茲進入室內走廊，跨越老橋上空，抵達碧提宮（新宮）',stops:STOPS.filter(s=>['uffizi','pitti'].includes(s.id))},
  {id:'north-art',name:'北城藝文與市集',description:'中央市場、學院大衛、百花大教堂、奧爾桑米凱萊教堂與烏菲茲',stops:['market','accademia','duomo','orsanmichele','uffizi'].map(id=>STOPS.find(s=>s.id===id)!)}
]
export function TourSetup({currentPlan,onStart,onCancel}:{currentPlan:Itinerary|null;onStart:(p:Itinerary)=>void;onCancel:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const element=dialog.current!;const previous=document.activeElement
    if(!element.open)element.showModal()
    const first=element.querySelector<HTMLButtonElement>('.tour-route-option')
    first?.focus()
    return()=>{if(element.open)element.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus()}
  },[])
  return <dialog ref={dialog} className="tour-modal" aria-labelledby="tour-modal-title" aria-describedby="tour-modal-description" onCancel={e=>{e.preventDefault();onCancel()}} onKeyDown={e=>e.stopPropagation()}>
    <div className="tour-modal-head">
      <span className="tour-kicker">HISTORY WALK · FLORENCE</span>
      <button type="button" className="tour-modal-close" aria-label="取消選擇導覽行程" onClick={onCancel}>×</button>
      <h2 id="tour-modal-title">選擇導覽行程</h2>
      <p id="tour-modal-description">選擇路線後，直接前往第一站集合，預設自行步行。開始後可隨時切換自動導航。</p>
    </div>
    <div className="tour-modal-options">
      {ITINERARIES.map((p,i)=><button className={'tour-route-option'+(currentPlan?.id===p.id?' current':'')} type="button" key={p.id} onClick={()=>onStart(p)}>
        <span className="tour-route-num" aria-hidden="true">0{i+1}</span>
        <span className="tour-route-body"><span className="tour-route-title">{p.name}{currentPlan?.id===p.id&&<small className="route-current">目前行程</small>}</span>
          <span className="tour-route-desc">{p.description}</span>
          <span className="tour-route-info">{p.stops.length} 站 · 集合：{p.stops[0].name}</span>
          <span className="tour-route-stops">{p.stops.map(s=>s.name).join(' → ')}</span>
        </span><span className="tour-route-arrow" aria-hidden="true">→</span>
      </button>)}
    </div>
    <div className="tour-modal-actions"><span>{currentPlan?'取消會保留目前導覽行程與進度。':'想自行探索？可取消並留在目前地圖。'}</span><button type="button" onClick={onCancel}>取消</button></div>
  </dialog>
}
