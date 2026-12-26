"""Add original symmetrical parterre-inspired accents along real garden walks.
No claim of historical plant-by-plant position. Idempotently adds separately marked accents."""
from pathlib import Path
from collections import defaultdict
import json,math,random
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
R=Path(__file__).resolve().parents[1];f=R/'src/content/florence-gardens.json'
D=json.loads(f.read_text(encoding='utf8'));L=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'));city=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));P=json.loads((R/'src/content/pitti-palace.json').read_text(encoding='utf8'))
rng=random.Random(1725)
def polygon(r):
 try:return Polygon(r[0],r[1:]).buffer(0)
 except:return Polygon()
areas={a['name']:polygon(a['rings']) for a in L['green'] if a['name'] in ('Giardino di Boboli','Giardino Bardini','Giardino dei Semplici','Giardino delle Camelie','Giardino di Madama')}
outer=unary_union(list(areas.values())).buffer(0);near=prep(outer.buffer(8))
bad=[polygon(rs) for b in city['buildings'] for rs in b['polygons']]+[Polygon(r['ring']).buffer(0) for r in L['roads'] if len(r['ring'])>=3]+[Polygon(r).buffer(0) for r in L['water']]+[Polygon(P['plaza']).buffer(0)]
walk=unary_union([polygon(rs) for pa in D['walkSurfaces'].values() for rs in pa])
bad += [walk]+[polygon(rs) for rs in D['ponds']]
exclusion=unary_union([g for g in bad if not g.is_empty and near.intersects(g)]).buffer(.62)
usable=prep(outer.difference(exclusion));treePts=[Point(r[0],r[1]) for rows in D['trees'].values() for r in rows]
treeIndex=STRtree(treePts);seen=[];beds=[];plants=defaultdict(list);hedges=[]
def accept(p):
 if not usable.covers(p) or len(treeIndex.query(p.buffer(1.25),predicate='intersects')):return False
 if any(p.distance(q)<.45 for q in seen):return False
 seen.append(p);return True
paths=[(p,LineString(p['points'])) for p in D['paths']]
paths=[(p,l) for p,l in paths if l.length>14 and outer.intersects(l)]
# Highest priority: long formal axis paths, then smaller collection garden walks.
paths.sort(key=lambda q:-q[1].length); regional=defaultdict(int); quotas={"Giardino di Boboli":76,"Giardino Bardini":44,"Giardino dei Semplici":30,"Giardino delle Camelie":9,"Giardino di Madama":14}
for p,l in paths:
 if len(beds)>=173:break
 center=l.interpolate(.5,normalized=True)
 reg=next((n for n in ('Giardino delle Camelie','Giardino di Madama','Giardino Bardini','Giardino dei Semplici','Giardino di Boboli') if n in areas and areas[n].covers(center)),'')
 if not reg or regional[reg]>=quotas[reg]:continue
 spacing=9 if reg not in ('Giardino di Boboli','Giardino dei Semplici') else 12
 if reg=='Giardino di Boboli' and rng.random()>.67:continue
 for k in range(max(1,int(l.length/spacing))):
  d=(k+.5)*l.length/max(1,int(l.length/spacing))
  if d<3 or d>l.length-3:continue
  q=l.interpolate(d);a=l.interpolate(d-.6);b=l.interpolate(d+.6);dx=b.x-a.x;dy=b.y-a.y;n=math.hypot(dx,dy)
  if n<.05:continue
  tx,ty=dx/n,dy/n; nx,ny=-ty,tx;yaw=math.atan2(ty,tx)
  for side in (-1,1):
   if len(beds)>=173:break
   off=p['widthM']/2+1.55;cx=q.x+nx*off*side;cy=q.y+ny*off*side
   length=4.45 if reg in ('Giardino di Boboli','Giardino dei Semplici') else 3.5
   radius=.62
   shape=LineString([(cx-tx*(length/2-radius),cy-ty*(length/2-radius)),(cx+tx*(length/2-radius),cy+ty*(length/2-radius))]).buffer(radius,quad_segs=5)
   if regional[reg]>=quotas[reg] or not accept(shape):continue
   regional[reg]+=1
   # Every third accent is topiary rather than a flower bed, creating long clipped edges.
   if reg.startswith('Giardino di Boboli') and (k%3==2):
    hedges.append([round(cx,2),round(cy,2),round(length,2),.52,1.12,round(yaw,3)])
    continue
   beds.append([round(cx,2),round(cy,2),round(length,2),round(radius*2,2),round(yaw,3)])
   kind=rng.choice(['borderRosePink','borderRoseWhite','borderLavender'])
   if 'Bardini' in reg:kind=rng.choice(['borderHydrangea','borderRosePink','borderLavender'])
   if 'Camelie' in reg:kind='borderRosePink'
   if 'Madama' in reg:kind=rng.choice(['borderRosePink','borderRoseWhite'])
   count=max(4,int(length/.68))
   for j in range(count):
    t=(j+.5)*length/count-length/2
    for row in (-1,1):
     xx=cx+tx*t+nx*row*.23;yy=cy+ty*t+ny*row*.23
     plants[kind].append([round(xx,2),round(yy,2),round(rng.uniform(.90,1.08),2),round(rng.random()*2*math.pi,2)])
D['formalBeds']=beds;D['formalHedges']=hedges;D['formalPlants']=plants;D['notes']=D['notes'].split(' Formal parterre accents')[0]+' Formal parterre accents use path-aligned original decorative pattern, not mapped flower-bed locations.'
f.write_text(json.dumps(D,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('FORMAL_ACCENTS',len(beds),len(hedges),{k:len(v) for k,v in plants.items()},dict(regional))


