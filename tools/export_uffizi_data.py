"""Separate Vasari's actual museum roof plan from old municipal merged blocks.
OSM 477279033 / piazzale 23298781 projected to same EPSG:3003 origin.
The playable ground plan opens the documented colonnades and Serliana;
architectural bay positions and dimensions are original approximations.
"""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET,statistics
from pyproj import Transformer
from shapely.geometry import Polygon,Point,LineString,box
from shapely.ops import unary_union
from shapely.affinity import translate,rotate
from shapely import make_valid,constrained_delaunay_triangles
ROOT=Path(__file__).resolve().parents[1]
CONTENT=ROOT/'src/content';RAW=ROOT/'data/raw/florence';OUT=ROOT/'assets/blender'
CITY=CONTENT/'florence.json';DB=json.loads(CITY.read_text(encoding='utf8'));ox,oy=DB['origin']
OLDIDS=['csEdiId_278','csEdiId_419','csEdiId_401','osmW477279033']
backup=RAW/'uffizi-precorrection-records.json'
if backup.exists():orig=json.loads(backup.read_text(encoding='utf8'))
else:
    orig=[b for b in DB['buildings'] if b['id'] in OLDIDS]
    assert len(orig)==4
    backup.write_text(json.dumps(orig,separators=(',',':'),ensure_ascii=False),encoding='utf8')
detail={b['id']:b for b in orig}
N={};W={}
for p in (RAW/'osm-expanded').glob('*.osm'):
    root=ET.parse(p).getroot();N.update({n.attrib['id']:(float(n.attrib['lon']),float(n.attrib['lat'])) for n in root.findall('node')});W.update({w.attrib['id']:w for w in root.findall('way')})
tf=Transformer.from_crs(4326,3003,always_xy=True)
def way(id):return [(x-ox,y-oy) for x,y in [tf.transform(*N[n.attrib['ref']]) for n in W[id].findall('nd')]]
def nd(id):
    x,y=tf.transform(*N[id]);return (x-ox,y-oy)
