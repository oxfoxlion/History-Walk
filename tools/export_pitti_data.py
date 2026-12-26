"""Fetch Pitti Palace public outline and plaza, sample 2023 CC BY lidar.
Run with QGIS python-qgis-ltr.bat. Writes only pitti-palace.json.
"""
from pathlib import Path
import json, math, urllib.request, xml.etree.ElementTree as ET
import numpy as np
from pyproj import Transformer
from shapely.geometry import Polygon, Point
from shapely import contains_xy
ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8')); ox,oy=D['origin']
WGS=Transformer.from_crs(4326,3003,always_xy=True); LIDAR=Transformer.from_crs(3003,6707,always_xy=True)

def osm(url):
 req=urllib.request.Request(url,headers={'User-Agent':'HistoryWalk GIS prototype (public educational data)'}); raw=urllib.request.urlopen(req,timeout=35).read(); root=ET.fromstring(raw)
 nodes={n.attrib['id']:WGS.transform(float(n.attrib['lon']),float(n.attrib['lat'])) for n in root.findall('node')}
 ways={}
 for w in root.findall('way'):
  ways[w.attrib['id']]=[[round(nodes[nd.attrib['ref']][0]-ox,3),round(nodes[nd.attrib['ref']][1]-oy,3)] for nd in w.findall('nd')]
 for r in ways.values():
  if r[0]==r[-1]:r.pop()
 return ways
p=ROOT/'data/raw/florence/pitti-osm-outlines.json'
if p.exists(): shapes=json.loads(p.read_text(encoding='utf8'))
else:
 shapes=osm('https://api.openstreetmap.org/api/0.6/relation/1637338/full'); shapes.update(osm('https://api.openstreetmap.org/api/0.6/way/787858333/full')); p.write_text(json.dumps(shapes,indent=2),encoding='utf8')
rings=[shapes[id] for id in ['478064673','119009545','119009550','478064670']]
plaza=shapes['787858333']; shape=Polygon(rings[0],rings[1:]); piazza=Polygon(plaza)
assert shape.is_valid and piazza.is_valid
# Fixed direction derived from the endpoints of the longest continuous street facade.
A=np.array(rings[0][7]); B=np.array(rings[0][9]); tangent=(B-A)/np.linalg.norm(B-A); out=np.array([-tangent[1],tangent[0]])
# OSM point order verified against line orientation; front side toward plaza.
if not piazza.buffer(1).contains(Point(*(A+(B-A)*.5+out*12))):out=-out
L=float(np.linalg.norm(B-A)); center=A+(B-A)*.5

def wpt(u,v):return A+u*tangent+v*out

def load_tiles():
 raw=ROOT/'data/raw/florence/lidar2023'; result=[]
 for path in sorted((raw/'MDS').glob('*.ASC')):
  if not (raw/'MDT'/path.name).exists():continue
  with path.open() as f:
   h={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}; x0=h['xllcenter'];y0=h['yllcenter'];c=h['cellsize']; nx=int(h['ncols']);ny=int(h['nrows']);x,y=LIDAR.transform(ox+center[0],oy+center[1]);
   if not(x0-250<=x<=x0+nx*c+250 and y0-250<=y<=y0+ny*c+250):continue
   dsm=np.loadtxt(f,dtype=np.float32)
  with (raw/'MDT'/path.name).open() as f:
   ht={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))};dtm=np.loadtxt(f,dtype=np.float32)
  if ht!=h:continue
  result.append((x0,y0,c,dsm,dtm))
 return result
rasters=load_tiles()

def val(p,radius=1):
 x,y=LIDAR.transform(ox+float(p[0]),oy+float(p[1])); data=[]
 for x0,y0,c,s,t in rasters:
  i=round((x-x0)/c); j=s.shape[0]-1-round((y-y0)/c)
  if 0<=i<s.shape[1] and 0<=j<s.shape[0]:
   n=max(0,round(radius/c)); a=s[max(0,j-n):j+n+1,max(0,i-n):i+n+1];b=t[max(0,j-n):j+n+1,max(0,i-n):i+n+1];mask=(a>0)&(b>0)&np.isfinite(a)&np.isfinite(b)
   if mask.any():return float(np.median(a[mask])),float(np.median(b[mask]))
 return None

ground=[]
for u in np.linspace(4,L-4,40):
 a=val(wpt(u,2),.6)
 if a:ground.append(a[1])
base=float(np.median(ground)) if ground else 71
print('FACE',A.tolist(),B.tolist(),L,tangent,out,'ground',base)
for k in range(23):
 u=(k+.5)*L/23; samples=[val(wpt(u,-v),.7) for v in [1.4,2.6,4.0,6,9,12]]; print('bay',k,round(u,1),[(round(x-base,1),round(y-base,1)) for x,y in samples if x is not None] if all(s is not None for s in samples) else samples)
