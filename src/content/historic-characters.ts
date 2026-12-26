import {ADDITIONAL_HISTORICAL_CHARACTERS} from './historic-characters-additional'
/** Scripted historical dialogue: original Chinese paraphrase in the first person,
 * not verbatim speech, a simulated conversation, nor a claim of a meeting in a
 * present-day museum. Every branch links institutional historical evidence. */
export type HistorySource={title:string;url:string}
export type HistoryTopic={id:string;question:string;answer:string;sources:HistorySource[]}
export type HistoricalCharacter={id:string;name:string;italian:string;life:string;role:string;sceneIds:string[];place:string;greeting:string;appearanceSources:HistorySource[];topics:HistoryTopic[]}
const source=(title:string,url:string):HistorySource=>({title,url})
const metMedici=source('大都會藝術博物館｜Medici: Portraits and Politics','https://www.metmuseum.org/exhibitions/listings/2021/medici-portraits-and-politics')
const uffiziDuke=source('烏菲茲美術館｜1571 年歷史保護法令','https://www.uffizi.it/en/artworks/legge-contro-a-chi-rimovesse-o-violasse-armi-inscrizioni-o-memorie-esistenti-appa')
const vecchio=source('佛羅倫斯市立博物館｜舊宮一樓展區','https://cultura.comune.firenze.it/pagina/musei-civici-fiorentini-museo-di-palazzo-vecchio-visita-il-museo/primo-piano-e-mezzanino')
const vecchioRooms=source('佛羅倫斯市政府｜元素廳與瓦薩里','https://www.comune.firenze.it/novita/notizie/la-sala-degli-elementi-vista-da-vicino')
const uffiziBuilding=source('烏菲茲美術館｜建築歷史','https://www.uffizi.it/en/artworks/ll-palazzo-degli-uffizi')
const uffiziHistory=source('烏菲茲美術館｜館史','https://www.uffizi.it/gli-uffizi/storia')
const corridor=source('烏菲茲美術館｜瓦薩里走廊歷史','https://www.uffizi.it/en/corridoio-vasariano/history')
const pitti=source('烏菲茲美術館｜碧提宮歷史','https://www.uffizi.it/en/pitti-palace/history')
const pittiRooms=source('烏菲茲美術館｜碧提宮土星廳','https://www.uffizi.it/en/online-exhibitions/saturn-room-in-pitti-palace')
const bandinelli=source('烏菲茲館藏｜Bandinelli 的柯西莫一世青銅半身像','https://www.uffizi.it/en/artworks/bust-cosimoi-bronze')
const bronzino=source('Bronzino｜柯西莫一世肖像（公共領域）','https://commons.wikimedia.org/wiki/File:Cosimo_I_de%27_Medici.jpg')
const david=source('佛羅倫斯學院美術館｜大衛','https://www.galleriaaccademiafirenze.it/en/artworks/david-michelangelo/')
const atlas=source('佛羅倫斯學院美術館｜Atlas 囚奴','https://www.galleriaaccademiafirenze.it/en/artworks/atlas-michelangelo/')
const grotto=source('烏菲茲美術館｜波波里花園布翁塔倫蒂石窟','https://www.uffizi.it/en/artworks/grotta-del-buontalenti')
const slave=source('佛羅倫斯學院美術館｜覺醒的囚奴','https://www.galleriaaccademiafirenze.it/en/artworks/prigione-che-si-ridesta-michelangelo-buonarroti/')
const ceiling=source('梵蒂岡博物館｜西斯汀禮拜堂天頂畫','https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/volta.html')
const lastJudgement=source('梵蒂岡博物館｜最後的審判','https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/giudizio-universale.html')
const tondo=source('烏菲茲美術館｜多尼圓畫','https://www.uffizi.it/en/artworks/holy-family-known-as-the-doni-tondo')
const micPortrait=source('大都會藝術博物館｜約 1545 年米開朗基羅肖像','https://www.metmuseum.org/art/collection/search/436771')
const micIcon=source('米開朗基羅故居博物館｜歷史肖像','https://www.casabuonarroti.it/en/museum/museum-itinerary/michelangelesque-iconography/')
export const HISTORICAL_CHARACTERS:HistoricalCharacter[]=[
 {id:'cosimo-i',name:'柯西莫一世',italian:'Cosimo I de’ Medici',life:'1519–1574',role:'佛羅倫斯公爵・首任托斯卡尼大公',sceneIds:['signoria','vecchio','palazzo-vecchio'],place:'舊宮・大議會廳周邊',greeting:'歡迎來到舊宮。我們不妨談談佛羅倫斯如何從共和國走向公爵統治，以及這些宮殿、藝術品與城市工程的故事。',appearanceSources:[bronzino,bandinelli],topics:[
  {id:'who',question:'你是誰？你與老柯西莫是同一個人嗎？',answer:'我是柯西莫一世，不是十五世紀執掌梅迪奇家族的老柯西莫。1537 年，亞歷山德羅公爵遭刺殺後，我在年輕時成為佛羅倫斯公爵。佛羅倫斯此前有久遠的共和政治傳統，但在梅迪奇公爵時代，政治權力逐漸集中。1569 年，我取得托斯卡尼大公的頭銜。這就是你在十六世紀佛羅倫斯歷史中遇見的我。',sources:[metMedici,uffiziDuke]},
  {id:'palace',question:'為什麼舊宮會變成你的居所？',answer:'1540 年，我的家族搬進原本屬於城市政府的宮殿。此後它不只是政治機關，也成了公爵宮廷。瓦薩里與助手參與改建；1555 至 1557 年間，元素廳等房間加入古典神話題材的壁畫。原有的中世紀政治空間與梅迪奇宮廷的新藝術，就這樣重疊在一起。',sources:[vecchio,vecchioRooms]},
  {id:'uffizi',question:'烏菲茲原本就是美術館嗎？',answer:'起初不是。十六世紀中葉，我委託瓦薩里規劃一座集中行政機關的建築，讓各個 uffici，也就是辦公機關，共用一處。長長的兩翼與朝向阿諾河的布局，正是那項工程留下的印記。後來的統治者逐步發展藝術收藏與展示，才成為今天所認識的烏菲茲美術館。',sources:[uffiziBuilding,uffiziHistory]},
  {id:'corridor',question:'為什麼要造跨過老橋的瓦薩里走廊？',answer:'1565 年，為了兒子法蘭西斯科與奧地利喬瓦娜的婚禮，我委託瓦薩里建造這條高架通道。它將政治中心與碧提宮私邸連起來，使統治者不必穿越熙攘街道就能往返。沿阿諾河、越過老橋、繞過塔樓的路線，也讓你從截然不同的高度看這座城市。',sources:[corridor]},
  {id:'pitti',question:'碧提宮與波波里花園跟你有什麼關係？',answer:'在十六世紀中葉，我的妻子托雷多的艾蕾諾拉買下碧提宮，讓宮廷得到比舊宮更寬敞、鄰近綠地的居所。宮殿後方的土地逐步發展成波波里花園；這兩者是一起發展的，不是毫無關係的兩個景點。她在購置與推動改建上的角色相當重要。',sources:[pitti,pittiRooms]},
  {id:'portrait',question:'你為什麼會出現在這麼多藝術品裡？',answer:'十六世紀的肖像可以傳達權力、家族關係與地位。不妨觀察我的宮廷畫家布龍齊諾的肖像，以及我委託的班迪內利青銅半身像：衣著、鎧甲與姿態都有意義。它們也是藝術家展示技法的成果。今天欣賞這些作品時，也能思考美感與政治的關係。米開朗基羅去世後，那四尊未完成的囚奴進入我的收藏；後來梅迪奇後人將它們安置於波波里花園大石窟。今日原作在學院館，石窟則保有複製品。',sources:[metMedici,bandinelli,bronzino,atlas,grotto]}
 ]},
 {id:'michelangelo',name:'米開朗基羅',italian:'Michelangelo Buonarroti',life:'1475–1564',role:'雕塑家・畫家・建築師',sceneIds:['accademia'],place:'學院美術館・大衛與囚奴展區',greeting:'你好。這裡收藏著我的一些作品，但這座現代展館與我的生命並非同一個年代。你可以問我關於大理石、作品的委託，以及文藝復興時代的藝術。',appearanceSources:[micPortrait,micIcon],topics:[
  {id:'david',question:'《大衛》是怎麼完成的？',answer:'1501 年，佛羅倫斯主教座堂的管理機構將這件雕塑委託給我。那是一塊先前已被其他雕塑家加工、最後放棄的大理石。1504 年完成的《大衛》從受限的石材中形成完整人體姿態。你可以從肩膀、重心與手部的比例，仔細觀察雕塑如何呈現人物即將行動的張力。',sources:[david]},
  {id:'city',question:'大衛本來為什麼不在美術館？',answer:'原始委託來自主教座堂，但 1504 年由多位藝術家參與的委員會重新討論位置，最終決定將大衛放在舊宮入口。它呈現的是佛羅倫斯市民的力量與獨立象徵。你現在站在學院美術館，所看到的原作與舊宮外的複製品，是後來不同時代的安排。',sources:[david,source('學院美術館｜佛羅倫斯的三件大衛複製品','https://www.galleriaaccademiafirenze.it/en/events/le-sculture-di-david-a-firenze-tra-storia-e-simbolo/')]},
  {id:'prisoners',question:'四尊囚奴為什麼是未完成的？',answer:'這些囚奴原是為教宗儒略二世的陵墓工程而作。宏大的陵墓計畫幾經縮減，部分雕像留在我的工作室，沒有完成。它們讓你看見粗糙的石塊與逐漸形成的人體並存；不同作品完成程度並不相同。我去世後，這四件作品被送給柯西莫一世。梅迪奇家族後來將它們安置在波波里花園的大石窟；如今原作移至學院美術館，石窟裡的則是複製品。',sources:[atlas,slave,grotto]},
  {id:'sistine',question:'你不是雕塑家嗎？怎麼又畫了西斯汀禮拜堂？',answer:'1508 年，儒略二世委託我為西斯汀禮拜堂繪製新的天頂壁畫。工程範圍曾由最初構想擴大，最後於 1512 年完成。許多年後，我又在同一座禮拜堂的祭壇牆面繪製《最後的審判》，其中的人體姿態、動勢與敘事規模，和雕塑同樣值得觀察。',sources:[ceiling,lastJudgement]},
  {id:'tondo',question:'在佛羅倫斯還有什麼你的作品可以看？',answer:'到烏菲茲可以看《多尼圓畫》。這件圓形木板畫是為佛羅倫斯商人阿尼奧洛・多尼創作，畫面表現聖家族。它是現存由我完成的確定木板畫，人物交錯的姿態和體積感常使人聯想到雕塑。若把它與大衛相比，你會發現不同媒材也能呈現人體的力量。',sources:[tondo]},
  {id:'portrait',question:'我們怎麼知道你本人的長相？',answer:'在我生活的十六世紀，朱利亞諾・布吉阿爾迪尼以及雅科皮諾・德爾・孔特曾留下我的繪畫肖像，達尼埃萊・達・沃爾泰拉也以青銅塑出了我的半身像。這些作品成為後世認識我相貌的重要線索。你現在看到的角色只是依時代肖像所做的立體演繹，而不是我的完整真人掃描。',sources:[micPortrait,micIcon]}
 ]},
 ...ADDITIONAL_HISTORICAL_CHARACTERS
]
export const characterById=(id:string|null|undefined)=>HISTORICAL_CHARACTERS.find(c=>c.id===id)

