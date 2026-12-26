"""Generate the Vasari corridor playable footprint from the public OSM corridor relations.
Reference only: historical dimensions, route and current visitor direction from Uffizi.
The collision plan is a continuous simplified interior centerline, not a surveyed floor plan.
"""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET
from shapely import constrained_delaunay_triangles,make_valid
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import polygonize,unary_union
from shapely.affinity import translate
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]
CITY=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))
OX,OY=CITY['origin']
S=Transformer.from_crs(4326,3003,always_xy=True)
N={};W={};R={}
for p in (ROOT/'data/raw/florence/osm-expanded').glob('*.osm'):
    root=ET.parse(p).getroot()
    N.update({x.attrib['id']:(float(x.attrib['lon']),float(x.attrib['lat'])) for x in root.findall('node')})
    W.update({x.attrib['id']:x for x in root.findall('way')})
    R.update({x.attrib['id']:x for x in root.findall('relation')})
def nodes(w):
    ans=[]
    for item in w.findall('nd'):
        x,y=S.transform(*N[item.attrib['ref']]);ans.append((x-OX,y-OY))
    return ans
def rel(id):
    return unary_union(list(polygonize([LineString(nodes(W[m.attrib['ref']])) for m in R[id].findall('member') if m.attrib['type']=='way'])))
mapped=unary_union([rel(i) for i in ('21744598','21744599','21744601')])
# Midlines of the distinct present-day OSM corridor footprints: Uffizi access,
# westward riverside run, east side of the bridge and the Mannelli tower dogleg.
P=[(62,-126),(18,-251),(-7,-244),(-42,-228),(-133.6,-190.9),
   (-150.4,-225.7),(-169.5,-270.2),(-175,-272),(-181,-280.5),
   (-187.8,-290.7),(-181.6,-294.7),(-184.8,-303),(-190.9,-322.5),
   (-203.4,-341.6),(-223.6,-357.9),(-245.9,-379.1),(-265.7,-402.1),
   (-248.6,-424),(-265,-437.9),(-297,-454.5),(-331.8,-475.8)]
# The public corridor ends near the Grotto; a short representative garden landing
# leads to the game exit at the Pitti forecourt. No fictitious indoor tunnel to Pitti.
A=P[0];X,Y=A
def unit(a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy);return dx/l,dy/l
def rect(a,dir,t0,t1,half):
    dx,dy=dir; nx,ny=-dy,dx
    return Polygon([(a[0]+dx*t+nx*d,a[1]+dy*t+ny*d) for t,d in [(t0,-half),(t1,-half),(t1,half),(t0,half)]])
