import {announceMobilePanel,useCompactLayout,MobileReadingModal} from './MobileLayout'
import {useEffect,useId,useRef,useState} from 'react'
import './city-history-scroll.css'

const chapters=[
 {date:'西元前 1 世紀',title:'從羅馬殖民地開始',text:'佛羅倫斯最早的羅馬城市名叫 Florentia。市方世界遺產管理計畫採用西元前59年的傳統建城日期，但考古研究認為殖民地正式形成的時間可能更晚，約在奧古斯都時代。走到今日共和廣場，仍可辨認古羅馬的方整街道與交叉軸線；古代廣場就在這一帶，現今繁忙的購物街也有兩千年城市格局的影子。',sources:[['佛羅倫斯城市形態研究','https://firenzeformacontinua.it/en/the-foundation-of-florentia/'],['市方世界遺產管理計畫（PDF）','https://www.firenzepatrimoniomondiale.it/wp-content/uploads/2023/11/ENG_WEB.pdf']]},
 {date:'12–14 世紀',title:'羊毛、金幣與行會共和國',text:'中世紀的佛羅倫斯成為自治公社，紡織商、銀行家與手工業者把它推向歐洲商業中心。商人藉由教廷與各國金融網路累積財富，而掌握主要資源的行會亦塑造了政府。1293年的《正義法令》限制貴族權力，但政治參與仍不平等。城市不只是富商的舞台：1378年羊毛工人等低階勞動者曾發動起義。',sources:[['劍橋中世紀史','https://www.cambridge.org/core/books/abs/new-cambridge-medieval-history/florence/EAD7893BA5AFF43C201956352CBFB0F6'],['佛羅倫斯史研究（PDF）','https://www.storiadifirenze.org/pdf_ex_eprints/141-najemy.pdf']]},
 {date:'1420–1492',title:'城市成為文藝復興的工坊',text:'布魯內萊斯基在1420年至1436年間建起百花大教堂的雙層八角穹頂，今日仍是城市天際線的核心。1434年起，科西莫・德・梅第奇透過銀行財力、人脈與政治支持掌握共和國的實權；其孫羅倫佐更以贊助藝術與學術著名。畫家、雕塑家和建築師在同一座城市競技，從新式透視法到古典藝術的重新探索，改變了整個歐洲的藝術語言。',sources:[['百花大教堂官方','https://duomo.firenze.it/en/40/dome'],['牛津文藝復興研究書目','https://academic.oup.com/reference/62416/reference-article-abstract/574573458'],['UNESCO 世界遺產','https://whc.unesco.org/en/list/174/']]},
 {date:'1494–1530',title:'廣場上的共和國與信仰之爭',text:'1494年梅第奇家族遭驅逐。多明尼克會修士薩佛納羅拉批評富人的奢華及教會腐敗，一度深刻影響共和國；1498年5月23日，他在領主廣場被處死。今日海神噴泉前的地面圓形紀念牌標示其受刑位置。梅第奇於1512年復辟，1527年又被逐；經過圍城，最後的佛羅倫斯共和國在1530年向帝國軍隊投降。',sources:[['佛羅倫斯官方旅遊：La Fiorita','https://www.feelflorence.it/it/esperienze-itinerari/la-fiorita'],['佛羅倫斯歷史遊行','https://www.feelflorence.it/en/experiences-itineraries/historical-procession-florentine-republic-and-flag-wavers']]},
 {date:'1532–1565',title:'公爵的空中走廊',text:'共和國終結後，亞歷山德羅・德・梅第奇在1532年成為佛羅倫斯世襲公爵。科西莫一世接掌政權後，委託瓦薩里興建烏菲茲，把行政機關集中到一處。1565年為了兒子弗朗切斯科的婚禮，他又下令修築跨越阿諾河的空中走廊；從舊宮穿過行政建築、越過老橋，通往碧堤宮及波波里花園。統治者因此能避開街道人群，往返政務與私生活的兩個世界。',sources:[['烏菲茲：空中走廊歷史','https://www.uffizi.it/en/corridoio-vasariano/history'],['烏菲茲建築沿革','https://www.uffizi.it/gli-uffizi/storia']]},
 {date:'1737–1859',title:'留給城市的梅第奇遺產',text:'最後一位梅第奇大公在1737年去世，哈布斯堡－洛林王朝接手托斯卡尼。安娜・瑪麗亞・路易莎在同年10月31日簽署《家族契約》，將王朝的藝術收藏約束留在佛羅倫斯與托斯卡尼，讓繼承者不能隨意帶走。她的決定是今日烏菲茲龐大收藏能留在故鄉的重要原因。洛林王朝期間，藝術收藏亦逐步改以教育與歷史分類方式整理。1859年洛林統治結束。',sources:[['烏菲茲：家族契約','https://www.uffizi.it/en/news/12-free-admission-days-as-an-opportunity-to-reflect-on-cultural-heritage'],['烏菲茲：碧堤宮日晷館','https://www.uffizi.it/en/online-exhibitions/pitti-palace-meridiana']]},
 {date:'1865–1871',title:'短暫的義大利首都',text:'義大利統一後，首都由都靈遷至佛羅倫斯。宮殿被改作國家機關，烏菲茲昔日的劇場甚至成了參議院會場。城市規劃大幅變動，拆除大部分舊城牆，闢建環城大道；其後老市場也被整建為今天的共和廣場。1871年首都遷往羅馬，但新舊城市格局的對照仍保留在地圖上。',sources:[['烏菲茲歷史','https://www.uffizi.it/gli-uffizi/storia'],['UNESCO 世界遺產管理','https://whc.unesco.org/en/canopy/florence-monitoring/']]},
 {date:'1944・1966',title:'戰爭、洪水與修復',text:'第二次世界大戰末期佛羅倫斯遭受嚴重破壞，1944年8月城市獲得解放。1966年11月4日阿諾河再次帶來災難，洪水侵入街道、教堂、博物館與圖書館，許多珍貴書籍與藝術品受損。各地志工和修復專家投入搶救；這場災難也促成國際文化保存合作。如今步行於歷史中心，可留意牆面記錄昔日水位的標牌。',sources:[['市方歷史中心管理計畫（PDF）','https://whc.unesco.org/document/169993'],['UNESCO 洪災保存行動','https://whc.unesco.org/en/activities/350/']]},
 {date:'1982 至今',title:'一座仍在生活的世界遺產',text:'1982年佛羅倫斯歷史中心列入 UNESCO 世界文化遺產。認定的不只是幾件名作，而是宗教建築、廣場、宮邸、橋梁、庭園和古老街網共同保存的歷史城市。面對大量旅客、居民外移、交通和洪水風險，佛羅倫斯仍在尋求保存歷史和維持日常生活的平衡。這張地圖呈現的是今日城市：街道各處仍保留著上述年代的痕跡。',sources:[['UNESCO 佛羅倫斯歷史中心','https://whc.unesco.org/en/list/174/'],['UNESCO 歷史中心管理監測','https://whc.unesco.org/en/canopy/florence-monitoring/']]},
] as const

