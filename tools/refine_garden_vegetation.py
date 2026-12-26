"""Tree/understory inference in clipped public Florence gardens.
OSM mapped tree species + 2023 DSM-DTM terrain-normalized canopy heights +
Toscana CC BY 4.0 orthophoto spectral classes. No imagery embedded. Not tree census.
"""
from pathlib import Path
from collections import defaultdict,Counter
import json,math,random,xml.etree.ElementTree as E
import numpy as np
from PIL import Image
from pyproj import Transformer
from shapely.geometry import Polygon,Point,LineString,box
from shapely.ops import unary_union,polygonize
from shapely import contains_xy
from shapely.prepared import prep
from shapely.strtree import STRtree
R=Path(__file__).resolve().parents[1]
L=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'))
D=json.loads((R/'src/content/florence-gardens.json').read_text(encoding='utf8'))
C=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'))
P=json.loads((R/'src/content/pitti-palace.json').read_text(encoding='utf8'))
ox,oy=C['origin'];T=Transformer.from_crs(4326,3003,always_xy=True);U=Transformer.from_crs(3003,6707,always_xy=True)
rng=random.Random(20231226)
def poly(rs):return Polygon(rs[0],rs[1:]).buffer(0)
targetNames=['Giardino di Boboli','Giardino Bardini','Giardino dei Semplici','Giardino di Madama','Giardino delle Camelie']
regions={name:unary_union([poly(a['rings']) for a in L['green'] if a['name']==name]) for name in targetNames}
target=unary_union(list(regions.values())).intersection(box(*C['bounds']));TG=prep(target)
def region(p):
 for k in ['Giardino del Cavaliere','Giardino delle Camelie','Giardino di Madama','Giardino Bardini','Giardino dei Semplici','Giardino di Boboli']:
  if k in regions and regions[k].covers(p):return k
 return ''
nodes={};ways={};rels={}
for f in list((R/'data/raw/florence/gardens').glob('*.osm'))+list((R/'data/raw/florence/osm-hills').glob('*.osm')):
 r=E.parse(f).getroot()
 def tags(el):return {t.get('k'):t.get('v') for t in el.findall('tag')}
 for n in r.findall('node'):
  x,y=T.transform(float(n.get('lon')),float(n.get('lat')));nodes[n.get('id')]=((x-ox,y-oy),tags(n))
 for w in r.findall('way'):
  way=[n.get('ref') for n in w.findall('nd')];ways[w.get('id')]=(way,tags(w))
 for rel in r.findall('relation'):rels[rel.get('id')]=rel
# Hill terrain now expands the original map; restore full OSM Boboli/Bardini extent.
oldBounds=box(-1100,-700,600,1250);newBounds=box(-1100,-1200,1150,1250)
for id,name in [('24267141','Giardino di Boboli'),('109881059','Giardino Bardini'),('473825741','Giardino del Cavaliere')]:
 ids,t=ways[id];regions[name]=Polygon([nodes[n][0] for n in ids]).buffer(0).intersection(newBounds)
