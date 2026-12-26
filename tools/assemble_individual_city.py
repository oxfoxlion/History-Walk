"""Replace generalized blocks by individual OSM building footprints where mapped,
fill gaps using official municipal building blocks, preserve hand-modeled monuments.
All data local EPSG:3003, original origin fixed. No image projection."""
from pathlib import Path
import json,math,collections,xml.etree.ElementTree as ET,re,shutil
from pyproj import Transformer
from shapely.geometry import Polygon,LineString,box,MultiPolygon
from shapely.ops import unary_union,polygonize
from shapely.affinity import translate
from shapely import make_valid,from_wkb,force_2d
from shapely.strtree import STRtree
from osgeo import ogr
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'src/content/florence.json';RAW=ROOT/'data/raw/florence';V2=RAW/'florence-v2-blocks.json';
if not V2.exists():shutil.copy2(P,V2)
D=json.loads(V2.read_text(encoding='utf8'));ox,oy=D['origin'];T=Transformer.from_crs(4326,3003,always_xy=True);B=[-1100,-700,600,1250];AREA=box(*B);N={};W={};R={}
for p in (RAW/'osm-expanded').glob('*.osm'):
 root=ET.parse(p).getroot();N.update({x.attrib['id']:(float(x.attrib['lon']),float(x.attrib['lat'])) for x in root.findall('node')});W.update({x.attrib['id']:x for x in root.findall('way')});R.update({x.attrib['id']:x for x in root.findall('relation')})
def tags(w):return {x.attrib['k']:x.attrib['v'] for x in w.findall('tag')}
cache={}
def node(i):
 if i not in cache:
  x,y=T.transform(*N[i]);cache[i]=(x-ox,y-oy)
 return cache[i]
def points(w):
 refs=[x.attrib['ref'] for x in w.findall('nd')];return [node(i) for i in refs] if all(i in N for i in refs) else []
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 if hasattr(g,'geoms'):return [p for x in g.geoms for p in polys(x)]
 return []
def valid(g):return unary_union([p for p in polys(make_valid(g)) if p.area>=1.0])
def frompolys(p):return valid(unary_union([Polygon(x[0],x[1:]) for x in p]))
def outpolys(g):
 return [[[ [round(x,3),round(y,3)] for x,y in r.coords[:-1]] for r in [p.exterior,*p.interiors] if len(r.coords)>=4] for p in polys(valid(g)) if p.area>=2]
def waygeom(w):
 p=points(w);return valid(Polygon(p)) if len(p)>=4 and p[0]==p[-1] else Polygon()
def relgeom(r):
 outer=[];inner=[]
 for n in r.findall('member'):
  if n.attrib.get('type')!='way' or n.attrib['ref'] not in W:continue
  pts=points(W[n.attrib['ref']]);
  if len(pts)>=2:(inner if n.attrib.get('role')=='inner' else outer).append(LineString(pts))
 o=unary_union(list(polygonize(outer)));h=unary_union(list(polygonize(inner)))
 return valid(o.difference(h)) if not o.is_empty else Polygon()
# River OSM area extends beyond original municipal pilot; open bridge decks are not buildings.
water=waygeom(W['307416178']).intersection(AREA);assert water.area>10000
GEO={'water':outpolys(water),'green':[],'source':'© OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright'}
for coll in (W,R):
 for i,w in coll.items():
  t=tags(w)
  if t.get('leisure') not in ('park','garden','recreation_ground') and t.get('landuse') not in ('grass','recreation_ground','meadow','forest') and t.get('natural') not in ('grassland','wood'):continue
  if t.get('building'):continue
  g=(waygeom(w) if coll is W else relgeom(w)).intersection(AREA)
  if g.area>80:GEO['green'].extend([{'name':t.get('name',''),'rings':p} for p in outpolys(g)])
