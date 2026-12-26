"""Export real GIS building-block and tram route extensions around Firenze SMN.
Run with QGIS Python 3; never edits the project's original city map or datasets.
The selection covers the historic city northwest and station approaches, including
Unità, Santa Maria Novella, Valfonda, Rosselli and Fortezza tram areas.
"""
from pathlib import Path
import json, math
from osgeo import ogr
from shapely import from_wkb, box, Polygon, LineString, Point
from shapely.geometry.polygon import orient
ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'data/raw/florence'
CITY=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))
OX,OY=CITY['origin']; BASE_IDS={b['id'] for b in CITY['buildings']}
requested=(-1100,250,554,1250)
region=box(requested[0]+OX,requested[1]+OY,requested[2]+OX,requested[3]+OY)
source='Comune di Firenze, Antropico - Cassone Edilizio, 2017 municipal survey, CC BY 4.0; https://opendata.comune.fi.it/page_dataset_show?id=6a0a42f0-3b1f-4498-8de1-a57b592cee59'

def xy(p):return [round(p[0]-OX,3),round(p[1]-OY,3)]
def clean(v):
 if isinstance(v,str) and any(0xDC80<=ord(ch)<=0xDCFF for ch in v):return ''.join(bytes([ord(ch)-0xDC00]).decode('cp1252',errors='replace') if 0xDC80<=ord(ch)<=0xDCFF else ch for ch in v)
 return v
def ring(seq):
 result=[]
 for p in seq:
  pt=xy(p)
  if not result or result[-1]!=pt:result.append(pt)
 if len(result)>1 and result[0]==result[-1]:result.pop()
 if len(result)<3:raise ValueError('Degenerate polygon ring')
 return result

def parts(g):return [g] if g.geom_type=='Polygon' else list(g.geoms)

ds=ogr.Open(str(RAW/'buildings/csEdi_s.shp'));ly=ds.GetLayer();out=[];source_area=0.;export_area=0.
for f in ly:
 sid=f.GetField('csediid')
 if sid in BASE_IDS:continue
 g=from_wkb(bytes(f.GetGeometryRef().ExportToWkb()))
 if not g.intersects(region):continue
 assert g.is_valid and g.geom_type in ('Polygon','MultiPolygon'),(sid,g.geom_type)
 poly=[]
 for p in parts(g):
  p=orient(p,sign=1)
  rings=[ring(p.exterior.coords)]+[ring(r.coords) for r in p.interiors]
  pg=Polygon(rings[0],rings[1:]);assert pg.is_valid and not pg.is_empty,sid
  source_area+=p.area;export_area+=pg.area
  poly.append(rings)
 height=round(9+(f.GetFID()*37%7)*.9,1)
 out.append(dict(id=sid,height=height,heightStatus='estimated',polygons=poly))
assert len(out)==len(set(x['id'] for x in out)) and not BASE_IDS.intersection(x['id'] for x in out)
coords=[q for b in out for p in b['polygons'] for ring in p for q in ring]
bounds=[min(x for x,y in coords),min(y for x,y in coords),max(x for x,y in coords),max(y for x,y in coords)]
assert abs(export_area-source_area)<10
meta={'buildings':out,'bounds':bounds,'selectionBounds':requested,'source':source,'origin':[OX,OY], 'notes':'Whole municipal built-body polygon/multipolygon geometries retained where intersecting the station district selection. Existing building IDs excluded; no artificial footprints. Heights placeholders only; do not interpret as surveyed. csEdiId_425 is the broad station complex/platform built-body block, not a single passenger hall; its location is confirmed by station/tram geography. Use more granular OSM building geometry for station hall if available; retain municipal residual geometry only where physically appropriate.','coverage':{'count':len(out),'polygons':sum(len(b['polygons']) for b in out),'vertices':len(coords),'footprintAreaM2':round(export_area,2),'rawFootprintAreaM2':round(source_area,2)}}
path=RAW/'tram-expansion-buildings.json';path.write_text(json.dumps(meta,separators=(',',':'),ensure_ascii=False),encoding='utf8')
# Use existing + new extents; clip original municipal routes to these exact bounds.
citybounds=CITY['bounds']; combined=[min(bounds[0],citybounds[0]),min(bounds[1],citybounds[1]),max(bounds[2],citybounds[2]),max(bounds[3],citybounds[3])]
bbox=box(combined[0]+OX,combined[1]+OY,combined[2]+OX,combined[3]+OY)

def load_zip(name):
 p=(RAW/'tram'/f'{name}.zip').resolve().as_posix()
 return ogr.Open(f'/vsizip/{p}/{name}.shp')

tracks=load_zip('tram_tracciato');track_features=[];segments={}
for f in tracks.GetLayer():
 g=from_wkb(bytes(f.GetGeometryRef().ExportToWkb()));cut=g.intersection(bbox)
 if cut.is_empty:continue
 for line in ([cut] if cut.geom_type=='LineString' else getattr(cut,'geoms',[])):
  if line.geom_type!='LineString' or line.length<.05:continue
  points=[xy(q) for q in line.coords]
  attrs={f.GetFieldDefnRef(i).GetName():clean(f.GetField(i)) for i in range(f.GetFieldCount())}
  track_features.append({'points':points,'properties':attrs})
  for a,b in zip(points,points[1:]):
   if a==b:continue
   key=tuple(sorted((tuple(a),tuple(b))));segments.setdefault(key,[a,b])

stops=load_zip('tram_fermate');st=[]
for f in stops.GetLayer():
 g=from_wkb(bytes(f.GetGeometryRef().ExportToWkb()))
 if not bbox.covers(g):continue
 x,y=xy(g.coords[0]);props={f.GetFieldDefnRef(i).GetName():clean(f.GetFieldAsString(i)) for i in range(f.GetFieldCount())};st.append({'x':x,'y':y,'properties':props})
# A platform can serve more than one line. Keep source records, even shared XY.
assert any('ALAMANNI' in x['properties']['nome_ferma'] for x in st)
assert any('VALFONDA' in x['properties']['nome_ferma'] for x in st)
route={'bounds':combined,'origin':[OX,OY],'source':'Comune di Firenze municipal tram alignment and stops, EPSG:3003; CC BY 4.0','sourceFiles':['data/raw/florence/tram/tram_tracciato.zip','data/raw/florence/tram/tram_fermate.zip'],'sources':['https://opendata.comune.fi.it/page_dataset_show?id=23160550-904f-4765-8fc9-89c88dc60226','https://opendata.comune.fi.it/page_dataset_show?id=607b8031-252b-4442-950a-7b4452d9db8f','https://mobilita.comune.fi.it/tramvia/sistema_tramviario/linea2.html'],'routeSegments':list(segments.values()),'stops':st,'routeFeatures':track_features,'notes':'Clipped from original municipal lines to combined existing + station-expanded bounds. Route segments are deduplicated at exact 1mm endpoint precision; source line and stop properties retained. Some records are shared track or Tratte fuori linea (outside-service connections), not operational passenger service. This geometry is from the locally saved municipal dataset; not a live timetable.'}
(RAW/'tram-expansion-route.json').write_text(json.dumps(route,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('BUILDINGS',meta['coverage'],'bounds',bounds,'combined',combined)
print('TRAM',len(segments),'segments',len(track_features),'source lines',len(st),'stop records',[(x['properties']['nome_ferma'],x['x'],x['y']) for x in st])
