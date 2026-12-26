import {useEffect,useState} from 'react'
import type {PlayerPose} from '../game/World'
import {absoluteTerrainElevation} from '../game/Terrain'

export const HILL_STOPS=[
 {id:'piazzale',name:'米開朗基羅廣場',italian:'Piazzale Michelangelo',x:807.72,z:782.9,r:68,era:'1869 年 · 佛羅倫斯成為義大利首都後的都市改革',
  intro:'眼前這座高台並不是中世紀的廣場。1865 年佛羅倫斯成為統一後義大利王國的首都，領導都市改造的建築師朱塞佩・波吉（Giuseppe Poggi）在 1869 年規劃了山腰的觀景廣場，將原本位於城牆外的山坡與新的環城大道、蜿蜒階梯相連。他希望這裡既是紀念米開朗基羅的場所，也是市民可以俯瞰整座城市的公共露台。',
  story:'中央的大衛是青銅複製品，原作收藏於學院美術館。它下方另有四尊來自梅第奇家族墓室的寓意雕像複製品，分別表達晨、暮、晝與夜。市府記載，1873 年 6 月 25 日，大型紀念雕塑由九對公牛運上山頂。波吉原本希望背後的柱廊成為米開朗基羅作品的博物館，但計畫並未實現。現在向西北看，可以認出百花大教堂、舊宮、聖十字教堂和阿諾河。互動場景的地形源自市政府 2023 年 DTM，並非畫面貼圖；城郊山地依實測高程低解析呈現。',
  source:'https://www.comune.firenze.it/vivere-il-comune/luoghi/piazzale-michelangelo-0',extra:'https://www.feelflorence.it/fr/lieux-dinteret/piazzale-michelangiolo'},
 {id:'cavaliere',name:'波波里花園・騎士花園高處',italian:'Giardino del Cavaliere',x:-234.57,z:925.769,r:38,era:'1527 年防禦工事 · 1793 年雙階梯',
  intro:'波波里花園沿著真實山坡升高。這座高處的騎士花園原有佛羅倫斯受圍攻時的防禦工事，1527 年建造的堡壘、十四世紀城牆與科西莫一世在 1546–1548 年增築的城牆在此相遇。從下方宮殿、劇場一路上坡，就是宮廷花園的空間敘事。',
  story:'1614 年，為了供應新擴建的花園，河水與儲水系統被引入附近的儲水池。1793 年，建築師 Giuseppe del Rosso 設計了環繞圓柱基座的雙階梯，讓遊客進入高處的正式花園。附近的騎士建築曾收藏梅森、吉諾里和塞夫爾的瓷器。站在這裡能體會文藝復興花園與托斯卡尼鄉村起伏的關係；遊戲以市府實測高程而非任意拉高來表現山坡，遠丘植被則是合理近似。',
  source:'https://www.uffizi.it/en/artworks/knight-s-building-and-rampart-palazzina-e-bastione-del-cavaliere',extra:'https://www.uffizi.it/en/boboli-garden'}
]
export function HillStory({pose}:{pose:PlayerPose}){
 const h=HILL_STOPS.find(s=>Math.hypot(pose.x-s.x,pose.z-s.z)<s.r)
 const [dismissed,setDismissed]=useState('')
 useEffect(()=>{if(!h)setDismissed('')},[h?.id])
 if(!h||dismissed===h.id)return null
 const asl=absoluteTerrainElevation(pose.x,pose.z)
 return <aside className="tour-overlay tour-stack" aria-label={h.name+' 景點故事'}><article className="tour-card tour-story">
 <header className="tour-story-header"><span className="tour-kicker">南岸丘陵 · {h.era}</span><button className="tour-close" type="button" aria-label="關閉觀景故事" onClick={()=>setDismissed(h.id)}>×</button><h2>{h.name}</h2><div className="tour-italian">{h.italian}</div></header>
 <div className="tour-story-body" tabIndex={0} onKeyDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}><p className="tour-story-intro">{h.intro}</p><section className="tour-story-section"><h3>歷史與景觀</h3><p>{h.story}</p></section>
 {asl!==null&&<p className="tour-look"><b>地面海拔</b> · 約 {asl.toFixed(1)} 公尺（市府實測 DTM 取樣）</p>}
 <div className="tour-sources"><h3>資料來源</h3><a target="_blank" rel="noreferrer" href={h.source}>官方歷史參考 ↗</a>　<a target="_blank" rel="noreferrer" href={h.extra}>延伸閱讀 ↗</a></div></div>
 </article></aside>
}

