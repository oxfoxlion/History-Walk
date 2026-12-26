import json
from pathlib import Path
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
R=Path('src/content');city=json.loads((R/'florence.json').read_text(encoding='utf8'));hill=json.loads((R/'florence-hill-district.json').read_text(encoding='utf8'))
areas=[]
for name,d,lo,hi in [('original municipal/OSM',city,500,600),('extension OSM',hill,600,700)]:
 q=box(lo,-300,hi,900);ps=[]
 for b in d['buildings']:
  if name=='extension OSM' and b['existing']:continue
  for r in b['polygons']:
   g=Polygon(r[0],r[1:]).buffer(0)
   if g.intersects(q):ps.append(g.intersection(q))
 area=unary_union(ps).area;areas.append([name,len(ps),round(area),round(area/q.area,3)])
print(areas)

