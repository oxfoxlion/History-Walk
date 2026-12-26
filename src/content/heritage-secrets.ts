export type HeritageSecret={id:string;name:string;italian:string;date:string;x:number;z:number;triggerRadius:number;diameter:number;heading:number;inscription:string[];paragraphs:string[];sources:{title:string;url:string}[];accuracyNote:string}
export const heritageSecrets:HeritageSecret[]=[
 {id:'savonarola-plaque',name:'薩佛納羅拉紀念牌',italian:'Lapide a Girolamo Savonarola',date:'1498 年 5 月 23 日',x:42.473713,z:47.779830,triggerRadius:3.6,diameter:1.42,heading:-1.79,
 inscription:['QVI','XXIII MAGGIO','MCCCCXCVIII','FRA GIROLAMO','SAVONAROLA','MEMORIA'],
 paragraphs:[
  '在海神噴泉前低頭看，石板中嵌著一塊不起眼的紅色花崗岩圓牌。它標記了多明我會修士吉羅拉莫・薩佛納羅拉（1452–1498）生命結束的地方。這並非當年留下的遺物，而是後世為記念此事放置的標誌。',
  '1482 年，薩佛納羅拉到佛羅倫斯聖馬可修道院任教；1490 年回城後，他以《聖經》為中心發表演講，批評教會的腐敗、城市的奢華，以及他認為遠離信仰的生活方式。1491 年，他出任聖馬可修道院院長。他的宗教改革主張吸引許多支持者，也引起激烈反對。',
  '1494 年，法王查理八世入侵義大利，梅第奇家族的皮耶羅被逐出佛羅倫斯。城市重建共和政體之際，薩佛納羅拉透過講道倡議擴大公民議政，促成大議會的建立。1497 年的「虛榮之火」則反映他的道德改革走向強烈的禁慾主張。他既是宗教改革者，也是城市政治中的爭議人物。',
  '隨著佛羅倫斯內部派系對立及與教宗亞歷山大六世的衝突加深，他遭到絕罰和審判。1498 年 5 月 23 日，他與同為多明我會修士的多梅尼科・博恩維奇尼、席爾維斯特羅・馬魯菲，在領主廣場被處死。這塊圓牌提醒我們，文藝復興的佛羅倫斯不只有藝術與繁榮，也有激烈的宗教及政治辯論。',
  '市府指出，事件翌日有人在原地撒下花朵悼念。這個記憶演變成「La Fiorita」傳統：每年 5 月 23 日舉行紀念活動，將花瓣撒在紀念牌上，之後隊伍走向老橋，向阿諾河撒花。今日走到此地，不妨停下腳步，留意這個藏在日常街景中的城市記憶。'
 ],
 sources:[
  {title:'佛羅倫斯市府：La Fiorita 紀念傳統',url:'https://cultura.comune.fi.it/tradizioni-popolari/festivita-fiorentine/la-fiorita'},
  {title:'佛羅倫斯市府：紀念牌與歷史位置',url:'https://press.comune.fi.it/index.php/en/comunicato/502654'},
  {title:'Treccani 義大利百科：薩佛納羅拉',url:'https://www.treccani.it/enciclopedia/girolamo-savonarola_(Enciclopedia-machiavelliana)/'},
  {title:'Wikimedia Commons：紀念牌實景',url:'https://commons.wikimedia.org/wiki/File:SavonarolaPlaque_crop_gobeirne.jpg'},
  {title:'OpenStreetMap：紀念牌節點 6511055585',url:'https://www.openstreetmap.org/node/6511055585'}
 ],accuracyNote:'位置依公開 OpenStreetMap 節點投影至本城市座標，並以市府資料確認位於海神噴泉前。圓牌直徑與方向依照片近似估計，銘文為必要字樣的簡化重建，並非精密測繪。'}
]
export function nearbyHeritage(x:number,z:number):HeritageSecret|null{
 let found:HeritageSecret|null=null,nearest=Infinity
 for(const m of heritageSecrets){const d=Math.hypot(x-m.x,z-m.z);if(d<=m.triggerRadius&&d<nearest){nearest=d;found=m}}
 return found
}
