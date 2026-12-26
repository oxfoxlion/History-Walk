// Original Traditional Chinese interpretive texts. Construction dates, patrons,
// historical turning points and uncertain attributions are based on the
// linked museum/municipal/Opera del Duomo documentation, not invented anecdotes.
export type StorySection={title:string;text:string}
export type HistoricalStory={intro:string;sections:StorySection[];look:string;sources:{name:string;url:string}[]}
export const TOUR_STORIES:Record<string,HistoricalStory>={
 duomo:{
  intro:'如果你在十四世紀走到這裡，眼前還不會有那座紅色穹頂。這是一座佛羅倫斯人花了一百多年才完成主要結構的教堂，也是一個城市向世界證明自己的工程。',
  sections:[
   {title:'1296 年：佛羅倫斯決定蓋一座新主教座堂',text:'舊主教座堂聖雷帕拉塔（Santa Reparata）已無法彰顯當時蓬勃發展的佛羅倫斯。1296 年 9 月 8 日，新堂奠基，工程交給建築師阿諾爾福・迪・坎比奧（Arnolfo di Cambio）。他奠定建築基礎並開始外牆工程。十四世紀中葉，弗朗切斯科・塔倫蒂（Francesco Talenti）擴大原有計畫，形成今日長約 153 公尺的巨大三廊式空間。'},
   {title:'1420–1436 年：布魯內萊斯基的穹頂',text:'教堂主體逐漸成形，卻仍留下一個極難跨越的大八角形開口。菲利波・布魯內萊斯基（Filippo Brunelleschi）接下穹頂工程，運用內外雙層殼體、磚石砌法和肋骨系統，並設計提升建材的機械，讓工匠不必架設覆蓋整個跨距的傳統大型支架。1420 年開工，1436 年 3 月 25 日由教宗尤金四世主持教堂祝聖；同年八月穹頂工程完成。'},
   {title:'1478 年：教堂也曾是政治衝突的中心',text:'佛羅倫斯的藝術、銀行與宗教生活彼此交織，掌握龐大影響力的美第奇家族也有強勁對手。1478 年的帕齊陰謀發生於主教座堂，羅倫佐・德・美第奇的弟弟朱利亞諾遇害，羅倫佐則倖免。這個事件讓人看見，在壯麗的教堂與文藝復興藝術背後，城市的政治局勢仍十分不穩定。'},
   {title:'從 1443 年的時鐘，到 1887 年的外牆',text:'進入教堂後回頭，西側內牆上方有保羅・烏切洛（Paolo Uccello）於 1443 年繪製的巨大二十四小時鐘，金色星形指針以逆時針方向計時，從日落起算。穹頂內部的《最後的審判》由瓦薩里與祖卡里於 1572–1579 年創作。你現在看到的白、綠、粉紅大理石正立面反而很新：十九世紀由埃米利奧・德・法布里斯設計，路易吉・德爾・莫羅接續工程，1887 年 5 月 12 日正式揭幕。'}
  ],
  look:'在廣場比較紅磚穹頂、鐘樓、正立面構成的三種輪廓；靠近正門可進教堂，回頭找 1443 年的時鐘，再沿中央走道看穹頂和八角形唱詩班圍欄。模型的建築細節為近似還原。',
  sources:[{name:'Opera del Duomo｜主教座堂史',url:'https://duomo.firenze.it/en/discover/cathedral/'},{name:'Opera del Duomo｜布魯內萊斯基穹頂',url:'https://duomo.firenze.it/en/discover/dome'},{name:'Opera del Duomo｜穹頂工程完成',url:'https://duomo.firenze.it/en/opera-magazine/post/4649/il-30-agosto-1436-si-concludevano-i-lavori-della-cupola-di-brunelleschi'},{name:'Opera del Duomo｜帕齊陰謀',url:'https://duomo.firenze.it/en/opera-magazine/post/5894/the-pazzi-conspiracy'},{name:'Opera del Duomo｜烏切洛時鐘',url:'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/ingresso-storico/9065/paolo-uccello-affresco-quadrante-di-orologio-monumentale-tra-teste-di-carattere-1443'},{name:'Opera del Duomo｜唱詩班與壁畫',url:'https://duomo.firenze.it/en/opera-magazine/post/11098/the-marble-choir-of-the-florence-cathedral'},{name:'Opera del Duomo｜正立面歷史',url:'https://duomo.firenze.it/en/opera-magazine/post/6558/the-facade-of-florence-cathedral'}]
 },
 orsanmichele:{
  intro:'這棟看似一座石砌堡壘、又不像一般教堂的建築，原本是一座穀物市場。佛羅倫斯人把糧食安全、商業繁榮和信仰都放進同一個空間，也讓它成為雕塑藝術的一座露天展場。',
  sections:[
   {title:'1284–1350 年：一座為城市存糧的市場',text:'這裡原先有一座奉獻給聖米迦勒的小祈禱堂，名字 San Michele in Orto 指向昔日花園中的聖堂。十三世紀初，市政府把穀物交易搬到這個位置；約於 1284 年建造的早期市場柱廊在 1304 年火災中毀損。現存建築的市場柱廊於 1337 年開工，1350 年完成。義大利文化資產名錄將建築工程歸於尼里・迪・菲奧拉萬特（Neri di Fioravante）、本奇・迪・喬內（Benci di Cione）及弗朗切斯科・塔倫蒂，絲綢公會參與委託。上方高大樓層用於儲糧，以維持市民糧食供應。'},
   {title:'1347–1359 年：從穀物市場變為聖母聖堂',text:'舊市場旁一幅受到市民敬奉的聖母像已不復存在。1347 年畫家貝爾納多・達迪（Bernardo Daddi）繪製新的聖母子像；1359 年，雕塑家安德烈亞・迪・喬內，人稱奧爾卡尼亞（Orcagna），完成精雕細琢的大理石聖龕。十四世紀後半，地面層原有的市場拱廊被封閉、裝設彩窗，逐漸轉成教堂。1413 年，由於穀物重量已造成結構問題，上層也不再被允許存放糧食。'},
   {title:'十五世紀：行業公會用雕塑說話',text:'佛羅倫斯的公會共同委託十四座外牆雕像龕，各自安排象徵本行業的守護聖人。皮革、布料、絲綢等產業不只影響城市經濟，也資助藝術創作。例如多納太羅受委託於約 1411–1413 年創作《聖馬可》，又於約 1416–1417 年為盔甲與刀劍行業公會製作《聖喬治》。吉貝爾蒂、南尼・迪・班科與韋羅基奧等名家也留下作品。這些委託讓中世紀宗教雕塑逐步發展出文藝復興時期對人體、姿勢和空間的重視。'},
   {title:'今天：一棟同時是教堂與博物館的建築',text:'為了保護珍貴原作，二十世紀後期開始將部分雕塑移入博物館，外牆改以複製品呈現。真正的作品有些仍在樓上的雕塑博物館，部分收藏在巴傑羅國家博物館。從地面的禮拜堂到樓上的展覽，這棟建築本身就是佛羅倫斯商業與藝術歷史的年表。'}
  ],
  look:'觀察外牆四面封閉的哥德式拱窗與雕像龕。想像底層曾經敞開，商人交易穀物；樓上的大型窗戶背後曾是糧倉。',
  sources:[{name:'義大利文化部文化資產名錄｜建築沿革',url:'https://catalogo.cultura.gov.it/CulturalInstituteOrSite/ICCD_CF_1178014154561'},{name:'義大利文化部文化資產名錄｜建築設計歸屬',url:'https://catalogo.cultura.gov.it/detail/HistoricOrArtisticProperty/0900291770'},{name:'巴傑羅博物館｜奧爾桑米凱萊',url:'https://bargellomusei.it/en/museum/orsanmichele/'},{name:'巴傑羅博物館｜多納太羅與文藝復興',url:'https://bargellomusei.it/en/visit-itineraries/donatello-e-lalba-del-rinascimento/'},{name:'巴傑羅博物館｜聖馬可雕塑修復',url:'https://bargellomusei.it/multimedia/il-san-marco-di-donatello-storia-di-un-restauro-straordinario/'}]
 },
 signoria:{
  intro:'站在領主廣場上，眼前這座城堡般的舊宮並不是為某位國王而蓋。它原先是一個城市自治共和國的政府大樓，後來卻變成了美第奇家族的華麗宮殿。歷史上兩套截然不同的政治理想，都曾在這裡留下印記。',
  sections:[
   {title:'1299 年：自治共和國的市政堡壘',text:'佛羅倫斯的公會與城市政府需要一個容納執政官的場所。1299 年，市政府開始興建 Palazzo della Signoria，最早的建築核心一般歸於阿諾爾福・迪・坎比奧（Arnolfo di Cambio）的設計，但確切設計歸屬仍有不確定性。粗石外牆、城垛與高達約 95 公尺的塔樓，使這棟辦公大樓也具備防禦與象徵功能。塔樓沿用了既有的中世紀塔基，於十四世紀初逐步完成。'},
   {title:'1433、1494–1498 年：從美第奇被放逐到共和改革',text:'塔樓中有一間稱為 Albergetto 的小牢房。1433 年，美第奇家族的科西莫（老科西莫）曾被囚在此，之後遭到放逐，不久便返回佛羅倫斯。1494 年，美第奇家族又被逐出城市，共和政府重新運作。修士吉羅拉莫・薩佛納羅拉（Girolamo Savonarola）推動政治與宗教改革。1495 年，共和政府建造可供大議會使用的五百人大廳，讓更多市民代表參與決策。薩佛納羅拉後來也被關押在同一座塔內，1498 年在領主廣場被處決。'},
   {title:'1504 年：大衛像的真正政治意義',text:'米開朗基羅的大衛原本與主教座堂的雕塑計畫有關。然而在 1504 年 1 月 25 日，由達文西、波提且利等藝術家參與的委員會決定把作品放在舊宮入口。當時的佛羅倫斯共和國將大衛視為自主與力量的象徵。雕像於同年九月公開展示，後來移入學院美術館保存；廣場上的大衛是複製品。'},
   {title:'1540 年之後：共和政府大樓變為公爵宮',text:'科西莫一世・德・美第奇在 1540 年將家族住所遷入此處，並委託包含喬爾喬・瓦薩里在內的藝術家改造宮殿。原本的議會廳逐步成為彰顯公爵統治與軍事勝利的巨大儀式空間。宮廷日後移往阿諾河南岸的碧提宮，這座舊住所也因此得名 Palazzo Vecchio。直到今天，舊宮仍是佛羅倫斯的市政府所在地，部分空間同時向公眾開放為博物館。'}
  ],
  look:'抬頭找方形塔樓、城垛、粗石牆；從領主廣場望向舊宮入口，想像大衛像剛公開時，市民面前所呈現的共和政治象徵。',
  sources:[{name:'佛羅倫斯市政府｜舊宮建築與博物館',url:'https://florenceicare.comune.fi.it/scheda.html?cat=cat7&scheda=s_0022.dat'},{name:'佛羅倫斯市政府｜阿諾爾福塔',url:'https://bigliettimusei.comune.fi.it/31_torre-di-arnolfo/'},{name:'佛羅倫斯市政府｜塔樓歷史與 Albergetto',url:'https://cultura.comune.fi.it/index.php/system/files/2018-12/PV_Depliant%20Torre_ITA-ENG%2010-14.pdf'},{name:'佛羅倫斯市政府｜建築歷史資料',url:'https://pianostrutturale.comune.fi.it/materiali/06Cultura_2007/06-Allegato-Mazzanti.pdf'},{name:'學院美術館｜米開朗基羅《大衛》',url:'https://www.galleriaaccademiafirenze.it/en/artworks/david-michelangelo/'},{name:'市立博物館 MUS.E｜舊宮',url:'https://musefirenze.it/en/museum/museo-di-palazzo-vecchio/'}]
 },
 uffizi:{
  intro:'這座世界聞名的美術館，名稱的原義其實不是藝術，而是辦公室。它從一項美第奇政府的行政集中工程，慢慢變成王朝收藏的珍寶庫，最後成為向所有人開放的博物館。',
  sections:[
   {title:'1560 年：為公爵整合行政機關',text:'科西莫一世・德・美第奇希望將分散在老城的司法、行政和商業管理機構集中在同一個地點，於是委託建築師、畫家兼藝術史家喬爾喬・瓦薩里（Giorgio Vasari）設計烏菲茲。工程於 1560 年開始， 1574 年瓦薩里與科西莫一世相繼去世，其後由弗朗切斯科一世時期的建築師貝爾納多・布翁塔倫蒂（Bernardo Buontalenti）等人接續，於 1580 年左右完成。兩條長翼與向河岸開口的庭院，將原本細碎的中世紀街區變成井然有序的城市空間。'},
   {title:'1565 年：一條穿越城市上空的走廊',text:'弗朗切斯科一世與奧地利的喬萬娜結婚之際，科西莫一世委託瓦薩里建造連接舊宮、烏菲茲與碧提宮的通道。從公爵辦公處到南岸的住所，家族不必直接穿過一般市民所在的街道。這條瓦薩里走廊穿過建築、沿河岸而行，並越過老橋，成為美第奇家族將城市權力與私人生活連接在一起的實體象徵。'},
   {title:'1580 年代：辦公大樓開始收藏藝術',text:'在弗朗切斯科一世的主持下，最高層廊道逐步裝飾並陳列家族收藏，古代雕塑、繪畫與珍奇物品也在此匯聚。布翁塔倫蒂於 1580 年代設計著名的八角形寶庫 Tribuna，讓珍貴作品得以集中陳列。後來不同世代的收藏家不斷擴充這個空間，波提且利、李奧納多、拉斐爾、米開朗基羅等人的作品也逐步成為館藏的重要組成。'},
   {title:'1737、1769 年：收藏留給佛羅倫斯',text:'1737 年，美第奇家族的最後一位女性繼承人安娜・瑪麗亞・路易莎簽訂家族協議，將王朝藝術收藏留在佛羅倫斯，不讓它們隨統治權轉移而離開城市。其後接掌托斯卡尼的哈布斯堡—洛林王朝大公彼得・利奧波德於 1769 年正式向公眾開放畫廊。正因這些政治與收藏政策的轉折，今日遊客才能在原本的政府建築中欣賞數世紀的文化資產。'}
  ],
  look:'站在兩條長翼之間，觀察連續柱廊如何將視線引向阿諾河。注意底層拱廊、中層窗戶、上層長廊的不同層次；想像過往公爵如何沿較高處的廊道通行。',
  sources:[{name:'烏菲茲美術館｜建築設計與功能',url:'https://www.uffizi.it/en/artworks/ll-palazzo-degli-uffizi'},{name:'烏菲茲美術館｜博物館歷史',url:'https://www.uffizi.it/gli-uffizi/storia'},{name:'烏菲茲美術館｜瓦薩里走廊歷史',url:'https://www.uffizi.it/en/corridoio-vasariano/history'},{name:'烏菲茲美術館｜畫廊廊道',url:'https://www.uffizi.it/en/artworks/i-corridoi-di-galleria'},{name:'烏菲茲美術館｜十八世紀收藏與公共博物館',url:'https://www.uffizi.it/en/events/florence-and-europe'}]
 },
 ponte:{
  intro:'老橋最不像一座橋的地方，就是橋上有整排房屋。它曾是一條充滿肉舖與魚舖的市集，後來變成金匠與珠寶商的街道，更在兩次巨大的城市災難中留存了下來。',
  sections:[
   {title:'1333–1345 年：洪水之後的重建',text:'這個跨越阿諾河的位置自古便作為兩岸交通要道，早期橋梁多次受洪水破壞。1333 年的大洪水摧毀先前的橋，佛羅倫斯決定建一座更堅固的石橋。今日的老橋於 1345 年完工，市政府旅遊資料指出其設計可能出自塔代奧・加迪（Taddeo Gaddi），但不能確定。工程以三個較寬的石拱、較少的河中橋墩支撐橋面，並在兩側設店舖，使橋既是道路也是一座市集。'},
   {title:'1565 年：美第奇家族的高空通道',text:'科西莫一世委託瓦薩里建造連接舊宮、烏菲茲與碧提宮的空中走廊，老橋是其中最醒目的部分。走廊架在橋上原有店屋之上，使家族能在不同宮殿之間往返，不必穿過擁擠的橋上市場。它於 1565 年弗朗切斯科一世的婚禮前興建，也把一般市民使用的商業空間與宮廷的私人交通分隔在不同高度。'},
   {title:'1593 年：從肉舖、魚舖到珠寶商',text:'老橋早期的店家以販售肉品、魚類為主。1593 年，這些業者被金匠與珠寶商所取代，橋上的商業樣貌就此改變。沿路店舖長期擴建後形成今日不規則的外牆與突出河面的房屋。橋中央留著開放空間，1900 年立了雕塑家班韋努托・切利尼（Benvenuto Cellini）的紀念像，呼應這個地方的金工傳統。'},
   {title:'1944、1966 年：一座倖存的老橋',text:'1944 年第二次世界大戰期間，佛羅倫斯多座跨河橋梁在德軍撤退時遭到破壞，老橋則完整留存。1966 年阿諾河再次發生嚴重洪災，橋上店舖等部分遭受損害，橋體仍然屹立。漫步至橋中心眺望河岸時，不妨思考這座橋不只是美麗的旅遊景點，更是城市數百年交通、經商、生活和災後復原的見證。'}
  ],
  look:'觀察三道石拱、兩旁突出河面的小店與較上方的連續瓦薩里走廊。抵達橋面中央開口後，轉身比較阿諾河北岸與南岸。',
  sources:[{name:'佛羅倫斯市官方旅遊網站｜老橋建築、商業及災難史',url:'https://www.feelflorence.it/de/sehenswuerdigkeiten/ponte-vecchio'},{name:'烏菲茲美術館｜瓦薩里走廊沿革',url:'https://www.uffizi.it/en/corridoio-vasariano/history'},{name:'佛羅倫斯市官方旅遊網站｜其他橋梁與戰後重建',url:'https://www.feelflorence.it/it/punti-di-interesse/ponte-alle-grazie'}]
 },
 pitti:{
  intro:'從北岸穿越老橋走到這個廣場，會發現街道突然開闊，巨大的粗石立面佔據整片視野。碧提宮原先是另一個富商家族的宅邸，後來卻成為美第奇家族的新宮，並先後接待三個統治王朝。',
  sections:[
   {title:'十五世紀中葉：盧卡・碧提的私人住宅',text:'富有的佛羅倫斯銀行家盧卡・碧提（Luca Pitti）於十五世紀中葉委託興建位在波波里山坡旁的私人宅邸。檔案記載顯示宮殿在 1461 年前已存在；傳統說法將設計歸於布魯內萊斯基，並有研究認為可能由盧卡・凡切利（Luca Fancelli）執行，但現有史料不足以確認單一設計者。最初的宮殿較今天小得多，正立面只有七個主要窗間。粗鑿石材與宏大尺度充分表現其主人財富與社會地位。'},
   {title:'1549–1550 年：埃莉諾買下新宮',text:'科西莫一世的妻子、托雷多的埃莉諾（Eleonora di Toledo）在 1549–1550 年間從碧提家族購得這座宅邸及附近土地。官方資料對交易紀年有 1549 和 1550 兩種記載。原本居住的舊宮空間已不足以滿足宮廷需要，新住所可結合較大的建築與花園，既提供舒適生活，也成為展示家族地位的場所。埃莉諾積極參與規劃宮殿與波波里花園，1561 年起由建築師巴爾托洛梅奧・阿曼納蒂（Bartolomeo Ammannati）主導一項重要擴建工程，著名內庭也由他設計。'},
   {title:'十六至十八世紀：宮殿與花園共同擴大',text:'美第奇家族持續建設宮殿，瓦薩里走廊在 1565 年將它與烏菲茲及舊宮連接。宮殿後方的波波里花園與建築內庭互相呼應，逐漸成為歐洲宮廷園林的典範。1737 年美第奇王朝終結後，哈布斯堡—洛林王朝接掌托斯卡尼，繼續使用與改造宮殿。十八世紀末至十九世紀初，洛林家族將大量珍貴繪畫陳列在帕拉提納畫廊，使宮殿兼具居住與藝術收藏功能。'},
   {title:'1865–1919 年：從義大利王宮變為公共資產',text:'義大利統一後，碧提宮成為王室財產。1865–1871 年，佛羅倫斯曾是義大利王國首都，維托里奧・埃馬努埃萊二世就在這裡居住。1919 年，維托里奧・埃馬努埃萊三世將宮殿、廣場與波波里花園交給義大利國家。如今碧提宮是烏菲茲美術館群的一部分，包含帕拉提納畫廊、王室居室等多處展館，讓人從房間陳設與藏品理解不同王朝的生活。'}
  ],
  look:'站在廣場中央，看向綿延的粗石立面和中央/兩翼的建築比例，再想像早期只有七個主要窗間的住宅逐漸擴大為宮殿。注意花園位於宮殿背後山坡；本遊戲的宮殿與花園模型為近似還原。',
  sources:[{name:'烏菲茲美術館｜碧提宮歷史',url:'https://www.uffizi.it/en/pitti-palace/history'},{name:'烏菲茲美術館｜碧提宮介紹',url:'https://www.uffizi.it/en/pitti-palace'},{name:'烏菲茲美術館｜土星廳與十六世紀擴建',url:'https://www.uffizi.it/en/online-exhibitions/saturn-room-in-pitti-palace'},{name:'烏菲茲博物館出版資料｜早期建築與買賣',url:'https://shop.uffizi.it/wp-content/uploads/2022/04/9788833400075-PITTIeng_assaggio.pdf'},{name:'烏菲茲美術館｜帕拉提納畫廊',url:'https://www.uffizi.it/en/pitti-palace/palatine-gallery'}]
 }

 ,
 accademia:{
  intro:'在 Via Ricasoli 的米色街面、灰石門窗和深藍色展館標示後方，藏著米開朗基羅真正的《大衛》。這間博物館最初是藝術學院的教學收藏，今日保存文藝復興藝術、雕塑與音樂樂器。',
  sections:[
    {title:'1784 年：從藝術學院的教學收藏開始',text:'托斯卡尼大公彼得・利奧波德重組原有藝術學院，利用曾是聖馬太醫院及聖尼各老修院的建築空間，成立藝文教學收藏。學生可觀察繪畫與雕刻原作，逐步建立學院美術館的身份。這段歷史也解釋了今日館舍與美術學院及音樂學院相鄰的原因。'},
    {title:'1501–1504 年：原本應屬於大教堂的巨人',text:'米開朗基羅受大教堂委託，在先前被放棄的巨型石料中雕刻大衛。1504年專家委員會決定將它放在舊宮入口，佛羅倫斯以大衛面對強敵時的警覺與勇氣象徵城市的獨立。這尊作品連藝術家雕刻的底座高5.17公尺。'},
    {title:'1873–1882 年：將大衛搬進專用的展廳',text:'為了保護暴露於戶外的雕像，原作於1873年搬至學院美術館。建築師埃米利奧・德・法布里斯（Emilio De Fabris）設計後殿與圓形玻璃天窗，1882年展廳完工。館方今日讓觀眾沿著囚徒長廊走向大衛，從藝術家未鑿完的石面逐漸看見完整作品。'}
  ],
  look:'認出 Via Ricasoli 淺色立面、方形灰石框窗、深藍色博物館名牌與木門。走到遊戲標示的 58/60 號入口即可進入囚徒長廊，再步行前往半圓後殿與大衛圓頂展廳；原作大衛使用授權掃描衍生模型，其他雕塑與裝飾為原創近似。',
  sources:[{name:'學院美術館｜館史',url:'https://www.galleriaaccademiafirenze.it/en/the-galleria/'},{name:'館方｜大衛作品史與高度',url:'https://www.galleriaaccademiafirenze.it/en/artworks/david-michelangelo/'},{name:'館方｜2024 公開樓層圖',url:'https://www.galleriaaccademiafirenze.it/wp-content/uploads/2024/07/GAF_mappa_2024_EN.pdf'},{name:'館方｜入口與展廳公開參考',url:'https://www.galleriaaccademiafirenze.it/wp-content/uploads/2025/02/Galleria-Accademia-Fi-Social-History.pdf'}]
 },
 market:{
  intro:'聖洛倫佐附近的中央市場是一座十九世紀鐵、玻璃與石造建築。從街市走進它的傳統攤位，再上樓到現代美食區，可以看見佛羅倫斯的商業空間怎麼隨時間更新。',
  sections:[
    {title:'1874 年：城市現代化與集中市場',text:'佛羅倫斯十九世紀的城市改造興建新型集中市場，中央市場由建築師 Giuseppe Mengoni 設計，於1874年國際農業展期間開幕。工程結合鐵架與玻璃，把商品、攤位和採買動線集中進可透光的公共空間。'},
    {title:'2014 年：上層重新開幕的美食區',text:'2014年4月23日，建築的上層重新開幕，增加熟食與食品工坊，保留市場原有鐵玻璃結構，讓日常食材採買與旅客餐飲經驗能在同一座建築內並存。'}
  ],
  look:'由遊戲入口進入傳統生鮮市場，在一樓察看蔬果與食品攤位，再依室內提示前往樓上美食區。攤位與部分陳設為原創遊戲示意，不是即時營業資料。',
  sources:[{name:'佛羅倫斯市｜歷史市場',url:'https://www.comune.firenze.it/istruzione/imprese-e-commercio/mercati/mercati-storici'},{name:'中央市場官方',url:'https://www.mercatocentrale.com/florence/'},{name:'Archea｜2014 再設計',url:'https://www.archea.it/progetto/mercato-centrale-san-lorenzo/'}]
 }
}
