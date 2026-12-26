"""Licensed OSM rail/centreline geometry and explicitly interpreted SMN public platform widths.
Original station footprint in local EPSG:3003; rail-aligned orthonormal UV basis.
No live train schedule or exact platform height is asserted.
"""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET
from collections import defaultdict
from pyproj import Transformer
from shapely.geometry import Polygon,LineString,box
from shapely.ops import unary_union
R=Path(__file__).resolve().parent.parent
D=json.loads((R/'src/content/tram-station.json').read_text(encoding='utf8'));ox,oy=D['origin']
C=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'))
base=(-650.,700.);norm=math.hypot(.932,.362);T=(.932/norm,.362/norm);N=(-T[1],T[0])
def uv(q):
 dx=q[0]-base[0];dy=q[1]-base[1];return (dx*T[0]+dy*T[1],dx*N[0]+dy*N[1])
def xy(q):return (base[0]+q[0]*T[0]+q[1]*N[0],base[1]+q[0]*T[1]+q[1]*N[1])
def rnd(q):return [round(q[0],3),round(q[1],3)]
root=ET.parse(R/'data/raw/florence/smn-rail-terminal.osm').getroot();tf=Transformer.from_crs(4326,3003,always_xy=True)
nodes={}
for q in root.findall('node'):
 x,y=tf.transform(float(q.attrib['lon']),float(q.attrib['lat']));nodes[q.attrib['id']]=uv((x-ox,y-oy))
ways={}
for w in root.findall('way'):
 tags={t.attrib['k']:t.attrib['v'] for t in w.findall('tag')};a=[nodes[n.attrib['ref']] for n in w.findall('nd') if n.attrib['ref'] in nodes]
 if len(a)>=2:ways[w.attrib['id']]=(tags,a)
# Platform refs 3/4 uniquely inferred from their documented adjacent platform ways.
inferred={'246189774':'3','246189775':'4','1570618748':'4'}
byref=defaultdict(list);refids=defaultdict(list)
for id,(tags,a) in ways.items():
 if tags.get('railway')!='rail':continue
 ref=tags.get('railway:track_ref') or inferred.get(id)
 if ref and (ref.isdigit() or ref=='1A') and min(v for u,v in a)<170:
  byref[ref].extend(a);refids[ref].append(id)
def sortpts(a):return sorted(set(a),key=lambda p:p[1])
track={ref:sortpts(a) for ref,a in byref.items()}
bounds=C['bounds'];city=Polygon([uv((bounds[0],bounds[1])),uv((bounds[2],bounds[1])),uv((bounds[2],bounds[3])),uv((bounds[0],bounds[3]))])
zone=box(-75,-3,112,590).intersection(city)
def lines(g):
 if g.is_empty:return []
 if g.geom_type=='LineString':return [[rnd(q)for q in g.coords]]
 return [a for l in getattr(g,'geoms',[])for a in lines(l)]
