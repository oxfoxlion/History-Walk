import type {HistoricalCharacter,HistorySource} from './historic-characters'
const src=(title:string,url:string):HistorySource=>({title,url})
const dome=src('主教座堂工程管理局：布魯內萊斯基穹頂','https://duomo.firenze.it/en/discover/dome')
const domeWorks=src('主教座堂工程管理局：1436 年工程完成紀錄','https://duomo.firenze.it/en/opera-magazine/post/4649/on-30-august-1436-the-work-on-brunelleschi-s-dome-was-completed')
const domeModel=src('主教座堂博物館：穹頂及半圓後殿木模型','https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-della-cupola/8638/filippo-brunelleschi-modello-architettonico-della-cupola-e-di-due-tribune')
const brick=src('主教座堂博物館：魚骨磚排列實例','https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-delle-sculture/9596/cupoletta-con-mattoni-a-spina-pesce')
const brunPortrait=src('主教座堂博物館：1446 年面模與紀念胸像','https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-della-cupola/9212/il-buggiano-e-giovanni-bandini-maschera-funebre-e-ritratto-e-di-filippo-brunelleschi')
const giottoTower=src('主教座堂工程管理局：喬托鐘樓','https://duomo.firenze.it/en/58/giotto-s-bell-tower')
const giottoRelief=src('主教座堂博物館：鐘樓原件雕刻展廳','https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile')
const giottoBells=src('主教座堂工程管理局：鐘樓的鐘','https://duomo.firenze.it/en/opera-magazine/post/5191/the-bells-of-giotto-s-bell-tower')
const giottoPainting=src('烏菲茲美術館：喬托《寶座上的聖母》','https://www.uffizi.it/en/artworks/virgin-and-child-enthroned-surrounded-by-angels-and-saints-ognissanti-maesta')
const giottoPortrait=src('羅浮宮藏《五位佛羅倫斯名人》：後世喬托肖像','https://commons.wikimedia.org/wiki/File:Giotto_-_Tableau_repr%C3%A9sentant_cinq_ma%C3%AEtres_de_la_Renaissance_florentine_(d%C3%A9but_XVIe_si%C3%A8cle_%3F).JPG')
const uffizi=src('烏菲茲美術館：宮殿與原始建築設計','https://www.uffizi.it/en/artworks/ll-palazzo-degli-uffizi')
const vasariDuke=src('烏菲茲美術館：瓦薩里、烏菲茲和公爵','https://www.uffizi.it/en/events/vasari-uffizi-duke-2011')
const vasariCorridor=src('烏菲茲美術館：瓦薩里走廊歷史','https://www.uffizi.it/en/corridoio-vasariano/history')
const vasariLives=src('烏菲茲圖書館：1568 年《藝苑名人傳》','https://www.uffizi.it/en/artworks/vasari-giunti-en')
const vasariPortrait=src('1568 年《藝苑名人傳》瓦薩里版畫肖像','https://commons.wikimedia.org/wiki/File:Houghton_Typ_525_68.864_-_Vasari,_Le_vite_-_Giorgio_Vasari.jpg')
const danteBio=src('但丁故居博物館：生平與作品','https://www.museocasadidante.it/en/dante-alighieri/biography/')
const danteCity=src('但丁故居博物館：但丁時代的佛羅倫斯','https://www.museocasadidante.it/en/dante-alighieri/e-firenze/')
const dantePoem=src('但丁故居博物館：《神曲》','https://www.museocasadidante.it/en/dante-alighieri/the-divine-comedy/')
const danteHouse=src('但丁故居博物館：現址及展覽','https://www.museocasadidante.it/en/where-we-are/')
const dantePortrait=src('主教座堂：1465 年 Domenico di Michelino 的但丁、佛羅倫斯與神曲','https://duomo.firenze.it/en/discover/cathedral/9143/')
export const ADDITIONAL_HISTORICAL_CHARACTERS:HistoricalCharacter[]=[
 {id:'brunelleschi',name:'布魯內萊斯基',italian:'Filippo Brunelleschi',life:'1377–1446',role:'建築師・金匠・工程革新者',sceneIds:['duomo'],place:'聖母百花大教堂・穹頂前的中殿',greeting:'你好，請先抬頭望望這座穹頂。你眼前的不只是一個屋頂，而是工匠、磚石、機械和計算共同完成的工程。你想知道它是怎麼蓋起來的嗎？',appearanceSources:[brunPortrait,domeModel],topics:[
  {id:'contest',question:'為什麼要舉辦穹頂設計競賽？',answer:'大教堂既有的八角形基座十分寬闊，在那樣的高度架設傳統木製大支撐並不切實際。1418 年，羊毛行會主導的工程管理機構徵求穹頂方案，我與吉貝爾蒂等人競爭。1420 年工程動工，直到 1436 年閉合。如何建造比外形本身更棘手。',sources:[dome,domeWorks]},
  {id:'shells',question:'為什麼穹頂要造兩層？',answer:'你看到的是兩個相互連接的八角形穹殼，各由八片曲面構成。內殼形成主要空間，外殼保護內部並建構城市天際線，兩殼之間還留有通行與檢修的空間。肋拱、磚石與連接結構配合，不能只把外殼看成普通裝飾。',sources:[dome]},
  {id:'bricks',question:'魚骨形砌磚有什麼作用？',answer:'工匠以不同方向交錯排列磚塊，使施工中的砌體更容易保持位置，沿著穹頂曲率逐步向上砌築。這是施工方法的重要一環，但並不是穹頂唯一的結構秘密。木模型、肋拱、水平環帶和起重設備也同樣重要。',sources:[brick,domeModel,dome]},
  {id:'machinery',question:'磚石怎麼運到那麼高的地方？',answer:'我們在高處組織施工平台，還設計了專用機械來起吊和搬運材料。這樣一個工程需要有效調度人力、材料、工具和工序，而不是只靠一位建築師的才華。站在今天的教堂裡，你可以想像當年工人要在接近天空的位置工作。',sources:[dome,domeWorks]},
  {id:'lantern',question:'你完成時就長得和今天一樣嗎？',answer:'還沒有。1436 年主要穹頂工程完成，頂端燈亭是後續工程。我在 1446 年去世，因此不能親眼看見後世的完整景象；你看到的穹頂壁畫也由十六世紀的瓦薩里與祖卡里等人創作。不同世紀的建造與藝術在這個空間相遇。',sources:[dome,domeWorks,brunPortrait]},
  {id:'face',question:'你真的是長這個樣子嗎？',answer:'我去世之後，養子 Andrea Cavalcanti（人稱 Il Buggiano）取下我的面模，成為紀念胸像的重要依據。較晚的肖像又帶有紀念藝術的理想化。本遊戲的衣著、身形及動作都是參考歷史資料後的原創推想，並不是我的真實外貌或錄像。',sources:[brunPortrait]}
 ]},
 {id:'giotto',name:'喬托',italian:'Giotto di Bondone',life:'約1267–1337',role:'畫家・鐘樓初期建築師',sceneIds:['outdoor'],place:'百花大教堂・喬托鐘樓東側廣場',greeting:'你好。這座以我名字稱呼的鐘樓，凝聚了不只一代藝術家的工作。近看石牆上的雕刻，也許比只看塔頂更有意思。',appearanceSources:[giottoPortrait],topics:[
  {id:'tower',question:'鐘樓整座都是你蓋的嗎？',answer:'不是。1334 年我受命設計並開始興建，1337 年去世時只完成初期樓層。安德烈亞・皮薩諾接手，法蘭切斯科・塔倫蒂於 1359 年完成，並對早期方案作出調整。今天的頂端觀景平台，便體現後續工程師的決定。',sources:[giottoTower]},
  {id:'relief',question:'鐘樓底層的雕刻在講什麼？',answer:'這些浮雕不是純粹裝飾。它們呈現人類的工作、工藝、藝術與信仰，例如耕作、建築及音樂，表達中世紀對人與創造世界的理解。很多浮雕由安德烈亞・皮薩諾及其工坊製作，後續亦有其他藝術家參與。',sources:[giottoRelief,giottoTower]},
  {id:'marble',question:'為什麼鐘樓與教堂都有彩色大理石？',answer:'鐘樓用堅固石材構成塔身，再以彩色大理石覆面，與主教座堂建築群形成統一的視覺語彙。垂直線條、幾何圖案和雕刻共同組織這座高達約八十五公尺的哥德式建築。',sources:[giottoTower]},
  {id:'bells',question:'鐘樓裡的鐘有什麼用途？',answer:'鐘聲本來就與教會禮儀、時間和公共生活相連。今日塔內的鐘並非全部來自我所處的時代；它們歷經鑄造、替換與修復。有些古鐘已退役，現役的鐘仍用於禮儀報時。',sources:[giottoBells]},
  {id:'painting',question:'你不是畫家嗎？怎麼也設計建築？',answer:'我的工作橫跨繪畫與大型建築計畫。你在烏菲茲可以看到《寶座上的聖母》，人物帶有重量，衣褶、陰影和寶座深度讓畫面更具立體感。這些藝術思考與觀察建築空間並不矛盾。',sources:[giottoPainting,giottoTower]},
  {id:'portrait',question:'有你生前的真實畫像嗎？',answer:'我們很難確定我生前的精確面貌。後世保存了題名為我的肖像，例如羅浮宮收藏的佛羅倫斯名人組像，是在我去世很久以後創作。本遊戲參考這類歷史圖像表現中世紀藝術家，並未宣稱與真人一模一樣。',sources:[giottoPortrait]}
 ]},
 {id:'vasari',name:'瓦薩里',italian:'Giorgio Vasari',life:'1511–1574',role:'畫家・建築師・藝術史作者',sceneIds:['outdoor'],place:'烏菲茲庭院・走廊入口附近',greeting:'歡迎來到烏菲茲。今天你把這裡當成美術館，但我設計它時，首先想到的其實是公爵的辦公制度、城市空間與權力的表達。',appearanceSources:[vasariPortrait],topics:[
  {id:'building',question:'烏菲茲原本就是美術館嗎？',answer:'不是。1560 年起，我受柯西莫一世委託設計集中辦公的宮殿，讓原本分散的行政機構聚集在這裡。兩列建築與長庭院共同構成城市尺度的空間，直到我去世後，工程才由後繼者完成。後來的藝術收藏讓它逐漸成為今天的美術館。',sources:[uffizi,vasariDuke]},
  {id:'style',question:'你為什麼設計長長的柱廊？',answer:'庭院兩側以反覆排列的建築單元統一原本零散的街區，底層柱廊、主要樓層與上部開放廊道有不同作用。多立克式細部、規律比例及遠端朝河開放的視線，把建築、行走與城市空間組合為整體。',sources:[uffizi]},
  {id:'corridor',question:'空中走廊是怎麼來的？',answer:'1565 年，柯西莫一世為兒子法蘭切斯科的婚禮委託我興建通往碧提宮的高架通道。工程在約五個月內完成，跨越老橋、穿過建物並繞過曼內利塔。它讓公爵一家能離開街道，在住宅與政府宮殿間行走。',sources:[vasariCorridor]},
  {id:'lives',question:'《藝苑名人傳》是什麼？',answer:'我整理藝術家的生平、作品和傳聞，初版於 1550 年出版，1568 年出版擴充版，增加藝術家肖像及更多人物。我希望讀者理解藝術如何歷經不同世代發展。書中也反映我所處時代及偏重佛羅倫斯的觀點，不能把每個敘述當成毫無偏差的史實。',sources:[vasariLives,vasariDuke]},
  {id:'dome',question:'百花大教堂的穹頂壁畫也是你的作品嗎？',answer:'在柯西莫一世委託下，我於 1572 年開始參與穹頂《最後的審判》的大壁畫工程。1574 年去世前未能完成，費德里科・祖卡里及其他工作者繼續繪製，直至 1579 年。這同樣是一項眾人合作的藝術工程。',sources:[dome,vasariDuke]},
  {id:'portrait',question:'你的肖像從哪裡來？',answer:'1568 年《藝苑名人傳》的版畫中保存了我的肖像，另有十六世紀晚期畫像。現代遊戲採用這些圖像作外形參考，配上原創服裝、手稿與手勢；並非精確重現真人或真實談話。',sources:[vasariPortrait,vasariLives]}
 ]},
 {id:'dante',name:'但丁',italian:'Dante Alighieri',life:'1265–1321',role:'詩人・作家・佛羅倫斯流亡者',sceneIds:['outdoor'],place:'佛羅倫斯舊城・但丁故居博物館街區',greeting:'旅人，你好。你走在我熟悉的佛羅倫斯舊城街區，但今天的房屋並不都是我生前的樣子。如果想知道這座城市如何進入我的詩歌，可以問我。',appearanceSources:[dantePortrait],topics:[
  {id:'florence',question:'你的佛羅倫斯是什麼樣子？',answer:'十三世紀末的佛羅倫斯經濟快速發展，商人與行會日益重要，街上仍有塔屋、工坊和教堂。另一方面，政治派系激烈爭鬥，公民也面對社會階層與權力的矛盾。這些生活經驗深刻影響我的作品。',sources:[danteCity,danteBio]},
  {id:'exile',question:'你為什麼離開佛羅倫斯？',answer:'我曾參與共和城市的政治生活，1300 年擔任執政官之一。白派與黑派的衝突在 1301 年後惡化，我於 1302 年被判刑與放逐，沒有回到故鄉定居。流亡期間我仍然關心佛羅倫斯，也將對城市的失望和期待寫進作品。',sources:[danteBio,danteCity]},
  {id:'comedy',question:'《神曲》是在描述什麼？',answer:'詩中的旅人穿過地獄、煉獄與天堂，在旅途中遇見古代及同時代的人物，思考倫理、選擇、公正與信仰。那既是想像的旅程，也是對人生、政治和精神世界的探索。我以義大利俗語寫作，使作品得以跨越當時拉丁文學的界線。',sources:[dantePoem,danteBio]},
  {id:'beatrice',question:'貝雅特麗齊對你有什麼意義？',answer:'貝雅特麗齊在我的《新生》與《神曲》中具有重要地位，從年輕時的情感經驗逐漸成為思想和靈性旅程的象徵。閱讀時可以分辨文學形象與可由史料確定的生平，不宜把詩中所有敘述都當成日常生活紀錄。',sources:[danteBio,dantePoem]},
  {id:'house',question:'今天的但丁故居真是你原來的房子？',answer:'今天的但丁故居博物館位在我家族曾經生活的舊城街區，地址是 Via Santa Margherita 1，展示我的時代與生平。這不代表現存房屋的每面牆、每個房間都是我生活時的原物。本遊戲在附近街道呈現歷史情境，沒有假造一間室內。',sources:[danteHouse,src('但丁故居博物館：導覽主題','https://www.museocasadidante.it/en/tours/of-dante-house/')]},
  {id:'portrait',question:'為什麼你總是穿紅袍戴桂冠？',answer:'這種形象是後世紀念我的方式之一。1465 年，多梅尼科・迪・米凱利諾為百花大教堂創作一幅畫，把我、佛羅倫斯以及《神曲》的三個世界畫在一起，桂冠寄託詩人的榮譽與歸鄉願望。因此遊戲中的紅袍、帽子、書本和桂冠是歷史圖像的意象，不是聲稱我的每日穿著。',sources:[dantePortrait]}
 ]}
]
