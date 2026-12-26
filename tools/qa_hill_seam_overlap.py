import json
from pathlib import Path
from shapely.geometry import Polygon,box
from shapely.strtree import STRtree
from shapely.ops import unary_union
R=Path('.');S=json.loads((R/'assets/blender/florence-hill-seam-restore-stage.json').read_text(encoding='utf8'));C=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));H=json.loads((R/'src/content/florence-hill-district.json').read_text(encoding='utf8'))
B=S['buildings'];g=[Polygon(b['polygons'][0][0],b['polygons'][0][1:]) for b in B];t=STRtree(g);old=[Polygon(p[0],p[1:]).buffer(0) for b in C['buildings']+H['buildings'] if not b.get('existing') for p in b['polygons']];ot=STRtree(old);issues=[]
for i,p in enumerate(g):
 for j in t.query(p):
  if j>i:
   area=p.intersection(g[j]).area
   if area>.01:issues.append((B[i]['id'],B[j]['id'],round(area,3)))
 for j in ot.query(p):
  area=p.intersection(old[j]).area
  if area>.025:issues.append((B[i]['id'],'old existing',round(area,3)))
print('overlap issues',issues)
q=box(600,-300,700,900);orig=[p.intersection(q) for p in old if p.intersects(q)];new=orig+[p.intersection(q) for p in g if p.intersects(q)];print('east strip coverage before/after',unary_union(orig).area/q.area,unary_union(new).area/q.area)
print('seam restores',[(b['name'],b['id'],round(g[i].area)) for i,b in enumerate(B) if b['name']][:20])
if issues:raise SystemExit(1)

