"""Surface-aware road polygons for History Walk.
Public municipal Aree stradali shapes delimit road land. OSM surface/width/lanes classify
actual centerlines and pedestrian areas. Untagged segments are explicitly marked inferred.
Tuscany 2023 orthophoto is used for visual classification QA only; not a game texture. Run finalize_road_surfaces.py afterwards for topology, station sidewalks, and separate evidence records."""
from pathlib import Path
from collections import defaultdict,Counter
import json,math,re,xml.etree.ElementTree as ET
from pyproj import Transformer
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.geometry.polygon import orient
R=Path(__file__).resolve().parents[1]
C=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));D=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'));P=json.loads((R/'src/content/pitti-palace.json').read_text(encoding='utf8'));L=json.loads((R/'src/content/florence-city-life.json').read_text(encoding='utf8'))
ox,oy=C['origin'];T=Transformer.from_crs(4326,3003,always_xy=True);extent=box(*C['bounds']);station=box(-835,515,-383,860)
def poly(rings):
 try:return Polygon(rings[0],rings[1:]).buffer(0)
 except:return Polygon()
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [orient(g,sign=1)]
 return [p for c in getattr(g,'geoms',[]) for p in polys(c)]
def lines(g):
 if g.is_empty:return []
 if g.geom_type=='LineString':return [g] if g.length>.5 else []
 return [p for c in getattr(g,'geoms',[]) for p in lines(c)]
def rings(g):
 return [[[round(x,3),round(y,3)] for x,y in list(r.coords)[:-1]] for r in [g.exterior,*g.interiors]]
def norm(s):return re.sub(r'[^a-z0-9]','',s.lower().replace('de’','dei').replace("de'","dei"))
def tag(w):return {x.get('k'):x.get('v') for x in w.findall('tag')}
N={};W={}
srcFiles=list((R/'data/raw/florence/osm-expanded').glob('*.osm'))+list((R/'data/raw/florence/gardens').glob('*.osm'))+[R/'data/raw/florence/tram-station-osm.osm']
for f in srcFiles:
 if not f.exists():continue
 r=ET.parse(f).getroot();N.update({n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in r.findall('node')});W.update({w.get('id'):w for w in r.findall('way')})
def points(w):
 return [(x-ox,y-oy) for x,y in [T.transform(*N[n.get('ref')]) for n in w.findall('nd')]]
kindMap={'asphalt':'asphalt','sett':'sett','cobblestone':'sett','unhewn_cobblestone':'sett','pebblestone':'sett','paving_stones':'paving','stone':'paving','concrete':'concrete','concrete:plates':'concrete','concrete:lanes':'concrete','fine_gravel':'gravel','gravel':'gravel','compacted':'gravel','ground':'gravel','dirt':'gravel','rock':'gravel'}
drive={'primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','service','trunk','trunk_link'}
walk={'pedestrian','footway','cycleway','path','steps','track'}
raw=[]
for ident,w in W.items():
 t=tag(w);h=t.get('highway')
 if h not in drive|walk or len(w.findall('nd'))<2 or any(n.get('ref') not in N for n in w.findall('nd')):continue
 # Underground station galleries and other covered/indoor routes are not outdoor pavement.
 if t.get('tunnel','no')!='no' or t.get('covered')=='yes' or t.get('indoor')=='yes' or t.get('location')=='underground':continue
 try:
  if float(t.get('layer','0'))<0:continue
 except:pass
 pts=points(w);l=LineString(pts)
 if not l.intersects(extent):continue
 cls=kindMap.get(t.get('surface',''))
 area=t.get('area')=='yes' and len(pts)>3 and pts[0]==pts[-1]
 raw.append((ident,t,pts,l,cls,area))
# Infer same-street surface only where a mapped majority is strong; don't call this surveyed.
votes=defaultdict(Counter)
for id,t,pts,l,cls,area in raw:
 if cls and t.get('name') and t['highway'] in drive|{'pedestrian'} and not area:votes[norm(t['name'])][cls]+=l.intersection(extent).length
# Municipal areas; geometry is actual public road land, no municipal surface attribute.
roadPolys=[poly([r['ring']]) for r in D['roads'] if len(r['ring'])>=3]
road=unary_union([x for x in roadPolys if not x.is_empty]).buffer(0)
bridge=unary_union([poly([r]) for b in D['bridges'] for r in b['rings']]).buffer(.12)
water=unary_union([poly([r]) for r in D['water']]).buffer(.02)
pitti=poly([P['plaza']]).buffer(.055)
green=unary_union([poly(a['rings']) for a in D['green']]).buffer(0)
# Only dedicated green area exclusions. Mapped urban roads through a grass-outline error
# retain their official extent where municipal road data exists.
ban=unary_union([bridge,water,pitti])
road=road.difference(ban).difference(green).buffer(0)
roadMargin=road.buffer(.30);PR=prep(roadMargin)
building=unary_union([poly(p) for b in C['buildings'] for p in b['polygons']]).buffer(.045)
fallbackLimit=extent.difference(unary_union([ban,green,building])).buffer(0)
def floatval(v):
 try:return float(re.search(r'[0-9]+(?:\.[0-9]+)?',v).group())
 except:return None