def polys(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    if hasattr(g,'geoms'):return [p for q in g.geoms for p in polys(q)]
    return []
def clean(g,minarea=.05):
    return unary_union([p for p in polys(make_valid(g)) if p.area>=minarea])
def poly(b):return unary_union([Polygon(r[0],r[1:]) for r in b['polygons']])
def rings(g):
    return [[[[round(x,3),round(y,3)] for x,y in list(r.coords)[:-1]] for r in [p.exterior,*p.interiors]] for p in polys(g)]
def rr(r):return [[round(x,3),round(y,3)] for x,y in list(r.coords)[:-1]]
roof=clean(Polygon(way('477279033')))
court=clean(Polygon(way('23298781')))
loggia=clean(Polygon(way('43284457')))
A=(51.171,-110.3825);B=(10.2585,-244.5625);L=math.dist(A,B)
U=((B[0]-A[0])/L,(B[1]-A[1])/L);V=(-U[1],U[0])
def xy(t,d):return (A[0]+U[0]*t+V[0]*d,A[1]+U[1]*t+V[1]*d)
def td(p):return ((p[0]-A[0])*U[0]+(p[1]-A[1])*U[1],(p[0]-A[0])*V[0]+(p[1]-A[1])*V[1])
def rect(t0,t1,d0,d1):return Polygon([xy(t0,d0),xy(t1,d0),xy(t1,d1),xy(t0,d1)])
# Court-side Doric porticoes: roof boundary from OSM, rear walls approximate
# from municipal ground edge (~4.6 m deep). Ground collision is intentionally
# distinct from full mapped upper roof to keep the colonnade accessible.
frames=[{'side':-1,'t0':2.205,'t1':140.421,'d0':-6.216,'d1':-6.932,'modules':12},{'side':1,'t0':-2.205,'t1':140.136,'d0':6.216,'d1':6.932,'modules':12}]
def dline(f,t):return f['d0']+(f['d1']-f['d0'])*(t-f['t0'])/(f['t1']-f['t0'])
porticos=[];supports=[];moduledata=[]
for f in frames:
    side=f['side'];t0,t1=f['t0'],f['t1'];b0,b1=f['d0']+side*4.55,f['d1']+side*4.55
    p=Polygon([xy(t0-.05,f['d0']-side*.2),xy(t1+.05,f['d1']-side*.2),xy(t1+.05,b1),xy(t0-.05,b0)])
    porticos.append(p)
    step=(t1-t0)/f['modules'];moduledata.append({**f,'depth':4.55,'baySpacing':step/3})
    for j in range(f['modules']+1):
        t=t0+j*step;d=dline(f,t)+side*.54
        supports.append(dict(kind='pier',x=xy(t,d)[0],y=xy(t,d)[1],t=t,d=d,w=1.26,depth=1.08,side=side))
        if j==f['modules']:continue
        for k in (1,2):
            t=t0+j*step+k*step/3;d=dline(f,t)+side*.56
            supports.append(dict(kind='column',x=xy(t,d)[0],y=xy(t,d)[1],t=t,d=d,radius=.47,side=side))
# Serliana ground passage, and riverfront triple-arch recessed portico.
central=rect(L-.25,155,-6.05,6.05)
riverside=[rect(147.8,154,-16.25,-6.9),rect(147.8,154,6.9,16.25)]
for t in (L+.35,151.2):
    for d in (-6.0,-2.55,2.55,6.0):
        supports.append(dict(kind='southPier',x=xy(t,d)[0],y=xy(t,d)[1],t=t,d=d,w=1.0,depth=1.0,side=0))
    if t>150:
        for d in (-15.8,-7.0,7.0,15.8):
            supports.append(dict(kind='southPier',x=xy(t,d)[0],y=xy(t,d)[1],t=t,d=d,w=1.0,depth=1.0,side=0))
ground=clean(roof.difference(unary_union([*porticos,central,*riverside])))
pgeoms=[]
for p in supports:
    if p['kind']=='column':pgeoms.append(Point(p['x'],p['y']).buffer(.56,quad_segs=6))
    else:pgeoms.append(rect(p['t']-p['w']/2,p['t']+p['w']/2,p['d']-p['depth']/2,p['d']+p['depth']/2))
coll=clean(unary_union([ground,*pgeoms]))
# Preserve all adjacent municipal residuals, except the now separately mapped
# loggia. Existing generic OSM remainder is fully superseded by roof.
records=[];annex=[]
for id in OLDIDS[:3]:
    b=detail[id];g=clean(poly(b).difference(roof).difference(loggia),2)
    if g.is_empty:continue
    q={**b,'polygons':rings(g),'name':'Uffizi neighboring municipal buildings','source':'Comune di Firenze building block, residual after OSM Uffizi footprint correction'}
    records.append(q);annex.append({'id':id,'polygons':q['polygons'],'height':b['height'],'roofRise':b.get('roofRise',2),'roofColor':b.get('roofColor')})
records.append({'id':'osmLoggia43284457','name':'Loggia dei Lanzi','height':14.0,'heightStatus':'architectural-estimate','polygons':rings(loggia),'source':'OpenStreetMap contributors','buildingType':'roof'})
records.append({**detail['osmW477279033'],'name':'Galleria degli Uffizi','height':26.1,'heightStatus':'lidar-derived','roofRise':4.4,'roofColor':'#b89481','polygons':rings(roof),'collisionPolygons':rings(coll),'source':'OpenStreetMap roof footprint and municipal LiDAR samples; ground arcade collision modeled separately','building:colour':'#ddd3c0'})
# Public geometry checks: OSM outline and courtyard exactly copied (3 decimals);
# only 4 legacy records overlap corrected museum >0.15m².
otherOverlaps=[]
for b in DB['buildings']:
    if b['id'] in OLDIDS or b['id']=='osmLoggia43284457':continue
    g=poly(b)
    if not g.intersects(roof):continue
    a=g.intersection(roof).area
    if a>.15:otherOverlaps.append([b['id'],round(a,3)])
assert not otherOverlaps,otherOverlaps
# LiDAR sample distribution within the main court-facing bands.
q=json.loads((OUT/'lidar-roof-samples.json').read_text(encoding='utf8'))
samples={}
for id in OLDIDS:
    samples.update(q.get(id,{}))
roofSamples=[]
for k,h in samples.items():
    x,y=map(float,k.split(','))
    if roof.buffer(.5).covers(Point(x,y)):roofSamples.append([x,y,h])
nearCourt=[h for x,y,h in roofSamples if 0<=td((x,y))[0]<=L and 7<=abs(td((x,y))[1])<=15 and h>22]
# Main door on publicly mapped east arcade. Use a walkable approach in the
# piazzale and a separately modelled real door portal behind colonnade.
door=nd('2292273573');mappedt,doord=td(door)
# Mapped entrance is on the colonnade outer edge. Align the modeled doorway
# to the nearest clear intercolumniation, excluding the square pier itself.
f=frames[1];bay=(f['t1']-f['t0'])/(f['modules']*3)
doort=min([f['t0']+(i+.5)*bay for i in range(f['modules']*3)],key=lambda t:abs(t-mappedt))
approach=xy(doort,4.0)
portal=xy(doort,11.35)
entry=dict(x=round(approach[0],3),z=round(-approach[1],3),radius=8.0)
assert not coll.buffer(.6).covers(Point(*approach))
# Ensure central north-to-river path and both public portico paths remain clear.
for t in range(2,152,2):
    p=Point(*xy(t,0))
    assert not coll.buffer(.55).covers(p),('center blocked',t)
for f in frames:
    for j in range(6,int(f['t1']-f['t0'])-4,3):
        t=f['t0']+j;p=Point(*xy(t,dline(f,t)+f['side']*2.65))
        assert not coll.buffer(.62).covers(p),('portico blocked',t)
# Reproducible model geometry, attribution and collision manifest.
sources={'footprint':'https://www.openstreetmap.org/way/477279033','courtyard':'https://www.openstreetmap.org/way/23298781','entry':'https://www.openstreetmap.org/node/2292273573','loggia':'https://www.openstreetmap.org/way/43284457','osmLicense':'https://www.openstreetmap.org/copyright','architecture':'https://www.uffizi.it/en/artworks/ll-palazzo-degli-uffizi','gallery':'https://www.uffizi.it/en/artworks/i-corridoi-di-galleria','history':'https://www.uffizi.it/gli-uffizi/storia','nicheSculptures':'https://www.uffizi.it/en/pages/about-us','entranceHistory':'https://www.uffizi.it/en/news/rinasce-lingresso-storico-degli-uffizi','surface':'https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','terrain':'https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','officialVisual':'https://www.uffizi.it/en/the-uffizi/notices'}
report={
 'id':'osmW477279033','model':'florence-uffizi-exterior.glb','renderIds':[b['id'] for b in records if b['id']!='osmLoggia43284457'],
 'roof':rings(roof),'groundCollision':rings(coll),'court':rings(court),'annex':annex,
 'frame':{'origin':A,'u':U,'v':V,'courtLength':L,'widthNorth':12.432,'widthSouth':13.864,'eaves':26.1,'roofSamples':roofSamples},
 'modules':moduledata,'supports':supports,'door':{'mapped':[round(x,3) for x in door],'portal':[round(x,3) for x in portal],'t':doort,'mappedT':mappedt,'d':doord,'source':sources['entry']},'entry':entry,
 'sourceRecords':records,'roofAreaM2':round(roof.area,2),'archGroundOpenAreaM2':round(roof.area-coll.intersection(roof).area,2),
 'retainedMunicipalResidualAreaM2':round(sum(poly(b).area for b in records if b['id'] in OLDIDS[:3]),2),
 'oldMunicipalAreas':{id:round(poly(detail[id]).area,2) for id in OLDIDS[:3]},'oldHeights':{id:detail[id]['height'] for id in OLDIDS},
 'oldGenericResidualAreaM2':round(poly(detail['osmW477279033']).area,2),'medianCourtRoofSampleM':round(statistics.median(nearCourt),2),'courtRoofSamples':len(nearCourt),
 'sources':sources,'accuracyNote':'Actual mapped roof footprint and Piazzale outline; uniform courtyard eaves are representative LiDAR-derived estimates. Geometry of Doric modules, window positions, roofs, niche figures and open ground porticoes are original approximations from public official references. Niche figures are not exact statue scans. Actual museum access may differ; player portal is a representative approach near the mapped east-wing entrance.'}
(CONTENT/'uffizi-exterior.json').write_text(json.dumps(report,ensure_ascii=False,separators=(',',':')),encoding='utf8')
# Keep all unrelated mapped objects unchanged.
new=[]
for b in DB['buildings']:
    if b['id'] not in OLDIDS and b['id']!='osmLoggia43284457':new.append(b)
new.extend(records);DB['buildings']=new
DB['buildingCount']=len(new)
if 'countBySource' in DB:
    DB['countBySource'].pop('special',None)
    DB['countBySource']['OpenStreetMap']=sum(1 for b in new if b['id'].startswith(('osmW','osmR')))+1 # separately mapped Loggia
CITY.write_text(json.dumps(DB,separators=(',',':'),ensure_ascii=False),encoding='utf8')
# Stale generic shops placed on the old municipal block boundary may cover
# the colonnade. Keep all actual surrounding businesses, defer museum interiors.
life=CONTENT/'florence-city-life.json';lifeD=json.loads(life.read_text(encoding='utf8'));allshops=lifeD['shops']['modeled'];kept=[s for s in allshops if not roof.buffer(.8).contains(Point(*s['wall']))]
lifeD['shops']['modeled']=kept
life.write_text(json.dumps(lifeD,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('UFFIZI',json.dumps({k:report[k] for k in ['roofAreaM2','archGroundOpenAreaM2','retainedMunicipalResidualAreaM2','oldMunicipalAreas','oldHeights','oldGenericResidualAreaM2','medianCourtRoofSampleM','courtRoofSamples','entry']}),'building count',len(new),'shops',len(allshops),'->',len(kept),'columns/pier',len(supports))

