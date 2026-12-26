from pathlib import Path
import json, math
R=Path(__file__).resolve().parents[1]
geo=json.loads((R/'src/content/giotto-footprints.json').read_text());cz=geo['center'][1]-geo['door'][1]
# local Three x,z; each rest gate at (-4,-4). One lap per level; 414 actual risers.
corners=[(-4,-4),(4,-4),(4,4),(-4,4),(-4,-4)]
levels=[0,104,208,312,414]
segments=[]; step=0
for n in range(4):
 for i in range(4):
  a,b=corners[i:i+2]; dx=(b[0]-a[0])/8;dz=(b[1]-a[1])/8
  t=26 if n<3 else (26 if i<2 else 25)
  p=(a[0]+dx*.8,a[1]+dz*.8);q=(b[0]-dx*.8,b[1]-dz*.8)
  for u,v,k in [(a,p,0),(p,q,t),(q,b,0)]:
   segments.append({'a':u,'b':v,'from':step,'to':step+k})
   step+=k
assert step==414
official='https://duomo.firenze.it/en/58/giotto-s-bell-tower'
history='https://duomo.firenze.it/en/opera-magazine/post/11928/giotto-s-bell-tower-a-masterpiece-of-art-and-a-symbol-of-florence'
bells='https://duomo.firenze.it/en/opera-magazine/post/5191/the-bells-of-giotto-s-bell-tower'
stories=[
 ('entry','喬托的鐘樓',0,'1334年，佛羅倫斯大教堂工程由喬托接任主持，並開始興建獨立鐘樓。他於1337年去世後，安德烈亞・皮薩諾繼續施工。最後由弗朗切斯科・塔倫蒂於1359年完成。鐘樓與教堂以白色、綠色和粉紅色大理石呼應。現今從東面 Portal 進入；門楣上有羔羊浮雕與三座白石人物雕像，原作保存於大教堂博物館。鐘樓是一座獨立塔，與教堂相隔窄巷。',history),
 ('rest1','第一處休息平台・昔日連橋',104,'外部的雕刻裝飾把人類的勞動、技術與知識寫成石頭故事：耕作、建築、音樂、天文等主題，反映中世紀佛羅倫斯對工藝及宇宙秩序的理解。原作雕刻現多保存於大教堂博物館。值得注意的是，塔的第二道雕刻帶曾有一扇門，通往一座連接大教堂的高架走道。門楣裝飾安德烈亞・皮薩諾的聖母懷抱聖嬰雕刻，稱為「搔癢聖母」。今天已無這座可通行的連橋；遊戲中朝北的封閉門龕是代表性的歷史提示，位置並非實測。',history),
 ('rest2','哥德式窗與城市',208,'向上攀爬後，厚重牆體逐漸以較大的哥德式窗開放。官方介紹指出上部三層為疊置的雙聯窗與三聯窗，使高塔外觀由紮實基座向輕盈的開放立面過渡。',official),
 ('rest3','鐘聲與城市生活',312,'鐘樓的鐘不僅召喚信徒，也曾以聲音為城市生活定時。現存鐘組的歷史跨越數世紀，今日仍是佛羅倫斯宗教與公共生活的聲音地標。',bells),
 ('roof','屋頂觀景台',414,'走完官方記載的414級台階，來到塔頂觀景台，面前是布魯內萊斯基的大圓頂及佛羅倫斯歷史中心。塔身高84.7公尺，底部約15公尺見方；這裡的街區景觀以公開城市建築資料重建。',official)]
out={'id':'giotto','name':'喬托鐘樓','model':'florence-giotto-interior.glb','entrance':{'x':geo['entrance'][0],'z':geo['entrance'][1],'radius':2.6},'entranceYaw':math.pi/2,'spawn':[4.85,cz],'exit':[5.85,cz],'yaw':math.pi/2,'floor':[[-5.3,-5.3],[5.3,-5.3],[5.3,5.3],[-5.3,5.3]],'obstacles':[],'tower':{'segments':segments,'rests':levels,'rise':82.6/414,'entry':[4.85,cz],'doorZ':cz},'highlights':[{'id':i,'name':n,'x':0,'z':0,'radius':6,'step':s,'story':st,'source':url} for i,n,s,st,url in stories],'sources':[{'title':'OSM east entrance node 4129833605','url':'https://www.openstreetmap.org/node/4129833605'},{'title':'OSM separate tower footprint 251650632','url':'https://www.openstreetmap.org/way/251650632'},{'title':'Opera del Duomo – entrance tympanum sculptures','url':'https://duomo.firenze.it/en/discover/opera-duomo-museum/the-halls/galleria-del-campanile/9201/scultori-vari-cristo-in-gloria-cristo-benedicente-e-due-profeti'},{'title':'Opera del Duomo – Giotto Pass entrance information','url':'https://duomo.firenze.it/en/725/giotto-pass'},{'title':'Photographic reference (not included in model)','url':'https://wherearethosemorgans.com/visiting-florence-duomo/'},{'title':'Opera del Duomo – Giotto’s Bell Tower','url':official},{'title':'Opera del Duomo – History','url':history},{'title':'Opera del Duomo – Bells','url':bells}],'accuracyNote':'依 OSM 東面入口與分離塔身，及官方15公尺方形塔、84.7公尺總高、414級及上部三層開窗觀景的公開資料重建。樓梯精準平剖面未獲可用測繪，四段方形迴旋、平台高度／分配、鐘與窗為可連續攀爬的原創代表性近似，非逐級考據或精確測量。'}
(R/'src/content/giotto-interior.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')

