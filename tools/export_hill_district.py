"""Assemble public OSM southern/eastern extension without modifying existing buildings.
Existing city terrain-affected shells are visually rebased separately, original collision footprints retained."""
from pathlib import Path
import sys,json,math,xml.etree.ElementTree as ET
from pyproj import Transformer
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union,polygonize
from shapely.strtree import STRtree
from shapely import make_valid
R=Path(__file__).resolve().parents[1];D=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));ox,oy=D['origin'];T=Transformer.from_crs(4326,3003,always_xy=True)
OLD=box(-1100,-700,600,1250);AREA=box(-1100,-1200,1150,1250);NEW=AREA.difference(OLD);HILLS=box(-1100,-1200,1150,-335);DRAPE_AREA=NEW.union(HILLS)
dem=json.loads((R/'src/content/florence-hill-terrain.json').read_text(encoding='utf8'))
g=dem['near']
def ground(x,y):
 z=-y;u=(x-g['x0'])/g['step'];v=(z-g['z0'])/g['step'];i=math.floor(u);j=math.floor(v)
 if not(0<=i<g['width']-1 and 0<=j<g['height']-1):return 0
 a,b,c,d=[g['values'][k] for k in [j*g['width']+i,j*g['width']+i+g['width'],j*g['width']+i+1,j*g['width']+i+g['width']+1]]
 if None in (a,b,c,d):return 0
 u-=i;v-=j;h=a+(c-a)*u+(b-a)*v if u+v<=1 else d+(b-d)*(1-u)+(c-d)*(1-v)
 q=max(0,min(1,(z-335)/205));return max(0,h)*q*q*(3-2*q)
N={};W={};REL={}
for f in list((R/'data/raw/florence/osm-expanded').glob('*.osm'))+list((R/'data/raw/florence/osm-hills').glob('*.osm')):
 q=ET.parse(f).getroot();N.update({n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in q.findall('node')});W.update({n.get('id'):n for n in q.findall('way')});REL.update({n.get('id'):n for n in q.findall('relation')})
cache={}
def tags(n):return {t.get('k'):t.get('v') for t in n.findall('tag')}
def node(id):
 if id not in cache:
  x,y=T.transform(*N[id]);cache[id]=(x-ox,y-oy)
 return cache[id]
def path(w):
 a=[n.get('ref') for n in w.findall('nd')];return [node(i) for i in a] if all(i in N for i in a) else []
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 if hasattr(g,'geoms'):return [p for a in g.geoms for p in polys(a)]
 return []
def polygon(w):
 pts=path(w)
 if len(pts)<4 or pts[0]!=pts[-1]:return Polygon()
 return make_valid(Polygon(pts))
def relpoly(r):
 out=[];inner=[]
 for m in r.findall('member'):
  if m.get('type')!='way' or m.get('ref') not in W:continue
  q=path(W[m.get('ref')])
  if len(q)>1:(inner if m.get('role')=='inner' else out).append(LineString(q))
 if not out:return Polygon()
 a=unary_union(list(polygonize(out)));b=unary_union(list(polygonize(inner)));return make_valid(a.difference(b))
def rings(p):return [[[round(x,3),round(y,3)] for x,y in r.coords[:-1]] for r in [p.exterior,*p.interiors]]
def outpolys(g):return [rings(p) for p in polys(g) if p.area>2]
def height(t,p):
 def num(v):
  try:return float(v.split()[0])
  except:return None
 h=num(t.get('height',''));l=num(t.get('building:levels',''))
 if h and h>1:return min(55,h),'OSM height'
 if l and l>0:return min(45,3.1*l+1.2),'OSM floors estimate'
 if t.get('building') in ['garage','service','shed','roof']:return 3.2,'type estimate'
 if t.get('building') in ['church','cathedral']:return 14.0,'type estimate'
 if p.area<110:return 6.8,'simple house estimate'
 if p.centroid.y>0:return 13.0,'urban inference'
 return (10.5 if p.area<350 else 13.2),'local scale estimate'
oldIds={b['id'] for b in D['buildings']};existing=[]
for b in D['buildings']:
 for pp in b['polygons']:
  for p in polys(make_valid(Polygon(pp[0],pp[1:]))):
   if p.intersects(NEW.buffer(30)):existing.append(p)
tree=STRtree(existing)
members=set()
for id,n in REL.items():
 if tags(n).get('building') not in [None,'no'] and tags(n).get('type')=='multipolygon':members.update(m.get('ref') for m in n.findall('member') if m.get('type')=='way')
buildings=[]
for ways,pre,fn in [(W,'osmW',polygon),(REL,'osmR',relpoly)]:
 for id,n in ways.items():
  t=tags(n);bid=pre+id
  if bid in oldIds or (pre=='osmW' and id in members) or t.get('building') in [None,'no','roof']:continue
  p=fn(n)
  if p.is_empty or not p.intersects(NEW):continue
  for part in polys(p.intersection(AREA)):
   if part.area<8 or part.intersection(NEW).area<part.area*.55:continue
   # Existing city coverage takes priority at the seam.
   overlap=sum(existing[int(i)].intersection(part).area for i in tree.query(part))
   if overlap>part.area*.35:continue
   h,hs=height(t,part)
   if id=='72915036':h=33.0;hs='public medieval tower approximate height'
   if id=='315223125':h=6.0;hs='public museum facade proportion estimate; not surveyed'
   bases=[ground(*q) for q in list(part.exterior.coords)[:-1]]+[ground(part.centroid.x,part.centroid.y)]
   buildings.append({'id':bid,'name':'Palazzina del Cavaliere / Museo delle Porcellane' if id=='315223125' else t.get('name',''),'height':round(h,2),'heightSource':hs,'base':round(max(bases),2),'polygons':[rings(part)],'existing':False})