# Preserve the established custom monumement models and their real footprint collision.
protected=['csEdiId_397','csEdiId_362','csEdiId_277','csEdiId_235','csEdiId_419','csEdiId_278','csEdiId_401','csEdiId_216'];special=[dict(b) for b in D['buildings'] if b['id'] in protected]
# Independently mapped Giotto tower replaces only the conflated municipal appendage.
giotto_path=ROOT/'src/content/giotto-footprints.json'
if giotto_path.exists():
    giotto=json.loads(giotto_path.read_text(encoding='utf8'))
    next(b for b in special if b['id']=='csEdiId_397')['polygons']=[[giotto['cathedralRing']]]
    special.append({'id':'osmW251650632','height':84.7,'heightStatus':'official-Opera-del-Duomo','polygons':[[giotto['towerRing']]],'source':'OpenStreetMap','name':'Campanile di Giotto','buildingType':'tower'})
# The Uffizi correction explicitly separates museum roof from playable ground
# colliders and preserves exact residual municipal structures.
uffizi_path=ROOT/'src/content/uffizi-exterior.json'
if uffizi_path.exists():
    uffizi=json.loads(uffizi_path.read_text(encoding='utf8'))
    superseded={'csEdiId_419','csEdiId_278','csEdiId_401','osmW477279033','osmLoggia43284457'}
    special=[b for b in special if b['id'] not in superseded]+uffizi['sourceRecords']

pi=json.loads((ROOT/'src/content/pitti-palace.json').read_text(encoding='utf8'));special.append({**pi['building'],'source':'osm-pitti','name':'Palazzo Pitti','buildingType':'palace'})
station=json.loads((ROOT/'src/content/tram-station.json').read_text(encoding='utf8'));special.append({'id':'osmStation3324492','height':8.5,'heightStatus':'architectural-estimate','polygons':station['stationPolygons'],'source':'osm-station','name':'Firenze Santa Maria Novella','buildingType':'train_station'}) 

# Exclude protected sites and construction-only / overhead roof elements; no sensitive building interior is reconstructed.
restricted=[]
for col in (W,R):
 for i,w in col.items():
  t=tags(w)
  if t.get('landuse')=='military' or t.get('military') in ('barracks','base','bunker','office','airfield','training_area'):
   g=(waygeom(w) if col is W else relgeom(w)).intersection(AREA)
   if g.area>10:restricted.append(g)
restrict=unary_union(restricted)
# Station canopies and the bridge's independent custom model are handled separately.
skipW=set(station['outerWayIds']+station['innerWayIds']+station['canopyWayIds']+[station['hallPartId'],'478064673','119009545','119009550','478064670','43284457','361442653','204128712','114145995']);skipR={station['stationRelation'],'1637338','2951949'}
if uffizi_path.exists():skipW.add('477279033')
if giotto_path.exists():skipW.add('251650632')
rel_candidates=[];used=set()
def allowed(t):
 return t.get('building') not in (None,'no','roof','bridge','demolished','ruins','construction','military') and not t.get('military') and t.get('location') not in ('underground','underwater') and t.get('amenity') not in ('police','prison')
for i,r in R.items():
 t=tags(r)
 if i in skipR or not allowed(t) or t.get('type')!='multipolygon':continue
 g=relgeom(r)
 if g.area<3 or not g.intersects(AREA):continue
 rel_candidates.append(('osmR'+i,g,t));used.update(n.attrib['ref'] for n in r.findall('member') if n.attrib.get('type')=='way' and n.attrib.get('role','outer') in ('outer','inner',''))
way_candidates=[]
for i,w in W.items():
 t=tags(w)
 if i in skipW or i in used or not allowed(t):continue
 g=waygeom(w)
 if g.area>=3 and g.intersects(AREA):way_candidates.append(('osmW'+i,g,t))
# Spatial grid prevents duplicate or overlapping geometry. Each accepted public
# footprint has its own ID, and each remaining municipal area is labeled a fallback.
records=[];geoms=[];cells=collections.defaultdict(set)
def cell_keys(g):
 a,b,c,f=g.bounds
 return [(x,y) for x in range(math.floor(a/32),math.floor(c/32)+1) for y in range(math.floor(b/32),math.floor(f/32)+1)]
def add(b,g):
 idx=len(geoms);records.append(b);geoms.append(g)
 for c in cell_keys(g):cells[c].add(idx)
def neighbors(g):
 return {i for c in cell_keys(g) for i in cells[c]}