# Roof heights grid: store absolute roof above facade forecourt median terrain,
# 2.5 m grid in facade-aligned coordinate system. Boundary profiles chosen by modeler,
# roof samples represent terrain-following LiDAR roofs but game terrain is flat.
V=[((np.array(q)-A)@tangent,(np.array(q)-A)@out) for q in rings[0]]
roof=[]
for u in np.arange(math.floor(min(q[0] for q in V)/2.5)*2.5+1.25,max(q[0] for q in V),2.5):
 for v in np.arange(math.floor(min(q[1] for q in V)/2.5)*2.5+1.25,max(q[1] for q in V),2.5):
  p=wpt(u,v)
  if shape.buffer(-.6).contains(Point(*p)):
   a=val(p,.9)
   if a and a[0]-a[1]>1.5:roof.append([round(float(p[0]),3),round(float(p[1]),3),round(a[0]-base,2),round(a[1]-base,2)])
print('ROOF',len(roof),'percentiles',np.percentile(np.array(roof)[:,2],[0,10,25,50,75,90,100]).tolist() if roof else [])
edge=[]
for i,r in enumerate(rings):
 vals=[]
 # compute inside direction by testing both normals
 for a,b in zip(r,r[1:]+r[:1]):
  aq=np.array(a);bq=np.array(b);dv=bq-aq;length=np.linalg.norm(dv);tv=dv/length;nv=np.array([tv[1],-tv[0]]);mid=(aq+bq)*.5
  if not shape.contains(Point(*(mid+nv*1.2))):nv=-nv
  samples=[]
  for t in np.linspace(.2,.8,max(1,int(length/4))):
   for d in [1.3,2.4,3.8]:
    p=aq+dv*t+nv*d
    if not shape.contains(Point(*p)):continue
    a1=val(p,.7)
    if a1 and a1[0]-a1[1]>1.1:samples.append(a1[0]-base)
  vals.append({'a':a,'b':b,'length':round(float(length),2),'sampleCount':len(samples),'roofMedian':round(float(np.median(samples)),2) if samples else None,'roofP25':round(float(np.percentile(samples,25)),2) if samples else None})
 edge.append(vals)
# Piazza visit point centered, in polygon & safe clearance. Typical view toward facade.
for v in [28,25,22,18,15]:
 loc=wpt(L*.50,v)
 if piazza.buffer(-3).contains(Point(*loc)):break
assert piazza.buffer(-1).contains(Point(*loc))
visit={'x':round(float(loc[0]),3),'y':round(float(loc[1]),3),'z':round(-float(loc[1]),3),'clearanceM':round(float(piazza.boundary.distance(Point(*loc))),2),'distanceToFacadeM':round(float(shape.distance(Point(*loc))),2)}
# Pick broadly representative near eave for collision fallback; custom model supplies varied heights.
med=round(float(np.median(np.array(roof)[:,2])),2) if roof else 29
bounds=list(map(lambda v:round(v,3),shape.bounds));data={'id':'osmPitti1637338','name':'Palazzo Pitti','nameZh':'碧提宮','origin':D['origin'],'crs':'EPSG:3003 local metre east/north; Three z=-north','height':med,'heightStatus':'LiDAR DSM absolute roof above median facade forecourt DTM; game flat-ground reference' if roof else 'estimated','building':{'id':'osmPitti1637338','height':med,'heightStatus':'lidar-derived' if roof else 'estimated','polygons':[rings]},'polygons':[rings],'plaza':plaza,'bounds':bounds,'visit':visit,'front':{'a':A.tolist(),'b':B.tolist(),'lengthM':L,'tangent':tangent.tolist(),'outward':out.tolist(),'forecourtMedianGroundElevationM':round(base,2),'forecourtGroundRangeM':[round(min(ground),2),round(max(ground),2)] if ground else None},'edgeRoofElevations':edge,'roofSamples':roof,'model':'florence-pitti-palace.glb','source':'OpenStreetMap contributors (ODbL), Comune di Firenze LiDAR 2023 (CC BY 4.0), Uffizi Galleries palace history','sources':{'footprint':'https://www.openstreetmap.org/relation/1637338','plaza':'https://www.openstreetmap.org/way/787858333','osmLicense':'https://www.openstreetmap.org/copyright','surface':'https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','terrain':'https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','history':'https://www.uffizi.it/en/pitti-palace/history','architecture':'https://www.uffizi.it/en/online-exhibitions/saturn-room-in-pitti-palace','square':'https://www.feelflorence.it/en/points-interest/piazza-pitti','courtyard':'https://www.uffizi.it/en/pitti-palace/ammannati-courtyard'}}
(ROOT/'src/content/pitti-palace.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8');print('PITTI_DATA',bounds,visit,med)

