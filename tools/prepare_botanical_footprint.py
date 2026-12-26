from pathlib import Path
import json,math
from shapely.geometry import Polygon
from shapely.ops import unary_union,triangulate
from shapely import constrained_delaunay_triangles
R=Path(__file__).resolve().parents[1]
C=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));L=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'))
B=next(b for b in C['buildings'] if b['id']=='residual-csEdiId_184');old=B['polygons'][9];p=Polygon(old[0],old[1:]).buffer(0)
g=unary_union([Polygon(a['rings'][0],a['rings'][1:]) for a in L['green'] if a['name']=='Giardino dei Semplici']).buffer(0)
assert p.area>20000 and p.intersection(g).area>20000
remain=p.difference(g).buffer(0)
def polys(x):return [x] if x.geom_type=='Polygon' else [u for a in x.geoms for u in polys(a)]
def ring(r):return [[round(x,3),round(y,3)] for x,y in r.coords[:-1]]
kept=[]
for q in polys(remain):
 if q.area<.05:continue
 rs=[ring(q.exterior)]+[ring(h) for h in q.interiors];ts=constrained_delaunay_triangles(q)
 tris=[ring(t.exterior) for t in ts.geoms if q.covers(t) and t.area>.00001]
 bb=q.bounds;tile=[math.floor((bb[0]+bb[2])/400),math.floor((bb[1]+bb[3])/400)]
 kept.append({'rings':rs,'triangles':tris,'tile':tile,'area':q.area})
out={'id':B['id'],'polygonIndex':9,'original':old,'kept':kept,'removedAreaM2':p.intersection(g).area,'oldAreaM2':p.area,'remainingAreaM2':sum(x['area'] for x in kept),'height':B['height'],'roofColor':B['roofColor'],'source':'OSM way 1393272390 publicly mapped botanical garden; remove only municipal conflation residual intersection'}
(R/'src/content/botanical-footprint-correction.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
print('BOTANICAL',out['oldAreaM2'],out['removedAreaM2'],out['remainingAreaM2'],[(round(x['area'],2),len(x['triangles']),x['tile']) for x in kept])