def clean(g,margin=0):
 g=valid(g.intersection(AREA))
 if not restrict.is_empty:g=valid(g.difference(restrict))
 if g.is_empty:return g
 if not water.is_empty and g.intersects(water) and g.intersection(water).area/g.area>.22:return Polygon()
 others=[geoms[i] for i in neighbors(g) if geoms[i].intersects(g.buffer(margin))]
 if others:
  u=unary_union(others);g=valid(g.difference(u.buffer(margin) if margin else u))
 return g
for b in special:add(b,frompolys(b['polygons']))
# Smaller mapped footprints precede large overlapping complexes, which preserves genuine individual divisions.
for ident,g,t in sorted(rel_candidates+way_candidates,key=lambda a:a[1].area):
 old_area=g.intersection(AREA).area;g=clean(g)
 if g.area<5 or g.area<old_area*.19:continue
 g=valid(unary_union([p for p in polys(g) if p.area>=5 and not p.buffer(-.35).is_empty]))
 pp=outpolys(g)
 if not pp:continue
 def numeric(s):
  try:return float(re.match(r'^[0-9]+(?:[.,][0-9]+)?',str(s).strip())[0].replace(',','.'))
  except Exception:return None
 h=numeric(t.get('height'));levels=numeric(t.get('building:levels'))
 if h is None or not 2.5<=h<=110:h=levels*3.05 if levels and 1<=levels<=25 else 11.5
 b={'id':ident,'height':round(h,2),'heightStatus':'osm-height' if t.get('height') else 'osm-levels' if levels else 'estimated','polygons':pp,'source':'OpenStreetMap','buildingType':t.get('building','yes')}
 for k in ['building:colour','building:color','building:material','roof:colour','roof:color','roof:material','roof:shape','building:levels','roof:levels']:
  if k in t:b[k]=t[k]
 if t.get('name'):b['name']=t['name']
 add(b,g)
# Municipal residual fills mapped gaps, excluding the station rail yard and special landmark footprints.
dataset=ogr.Open(str(RAW/'buildings/csEdi_s.shp'));layer=dataset.GetLayer();layer.SetSpatialFilterRect(ox+B[0],oy+B[1],ox+B[2],oy+B[3]);old={b['id']:b for b in D['buildings']};residual=0
for f in layer:
 ident=f.GetField('csediid')
 if ident in protected or ident=='csEdiId_425':continue
 geo=f.GetGeometryRef()
 if not geo:continue
 g=translate(force_2d(from_wkb(bytes(geo.ExportToWkb()))),xoff=-ox,yoff=-oy).intersection(AREA)
 if g.is_empty:continue
 original=g.area;g=clean(g,.55)
 # Ignore narrow discrepancies between OSM and municipal sources instead of constructing spurious slivers.
 pp=[]
 for p in polys(g):
  if p.area>=14 and not p.buffer(-.9).is_empty:pp.extend(outpolys(p))
 if not pp:continue
 g=frompolys(pp);base=old.get(ident,{})
 b={'id':'residual-'+str(ident),'height':base.get('height',12),'heightStatus':'estimated','polygons':pp,'source':'municipal block residual','buildingType':'yes'}
 add(b,g);residual+=1
D['buildings']=records;D['bounds']=B;D['buildingCount']=len(records);D['name']='Firenze expanded historical city';D['source']='Comune di Firenze CC BY 4.0 & OpenStreetMap contributors ODbL; original geometry details';D['heightStatus']='Pending per-building LiDAR refinement';D['individualSource']='https://www.openstreetmap.org/copyright';D['countBySource']=dict(collections.Counter(b.get('source','manually modeled municipal landmark') for b in records))
P.write_text(json.dumps(D,separators=(',',':'),ensure_ascii=False),encoding='utf8');(ROOT/'src/content/florence-expanded-landscape.json').write_text(json.dumps(GEO,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('ASSEMBLED',len(records),'OSM units',sum(b['id'].startswith(('osmR','osmW')) for b in records),'special',len(special),'residual',residual,'total poly area',round(sum(g.area for g in geoms)),'green',len(GEO['green']),'water',round(water.area),flush=True)
