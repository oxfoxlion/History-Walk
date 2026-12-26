"""Export legally reusable OSM garden geometry and deterministic, original planting pattern.
Run using QGIS Python. Positions use game local EPSG:3003 x,north (Three z=-north).
No photos or georeferenced plant-identification claims; trees and hedges distinguish mapped positions."""
from pathlib import Path
from collections import Counter,defaultdict
import json,xml.etree.ElementTree as ET,math,random,re
from pyproj import Transformer
from shapely.geometry import Polygon,Point,LineString,box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
R=Path(__file__).resolve().parents[1];D=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'));C=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));P=json.loads((R/'src/content/pitti-palace.json').read_text(encoding='utf8'))
rng=random.Random(1550);ox,oy=C['origin'];T=Transformer.from_crs(4326,3003,always_xy=True)
def poly(rs):
 try:return Polygon(rs[0],rs[1:]).buffer(0)
 except:return Polygon()
def polys(g):
 if g.geom_type=='Polygon':return [g] if not g.is_empty else []
 return [p for u in getattr(g,'geoms',[]) for p in polys(u)]
def lines(g):
 if g.geom_type=='LineString':return [g] if g.length>.5 else []
 return [p for u in getattr(g,'geoms',[]) for p in lines(u)]
def rounded(p):return [round(float(x),3) for x in p]
def linecoords(l):return [rounded(p) for p in l.coords]
def rings(g):return [linecoords(g.exterior)[:-1]]+[linecoords(r)[:-1] for r in g.interiors]
def tag(el):return {a.get('k'):a.get('v') for a in el.findall('tag')}
def convert(n):
 x,y=T.transform(float(n.get('lon')),float(n.get('lat')));return x-ox,y-oy
areas=[(i,a['name'],poly(a['rings'])) for i,a in enumerate(D['green']) if len(a['rings'][0])>=3]
areas=[a for a in areas if a[2].area>25]
green=unary_union([p for _,_,p in areas]).buffer(0);GP=prep(green)
cityBounds=box(*C['bounds'])
# Hard exclusions: real roads, buildings, water, and Pitti plaza.
badGeom=[poly(p) for b in C['buildings'] for p in b['polygons']]+[Polygon(r['ring']).buffer(0) for r in D['roads'] if len(r['ring'])>=3]+[Polygon(r).buffer(0) for r in D['water']]+[Polygon(P['plaza']).buffer(0)]
bad=unary_union([g for g in badGeom if not g.is_empty and g.intersects(green.buffer(6))]).buffer(0)
# Deduplicate nodes and ways fetched from adjacent extents.
node={}
ways={}
for p in (R/'data/raw/florence/gardens').glob('*.osm'):
 rt=ET.parse(p).getroot()
 for n in rt.findall('node'):node[n.get('id')]=(convert(n),tag(n))
 for w in rt.findall('way'):ways[w.get('id')]=([n.get('ref') for n in w.findall('nd')],tag(w))
walkKinds={'footway','path','steps','pedestrian','track','service'}
paths=[];surfaces=defaultdict(list);treeRows=[];hedgeLines=[];openGrass=[];woods=[];ponds=[]
def width(t):
 try:
  w=float(re.search(r'[\d.]+',t.get('width','')).group())
  return max(.75,min(w,10))
 except:pass
 return {'footway':1.8,'path':1.4,'steps':2.15,'pedestrian':3.1,'track':2.75,'service':3.0}.get(t.get('highway'),1.6)