def width(t):
 k=t['highway'];w=floatval(t.get('width',''))
 if w:return max(.7,min(24,w))
 lanes=floatval(t.get('lanes',''))
 if k in drive:
  if lanes:return min(21,max(2.8,lanes*3.04+.65))
  if t.get('oneway') in ('yes','1','-1'):return 3.7
  return {'primary':7.3,'primary_link':5.1,'secondary':6.6,'secondary_link':4.8,'tertiary':6.1,'tertiary_link':4.6,'unclassified':4.9,'residential':4.8,'living_street':4.4,'service':3.3,'trunk':8.2}.get(k,5)
 return {'footway':1.65,'pedestrian':4.4,'cycleway':1.75,'path':1.3,'steps':1.65,'track':2.6}.get(k,1.6)
def classify(t,l,cls,area):
 if cls:return cls,'osm-surface'
 name=norm(t.get('name',''));v=votes.get(name,{})
 if v:
  best,n=v.most_common(1)[0]
  if n/sum(v.values())>=.80:return best,'inferred-same-road'
 k=t['highway'];mid=l.interpolate(.5,normalized=True)
 if k in drive:
  if station.contains(mid):return 'asphalt','inferred-station-aerial'
  if k in ('primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','trunk','trunk_link'):return 'asphalt','inferred-function'
  # Historic residential streets are varied; untagged narrow streets retain stone/neutral
  # without pretending the material is known.
  if -450<mid.x<440 and -390<mid.y<470:return 'paving','inferred-historic'
  return 'neutral','unknown'
 if k in ('pedestrian','steps','footway'):return 'paving','inferred-pedestrian'
 if k=='path' and green.contains(mid):return 'gravel','inferred-function'
 return 'neutral','unknown'
groups=defaultdict(list);records=[];counts=Counter();lengths=Counter();stationCounts=Counter();edges=[]
for ident,t,pts,l,cls,area in raw:
 k=t['highway'];name=t.get('name','');cl,confidence=classify(t,l,cls,area)
 # A mapped crossing is a marking on the same ground surface, not a new cobbled strip.
 if t.get('footway')=='crossing':continue
 w=width(t)
 if area:
  shape=poly([pts]).intersection(extent).difference(ban).difference(green).difference(building)
  if shape.area<.4:continue
  priority=0 if confidence=='osm-surface' else 4
  if k in drive:priority=1 if confidence=='osm-surface' else 4
 else:
  l=l.intersection(extent)
  if l.length<.8:continue
  # Road-area outline clipped to the actual lane estimated from tagged width or lanes.
  strip=l.buffer(w/2,cap_style=1,join_style=1,quad_segs=12)
  if not PR.intersects(strip) and k in walk:continue
  shape=strip.intersection(roadMargin)
  # Fill genuinely missing surveyed road polygons only for OSM carriageways and surface-tagged ways.
  if k in drive and confidence=='osm-surface':
   missing=strip.difference(roadMargin).intersection(fallbackLimit)
   if missing.area>.5:shape=shape.union(missing)
  shape=shape.difference(ban).difference(green).buffer(0)
  if shape.area<.35:continue
  priority=1 if confidence=='osm-surface' and k in drive else 2 if confidence=='osm-surface' else 3 if k in drive else 4
 if cl=='neutral':priority=5
 groups[(priority,cl)].append(shape)
 counts[(cl,confidence)]+=1;lengths[(cl,confidence)]+=l.length
 if l.intersects(station):stationCounts[(cl,confidence)]+=1
 records.append({'id':int(ident),'name':name,'class':k,'surface':t.get('surface',''),'material':cl,'confidence':confidence,'widthM':round(w,2),'lengthM':round(l.intersection(extent).length,1),'laneTag':t.get('lanes'),'widthTag':t.get('width'),'area':area})
 if k in drive and cl=='asphalt' and confidence=='osm-surface' and l.intersects(station) and (floatval(t.get('lanes','')) or 0)>=2:
  edges.append((l,t,w))
# Disjoint polygon partitions, including intersections. No stacked surfaces or coplanar overlaps.
byMaterial=defaultdict(list);used=Polygon()
priorityNames=['asphalt','paving','sett','concrete','gravel','neutral']
for rank in range(6):
 for mat in priorityNames:
  if not groups.get((rank,mat)):continue
  g=unary_union(groups[(rank,mat)]).difference(used).buffer(0)
  if g.is_empty:continue
  byMaterial[mat].append(g);used=used.union(g)
