"""Finalize road surface polygon topology and preserve source evidence separately.
Run after export_road_surfaces.py. Splits residual station walkways for a light sidewalk treatment, explicitly inferred."""
from pathlib import Path
import json
from shapely import set_precision
from shapely.geometry import Polygon,box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
R=Path(__file__).resolve().parents[1];p=R/'src/content/road-surfaces.json';data=json.loads(p.read_text(encoding='utf8'))
def poly(rs):
 try:return Polygon(rs[0],rs[1:]).buffer(0)
 except:return Polygon()
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [orient(g,sign=1)]
 return [p for z in getattr(g,'geoms',[]) for p in polys(z)]
def rings(g):return [[[round(x,4),round(y,4)] for x,y in list(r.coords)[:-1]] for r in [g.exterior,*g.interiors]]
# Precision snap before subtraction makes exported vertices exact at the JSON grid,
# preventing independently simplified adjacent surfaces from producing coplanar overlaps.
raw={k:set_precision(unary_union([poly(rs) for rs in arr]),.0001) for k,arr in data['surfacePolygons'].items()}
station=box(-835,515,-383,860)
if 'sidewalk' not in raw:
 station=box(-835,515,-383,860)
 raw['sidewalk']=set_precision(raw['neutral'].intersection(station),.0001)
 raw['neutral']=set_precision(raw['neutral'].difference(raw['sidewalk']),.0001)
# Narrow road-surface teeth produced by municipal-mask clipping are rendering noise,
# not evidence of a zig-zag curb. Round only sub-20cm defects, within the existing road
# footprint; preserve tagged routes and all separate bridge/Pitti/garden exclusions.
footprint=set_precision(unary_union(list(raw.values())),.0001)
if "asphalt" in raw:
 initial=raw["asphalt"]
 smooth=initial.buffer(.14,quad_segs=10).buffer(-.14,quad_segs=10).buffer(-.09,quad_segs=10).buffer(.09,quad_segs=10).intersection(footprint)
 # Preserve tiny intentional mapped isolated asphalt areas (e.g. service passages).
 keep=unary_union([g for g in polys(initial) if g.area<3])
 raw["asphalt"]=set_precision(smooth.union(keep).simplify(.015,preserve_topology=True),.0001)
 removed=initial.difference(raw["asphalt"])
 raw["sidewalk"]=raw.get("sidewalk",Polygon()).union(removed.intersection(station))
 raw["neutral"]=raw.get("neutral",Polygon()).union(removed.difference(station))
final={};used=Polygon()
for k in ('asphalt','sett','paving','concrete','gravel','tram','sidewalk','neutral'):
 if k not in raw:continue
 g=set_precision(raw[k].difference(used),.0001)
 final[k]=g
 used=set_precision(used.union(g),.0001)
for i,(m,g) in enumerate(final.items()):
 for n,q in list(final.items())[i+1:]:
  assert g.intersection(q).area<.02,(m,n,g.intersection(q).area)
# Adjacent non-asphalt surfaces extend 6cm beneath the asphalt, but never beyond
# the overall road footprint. This is a hidden lower plane, not a second top surface.
# It eliminates 1mm rounding seams, T-junction cracks and distant white dotted lines.
visual={**final}
a=final['asphalt']
for k,g in final.items():
 if k=='asphalt':continue
 under=g.buffer(.06,quad_segs=3).intersection(a).intersection(footprint)
 visual[k]=set_precision(g.union(under),.0001)
# Identical slab geometry/material is merged even when the mapped and inferred
# records differ. Evidence and exact class areas remain distinct in metadata.
visual['paving']=set_precision(visual['paving'].union(visual['sidewalk']),.0001)
visual.pop('sidewalk')
data['surfacePolygons']={k:[rings(z) for z in polys(g) if z.area>.025] for k,g in visual.items()}
data['areaM2']={k:round(g.area,1) for k,g in final.items()}
data['markingPolygons']=[rings(z) for z in polys(unary_union([poly(rs) for rs in data['markingPolygons']]).intersection(a)) if z.area>.025]
data['notes']=data['notes'].split(' Station residual')[0]+' Station residual roadway-area shoulders/forecourt receive inferred light-gray sidewalk slabs, not an exact surveyed curb or a claim of known material. Polygon partition uses a common 0.1 mm grid; sub-20 cm asphalt-edge defects rounded, clipped to road footprint. Identical mapped and inferred stone-slab visuals share a material; 6 cm hidden lower stone underlap beneath elevated asphalt prevents seam flicker.'
records=data.pop('records',None)
if records is not None:
 (R/'data/raw/florence/road-surface-evidence.json').write_text(json.dumps({'sources':data['sources'],'counts':data['counts'],'stationCounts':data['stationCounts'],'segments':records,'notes':data['notes']},separators=(',',':'),ensure_ascii=False),encoding='utf8')
data['evidenceFile']='data/raw/florence/road-surface-evidence.json'
p.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('FINAL_ROAD_SURFACES',data['areaM2'],'areas',len(data['surfacePolygons']), 'canonical cross-material overlap under .02sqm')






