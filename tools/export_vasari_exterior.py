"""Public mapped Vasari Corridor exterior; use 2023 DTM/DSM to inform heights.
Exact OSM footprints where exposed; building interiors appear only as map trace.
Run with QGIS Python. Game ground remains the existing simplified flat city terrain."""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET
import numpy as np
from shapely import constrained_delaunay_triangles
from shapely.geometry import Polygon,LineString,Point,MultiPoint,GeometryCollection,box
from shapely.geometry.polygon import orient
from shapely.ops import polygonize,unary_union,triangulate,nearest_points
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]
C=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8')); ox,oy=C['origin']
I=json.loads((ROOT/'src/content/vasari-interior.json').read_text(encoding='utf8'))
P=json.loads((ROOT/'src/content/pitti-palace.json').read_text(encoding='utf8'))
WGS=Transformer.from_crs(4326,3003,always_xy=True);LIDAR=Transformer.from_crs(3003,6707,always_xy=True)
N={};W={};R={}
for f in (ROOT/'data/raw/florence/osm-expanded').glob('*.osm'):
 r=ET.parse(f).getroot()
 N.update({n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in r.findall('node')})
 W.update({w.get('id'):w for w in r.findall('way')});R.update({w.get('id'):w for w in r.findall('relation')})
def points(w):
 return [(a-ox,b-oy) for a,b in [WGS.transform(*N[n.get('ref')]) for n in w.findall('nd')]]
def rel(i):
 return unary_union([p for p in polygonize([LineString(points(W[m.get('ref')])) for m in R[i].findall('member') if m.get('type')=='way'])])
REPLACE={'osmR21745400','osmW1394832039','osmW1394832041'}
mNorth=rel('21744601');mBridge=rel('21744598');mSouth=rel('21744599')
mapped=unary_union([mNorth,mBridge,mSouth])
line=[(85,-114),(82,-123),(64,-121)]+[(x+62,y-126) for x,y in I['centerline']]
# The short final historical connection meets the actual eastern Pitti palace wing, not the
# player exit teleport. No fictitious exterior extension across Piazza Pitti.
palace=Polygon(P['polygons'][0][0],P['polygons'][0][1:]);end=nearest_points(Point(*line[-1]),palace)[1];endPoint=tuple(end.coords[0])
line.append(endPoint)
route=LineString(line)
buildings=[]
for b in C['buildings']:
 if b['id'] in REPLACE:continue
 for r in b['polygons']:
  p=Polygon(r[0],r[1:]).buffer(0)
  if p.intersects(mapped.buffer(1)):buildings.append(p)
occupied=unary_union(buildings)
# Keep existing Uffizi building/Vecchio and buildings that the historic corridor traverses.
# A 2cm join margin is smaller than a wall; model doesn't duplicate their full footprint.
vis=mapped.difference(occupied.buffer(.018)).buffer(0)
# Bridge endpoint is mapped as part of Mapped OSM corridor; existing jewelry shop roof remains.
# The Pitti endpoint itself meets palace's side wing via mapped wall/threshold.
regions=[('vecchio-link',mNorth.intersection(box(-1000,-142,1000,1000))),('uffizi-lungarno',mNorth.intersection(box(-1000,-1000,1000,-142))),('ponte',mBridge),('mannelli-santa-felicita',mSouth.intersection(box(-1000,-342,1000,1000))),('oltrarno',mSouth.intersection(box(-1000,-1000,1000,-342)))]
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [orient(g,sign=1)]
 return [p for z in getattr(g,'geoms',[]) for p in polys(z)]
# LiDAR samples are informative, not surveyed floor elevations. Samples on actual centreline.
raw=ROOT/'data/raw/florence/lidar2023'; rasters=[]
bounds=mapped.bounds
corners=[LIDAR.transform(x+ox,y+oy) for x in [bounds[0],bounds[2]] for y in [bounds[1],bounds[3]]]
X=[x for x,y in corners];Y=[y for x,y in corners]
for fn in (raw/'MDT').glob('*.ASC'):
 if not (raw/'MDS'/fn.name).exists():continue
 with fn.open() as f:
  hdr={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))};x0,y0,c=hdr['xllcenter'],hdr['yllcenter'],hdr['cellsize'];nx,ny=int(hdr['ncols']),int(hdr['nrows'])
  if min(X)>x0+nx*c or max(X)<x0 or min(Y)>y0+ny*c or max(Y)<y0:continue
  g=np.loadtxt(f,dtype=np.float32)
 with (raw/'MDS'/fn.name).open() as f:
  _=[f.readline() for _ in range(6)];r=np.loadtxt(f,dtype=np.float32)
 rasters.append((x0,y0,c,g,r,fn.name))
def sample(p):
 x,y=LIDAR.transform(p[0]+ox,p[1]+oy)
 for x0,y0,c,g,r,name in rasters:
  i=round((x-x0)/c);j=g.shape[0]-1-round((y-y0)/c)
  if 1<=i<g.shape[1]-1 and 1<=j<g.shape[0]-1:
   a=g[j-1:j+2,i-1:i+2];b=r[j-1:j+2,i-1:i+2];valid=(a>0)&(b>0)
   if valid.any():return float(np.median(a[valid])),float(np.median(b[valid]))
 return None