for id,(refs,tags) in ways.items():
 if not all(i in node for i in refs) or len(refs)<2:continue
 pts=[node[i][0] for i in refs];l=LineString(pts)
 if not l.intersects(green):continue
 if refs[0]==refs[-1] and len(refs)>3:
  p=Polygon(pts).buffer(0).intersection(green)
  if tags.get('landuse') in ('grass','meadow') or tags.get('natural')=='grassland':openGrass.append(p)
  if tags.get('landuse')=='forest' or tags.get('natural') in ('wood','scrub'):woods.append(p)
  if tags.get('natural')=='water' or tags.get('amenity')=='fountain':ponds.append(p)
 if tags.get('barrier')=='hedge':hedgeLines += lines(l.intersection(green))
 if tags.get('natural')=='tree_row':treeRows += lines(l.intersection(green))
 if tags.get('highway') not in walkKinds or tags.get('footway') in ('sidewalk','crossing') or tags.get('area')=='yes' or tags.get('tunnel') in ('yes','building_passage'):continue
 w=width(tags);surf=tags.get('surface','');kind='stone' if tags.get('highway')=='steps' or surf in ('paving_stones','sett','stone','concrete','cobblestone') else 'gravel'
 if tags.get('name')=='il Viottolone':w=max(w,5)
 for seg in lines(l.intersection(green)):
  if seg.length<1:continue
  p={'osmId':int(id),'kind':tags['highway'],'name':tags.get('name',''),'surface':surf,'access':tags.get('access',''),'widthM':w,'lengthM':round(seg.length,2),'points':linecoords(seg)}
  paths.append(p);surfaces[kind].append(seg.buffer(w/2,cap_style=1,join_style=1).intersection(green.buffer(.12)).difference(bad))
# Remove exact path overlaps between paving and gravel; no layered path z-fighting.
walks={};used=Polygon()
for k in ('stone','gravel'):
 g=unary_union(surfaces[k]).difference(used).buffer(0);walks[k]=g;used=used.union(g)
openGrass=unary_union(openGrass).buffer(0);woods=unary_union(woods).buffer(0);water=unary_union(ponds).buffer(0)
# Exclude actual path surface and a planting shoulder from every instance.
noPlant=unary_union([bad.buffer(.8),used.buffer(.65),water.buffer(.45)])
available=green.difference(noPlant).buffer(0);AP=prep(available);AG=prep(openGrass);WG=prep(woods)
trees=defaultdict(list);plants=defaultdict(list);mappedTreeCount=0;hedges=[];spots=defaultdict(list)
def clear(p,radius=.5):return AP.contains(p) and not noPlant.intersects(p.buffer(radius*.70,quad_segs=4))
def occupancy(p,radius,table=spots,insert=False):
 x,y=p.x,p.y;k=(math.floor(x/8),math.floor(y/8));d=math.ceil((radius+3)/8)
 for i in range(k[0]-d,k[0]+d+1):
  for j in range(k[1]-d,k[1]+d+1):
   for xx,yy,rr in table.get((i,j),[]):
    if (xx-x)**2+(yy-y)**2<(radius+rr)**2:return False
 if insert:table[k].append((x,y,radius))
 return True
def groupAt(p):
 # Specific named subgardens override larger outer park boundary.
 names=[(g.area,name) for _,name,g in areas if name and g.covers(p)]
 return min(names)[1] if names else ''
def tree_kind(t,p):
 s=(str(t.get('species',''))+' '+str(t.get('genus',''))+' '+str(t.get('species:en',''))).lower()
 if 'cupress' in s or 'cypress' in s:return 'cypress'
 if 'olea' in s or 'olive' in s:return 'olive'
 if 'pinus' in s:return 'pine'
 if 'citrus' in s:return 'citrus'
 if 'querc' in s or 'oak' in s:return 'oak'
 name=groupAt(p)
 if 'Boboli' in name:return rng.choices(['cypress','oak','pine'],[.4,.40,.20])[0]
 if 'Bardini' in name:return rng.choices(['olive','oak','cypress'],[.40,.40,.20])[0]
 return rng.choices(['oak','olive','cypress'],[.60,.25,.15])[0]
def tree(p,kind,scale,mapped=False):
 global mappedTreeCount
 if not clear(p,.4) or not occupancy(p,1.35 if mapped else 2.15,insert=True):return False
 if any((p.x-x[0])**2+(p.y-x[1])**2<2.5**2 for x in D['trees']):return False
 trees[kind].append([round(p.x,2),round(p.y,2),round(scale,2),round(rng.random()*6.283,2),1 if mapped else 0]);mappedTreeCount+=mapped;return True
