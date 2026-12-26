"""Audit clipped source buildings at former map boundary. Read-only analysis."""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET
from shapely.geometry import Polygon,LineString,box
from shapely.ops import polygonize,unary_union
from shapely import make_valid
from shapely.strtree import STRtree
from pyproj import Transformer
R=Path(__file__).resolve().parents[1];C=R/'src/content';D=json.loads((C/'florence.json').read_text(encoding='utf8'));H=json.loads((C/'florence-hill-district.json').read_text(encoding='utf8'));ox,oy=D['origin'];T=Transformer.from_crs(4326,3003,always_xy=True);OLD=box(-1100,-700,600,1250);A=box(-1100,-1200,1150,1250)
N={};W={};Rels={}
for f in sorted(list((R/'data/raw/florence/osm-expanded').glob('*.osm'))+list((R/'data/raw/florence/osm-hills').glob('*.osm'))):
 r=ET.parse(f).getroot();N.update({n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in r.findall('node')});W.update({w.get('id'):w for w in r.findall('way')});Rels.update({w.get('id'):w for w in r.findall('relation')})
cache={}
def node(i):
 if i not in cache:
  x,y=T.transform(*N[i]);cache[i]=(x-ox,y-oy)
 return cache[i]
def points(w):
 ids=[n.get('ref') for n in w.findall('nd')];return [node(i) for i in ids] if all(i in N for i in ids) else []
def pg(r):return make_valid(Polygon(r[0],r[1:]))
def raw(id):
 if id.startswith('osmW'):
  w=W.get(id[4:]);p=points(w) if w is not None else [];return make_valid(Polygon(p)) if len(p)>3 and p[0]==p[-1] else Polygon()
 if id.startswith('osmR'):
  r=Rels.get(id[4:]);o=[];inn=[]
  if r is not None:
   for m in r.findall('member'):
    w=W.get(m.get('ref'))
    if w is None:continue
    p=points(w)
    if len(p)>1:(inn if m.get('role')=='inner' else o).append(LineString(p))
  return make_valid(unary_union(list(polygonize(o))).difference(unary_union(list(polygonize(inn)))))
 return Polygon()
def parts(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 return [p for q in getattr(g,'geoms',[]) for p in parts(q)]
def out(g):return [[[[round(x,3),round(y,3)] for x,y in r.coords[:-1]] for r in [p.exterior,*p.interiors]] for p in parts(g)]
new=[pg(p) for b in H['buildings'] if not b['existing'] for p in b['polygons']];tree=STRtree(new);records=[];stats={'oldPartsTouchingSeam':0,'oldOSMPartsTouchingSeam':0,'oldMunicipalPartsTouchingSeam':0,'sourceCrossingOSM':0,'outsideMissingOSM':0}
for b in D['buildings']:
 g=unary_union([pg(p) for p in b['polygons']]);touch=any(abs(x-600)<.012 or abs(y+700)<.012 for p in b['polygons'] for x,y in p[0])
 if not touch:continue
 stats['oldPartsTouchingSeam']+=1
 if not b['id'].startswith(('osmW','osmR')):stats['oldMunicipalPartsTouchingSeam']+=1;continue
 stats['oldOSMPartsTouchingSeam']+=1
 full=raw(b['id']).intersection(A);inside=full.intersection(OLD);outside=full.difference(OLD)
 if full.is_empty or inside.area<2 or outside.area<2:continue
 stats['sourceCrossingOSM']+=1
 prior=unary_union([new[i] for i in tree.query(outside) if new[i].intersects(outside)])
 missing=outside.difference(prior);frac=g.intersection(inside).area/max(1,inside.area)
 if missing.area>4:stats['outsideMissingOSM']+=1
 records.append({'id':b['id'],'insideMappedArea':round(g.area,2),'rawInsideArea':round(inside.area,2),'rawOutsideArea':round(outside.area,2),'outsideAlreadyMapped':round(outside.intersection(prior).area,2),'outsideMissing':round(missing.area,2),'oldMatchesRawInside':round(frac,3),'oldHeight':b['height'],'roofColor':b.get('roofColor'),'oldPolygons':b['polygons'],'fullPolygons':out(full),'missingPolygons':out(missing)})
out={'stats':stats,'records':records,'method':'Identical OSM ID full geometry projected EPSG3003, old actual clipped footprint and new runtime union. 1.2cm seam proximity.'}
(R/'docs/hill-seam-crossing-audit.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print(stats,'missing area',round(sum(q['outsideMissing'] for q in records),2),'high match missing',sum(q['oldMatchesRawInside']>.80 and q['outsideMissing']>8 for q in records),flush=True)
print([(q['id'],q['rawOutsideArea'],q['outsideMissing'],q['oldMatchesRawInside']) for q in sorted(records,key=lambda q:q['outsideMissing'],reverse=True)[:20]],flush=True)