target=unary_union(list(regions.values())).intersection(newBounds);TG=prep(target)
extension=target.difference(oldBounds).buffer(0)
woods=[];grass=[];bleachers=[];treeRows=[];extraPath=[];extraWater=[];extraBuildings=[]
def poly_parts(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 return [y for x in getattr(g,'geoms',[]) for y in poly_parts(x)]
def line_parts(g):
 if g.is_empty:return []
 if g.geom_type=='LineString':return [g] if g.length>.75 else []
 return [y for x in getattr(g,'geoms',[]) for y in line_parts(x)]
def path_width(t):
 try:return max(.8,min(8,float(t.get('width','').split()[0])))
 except:return {'footway':1.8,'path':1.4,'steps':2.15,'pedestrian':3.1,'track':2.75,'service':3.0}.get(t.get('highway'),1.8)

for id,(ids,t) in ways.items():
 if len(ids)<2 or not all(x in nodes for x in ids):continue
 coords=[nodes[n][0] for n in ids];l=LineString(coords)
 if not l.intersects(target):continue
 if t.get('natural')=='tree_row':treeRows.append(l)
 if t.get('highway') in ['footway','path','steps','pedestrian','track','service'] and t.get('tunnel') not in ['yes','building_passage'] and t.get('area')!='yes' and t.get('footway') not in ['sidewalk','crossing']:
  w=path_width(t)
  if 'Viottolone' in t.get('name','') or 'Cipressi' in t.get('name',''):w=max(w,5.)
  for z in line_parts(l.intersection(extension)):
   k='stone' if t.get('highway')=='steps' or t.get('surface') in ['stone','paving_stones','sett','concrete','cobblestone'] else 'gravel'
   extraPath.append({'osmId':int(id),'kind':t['highway'],'name':t.get('name',''),'surface':t.get('surface',''),'widthM':w,'lengthM':round(z.length,2),'points':[[round(x,3),round(y,3)] for x,y in z.coords],'category':k})

 if ids[0]!=ids[-1] or len(ids)<4:continue
 g=Polygon(coords).buffer(0)
 if t.get('natural') in ['wood','scrub'] or t.get('landuse')=='forest':woods.append(g)
 if t.get('landuse') in ['grass','meadow'] or t.get('natural')=='grassland':grass.append(g)
 if t.get('leisure')=='bleachers':bleachers.append(g)
 if g.intersects(extension):
  if t.get('natural')=='water' or t.get('amenity')=='fountain':extraWater+=poly_parts(g.intersection(extension))
  if t.get('building') not in [None,'no','roof','bridge','demolished','ruins','construction']:extraBuildings.append(g)

for id,rel in rels.items():
 t=tags(rel)
 if t.get('landuse')!='forest' and t.get('natural')!='wood':continue
 lines=[]
 for m in rel.findall('member'):
  if m.get('type')=='way' and m.get('role')!='inner' and m.get('ref') in ways:
   ids=ways[m.get('ref')][0]
   if len(ids)>1 and all(x in nodes for x in ids):lines.append(LineString([nodes[n][0] for n in ids]))
 woods += list(polygonize(lines))
wood=unary_union(woods).intersection(target).buffer(0)
grass=unary_union(grass).intersection(target).buffer(0)
bleachers=unary_union(bleachers).intersection(target).buffer(0)
extraWalk={};used=unary_union([poly(p) for ps in D['walkSurfaces'].values() for p in ps]).buffer(0)
for k in ['stone','gravel']:
 g=unary_union([LineString(q['points']).buffer(q['widthM']/2,cap_style=1,join_style=1) for q in extraPath if q['category']==k]).intersection(extension).difference(used).buffer(0)
 extraWalk[k]=g;used=used.union(g).buffer(0)
walk=used

# Preserve roads, water, plaza and genuinely mapped structures.
buildings=[]
targetBuffer=target.buffer(5)
for b in C['buildings']:
 for i,p in enumerate(b['polygons']):
  g=poly(p)
  # confirmed conflated municipal block; the playing surface correction preserves
  # the remainder outside the mapped botanical garden, and all OSM actual buildings.
  if b['id']=='residual-csEdiId_184' and i==9:g=g.difference(regions['Giardino dei Semplici'])
  if targetBuffer.intersects(g):buildings.append(g)
bad=unary_union(buildings+extraBuildings+extraWater+[Polygon(p['ring']).buffer(0) for p in L['roads'] if targetBuffer.intersects(Polygon(p['ring']))]+[Polygon(p).buffer(0) for p in L['water'] if target.intersects(Polygon(p))]+[poly(p) for p in D['ponds']]+[Polygon(P['plaza']).buffer(0),bleachers]).buffer(0)
plantable=target.difference(unary_union([bad.buffer(.45),walk.buffer(.40)])).buffer(0)
PP=prep(plantable);WP=prep(wood);GP=prep(grass);BP=prep(bleachers)
# Existing original clipped beds/hedges keep their footprint. New placement never overlays.
hedgerows=D['hedges']+D.get('formalHedges',[])
oldH=[LineString([(x-math.cos(a)*length/2,y-math.sin(a)*length/2),(x+math.cos(a)*length/2,y+math.sin(a)*length/2)]).buffer(depth*.5+.2) for x,y,length,h,depth,a in hedgerows]
oldB=[Point(x,y).buffer(max(w/2,l/3)) for x,y,l,w,a in D.get('formalBeds',[])]
existingBorders=unary_union(oldH+oldB).buffer(0)
# sample actual raster pixels in batches; cached public tiles, not served as textures.
def samples(coords):
 XY=np.asarray(coords,dtype=float);xx,yy=U.transform(XY[:,0]+ox,XY[:,1]+oy)
 H=np.full(len(XY),np.nan);RGB=np.full((len(XY),3),np.nan)
 raw=R/'data/raw/florence/lidar2023'
 for f in (raw/'MDS').glob('*.ASC'):
  with f.open() as inf:head={k.lower():float(v) for k,v in (inf.readline().split() for _ in range(6))}
  c=head['cellsize'];x0=head['xllcenter'];y0=head['yllcenter'];nr=int(head['nrows']);nc=int(head['ncols'])
  idx=np.flatnonzero((xx>=x0-c/2)&(xx<x0+nc*c-c/2)&(yy>=y0-c/2)&(yy<y0+nr*c-c/2))
  if not len(idx):continue
  dsm=np.loadtxt(f,dtype=np.float32,skiprows=6);dtm=np.loadtxt(raw/'MDT'/f.name,dtype=np.float32,skiprows=6)
  z=dsm-dtm;z[(dsm<0)|(dtm<0)]=np.nan
  ix=np.clip(np.rint((xx[idx]-x0)/c).astype(int),0,nc-1);iy=np.clip(nr-1-np.rint((yy[idx]-y0)/c).astype(int),0,nr-1)
  # robust upper quartile of 1m neighborhood: avoid a single noise spike.
  values=np.vstack([z[np.clip(iy+i,0,nr-1),np.clip(ix+j,0,nc-1)] for i in [-1,0,1] for j in [-1,0,1]])
  H[idx]=np.nanpercentile(values,75,axis=0)
 for f in (R/'data/raw/florence/ortho2023').glob('*.jpg'):
  if f.stem=='test':continue
  x,y=map(float,f.stem.split('_'));idx=np.flatnonzero((XY[:,0]>=x)&(XY[:,0]<x+500)&(XY[:,1]>=y)&(XY[:,1]<y+500))
  if not len(idx):continue
  img=np.asarray(Image.open(f).convert('RGB'));w=img.shape[1];h=img.shape[0]
  ix=np.clip(((XY[idx,0]-x)*w/500).astype(int),0,w-1);iy=np.clip(((y+500-XY[idx,1])*h/500).astype(int),0,h-1)
  RGB[idx]=img[iy,ix]
 return H,RGB
def veg(rgb):
 r,g,b=rgb
 if not np.isfinite(g):return False
 return (g-r>=-7 and g-b>=4 and g>30) or (g>=r*1.04 and g>=b*1.03)

# Deterministic candidates sampled from the real 2023 canopy surface and OSM.
mapped=[(q,t,id) for id,(q,t) in nodes.items() if t.get('natural')=='tree' and TG.covers(Point(q))]
rowpoints=[]
for l in treeRows:
 for d in np.arange(2.5,l.length-.8,5):
  p=l.interpolate(float(d))
  if TG.covers(p):rowpoints.append(((p.x,p.y),{'species':'Cupressus' if region(p)=='Giardino di Boboli' else ''},'row'))
grid=[];step=3.2
for name in ['Giardino di Boboli','Giardino Bardini','Giardino dei Semplici']:
 g=regions[name].intersection(target);a,b,c,d=g.bounds
 for x in np.arange(math.floor(a/step)*step,c,step):
  for y in np.arange(math.floor(b/step)*step,d,step):
   xx=x+step*.5;yy=y+step*.5
   if g.covers(Point(xx,yy)):grid.append((xx,yy))
coords=[q for q,t,id in mapped+rowpoints]+grid
HH,RGB=samples(coords);n0=len(mapped)+len(rowpoints)
print('raster coverage',int(np.isfinite(HH).sum()),len(HH),'veg',sum(veg(v) for v in RGB),flush=True)
treeData=defaultdict(list);plantData=defaultdict(list);placed=defaultdict(list);stats=defaultdict(Counter);mappedRecords=[]
badSmall=prep(bad.buffer(.10));border=prep(existingBorders)
def occupy(p,r,table,insert=True):
 i,j=math.floor(p.x/8),math.floor(p.y/8)
 for a in range(i-2,i+3):
  for b in range(j-2,j+3):
   for x,y,rad in table[(a,b)]:
    if (p.x-x)**2+(p.y-y)**2<(r+rad)**2:return False
 if insert:table[i,j].append((p.x,p.y,r))
 return True
def species(t,name,h):
 s=' '.join(str(t.get(k,'')) for k in ['species','genus','species:en','leaf_type']).lower()
 for terms,k in [(['taxodium','metasequoia','cedrus','cedar'],'cedar'),(['cupress','cypress'],'cypress'),(['taxus','yew'],'yew'),(['palm','brahea','phoenix'],'palm'),(['olea','olive'],'olive'),(['pinus','pine'],'pine'),(['querc','oak'],'oak'),(['zelkova','ginkgo','deciduous'],'deciduous')]:
  if any(a in s for a in terms):return k
 if name=='Giardino di Boboli':return rng.choices(['oak','cypress','pine'],[.75,.15,.10])[0]
 if name=='Giardino Bardini':return rng.choices(['oak','olive','cypress','deciduous'],[.56,.23,.09,.12])[0] if h>7 else rng.choices(['olive','oak','deciduous'],[.62,.24,.14])[0]
 return rng.choices(['oak','cedar','deciduous','yew'],[.25,.15,.45,.15])[0]
baseH={'oak':8.6,'cypress':10.8,'pine':10.2,'olive':4.8,'cedar':14.,'yew':7.5,'palm':9.5,'deciduous':9.0}
def rounded(x):return round(float(x),3)
def infer(p,h,rgb,tag={},mapped=False,id=''):
 name=region(p)
 if not name or not PP.covers(p) or badSmall.covers(p):return False
 if not mapped and (BP.covers(p) or border.covers(p)):return False
 if name in ('Giardino del Cavaliere','Giardino delle Camelie','Giardino di Madama') and not mapped:return False
 h=float(h) if np.isfinite(h) else 0
 if mapped:
  try:tagHeight=float(str(tag.get('height','')).replace(' m',''))
  except:tagHeight=0
  h=h if h>3.6 else tagHeight if tagHeight>2 else (7.5 if name=='Giardino di Boboli' else 6.2)
  if tagHeight>2 and h>3.6:h=min(max(h,tagHeight*.70),max(7,tagHeight*1.25))
 else:
  if h<3.4 and not np.isfinite(rgb).all() and WP.covers(p):h=rng.uniform(6.0,11.0)
  if h<3.4 or not (veg(rgb) or WP.covers(p) or h>6 and np.mean(rgb)<98):return False
  if name=='Giardino di Boboli' and GP.covers(p) and not WP.covers(p):return False
 h=max(3.2,min(31,h));k=species(tag,name,h)
 if k=='olive':h=min(8,h)
 radius=(1.25 if k=='cypress' else max(1.45,min(4.1,h*.225))) if not mapped else (1.0 if k=='cypress' else max(1.,min(2.5,h*.14)))
 if walk.distance(p)<(.72 if h>=6 else 1.25) or not occupy(p,radius,placed):return False
 sy=h/baseH[k];sx=max(.68,min(1.65,sy*.75)) if k=='cypress' else max(.7,min(2.,sy*.81))
 treeData[k].append([rounded(p.x),rounded(p.y),rounded(sx),rounded(rng.random()*math.tau),rounded(sy),int(mapped)])
 stats[name]['trees']+=1;stats[name]['mappedTrees' if mapped else 'inferredTrees']+=1
 if mapped and tag.get('species'):mappedRecords.append({'id':id,'x':rounded(p.x),'north':rounded(p.y),'species':tag['species'],'heightM':rounded(h),'geometry':k})
 return True
for j,(q,t,id) in enumerate(mapped+rowpoints):infer(Point(q),HH[j],RGB[j],t,True,id)
order=sorted(range(len(grid)),key=lambda j:-(float(HH[n0+j]) if np.isfinite(HH[n0+j]) else -1)+rng.uniform(-.4,.4))
for j in order:infer(Point(grid[j]),HH[n0+j],RGB[n0+j])
plantOccupancy=defaultdict(list)
def lowplant(p,kind,scale):
 if not PP.covers(p) or border.covers(p) or walk.distance(p)<.52+scale*.31:return False
 if not occupy(p,.39*scale,plantOccupancy):return False
 i,j=math.floor(p.x/8),math.floor(p.y/8)
 if any((x-p.x)**2+(y-p.y)**2<.64 for a in range(i-1,i+2) for b in range(j-1,j+2) for x,y,rr in placed[a,b]):return False
 plantData[kind].append([rounded(p.x),rounded(p.y),rounded(scale),rounded(rng.random()*math.tau)])
 stats[region(p)]['understory']+=1
 return True
for j,(x,y) in enumerate(grid):
 h=HH[n0+j];rgb=RGB[n0+j];p=Point(x+rng.uniform(-.45,.45),y+rng.uniform(-.45,.45));name=region(p)
 if not PP.covers(p) or rng.random()>.72:continue
 if np.isfinite(h) and .40<h<3.35 and veg(rgb):
  if name=='Giardino Bardini':k=rng.choices(['laurel','hydrangeaBlue','hydrangeaPink','boxwood','rosePink'],[.34,.23,.14,.17,.12])[0]
  elif name=='Giardino delle Camelie':k=rng.choice(['camelliaPink','camelliaWhite'])
  elif name=='Giardino di Madama':k=rng.choice(['boxwood','roseWhite','rosePink'])
  elif name=='Giardino dei Semplici':k=rng.choice(['boxwood','laurel','hydrangeaBlue','herb','fern'])
  else:k='laurel' if WP.covers(p) else rng.choice(['laurel','boxwood','lavender'])
  lowplant(p,k,rng.uniform(.65,1.27))
 elif veg(rgb) and (not np.isfinite(h) or h<.45) and rng.random()<.24:lowplant(p,'grass',rng.uniform(.78,1.38))
 elif np.isfinite(h) and h>=3.35 and WP.covers(p) and rng.random()<.15:lowplant(p,'fern',rng.uniform(.6,1.15))
# Knight's Garden houses the documented heritage rose collection. Plant only on
# its non-walking grass/soil and use low shrubs to retain views.
cavaliere=regions['Giardino del Cavaliere'].intersection(plantable).buffer(-.5)
if not cavaliere.is_empty:
 a,b,c,d=cavaliere.bounds
 for x in np.arange(a+.5,c,.95):
  for y in np.arange(b+.5,d,1.5):
   p=Point(float(x),float(y))
   if cavaliere.covers(p) and (GP.covers(p) or cavaliere.boundary.distance(p)<2.2):lowplant(p,rng.choice(['rosePink','roseWhite','rosePink','boxwood']),rng.uniform(.72,1.03))
# Mapped historic hedge lines are preserved; extra short rows only along validated plantable borders.
hedges=[]
for path in D['paths']+extraPath:
 l=LineString(path['points'])
 if l.length<13:continue
 name=region(l.interpolate(.5,normalized=True))
 if name not in ('Giardino del Cavaliere','Giardino di Madama','Giardino dei Semplici','Giardino di Boboli','Giardino Bardini'):continue
 if name=='Giardino di Boboli' and not GP.intersects(l.buffer(3)):continue
 if rng.random()>.21:continue
 for side in [-1,1]:
  run=[]
  for d in np.arange(2.3,l.length-2.3,1.7):
   q=l.interpolate(float(d));a=l.interpolate(d-.55);b=l.interpolate(d+.55);dx=b.x-a.x;dy=b.y-a.y;n=math.hypot(dx,dy)
   if n<.01:continue
   off=path['widthM']/2+.83;p=Point(q.x-dy/n*off*side,q.y+dx/n*off*side)
   seg=LineString([(p.x-dx/n*.75,p.y-dy/n*.75),(p.x+dx/n*.75,p.y+dy/n*.75)]).buffer(.30)
   if plantable.covers(seg) and existingBorders.distance(seg)>.2 and occupy(p,.4,placed,False):run.append((p,math.atan2(dy,dx)))
  if len(run)<4:continue
  for p,a in run:
   if occupy(p,.55,plantOccupancy):
    hedges.append([rounded(p.x),rounded(p.y),1.7,.65,.62,rounded(a)])
    stats[name]['hedges']+=1
ground=[]
for j,(x,y) in enumerate(grid):
 p=Point(x,y);h=HH[n0+j];rgb=RGB[n0+j]
 if badSmall.covers(p):continue
 if np.isfinite(h) and h>3.2:color=[105,116,74] if WP.covers(p) else [119,133,85]
 elif veg(rgb):color=[132,150,94] if GP.covers(p) else [125,141,89]
 else:color=[129,132,91]
 ground.append([rounded(x),rounded(y),*color])
sources={'osm':'https://www.openstreetmap.org/copyright','dsm':'https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','dtm':'https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','ortho':'https://www502.regione.toscana.it/geonetwork/srv/api/records/r_toscan:66ca3807-815a-4bd1-b626-98ca240d72a2','boboli':'https://www.uffizi.it/en/boboli-garden','cerchiate':'https://www.uffizi.it/en/artworks/cerchiate','bardini':'https://www.villabardini.it/en/an-enchanted-garden/','botanical':'https://www.sma.unifi.it/index.php?func=viewpage&module=CMpro&newlang=eng&pageid=909','botanicalMap':'https://www.sma.unifi.it/upload/sub/immagini_interne/mappe/map_orto_botanico_firenze_english_breve.pdf','knightRoses':'https://www.uffizi.it/en/artworks/rosa-centifolia-muscosa-cristata'}
def rs(v):
 return [[[[rounded(x),rounded(y)] for x,y in rr.coords[:-1]] for rr in [g.exterior,*g.interiors]] for g in ([v] if v.geom_type=='Polygon' else list(v.geoms)) if g.geom_type=='Polygon' and not g.is_empty]
out={'regions':{k:rs(v) for k,v in regions.items()},'trees':dict(treeData),'plants':dict(plantData),'hedges':hedges,'groundSamples':ground,'gridStep':step,'extension':{'green':rs(extension.difference(bad)),'walkSurfaces':{k:rs(v.difference(bad)) for k,v in extraWalk.items()},'paths':extraPath,'ponds':rs(unary_union(extraWater))},'mappedSpecies':mappedRecords,'stats':{k:dict(v) for k,v in stats.items()},'rasterCoverage':{'canopySamplePositions':len(HH),'validLidarPositions':int(np.isfinite(HH).sum())},'sources':sources,'notes':'OSM mapped tree nodes and rows combined with 2023 DSM-minus-DTM canopy heights and broad orthophoto vegetation classification. Untagged species, canopy shapes and decorative plant layouts are approximations; no orthophoto imagery used as textures.'}
(R/'src/content/florence-garden-refinement.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('REFINED',out['stats'],{k:len(v) for k,v in treeData.items()},{k:len(v) for k,v in plantData.items()},len(ground),flush=True)