first=unit(P[0],P[1]);last=unit(P[-2],P[-1])
# D19 is a representative meeting gallery, not a surveyed chamber.
gallery=rect(P[0],first,-5.8,6.5,4.7)
garden=rect(P[-1],last,-2.0,12.0,4.1)
cl=LineString(P)
route=cl.buffer(1.85,cap_style=2,join_style=2,mitre_limit=2)
floor=unary_union([route,gallery,garden]).buffer(0)
assert floor.geom_type=='Polygon' and not floor.interiors
# Exact public map-derived building outlines used only for distant window views.
# View environment is simplified so it cannot occlude the walkable interior.
riverdata=json.loads((ROOT/'src/content/florence-expanded-landscape.json').read_text(encoding='utf8'))
water=unary_union([Polygon(p[0],p[1:]) for p in riverdata['water']])
# Include long river sightlines to Santa Trinita and Alle Grazie. More
# distant scenery is much lower detail than near-window surroundings.
river_vista=LineString([(-730,0),(-420,-100),(-150,-240),(350,-420)]).buffer(145)
view=cl.buffer(100).union(river_vista)
outline=view.buffer(20)
water=water.intersection(outline)
ground=outline.difference(water)
avoid=floor.buffer(1.2)
def polys(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    if hasattr(g,'geoms'):return [p for c in g.geoms for p in polys(c)]
    return []
def local(p):return [round(p[0]-X,3),round(p[1]-Y,3)]
def ring(p): return [local(x) for x in list(p.coords)[:-1]]
def triangles(g):
    ans=[]
    for poly in polys(g):
        for t in constrained_delaunay_triangles(poly).geoms:
            if t.area>0.000001:ans.append(ring(t.exterior))
    return ans
# Use actual source polygon plan dimensions. Distant geometry intentionally modest.
buildings=[]
for b in CITY['buildings']:
    for raw in b['polygons']:
        poly=make_valid(Polygon(raw[0],raw[1:]))
        if not poly.intersects(view) or poly.area<8:continue
        g=poly.intersection(view).difference(avoid).simplify(.28,preserve_topology=True)
        for z in polys(make_valid(g)):
            if z.area<9:continue
            h=min(30,max(3.5,b['height']))
            buildings.append({'id':b['id'],'height':h,'rings':[ring(z.exterior),*[ring(h) for h in z.interiors]],'triangles':triangles(z),
              'distanceM':round(z.distance(cl),1),'roofColor':b.get('roofColor'),'buildingColor':b.get('building:colour') or b.get('building:color')})
bridge_data=json.loads((ROOT/'src/content/florence-landscape.json').read_text(encoding='utf8'))
bridges=[]
for bridge in bridge_data['bridges']:
    poly=unary_union([Polygon(r) for r in bridge['rings']])
    if poly.intersects(view):
        bridges.append({'name':bridge['name'],'rings':[ring(p.exterior) for p in polys(poly)],
            'triangles':triangles(poly),'line':[local(p) for p in bridge['line']]})
# Notes are written in traditional Chinese as original educational text, not quotations.
URL='https://www.uffizi.it/en/corridoio-vasariano/history'
OPEN='https://www.uffizi.it/en/news/the-vasari-corridor-reopening'
GROTTO='https://www.uffizi.it/en/artworks/grotta-del-buontalenti'
GALLERY='https://www.uffizi.it/en/artworks/i-corridoi-di-galleria'
WINDOWS='https://shop.uffizi.it/wp-content/uploads/2022/04/9788833401430-VasarianCORRIDOR_eng_assaggio.pdf'
ACCESS='https://www.uffizi.it/en/corridoio-vasariano'
PITTI='https://www.uffizi.it/en/pitti-palace/history'
def highlight(id,name,world,radius,story,source):
    x,y=local(world);return dict(id=id,name=name,x=x,z=-y,radius=radius,story=story,source=source)
highlights=[
highlight('d19','烏菲茲・D19 集合館廊',P[0],8,'烏菲茲最初不是美術館。1560年科西莫一世命喬治・瓦薩里為佛羅倫斯官署設計新建築，讓不同行政機構集中於此；「Uffizi」正是辦公室的意思。美第奇收藏後來逐步搬入上層長廊，古代雕塑、肖像與天花裝飾構成侯爵的文化宣言。今日瓦薩里走廊的集合點位於館方的 First Floor（地面層上一層）D19 小禮拜堂，本場景以公開館廊資料重建代表性起始空間，而非該房間的精確複製。',GALLERY),
highlight('wedding','1565・婚禮與空中捷徑',(23,-236),12,'科西莫一世在兒子弗朗切斯科與奧地利的喬安娜聯姻之際命瓦薩里修築走廊。工程在短短五個月內完成，讓美第奇統治者不必穿過街上人潮，便能從碧提宮經老橋前往市政中心。這項跨越既有街廓的建築工程，既是私人通道，也是政權與城市規劃的象徵。',URL),
highlight('arno','阿諾河畔・統治者的視角',(-88,-209),12,'走廊沿阿諾河北岸延伸。窗外可觀察街道、河流及橋梁，與地面逛街完全不同。今日復原工程重新突顯歷史空間的簡潔，保留成列開窗；官方資料記載走廊中共有73扇窗，參觀者能從高處重新認識佛羅倫斯。本模型用實際公開地理輪廓及近似建物高度表現沿河窗景，非實拍影像。',URL),
highlight('ponte','老橋上方・空中走道',(-160,-247),10,'你此刻正走過老橋上方。地面是著名的橋上商店，腳下跨越阿諾河；高架走廊則服務統治家族。中央的大型西向窗組其實早在1860年為維克托・伊曼紐爾二世來訪而開設，並非流行傳說所稱的1938年才鑿出。今日仍能在不同方向欣賞城市的景色。',WINDOWS),
highlight('mannelli','曼內利塔・為何走廊轉彎？',(-187.8,-289.5),9,'走廊抵達老橋南端時不沿著一條直線繼續。它繞過仍然立於街角的曼內利塔，在城市原有建築之間找出高架通道的位置。實際走這段曲折的路，便可理解這不是為了美觀而設計的筆直軸線，而是一項穿越已存在街廓的快速工程。',URL),
highlight('felicita','聖費莉奇塔教堂',(-191,-323),10,'走廊在阿諾河南岸經過聖費莉奇塔教堂，歷史上統治家族可從高處眺望宗教空間，不必與街上的訪客走同一條路。瓦薩里將宮殿、商業街、橋梁與教堂納入同一條連續通道，使從市政權力中心到私人住所的旅程在空中完成。',URL),
highlight('selfport','從宮廷通道到自畫像收藏',(-230,-364),12,'瓦薩里走廊後來成為烏菲茲收藏的展示空間。十七世紀萊奧波爾多・德・美第奇樞機主教發展藝術家自畫像收藏；從1970年代至2016年，許多自畫像曾在此展出。2016年閉館施工，2024年12月重新向一般訪客開放，現代修復後突出通道原本樸素的建築與窗景。因此本場景也不擅自掛上未經核實的作品。',OPEN),
highlight('boboli','波波里花園出口・布翁塔倫蒂石窟',(-329,-474),12,'遊客沿今日單向路線穿過走廊，最後在波波里花園的布翁塔倫蒂石窟附近離開，再前往碧提宮。石窟的起源與1551年開始的供水計畫有關，後來逐步發展為裝飾繁複的園林建築。這裡把城市行政權力所在的烏菲茲與美第奇家族私人宮殿及花園連在一起。遊戲中的花園出口是原創近似轉場。',GROTTO)]
END=P[-1];endworld=(END[0]+last[0]*7,END[1]+last[1]*7)
endlocal=local(endworld)
yaw=math.atan2(-first[0],first[1])
def obs(a,direction,t,d,radius):
    ux,uy=direction; x,y=local((a[0]+ux*t-uy*d,a[1]+uy*t+ux*d))
    return {'x':x,'z':-y,'radius':radius}
obstacles=[obs(P[0],first,t,d,.35) for t in (-4.7,3.4) for d in (-4.3,4.3)]+[obs(P[-1],last,t,d,.42) for t in (3.5,9.3) for d in (-3.30,3.30)]
manifest=dict(id='uffizi',name='烏菲茲與瓦薩里空中走廊',model='florence-vasari-corridor.glb',
    entrance=json.loads((ROOT/'src/content/uffizi-exterior.json').read_text(encoding='utf8'))['entry'],spawn=[0,0],exit=[-first[0]*2,first[1]*2],yaw=yaw,
    floor=ring(floor.exterior),obstacles=obstacles,highlights=highlights,
    centerline=[local(p) for p in P],lengthM=round(cl.length,1),
    otherExit={'x':endlocal[0],'z':-endlocal[1],'worldX':-426.237,'worldZ':520.331,'radius':5.0,'name':'前往碧提宮廣場'},
    sources=[{'title':'烏菲茲官方走廊歷史','url':URL},{'title':'走廊 2024 年復原重開說明','url':OPEN},{'title':'走廊今日集合點與訪客路線','url':ACCESS},{'title':'烏菲茲收藏館廊','url':GALLERY},{'title':'石窟歷史','url':GROTTO},{'title':'官方出版品：1860年中央窗組研究','url':WINDOWS},{'title':'碧提宮歷史','url':PITTI},*[{'title':'OSM 公開走廊輪廓 © OpenStreetMap contributors (ODbL)','url':'https://www.openstreetmap.org/relation/'+i} for i in ('21744598','21744599','21744601')]],
    accuracyNote='依公開 OSM 地理輪廓擬合走廊中心線，包含沿河段、老橋上層、繞曼內利塔、聖費莉奇塔至波波里出口；目前以水平連續走廊模擬實際不同樓層與落差。官方 Uffizi 到石窟約 760 公尺，模型長度為投影路線近似值，館內 D19 起始房間、窗位置、裝飾和高架高度皆非測量。末端為近似花園轉場，經出口傳送到現有碧提宮廣場；未重建全館、地下及非公開區域。遊戲窗景與街道共用同一套即時城市模型、河岸和橋梁，再依模擬的走廊樓層調整視點；高架樓層仍為近似值，並非照片貼皮。')
# Collision validation: every point on the centerline has >=1m clearance within polygon.
checks=[floor.boundary.distance(cl.interpolate(d)) for d in range(0,int(cl.length)+1)]
assert min(checks)>=1.0,('collision gap',min(checks))
# One physically separated terracotta tile grid; clip all panels to the
# actual indoor polygon so corner and gallery transitions have no overlaps.
indoor=floor.difference(garden)
step=.72;cells=set()
for area in [gallery]+[LineString([a,b]).buffer(2.45) for a,b in zip(P,P[1:])]:
    minx,miny,maxx,maxy=area.bounds
    for gx in range(math.floor(minx/step),math.floor(maxx/step)+1):
        for gy in range(math.floor(miny/step),math.floor(maxy/step)+1):
            cells.add((gx,gy))
floorTiles=[]
for gx,gy in sorted(cells):
    t=box(gx*step+.012,gy*step+.012,(gx+1)*step-.012,(gy+1)*step-.012)
    if not indoor.intersects(t):continue
    q=indoor.intersection(t)
    for poly in polys(q):
        if poly.area>.018:floorTiles.append({'ring':ring(poly.exterior),'color':(gx*31+gy*17)%5})
assets={'floorTiles':floorTiles,'floor':manifest['floor'],'floorTriangles':triangles(floor),'path':manifest['centerline'],
    'gallery':ring(gallery.exterior),'garden':ring(garden.exterior),'gardenTriangles':triangles(garden),
    'groundTriangles':triangles(ground),'waterTriangles':triangles(water),'waterRings':[ring(p.exterior) for p in polys(water)],
    'buildings':buildings,'bridges':bridges,'startDir':first,'endDir':last,
    'mappedLength':round(cl.intersection(mapped.buffer(1.0)).length,2),'length':cl.length}
(ROOT/'assets/blender/vasari-scene-data.json').write_text(json.dumps(assets,ensure_ascii=False,separators=(',',':')),encoding='utf8')
(ROOT/'src/content/vasari-interior.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print('CORRIDOR length',round(cl.length,2),'within public OSM footprint+1m',assets['mappedLength'],'floor polygon',len(manifest['floor']),'min center clearance',round(min(checks),2),'exterior render proxy units',len(buildings),'otherExit',endlocal)