def rings(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [[[round(x,3),round(y,3)]for x,y in list(g.exterior.coords)[:-1]]]+[[[round(x,3),round(y,3)]for x,y in list(r.coords)[:-1]]for r in g.interiors]
 return []
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [rings(g)]
 return [p for q in getattr(g,'geoms',[])for p in polys(q)]
rails=[];mainids=set()
for ref,a in sorted(track.items(),key=lambda q:(float('1.5' if q[0]=='1A' else q[0]))):
 g=LineString(a).intersection(zone)
 for z in lines(g):
  if len(z)>1:rails.append({'ref':ref,'wayIds':refids[ref],'points':z,'terminal':True,'referenceInferred':ref in ('3','4')})
 mainids.update(refids[ref])
# Actual mapped switches/approach railway, visually represented without invented tracks.
for id,(tags,a) in ways.items():
 if tags.get('railway')!='rail' or id in mainids:continue
 if max(v for u,v in a)<300:continue
 for z in lines(LineString(a).intersection(zone)):
  if len(z)>1:rails.append({'ref':None,'wayIds':[id],'points':z,'terminal':False,'referenceInferred':False})
def interp(a,v):
 if v<=a[0][1]:return a[0][0]
 if v>=a[-1][1]:return a[-1][0]
 for (u0,v0),(u1,v1) in zip(a,a[1:]):
  if v0<=v<=v1:return u0+(u1-u0)*(v-v0)/max(.00001,v1-v0)
 return a[-1][0]
platids={'246084659':'1A','246084662':'12–13','246084663':'6–7','246084664':'11–12','246084665':'9–10','246084666':'1A–1','246084667':'14–15','246084668':'16','246084669':'10–11','246084670':'4','246084671':'8–9','246084672':'3','821229048':'2','821229049':'5','855068494':'17–18'}
pairs={'246084659':(None,'1A'),'246084662':('12','13'),'246084663':('6','7'),'246084664':('11','12'),'246084665':('9','10'),'246084666':('1A','1'),'246084667':('14','15'),'246084668':('16',None),'246084669':('10','11'),'246084670':('4','5'),'246084671':('8','9'),'246084672':('2','3'),'821229048':('2','3'),'821229049':('4','5')}
platforms=[]
for id,ref in platids.items():
 if id not in ways:continue
 _,a=ways[id];a=sortpts(a)
 v0=a[0][1];v1=a[-1][1]
 # Separate the common head-end pavement from individual slab fingers.
 if v0<1:v0=10.3
 elif 20<v0<24:v0=36.0
 if id=='855068494':
  poly=LineString(a).buffer(2.15,cap_style=2,join_style=2).intersection(zone)
  segments=lines(LineString(a).intersection(zone))
  platforms.append({'id':id,'ref':ref,'center':segments[0],'polygons':polys(poly),'v0':v0,'v1':v1,'edges':[],'peripheral':True})
  continue
 v1=min(v1,345 if id not in ['246084659','246084666','246084668','821229048','821229049'] else v1)
 sample=sorted(set([v0,v1]+[v for u,v in a if v0<v<v1]+[v0+j*3.5 for j in range(1,int((v1-v0)/3.5)+1)]))
 left=[];right=[];center=[]
 L,Rref=pairs[id]
 for v in sample:
  u=interp(a,v)
  low=interp(track[L],v)+1.83 if L in track else u-3.3
  high=interp(track[Rref],v)-1.83 if Rref in track else u+2.25
  if id=='246084659':low=max(low,-53.4)
  if id=='246084668':high=min(high,90.0)
  if id=='821229048':high=min(high,-27.12)
  if id=='821229049':low=max(low,-13.55)
  if high-low<2.3:raise RuntimeError(f'Platform too narrow {id} {v}: {low},{high}')
  left.append((low,v));right.append((high,v));center.append((.5*(low+high),v))
 poly=Polygon(left+right[::-1]).intersection(zone)
 # Keep legal station slab lengths and measured centrelines; edges inferred from mapped rail gaps.
 platforms.append({'id':id,'ref':ref,'center':list(map(rnd,center)),'mappedCenter':list(map(rnd,a)),'polygons':polys(poly),'edges':[list(map(rnd,left)),list(map(rnd,right))],'v0':round(v0,3),'v1':round(v1,3),'peripheral':False})
# Preserve actual neighboring buildings, including the mapped office on the west
# edge (OSM 443083475): inferred platform width must not overlap its footprint.
existing=[]
for b in C['buildings']:
 if b['id']=='osmStation3324492':continue
 for r in b['polygons']:
  q=Polygon([uv(p) for p in r[0]],[[uv(p)for p in h]for h in r[1:]])
  if q.is_valid and q.intersects(zone):existing.append(q.buffer(.15))
occupied=unary_union(existing)
for p in platforms:
 g=unary_union([Polygon(r[0],r[1:])for r in p['polygons']]).difference(occupied)
 p['polygons']=polys(g)
 p['edges']=[z for a in p['edges'] for z in lines(LineString(a).intersection(g.buffer(.025)))]
# Documented OSM footways joining platform 16 to the outer 17–18 platform.
linkids=['565561067','134577644','855068493','1364098180']
links=[]
for id in linkids:
 if id not in ways:continue
 a=ways[id][1];g=LineString(a).buffer(1.38,cap_style=1,join_style=2).intersection(zone)
 links+=polys(g)
heads=[[[[-14.05,.30],[90.18,.60],[90.18,10.3],[-14.05,10.3]]],[[[-53.9,22.4],[-26.8,22.2],[-26.8,36.0],[-53.9,36.0]]]]
# Original footprint with explicitly open public entry and rear passages.
wall_segments=[];door_segments=[];edge_map={}
for pi,poly in enumerate(D['stationPolygons']):
 for ri,ring in enumerate(poly):
  for i,(p,q) in enumerate(zip(ring,ring[1:]+ring[:1])):
   a,b=uv(p),uv(q);length=math.dist(a,b)
   if length<.025:continue
   cut=[]
   if ri==0 and i==8:cut=[(.20,.80)] # roof projection in front of mapped main entry
   if ri==0 and 33<=i<=58 and length>=2.7:cut=[(min(.45/length,.18),1-min(.45/length,.18))]
   if ri==0 and 64<=i<=70 and length>=2.6:cut=[(min(.4/length,.18),1-min(.4/length,.18))]
   if ri==0 and i==20:cut=[(.52,1.)] # actual secondary main node 10878226609, at adjacent vertex
   if ri==0 and i==21:cut=[(0.,.34)]
   solid=[];last=0
   for x,y in cut:
    if x>last+1e-5:solid.append([round(last,5),round(x,5)])
    door_segments.append({'a':rnd((a[0]+(b[0]-a[0])*x,a[1]+(b[1]-a[1])*x)),'b':rnd((a[0]+(b[0]-a[0])*y,a[1]+(b[1]-a[1])*y))})
    last=y
   if last<.99999:solid.append([round(last,5),1.])
   edge_map[f'{pi}:{ri}:{i}']={'solid':solid,'open':cut}
   for s,e in solid:
    aa=(a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s);bb=(a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e)
    g=LineString([aa,bb]).buffer(.26,cap_style=2)
    wall_segments+=polys(g)
# Four parked representative trains only on measured numbered centerlines.
trains=[
 {'ref':'10','type':'freccia','cars':8,'length':194,'start':17.5},
 {'ref':'11','type':'regional','cars':4,'length':94,'start':19.5},
 {'ref':'5','type':'regional','cars':5,'length':111,'start':18.0},
 {'ref':'14','type':'freccia','cars':8,'length':194,'start':18.0}
]
for tr in trains:
 tr['center']=[rnd((interp(track[tr['ref']],tr['start']),tr['start'])),rnd((interp(track[tr['ref']],tr['start']+tr['length']),tr['start']+tr['length']))]
 tr['collision']=polys(LineString(tr['center']).buffer(1.50,cap_style=2))
out={'originXY':base,'axisU':T,'axisV':N,'coordinateConvention':'UV local meters, game x = origin east + u*Ueast+v*Veast; z=-north. Source EPSG:3003.','stationFootprint':[[[rnd(uv(q))for q in r]for r in poly]for poly in D['stationPolygons']],'hallFootprint':[[[rnd(uv(q))for q in r]for r in poly]for poly in D['mainHallPolygons']],'heads':heads,'platforms':platforms,'links':links,'linkWayIds':linkids,'rails':rails,'trains':trains,'wallSegments':wall_segments,'doorSegments':door_segments,'edgeMap':edge_map,'entrance':{'uv':[28.8,-85.7],'actualDoorNode':'7973235374','actualDoorUV':[28.8,-70.48],'sideMainNode':'10878226609'},'heightNotes':'Representative platform top 0.62m above street datum; railhead 0.15m; actual RFI heights vary. Hall ramp fades from 0 to 0.62m between v=-70 and -36.','sources':{'osm':'https://www.openstreetmap.org/copyright','station':'https://www.openstreetmap.org/relation/3324492','rawBbox':'https://api.openstreetmap.org/api/0.6/map?bbox=11.2445,43.7752,11.2520,43.7805','officialRail':'https://www.rfi.it/en/stations/firenze-santa-maria-novella.html','plan':'https://www.grandistazioni.it/content/dam/gs_rail/allegati/grandistazioni_2014/ART106_FIS_PT.pdf','plan2025':'https://www.grandistazioni.it/content/dam/gs_rail/allegati/puds-2025/puds-2025/04%20-%20Firenze%20SMN-PUdS.pdf','frecciarossa':'https://www.trenitalia.com/en/connections/frecciarossa-1000.html'},'notes':'OSM 17 main terminal track centerlines, inferred 3 and 4 from adjacent platform names; peripheral 17–18 platform/footway mapped, unlabeled approach/switch lines kept visually where data within city extent. Actual rail alignments and platform centrelines are public data; slab widths, furniture, train parking and interior public room details are interpreted. No live timetable.'}
(R/'src/content/smn-terminal.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
print('SMN',len(rails),'rail segments',len(track),'main refs',sorted(track.keys()),len(platforms),'mapped platform centerlines',len(links),'link polygons',len(wall_segments),'wall strips',len(door_segments),'open spans',len(trains),'trains')