# Rebase elevated existing ordinary buildings to DTM; retain protected Pitti facade and historical custom assets.
protected=set(['csEdiId_397','csEdiId_362','csEdiId_277','csEdiId_235','csEdiId_419','csEdiId_278','csEdiId_401','csEdiId_216','osmW477279033','osmLoggia43284457','osmW480015428','osmStation3324492'])
pitti=json.loads((R/'src/content/pitti-palace.json').read_text(encoding='utf8'));protected.add(pitti['building']['id'])
for b in D['buildings']:
 if b['id'] in protected:continue
 for pp in b['polygons']:
  p=make_valid(Polygon(pp[0],pp[1:]))
  if p.geom_type!='Polygon' or p.area<7 or p.area>25000 or not p.intersects(HILLS):continue
  c=p.representative_point();bases=[ground(*q) for q in list(p.exterior.coords)[:-1]]+[ground(c.x,c.y)]
  base=max(bases)
  if base<2.5:continue
  # Outward offset of 4cm prevents overlapping old façade plane quantization/z-fighting.
  for q in polys(p.buffer(.04,join_style=2)):
   buildings.append({'id':b['id'],'name':'','height':b['height'],'heightSource':'existing city height retained','base':round(base,2),'polygons':[rings(q)],'existing':True})
# OSM roads and paths in new walk district. Existing city street source remains intact.
streets=[];paths=[];greens=[];newGreens=[];waters=[];plazas=[];rails=[]
for id,n in W.items():
 t=tags(n);q=path(n)
 if len(q)<2:continue
 if t.get('highway') in ['pedestrian','footway','path','steps','living_street','residential','unclassified','tertiary','secondary','service','cycleway','primary']:
  if t.get('access')=='private':continue
  width={'pedestrian':4.2,'footway':1.8,'path':1.6,'steps':2.3,'living_street':4.0,'residential':5.2,'unclassified':5.2,'tertiary':6.2,'secondary':7.5,'primary':8.0,'service':3.6,'cycleway':2.6}[t['highway']]
  try:width=max(1.0,min(11,float(t.get('width',width))))
  except:pass
  if t.get('area')=='yes':
   if id in ['233265215','43285358'] or (t['highway']=='pedestrian' and Polygon(q).intersects(NEW)):
    for p in polys(polygon(n).intersection(AREA)):plazas.append({'id':id,'name':t.get('name',''),'rings':rings(p)})
  else:
   l=LineString(q);ext=l.intersection(NEW.buffer(7).intersection(AREA))
   for e in ([ext] if ext.geom_type=='LineString' else list(ext.geoms) if hasattr(ext,'geoms') else []):
    if e.geom_type=='LineString' and e.length>1:streets.append({'name':t.get('name',''),'points':[[round(x,3),round(y,3)] for x,y in e.coords]})
   # Render actual public southern route strips both new and older areas (existing municipal drape retained).
   for e in ([l.intersection(DRAPE_AREA)] if l.intersection(DRAPE_AREA).geom_type=='LineString' else list(l.intersection(DRAPE_AREA).geoms) if hasattr(l.intersection(DRAPE_AREA),'geoms') else []):
    if e.geom_type=='LineString' and e.length>2:paths.append({'name':t.get('name',''),'kind':t['highway'],'surface':t.get('surface',''),'width':width,'points':[[round(x,3),round(y,3)] for x,y in e.coords]})
 if t.get('leisure') in ['park','garden'] or t.get('landuse') in ['grass','forest','meadow','orchard','vineyard'] or t.get('natural') in ['wood','grassland','scrub']:
  for p in polys(polygon(n).intersection(DRAPE_AREA)):
   if p.area>50:greens.append({'name':t.get('name',''),'kind':t.get('landuse',t.get('natural',t.get('leisure','park'))),'rings':rings(p)})
  for p in polys(polygon(n).intersection(NEW)):
   if p.area>25:newGreens.append({'name':t.get('name',''),'kind':t.get('landuse',t.get('natural',t.get('leisure','park'))),'rings':rings(p)})
 if t.get('natural')=='water' or t.get('waterway')=='riverbank' or id=='307416178':
  if t.get('water') in ['river','canal'] or t.get('waterway')=='riverbank' or id=='307416178':
   for p in polys(polygon(n).intersection(NEW.buffer(5).intersection(AREA))):
    if p.area>500:waters.append(rings(p))
 if id in ['233265216','233265217','233265218','233265219','1239430827']:
  rails.append({'id':id,'points':[[round(x,3),round(y,3)] for x,y in q]})
# public plaza sight point and bronze copy statue.
result={'source':'OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright','bounds':[-1100,-1200,1150,1250],'buildings':buildings,'streets':streets,'paths':paths,'greens':greens,'newGreens':newGreens,'waters':waters,'plazas':plazas,'rails':rails,'piazzale':{'view':{'x':796.52,'z':750.53,'yaw':.64},'david':{'x':807.72,'z':782.9},'areaId':'233265215','viewNode':'2730685185','statueNode':'11514175156'},'boboli':{'x':-234.57,'z':925.769,'yaw':3.12,'gardenWay':'473825741'}}
out=R/('assets/blender/florence-hill-district-stage.json' if '--stage' in sys.argv else 'src/content/florence-hill-district.json');out.write_text(json.dumps(result,separators=(',',':')),encoding='utf8')
print('HILL DISTRICT',len(buildings),'new',sum(not b['existing'] for b in buildings),'raised',sum(b['existing'] for b in buildings),'streets',len(streets),'paths',len(paths),'greens',len(greens),'waters',len(waters),'plazas',len(plazas),'rails',len(rails),flush=True)