const narrowQuery='(max-width: 1000px), (max-height: 620px)'
export function CityHistoryScroll(){
 const compact=useCompactLayout()
 const [expanded,setExpanded]=useState(()=>!window.matchMedia(narrowQuery).matches)
 useEffect(()=>{if(!compact)return;setExpanded(false);const close=(e:Event)=>{if((e as CustomEvent<string>).detail!=='history')setExpanded(false)};window.addEventListener('history-walk:mobile-panel',close);return()=>window.removeEventListener('history-walk:mobile-panel',close)},[compact])
 const panelId=useId()
 const paper=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const media=window.matchMedia(narrowQuery)
  const resize=(e:MediaQueryListEvent)=>{if(e.matches)setExpanded(false)}
  media.addEventListener('change',resize)
  return()=>media.removeEventListener('change',resize)
 },[])
 const content=<>
    <div className="city-history-intro"><span aria-hidden="true">✦</span><p>從古羅馬街道、商業共和國到文藝復興的藝術之都，沿著時光閱讀腳下的佛羅倫斯。</p><small>九段歷史・點開來源了解更多</small></div>
    <ol className="city-history-timeline">
     {chapters.map(c=><li key={c.date}><time>{c.date}</time><h2>{c.title}</h2><p>{c.text}</p>{c.date==='1532–1565'&&<p className="city-history-corridor-note">┄ 地圖紫色虛線：瓦薩里空中走廊（歷史連接，非地面步道）。</p>}<div className="city-history-sources">{c.sources.map(([title,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{title} ↗</a>)}</div></li>)}
    </ol>
    <div className="city-history-end"><span aria-hidden="true">❦</span><p>今昔交會，故事仍在繼續。</p><button type="button" onClick={()=>paper.current?.scrollTo({top:0})}>回到卷首 ↑</button></div>
 </>
 return <aside className={'city-history-scroll'+(expanded?' is-expanded':'')} aria-label="佛羅倫斯城市歷史" onKeyDown={e=>e.stopPropagation()}>
   <button className="city-history-handle" type="button" aria-expanded={expanded} aria-controls={panelId} onClick={()=>{if(compact&&!expanded)announceMobilePanel('history');setExpanded(v=>!v)}}>
    <span className="city-history-icon" aria-hidden="true">❧</span><span><small>CHRONICA FIRENZE</small><strong>城市歷史卷軸</strong></span><span className="city-history-chevron" aria-hidden="true">{expanded?'−':'＋'}</span>
   </button>
   <div id={panelId} ref={compact?undefined:paper} className="city-history-paper" hidden={!expanded||compact} tabIndex={expanded&&!compact?0:-1} aria-label="城市歷史年代，向下捲動閱讀">
    {!compact&&content}
   </div>
   {compact&&expanded&&<MobileReadingModal title="城市歷史卷軸" kicker="CHRONICA FIRENZE" bodyRef={paper} onClose={()=>setExpanded(false)}><div className="mobile-history-paper">{content}</div></MobileReadingModal>}
   {expanded&&!compact&&<div className="city-history-roller" aria-hidden="true"/>}
 </aside>
}