# Municipal residual pavement is a light neutral pedestrian/unknown surface, not universal stone tiles.
residual=road.difference(used).buffer(0)
# SMN station tram bed follows actual municipal tram center lines; orthophoto shows lighter track-bed.
# Only on otherwise unclassified forecourt, not on tagged asphalt vehicle lanes.
tramline=unary_union([LineString([a,b]) for a,b in L['tram']['routeSegments']]).intersection(station)
tram=tramline.buffer(1.58,cap_style=1,join_style=1,quad_segs=12).intersection(residual)
if not tram.is_empty:byMaterial['tram'].append(tram)
residual=residual.difference(tram)
byMaterial['neutral'].append(residual)
# Surface polygons do not overlap; all receive exactly the same y-height.
final={mat:unary_union(g).buffer(0) for mat,g in byMaterial.items()}
# Intersection markings derived from actual tagged station multi-lane lines and crossings.
# Geometry is stylized, not claim of measured paint layout; only on asphalt.
marks=[];asphalt=final.get('asphalt',Polygon())
for l,t,w in edges:
 count=int(floatval(t.get('lanes','')) or 0);spacing=w/count
 if count>4:continue
 for seg in lines(l.intersection(station)):
  for lane in range(1,count):
   offset=(lane-count/2)*spacing
   for dist in range(5,int(seg.length)-4,9):
    a=seg.interpolate(float(dist));b=seg.interpolate(min(seg.length,float(dist)+3))
    dx=b.x-a.x;dy=b.y-a.y;length=math.hypot(dx,dy)
    if length<.5:continue
    X=-dy/length*offset;Y=dx/length*offset
    mk=LineString([(a.x+X,a.y+Y),(b.x+X,b.y+Y)]).buffer(.075,cap_style=2).intersection(asphalt)
    marks.append(mk)
for ident,t,pts,l,cls,area in raw:
 if t.get('footway')!='crossing' or not l.intersects(station):continue
 if t.get('crossing','') not in ('marked','zebra','uncontrolled','traffic_signals') and t.get('crossing:markings') not in ('yes','zebra','lines'):continue
 for seg in lines(l.intersection(asphalt)):
  if seg.length<2:continue
  for dist in [0.45+k*.90 for k in range(max(1,int(seg.length/.90)))]:
   if dist>seg.length-.2:continue
   a=seg.interpolate(dist);b=seg.interpolate(min(seg.length,dist+.15));dx=b.x-a.x;dy=b.y-a.y;ll=math.hypot(dx,dy)
   if ll<.05:continue
   nx=-dy/ll;ny=dx/ll;stripe=LineString([(a.x-nx*.94,a.y-ny*.94),(a.x+nx*.94,a.y+ny*.94)]).buffer(.18,cap_style=2).intersection(asphalt)
   marks.append(stripe)
marks=unary_union(marks).buffer(0)
def recCounter(cnt):return {m:{c:cnt[(m,c)] for c in ('osm-surface','inferred-same-road','inferred-function','inferred-station-aerial','inferred-historic','inferred-pedestrian','unknown') if cnt[(m,c)]} for m in sorted(set(x[0] for x in cnt))}
surfaces={mat:[rings(p.simplify(.055,preserve_topology=True)) for p in polys(g) if p.area>.12] for mat,g in final.items()}
out={'sources':{'osm':'https://www.openstreetmap.org/copyright','surfaceTag':'https://wiki.openstreetmap.org/wiki/Key:surface','municipalAreas':'https://opendata.comune.fi.it/page_dataset_show?id=a44ea551-7b09-4d0d-af64-7c08159e9316','municipalCenterlines':'https://opendata.comune.fi.it/page_dataset_show?id=73025d49-66ce-4906-93b8-1c4bc8d64234','orthophoto':'https://www502.regione.toscana.it/geonetwork/srv/api/records/r_toscan:66ca3807-815a-4bd1-b626-98ca240d72a2'},'notes':'Municipal polygons supply road extent, not paving materials. Explicit OSM surface is distinguished from inferred road function/nearby tags. Lane widths estimated when absent; lane paint stylized only for station marked multi-lane roads/crossings. Ortho 2023 visual check only, no projected photos. Pitti slope, bridge deck, garden paths are handled separately. Materials are original procedural geometry/textures. Coordinates EPSG:3003 local east/north; Three z=-north.','counts':recCounter(counts),'stationCounts':recCounter(stationCounts),'areaM2':{m:round(g.area,1) for m,g in final.items()},'surfacePolygons':surfaces,'markingPolygons':[rings(p.simplify(.02,preserve_topology=True)) for p in polys(marks) if p.area>.025],'records':records}
(R/'src/content/road-surfaces.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('ROAD_SURFACES',len(records),out['counts'],out['stationCounts'],out['areaM2'],'polys',{k:len(x) for k,x in surfaces.items()},'markings',len(out['markingPolygons']))
# Verify area overlap after geometric partition, prior to simplification.
for i,(m,g) in enumerate(final.items()):
 for n,q in list(final.items())[i+1:]:
  assert g.intersection(q).area<.02,(m,n,g.intersection(q).area)
print('NO MATERIAL POLYGON OVERLAP')



