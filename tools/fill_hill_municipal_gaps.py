"""Conservative real municipal residual gap fill in existing EAST urban extent.
Never fill to match density target. Reject green/water/road/OSM structures,
mixed or low DSM and aerial vegetation. Original 1932 models unchanged.
"""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET,statistics
from collections import Counter
import numpy as np
from PIL import Image
from osgeo import ogr
from pyproj import Transformer
from shapely.geometry import Polygon,LineString,box
from shapely.affinity import translate
from shapely import from_wkb,make_valid,force_2d,contains_xy
from shapely.ops import unary_union,transform,polygonize
from shapely.strtree import STRtree
R=Path(__file__).resolve().parents[1];C=R/'src/content';RAW=R/'data/raw/florence';city=json.loads((C/'florence.json').read_text(encoding='utf8'));hill=json.loads((C/'florence-hill-district.json').read_text(encoding='utf8'));land=json.loads((C/'florence-landscape.json').read_text(encoding='utf8'));ox,oy=city['origin'];T=Transformer.from_crs(3003,6707,always_xy=True)
# Deliberately only east-side urban gap, above southern hill boundary. No new bbox.
A=box(600,-700,1150,1250)
def parts(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 return [p for q in getattr(g,'geoms',[]) for p in parts(q)]
def pg(r):return make_valid(Polygon(r[0],r[1:]))
def polyout(p):return [[[round(x,3),round(y,3)] for x,y in q.coords[:-1]] for q in [p.exterior,*p.interiors]]
def project(x,y,z=None):return T.transform(np.asarray(x)+ox,np.asarray(y)+oy)
existing=[]
for b in city['buildings']+hill['buildings']:
 if b.get('existing'):continue
 for r in b['polygons']:
  g=pg(r)
  if g.intersects(A.buffer(4)):existing.extend(parts(g.buffer(.30)))
existingU=unary_union(existing)
greens=[pg(q['rings']).buffer(.25) for q in hill['greens']+land['green'] if q.get('rings') and pg(q['rings']).intersects(A)]
water=[Polygon(q).buffer(1) for q in land['water'] if len(q)>3]
roads=[]
for p in hill['paths']:
 l=LineString(p['points'])
 if l.intersects(A.buffer(10)):roads.append(l.buffer(p['width']/2+.65,quad_segs=2))
# Existing OSM landuse military etc are excluded as conservative non-ordinary blocks.
N={};W={}
for f in list((RAW/'osm-hills').glob('*.osm'))+list((RAW/'osm-expanded').glob('*.osm')):
 r=ET.parse(f).getroot();N.update({n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in r.findall('node')});W.update({w.get('id'):w for w in r.findall('way')})
geo=Transformer.from_crs(4326,3003,always_xy=True);restricted=[]
for w in W.values():
 t={q.get('k'):q.get('v') for q in w.findall('tag')}
 if not (t.get('landuse')=='military' or t.get('military') or t.get('amenity') in ('police','prison')):continue
 ids=[n.get('ref') for n in w.findall('nd')]
 if len(ids)>3 and ids[0]==ids[-1] and all(i in N for i in ids):
  q=Polygon([(x-ox,y-oy) for x,y in [geo.transform(*N[i]) for i in ids]]).buffer(0)
  if q.intersects(A):restricted.append(q.buffer(1))
exclude=unary_union([existingU,*greens,*water,*roads,*restricted])
ds=ogr.Open(str(RAW/'buildings/csEdi_s.shp'));layer=ds.GetLayer();candidates=[];stats=Counter()
for f in layer:
 id=str(f.GetField('csediid'));g=translate(force_2d(from_wkb(bytes(f.GetGeometryRef().ExportToWkb()))),-ox,-oy)
 if not g.intersects(A):continue
 stats['municipalBlocksTouchingEast']+=1
 g=make_valid(g).intersection(A)
 for n,p in enumerate(parts(g.difference(exclude))):
  if p.area<18 or p.area>2500 or p.buffer(-1.1).is_empty:
   stats['rejectedSizeOrWidth']+=1;continue
  # Do not accept long strips between duplicated adjacent roof shells.
  if p.area/max(1,p.length)<1.05:stats['rejectedThin']+=1;continue
  candidates.append((id,n,p))
print('Raw residual candidates',len(candidates),dict(stats),flush=True)
# Read only DSM tiles whose public footprint extents touch this selection.
boundary=transform(project,A).bounds
tiles=[]
def readasc(p):
 with p.open() as f:
  h={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}
  a=np.loadtxt(f,dtype=np.float32)
 return h,a
for p in sorted((RAW/'lidar2023/MDS').glob('*.ASC')):
 name=p.stem.split('_');x,y=map(float,name[1:]);a,b,c,d=boundary
 if x+500<a or x>c or y+500<b or y>d:continue
 q=RAW/'lidar2023/MDT'/p.name
 if not q.exists():continue
 h,s=readasc(p);hh,g=readasc(q);assert h==hh
 cell=h['cellsize'];xs=h['xllcenter']+np.arange(s.shape[1])*cell;ys=h['yllcenter']+np.arange(s.shape[0]-1,-1,-1)*cell
 tiles.append((xs,ys,s,g))
ortho=[]
for p in (RAW/'ortho2023').glob('*.jpg'):
 if p.stem=='test':continue
 x,y=map(float,p.stem.split('_'))
 if x+500<600 or x>1150 or y+500<-700 or y>1250:continue
 a=np.asarray(Image.open(p).convert('RGB'));ortho.append((x+(np.arange(a.shape[1])+.5)*500/a.shape[1],y+500-(np.arange(a.shape[0])+.5)*500/a.shape[0],a))
dem=json.loads((C/'florence-hill-terrain.json').read_text(encoding='utf8'))['near']
def ground(x,n):
 z=-n;i=math.floor((x-dem['x0'])/dem['step']);j=math.floor((z-dem['z0'])/dem['step'])
 if not(0<=i<dem['width']-1 and 0<=j<dem['height']-1):return 0
 a,b,c,d=[dem['values'][k] for k in [j*dem['width']+i,(j+1)*dem['width']+i,j*dem['width']+i+1,(j+1)*dem['width']+i+1]]
 if None in [a,b,c,d]:return 0
 u=(x-dem['x0'])/dem['step']-i;v=(z-dem['z0'])/dem['step']-j;h=a+(c-a)*u+(b-a)*v if u+v<=1 else d+(b-d)*(1-u)+(c-d)*(1-v);q=min(1,max(0,(z-335)/205));return max(0,h)*q*q*(3-2*q)
def samples(poly):
 q=transform(project,poly.buffer(-.25));a,b,c,d=q.bounds;vals=[];gs=[];total=0;covered=0
 for xs,ys,S,G in tiles:
  if xs[0]>c or xs[-1]<a or ys[0]<b or ys[-1]>d:continue
  i=np.flatnonzero((xs>=a)&(xs<=c));j=np.flatnonzero((ys>=b)&(ys<=d))
  if not len(i) or not len(j):continue
  X,Y=np.meshgrid(xs[i],ys[j]);mask=contains_xy(q,X,Y);total+=int(mask.sum());s=S[np.ix_(j,i)];g=G[np.ix_(j,i)];delta=s-g;valid=mask&(s>0)&(g>0);covered+=int(valid.sum());roof=valid&(delta>3.4)&(delta<65);vals.append(delta[roof]);gs.append(g[roof])
 return np.concatenate(vals) if vals else np.array([]),np.concatenate(gs) if gs else np.array([]),total,covered
def ortho_color(p):
 q=p.buffer(-.25);a,b,c,d=q.bounds;out=[]
 for xs,ys,RGB in ortho:
  if xs[0]>c or xs[-1]<a or ys[0]<b or ys[-1]>d:continue
  i=np.flatnonzero((xs>=a)&(xs<=c));j=np.flatnonzero((ys>=b)&(ys<=d))
  if not len(i) or not len(j):continue
  X,Y=np.meshgrid(xs[i],ys[j]);v=RGB[np.ix_(j,i)][contains_xy(q,X,Y)];out.append(v)
 if not out:return None,1.,0
 v=np.concatenate(out).astype(float);n=len(v)
 if n<12:return None,1.,n
 green=(v[:,1]>v[:,0]*1.07)&(v[:,1]>v[:,2]*1.08);l=v@np.array([.299,.587,.114]);valid=(~green)&(l>48)&(l<250)
 if valid.sum()<10:return None,float(np.mean(green)),n
 p=v[valid];lum=l[valid];lo,hi=np.percentile(lum,[25,90]);p=p[(lum>=lo)&(lum<=hi)]
 color='#'+''.join(f'{round(x):02x}' for x in np.clip(np.median(p,axis=0)*1.10,0,255))
 return color,float(np.mean(green)),n
accepted=[];rejected=[]
for ident,n,p in candidates:
 h,g,total,covered=samples(p)
 cov=len(h)/max(1,total)
 if total<50 or covered/max(1,total)<.96 or cov<(.94 if p.area>500 else .90):
  stats['rejectedDSMcoverage']+=1;rejected.append((ident,n,round(p.area,1),round(cov,2),'height coverage'));continue
 q10,q25,q50,q85,q95=np.percentile(h,[10,25,50,85,95])
 if q10<3.7 or q50<4.5 or q95-q10>7.0 or q50>29:
  stats['rejectedDSMprofile']+=1;rejected.append((ident,n,round(p.area,1),round(cov,2),'mixed profile'));continue
 color,green,N=ortho_color(p)
 if color is None or green>.11:
  stats['rejectedOrtho']+=1;rejected.append((ident,n,round(p.area,1),round(cov,2),'green/color'));continue
 # Preserve holes and precise municipal residual shape; simplify submillimetre fragments.
 p=p.simplify(.09,preserve_topology=True);assert p.is_valid and p.area>15
 b=max(ground(x,y) for x,y in list(p.exterior.coords)[:-1]);i='municipalGap-'+ident+'-'+str(n)
 eave=round(max(3.1,q25-.25),2);top=round(max(eave+.15,q95),2)
 accepted.append({'id':i,'name':'','height':top,'heightSource':'Comune Firenze municipal footprint residual + 2023 DSM/DTM roof-confirmed','base':round(b,2),'polygons':[polyout(p)],'existing':False,'roofColor':color,'gapfill':True,'eave':eave,'provenance':{'sourceId':ident,'source':'https://opendata.comune.fi.it/page_dataset_show?id=6a0a42f0-3b1f-4498-8de1-a57b592cee59','areaM2':round(p.area,2),'dsmCandidatePixels':total,'dsmRoofPixels':len(h),'roofCoverage':round(cov,3),'heightQuantiles':[round(float(q),2) for q in [q10,q25,q50,q85,q95]],'orthoGreenFraction':round(green,3),'orthoPixels':N,'notes':'Residual of 2017 Cassone Edilizio after subtracting public OSM footprints, roads, green/water and restricted landuse; strong roof height/colour evidence, no surveyed facade.'}})
stats['accepted']=len(accepted);stats['acceptedAreaM2']=round(sum(b['provenance']['areaM2'] for b in accepted),2)
out={'sources':['https://opendata.comune.fi.it/page_dataset_show?id=6a0a42f0-3b1f-4498-8de1-a57b592cee59','https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','https://www502.regione.toscana.it/geonetwork/srv/api/records/r_toscan:66ca3807-815a-4bd1-b626-98ca240d72a2','https://www.openstreetmap.org/copyright'],'scope':[600,-700,1150,1250],'stats':dict(stats),'buildings':accepted,'rejected':rejected,'notes':'Conservative evidence-based gap fill; never attempt to match a density target. OSM footprint records unchanged.'}
(R/'assets/blender/florence-hill-municipal-gapfill-stage.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('GAPFILL',dict(stats),flush=True)