for q,t in node.values():
 if t.get('natural')!='tree':continue
 p=Point(q)
 if GP.contains(p):tree(p,tree_kind(t,p),rng.uniform(.77,1.18),True)
# Actual OSM tree rows and hedge line geometry (tree spacings and height approximate).
for l in treeRows:
 for i in range(1,max(1,int(l.length/5.5))+1):
  p=l.interpolate(min(l.length-.4,i*5.5));tree(p,'cypress' if 'Boboli' in groupAt(p) else 'oak',rng.uniform(.82,1.07),True)
for l in hedgeLines:
 if l.length<1.2:continue
 count=math.ceil(l.length/1.4)
 for j in range(count):
  a=l.interpolate(l.length*j/count);b=l.interpolate(l.length*(j+1)/count);p=l.interpolate(l.length*(j+.5)/count)
  if clear(p,.45):
   hedges.append([round(p.x,2),round(p.y,2),round(a.distance(b)+.04,2),round(rng.uniform(.86,1.12),2),.75,round(math.atan2(b.y-a.y,b.x-a.x),3)])
# Restrained inferred trees: perimeter rhythm in formal gardens, woodland clusters away
# from mapped open lawns. Smaller courtyard polygons receive low flowers instead.
seen=Polygon()
for i,name,g in sorted(areas,key=lambda a:(not bool(a[1]),a[2].area)):
 q=g.difference(seen).intersection(available);seen=seen.union(g)
 if q.area<120:continue
 big=q.area>2200
 b=q.bounds;spacing=9.8 if big else 8.0
 if 'Boboli' in name:spacing=12.0
 if 'Bardini' in name:spacing=10.4
 for x in range(math.floor(b[0]/spacing),math.ceil(b[2]/spacing)):
  for y in range(math.floor(b[1]/spacing),math.ceil(b[3]/spacing)):
   p=Point((x+.5+rng.uniform(-.28,.28))*spacing,(y+.5+rng.uniform(-.28,.28))*spacing)
   if not q.contains(p) or AG.contains(p):continue
   edge=g.boundary.distance(p);known=WG.contains(p)
   if big and not known and edge>17 and rng.random()>.38:continue
   if not big and g.area<600:continue
   if not big and edge>7 and rng.random()>.45:continue
   if 'Camelie' in name or ('Madama' in name and edge>6) or 'Prato' in name:continue
   tree(p,tree_kind({},p),rng.uniform(.69,1.07))
# Flower planting: rows beside real walks (margins only) and grouped perimeter beds.
# Source documents identify garden collections, not exact species at every coordinate.
smallSpots=defaultdict(list)
def flower_kind(name):
 if 'Camelie' in name:return rng.choices(['camelliaPink','camelliaWhite'],[.7,.3])[0]
 if 'Bardini' in name:return rng.choices(['hydrangeaBlue','hydrangeaPink','rosePink','lavender'],[.34,.30,.18,.18])[0]
 if 'Madama' in name:return rng.choice(['rosePink','roseWhite'])
 return rng.choices(['rosePink','roseWhite','lavender','marigold'],[.32,.24,.29,.15])[0]
def plant(p,kind,s=.9):
 r=.5*s
 if not clear(p,r) or not occupancy(p,r,smallSpots,True):return False
 if 'grass'!=kind and not occupancy(p,.2,spots):return False
 plants[kind].append([round(p.x,2),round(p.y,2),round(s,2),round(rng.random()*6.283,2)]);return True
def bed(cx,cy,name,axis=0,count=5):
 c=Point(cx,cy);kind=flower_kind(name);ok=0
 for j in range(count):
  a=2*math.pi*j/count;rr=0 if j==0 else .73
  p=Point(cx+rr*math.cos(a+axis),cy+rr*math.sin(a+axis));ok+=plant(p,kind,rng.uniform(.68,1.0))
 return ok
