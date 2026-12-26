"""Remove only visually duplicate hill-district surfaces within the canonical
Garden extension (OSM path centers and clipped OSM garden polygon).
Original hill route data/all colliders and public streets are unchanged."""
import json,sys
from pathlib import Path
from shapely.geometry import Polygon,LineString
from shapely.ops import unary_union
R=Path(__file__).resolve().parents[1]
D=R/'src/content'
h=json.loads((D/'florence-hill-district.json').read_text(encoding='utf8'))
r=json.loads((D/'florence-garden-refinement.json').read_text(encoding='utf8'))
def poly(rings):return Polygon(rings[0],rings[1:]).buffer(0)
def key(points):return ';'.join(f'{round(x*1000)},{round(n*1000)}' for x,n in points)
def parts(g,t):return [g] if g.geom_type==t and not g.is_empty else [p for q in getattr(g,'geoms',[]) for p in parts(q,t)]
def pts(line):return [[round(x,3),round(y,3)] for x,y in line.coords]
def rings(p):return [pts(p.exterior),*[pts(a) for a in p.interiors]]
area=unary_union([poly(x) for x in r['extension']['green']])
# 4.5cm tolerance for millimetre-rounded OSM centerlines. Only remove a
# contiguous substantial overlap (>1m), never a simple path crossing.
corr=unary_union([LineString(x['points']).buffer(.045) for x in r['extension']['paths']])
paths={};greens={};removed=0.;areaRemoved=0.
for p in h['paths']:
 if p['kind'] not in ('footway','path','steps','pedestrian','track','service'):continue
 l=LineString(p['points']);overlap=l.intersection(corr).length
 if overlap<1:continue
 sections=[a for a in parts(l.difference(corr),'LineString') if a.length>.10]
 paths[key(p['points'])]=[pts(a) for a in sections];removed+=l.length-sum(a.length for a in sections)
for p in h['newGreens']:
 # Existing explicit filters retain their original behavior.
 if 'boboli' in p['name'].lower() or 'cavaliere' in p['name'].lower():continue
 g=poly(p['rings']);overlap=g.intersection(area).area
 if overlap<.01:continue
 pieces=[q for q in parts(g.difference(area),'Polygon') if q.area>.01]
 greens[key(p['rings'][0])]=[rings(q) for q in pieces];areaRemoved+=g.area-sum(q.area for q in pieces)
out={'pathOverrides':paths,'greenOverrides':greens,'stats':{'paths':len(paths),'duplicatePathMeters':round(removed,2),'greens':len(greens),'duplicateGreenM2':round(areaRemoved,2)},'notes':'Only visual HillDistrict geometry changes. Original path network and colliders preserved. Garden owns matching OSM extension. Rebuild after changes to original hill/garden GIS data.'}
dest=Path(sys.argv[1]) if len(sys.argv)>1 else D/'florence-hill-garden-render-overrides.json'
dest.write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print(out['stats'])