samples=[]
for dist in np.arange(0,route.length,3):
 p=route.interpolate(float(dist)); v=sample((p.x,p.y))
 if v:samples.append([round(p.x,3),round(p.y,3),round(v[0],2),round(v[1],2),round(v[1]-v[0],2)])
def rd(x):return round(float(x),3)
def ring(q):return [[rd(x),rd(y)] for x,y in list(q.coords)[:-1]]
def heights(kind,x,y):
 # These floor/eave levels are representative. The mapped river/garden terrain in the game
 # is simplified; road-facing facades and Ponte Vecchio must align with existing bridge shops.
 if kind=='vecchio-link':return (10.6,14.2)
 if kind=='uffizi-lungarno':return (5.25,8.9)
 if kind=='ponte':return (5.65,9.05)
 if kind=='mannelli-santa-felicita':return (5.8+max(0,min(1,(-y-280)/62))*1.9,9.3+max(0,min(1,(-y-280)/62))*1.9)
 # Southern corridor follows the observed terrain rise; exact floors are not surveyed.
 f=max(0,min(1,(-y-342)/136));floor=7.7-1.25*f
 return floor,floor+3.45
parts=[]
for kind,reg in regions:
 for g in polys(vis.intersection(reg).buffer(0)):
  if g.area<.8:continue
  g=g.simplify(.018,preserve_topology=True)
  p=orient(g,sign=1)
  # Roof has a central rise, generated from real outline boundary distance.
  x0,y0,x1,y1=p.bounds
  anchors=[]
  for x in np.arange(x0+1,x1,2.0):
   for y in np.arange(y0+1,y1,2.0):
    q=Point(x,y)
    if p.contains(q) and p.boundary.distance(q)>.45:anchors.append(q)
  roof=[]
  source=GeometryCollection([p.boundary,MultiPoint(anchors)]) if anchors else p
  for t in triangulate(source):
   for q in polys(t.intersection(p)):
    if q.area<1e-5:continue
    for tri in constrained_delaunay_triangles(q).geoms:
     if tri.area<1e-5:continue
     xyz=[]
     for x,y in list(orient(tri,sign=1).exterior.coords)[:-1]:
      floor,eave=heights(kind,x,y);z=eave+min(1.2,p.boundary.distance(Point(x,y))*.48)
      xyz.append([rd(x),rd(y),rd(z)])
     roof.append(xyz)
  rings=[ring(p.exterior)]+[ring(h) for h in p.interiors]
  wallRings=[[[x,y,*map(rd,heights(kind,x,y))] for x,y in r] for r in rings]
  parts.append({'kind':kind,'rings':rings,'wallRings':wallRings,'roofTriangles':roof,'area':rd(p.area)})
# Minimap trace distinguishes mapped route vs short interpreted internal link to the palace.
# OSM current mapped route broadly overlaps indoor recreation centerline, but historic
# end-to-end path is about 1 km, not all indoor segments playable or surveyed.
historical=[(82,-115),(82,-123),(64,-121),(62,-126),*line[4:]]
manifest={'model':'procedural / mapped dimensional exterior','replaceBuildingIds':sorted(REPLACE),'coordinateConvention':'x,north local EPSG:3003; world z=-north','sourceRelations':['21744598','21744599','21744601'],'source':'OpenStreetMap contributors ODbL; https://www.openstreetmap.org/copyright','officialHistory':'https://www.uffizi.it/en/corridoio-vasariano/history','officialVisit':'https://www.uffizi.it/en/news/the-vasari-corridor-reopening','terrainSource':'https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','mappedPolygons':[[ring(p.exterior)]+[ring(h) for h in p.interiors] for p in polys(mapped)],'trace':[[rd(x),rd(y)] for x,y in line],'traceLengthM':rd(route.length),'parts':parts,'lidarSamples':samples,'roofHeightNote':'LiDAR sampled surface and terrain data included; representative corridor floor/eave heights visually align to game bridge and flat terrain. Not surveyed floor heights. Existing apartment/Palazzo/Uffizi footprints retained where overlapping; unobstructed spans reconstructed. Historic route trace is not ground navigation or a claim of continuously playable interior.','landmarks':[{'name':'Palazzo Vecchio','x':85,'y':-114},{'name':'Uffizi','x':40,'y':-188},{'name':'Ponte Vecchio','x':-155,'y':-237},{'name':'Mannelli','x':-186,'y':-291},{'name':'Santa Felicita','x':-191,'y':-323},{'name':'Boboli / Palazzo Pitti','x':rd(endPoint[0]),'y':rd(endPoint[1])}]}
(ROOT/'src/content/vasari-exterior.json').write_text(json.dumps(manifest,separators=(',',':')),encoding='utf8')
print('VASARI_EXTERIOR',len(parts),'mapped area',round(mapped.area,1),'exterior area',round(sum(p['area'] for p in parts),1),'route length',round(route.length,1),'end distance',round(Point(*line[-2]).distance(end),2),'samples',len(samples))
for kind,reg in regions:
 q=[p for p in parts if p['kind']==kind];s=[x[4] for x in samples if reg.buffer(2).contains(Point(*x[:2]))]
 print(kind,'parts',len(q),'area',round(sum(p['area'] for p in q),1),'lidar roof minus DTM',np.percentile(s,[10,50,90]).tolist() if s else [])