# Main gardens: flowering highlights along walks, not continuous hedges; maintained open lawn.
for path in paths:
 l=LineString(path['points']);length=l.length
 if length<6:continue
 name=groupAt(l.interpolate(.5,normalized=True))
 step=10.0 if ('Boboli' in name or 'Bardini' in name) else 7.5
 for d in [2+j*step for j in range(max(0,int((length-2)/step)+1))]:
  if d>length-1:continue
  p=l.interpolate(d);a=l.interpolate(max(0,d-.3));b=l.interpolate(min(length,d+.3));dx=b.x-a.x;dy=b.y-a.y;n=math.hypot(dx,dy)
  if n<.05:continue
  side=rng.choice([-1,1]);offset=path['widthM']/2+2.2
  if 'Boboli' in name and rng.random()>.58:continue
  bed(p.x-dy/n*offset*side,p.y+dx/n*offset*side,name,math.atan2(dy,dx),5)
# Patch flowers in small named and anonymous garden polygons, near edges; add sparse ornamental grasses.
for i,name,g in areas:
 q=g.intersection(available)
 if q.area<42:continue
 b=q.bounds;target=min(12,max(2,int(math.sqrt(q.area)/3))) if q.area<2500 else min(26,int(math.sqrt(q.area)/9))
 for j in range(target*14):
  if j>=target*14:break
  p=Point(rng.uniform(b[0],b[2]),rng.uniform(b[1],b[3]))
  if not q.contains(p):continue
  if g.area>1100 and g.boundary.distance(p)>8 and not ('Camelie' in name or 'Madama' in name):continue
  if bed(p.x,p.y,name,count=3):target-=1
  if target<=0:break
 # Irregular tuft undergrowth is intentionally sparse, never on roads/paths.
 for j in range(min(42,max(5,int(math.sqrt(q.area)/2)))):
  p=Point(rng.uniform(b[0],b[2]),rng.uniform(b[1],b[3]))
  if q.contains(p):plant(p,'grass',rng.uniform(.6,1.25))
# Limit overall triangles and maintain open plant pattern: preserve real data and avoid random dense carpet.
print('DATA',len(paths),sum(p['lengthM'] for p in paths),'mapped trees',mappedTreeCount,'trees',{k:len(v) for k,v in trees.items()},'plants',{k:len(v) for k,v in plants.items()},'hedges',len(hedges),'ponds',len(polys(water)))
counts={}
for i,name,g in areas:
 if name in ('Giardino di Boboli','Giardino Bardini','Giardino dei Semplici','Giardino delle Camelie','Giardino Corsini','Orti Oricellari'):
  segs=[(p['osmId'],LineString(p['points']).intersection(g).length) for p in paths];counts[name]={'ways':len({id for id,length in segs if length>1}),'lengthM':round(sum(length for _,length in segs if length>1))}
out={'sources':{'osm':'OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright','boboliPlan':'https://shop.uffizi.it/wp-content/uploads/2022/04/9788833400075-PITTIeng_assaggio.pdf#page=12','boboliHistory':'https://www.uffizi.it/en/boboli-garden/history','camellias':'https://www.uffizi.it/en/artworks/the-garden-of-the-camellias','botany':'https://www.uffizi.it/en/boboli-garden/botany','bardini':'https://www.villabardini.it/en/an-enchanted-garden/'},'coordinateConvention':'x,north local meters; Three z=-north','notes':'Paths, garden boundaries, OSM nodes and hedge ways from public source, clipped to existing playable map. Path widths estimated where no width tag. Plant types, height, inferred tree positions and flower-bed arrangement are illustrative and deterministic. Terrain remains flat outside separately handled plaza; steps are surface markings, not elevation.','pathCounts':counts,'paths':paths,'walkSurfaces':{k:[rings(p.simplify(.055,preserve_topology=True)) for p in polys(g) if p.area>.4] for k,g in walks.items()},'ponds':[rings(p.simplify(.06,preserve_topology=True)) for p in polys(water) if p.area>.4],'trees':trees,'hedges':hedges,'plants':plants,'mappedTreeCount':mappedTreeCount,'plantAreaCount':len(areas)}
(R/'src/content/florence-gardens.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('GARDEN_COUNTS',counts)

