"""Seasonal original placements referencing documented public Florence plaza
tree/light tradition. Not a survey of the live 2026 installations."""
import json,math
from pathlib import Path
from shapely.geometry import Point,Polygon,LineString
from shapely.ops import unary_union
R=Path(__file__).resolve().parents[1]
city=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));land=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'));life=json.loads((R/'src/content/florence-city-life.json').read_text(encoding='utf8'))
# All tree footprints stay out of mapped building/water and several metres
# away from entrances, tour stops, fountain, tram or monument.
trees=[
 {'id':'duomo','name':'Piazza del Duomo / San Giovanni','x':-28,'z':-318.5,'height':10.0,'radius':2.15},
 {'id':'repubblica','name':'Piazza della Repubblica','x':-91,'z':-184,'height':8.5,'radius':1.95},
 {'id':'novella','name':'Piazza di Santa Maria Novella','x':-448,'z':-388,'height':8.2,'radius':1.9},
 {'id':'signoria','name':'Piazza della Signoria seasonal recreation','x':42,'z':21,'height':6.8,'radius':1.65},
 {'id':'piazzale','name':'Piazzale Michelangelo','x':827,'z':768,'height':7.5,'radius':1.75}
]
bpolys=[Polygon(p[0],p[1:]).buffer(0) for b in city['buildings'] for p in b['polygons']]
for t in trees:
 p=Point(t['x'],-t['z']);near=[g for g in bpolys if g.bounds[0]<p.x+50 and g.bounds[2]>p.x-50 and g.bounds[1]<p.y+50 and g.bounds[3]>p.y-50]
 t['buildingClearance']=round(min([g.distance(p) for g in near]+[50]),2)
 assert t['buildingClearance']>t['radius']+2
# String lights over actual mapped pedestrian shopping street segments. Use
# nearest opposing facade intersections, not invented support poles.
def street_span(x,n,name):
 a=Point(x,n);line=LineString([(x,n-18),(x,n+18)])
 near=[g for g in bpolys if g.bounds[0]-1<x<g.bounds[2]+1 and g.bounds[1]<n+18 and g.bounds[3]>n-18]
 cross=unary_union(near).intersection(line)
 ys=[]
 for q in getattr(cross,'geoms',[cross]):
  if q.geom_type=='LineString':ys.extend(v[1] for v in q.coords)
  elif q.geom_type=='Point':ys.append(q.y)
 lo=[v for v in ys if v<n];hi=[v for v in ys if v>n]
 if not lo or not hi:return
 low=max(lo);high=min(hi)
 if not 3.8<high-low<15:return
 return {'name':name,'a':[round(x,3),round(-low-.06,3)],'b':[round(x,3),round(-high+.06,3)],'height':6.35,'sag':.62}
spans=[]
for x,n,name in [(-48,159.8,'Via degli Speziali'),(-29,160.6,'Via degli Speziali'),(-12,161,'Via degli Speziali'),(20,160.9,'Via del Corso'),(40,160.5,'Via del Corso'),(59,160.2,'Via del Corso'),(80,159.5,'Via del Corso'),(103,160.2,'Via del Corso'),(125,161.3,'Via del Corso'),(143,162.0,'Via del Corso'),(165,163.2,'Via del Corso'),(190,163.9,'Via del Corso'),(-200,293.2,'Via dei Pecori'),(-177,293.1,'Via dei Pecori'),(-156,293.6,'Via dei Pecori'),(-125,296.6,'Via dei Pecori'),(-102,299.9,'Via dei Pecori')]:
 v=street_span(x,n,name)
 if v:spans.append(v)
# Wall wreaths mount above selected actual shopfronts, no entrance obstruction.
shops=life['shops'];print('shop keys',list(shops))
placements=next((v for k,v in shops.items() if isinstance(v,list) and v and 'wall' in v[0]),[])
wreaths=[]
for s in placements:
 x,n=s['wall'];nx,ny=s['normal']
 if not ((-145<x<-56 and 103<n<210) or (-20<x<80 and -65<n<-10) or (-510<x<-410 and 360<n<450)):continue
 if any(math.hypot(x-v['x'],n+v['z'])<10 for v in wreaths):continue
 wreaths.append({'x':round(x+nx*.24,3),'z':round(-n-ny*.24,3),'yaw':math.atan2(nx,-ny),'height':3.85})
 if len(wreaths)>=15:break
out={'trees':trees,'spans':spans,'wreaths':wreaths,'sources':['https://www.comune.firenze.it/novita/notizie/natale-2026-tutti-gli-appuntamenti','https://www.comune.firenze.it/novita/area-stampa/comunicati-stampa/firenze-illumina-il-natale-2026-la-sindaca-funaro-anche','https://www.comune.firenze.it/istruzione/vivere-il-comune/eventi/evento-culturale/tradizionale-cerimonia-di-accensione-degli-alberi-di','https://www.openstreetmap.org/copyright'],'accuracy':'Optional seasonal recreation inspired by documented public plaza trees and street lighting, not survey of exact live installations.'}
(R/'src/content/florence-festive-layout.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
print('trees',trees,'spans',len(spans),'wreaths',len(wreaths))
