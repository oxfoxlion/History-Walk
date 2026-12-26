"""Per-building public DSM/DTM/orthophoto refinement for the existing hill district.
Do not change footprint, ground base, road network or existing custom landmarks.
QGIS Python: numpy, shapely 2.2, pyproj, pillow. Reproducible; only source JSON outputs.
"""
from pathlib import Path
import json,math,statistics,xml.etree.ElementTree as ET
from collections import Counter
import numpy as np
from shapely.geometry import Polygon,Point,MultiPoint,LineString
from shapely import contains_xy,constrained_delaunay_triangles,make_valid
from shapely.ops import transform,triangulate
from shapely.strtree import STRtree
from pyproj import Transformer
from PIL import Image
R=Path(__file__).resolve().parents[1];C=R/'src/content';RAW=R/'data/raw/florence'
D=json.loads((C/'florence-hill-district.json').read_text(encoding='utf8'));CITY=json.loads((C/'florence.json').read_text(encoding='utf8'));ox,oy=CITY['origin']
T=Transformer.from_crs(3003,6707,always_xy=True)
def project(x,y,z=None):return T.transform(np.asarray(x)+ox,np.asarray(y)+oy)
def readasc(p):
 with p.open() as f:
  h={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}
  a=np.loadtxt(f,dtype=np.float32)
 return h,a
tiles=[]
for p in sorted((RAW/'lidar2023/MDS').glob('*.ASC')):
 q=RAW/'lidar2023/MDT'/p.name
 if not q.exists():continue
 h,s=readasc(p);hh,g=readasc(q);assert h==hh and s.shape==g.shape
 c=h['cellsize'];x=h['xllcenter']+np.arange(s.shape[1])*c;y=h['yllcenter']+np.arange(s.shape[0]-1,-1,-1)*c
 bad=(g<0)|(s<0)|(s-g<2.4)|(s-g>100)
 s[bad]=np.nan;g[bad]=np.nan
 tiles.append((x,y,s,g))
print('PUBLIC DSM/DTM tile pairs',len(tiles),flush=True)
ortho=[]
for p in sorted((RAW/'ortho2023').glob('*.jpg')):
 if p.stem=='test':continue
 x,y=map(float,p.stem.split('_'));v=np.asarray(Image.open(p).convert('RGB'))
 ortho.append((x+(np.arange(v.shape[1])+.5)*500/v.shape[1],y+500-(np.arange(v.shape[0])+.5)*500/v.shape[0],v))
tags={}
for f in sorted(list((RAW/'osm-expanded').glob('*.osm'))+list((RAW/'osm-hills').glob('*.osm'))):
 root=ET.parse(f).getroot()
 for w in root.findall('way'):tags['osmW'+w.get('id')]={t.get('k'):t.get('v') for t in w.findall('tag')}
 for w in root.findall('relation'):tags['osmR'+w.get('id')]={t.get('k'):t.get('v') for t in w.findall('tag')}
# For frontage metadata, use named public centerlines; classify nearest visible edge, not address invented.
roads=[p for p in D['streets'] if p['name'] and len(p['points'])>1]
roadlines=[LineString(p['points']) for p in roads];rtree=STRtree(roadlines)
priority=["Via Tripoli","Piazza Lorenzo Ghiberti","Via dell'Agnolo","Via Andrea del Verrocchio","Borgo Allegri","Via San Niccolò","Via di San Niccolò","Piazza Giuseppe Poggi","Viale Giuseppe Poggi","Viale Michelangiolo","Piazza Pietro Annigoni","Via delle Casine","Via dei Malcontenti","Piazza Piave","Via della Mattonaia","Via Santa Verdiana"]
def nearest_road(a,b):
 m=Point((a[0]+b[0])/2,(a[1]+b[1])/2);idx=rtree.query(m.buffer(22))
 if not len(idx):return None
 k=min(idx,key=lambda i:roadlines[i].distance(m));dist=roadlines[k].distance(m)
 if dist>18:return None
 return roads[k]['name'],round(dist,2)
def safe_poly(r):
 p=make_valid(Polygon(r[0],r[1:]));return p if p.geom_type=='Polygon' and p.area>1 else None
def region_samples(poly):
 p=transform(project,poly)
 g=p.buffer(-.65)
 if g.is_empty:g=p.buffer(-.15)
 if g.is_empty:return np.array([]),np.array([]),0
 xmin,ymin,xmax,ymax=g.bounds;ss=[];gg=[];total=0
 for x,y,s,d in tiles:
  if x[-1]<xmin or x[0]>xmax or y[0]<ymin or y[-1]>ymax:continue
  i=np.flatnonzero((x>=xmin)&(x<=xmax));j=np.flatnonzero((y<=ymax)&(y>=ymin))
  if not len(i) or not len(j):continue
  X,Y=np.meshgrid(x[i],y[j]);inside=contains_xy(g,X,Y);total+=int(inside.sum())
  S=s[np.ix_(j,i)];G=d[np.ix_(j,i)];mask=inside&np.isfinite(S)&np.isfinite(G)
  ss.append(S[mask]);gg.append(G[mask])
 return np.concatenate(ss) if ss else np.array([]),np.concatenate(gg) if gg else np.array([]),total
def sample_at(x,y):
 px,py=T.transform(ox+x,oy+y)
 for xs,ys,s,g in tiles:
  if not(xs[0]-.25<=px<=xs[-1]+.25 and ys[-1]-.25<=py<=ys[0]+.25):continue
  i=round((px-xs[0])/.5);j=round((ys[0]-py)/.5);v=s[max(0,j-1):j+2,max(0,i-1):i+2];v=v[np.isfinite(v)]
  if len(v)>=3:return float(np.median(v))
 return None
def swatch(poly):
 p=poly.buffer(-.7)
 if p.is_empty:p=poly.buffer(-.1)
 if p.is_empty:return None,0
 xmin,ymin,xmax,ymax=p.bounds;chunks=[]
 for x,y,rgb in ortho:
  if x[-1]<xmin or x[0]>xmax or y[0]<ymin or y[-1]>ymax:continue
  i=np.flatnonzero((x>=xmin)&(x<=xmax));j=np.flatnonzero((y<=ymax)&(y>=ymin))
  if not len(i) or not len(j):continue
  X,Y=np.meshgrid(x[i],y[j]);inside=contains_xy(p,X,Y);v=rgb[np.ix_(j,i)][inside]
  if len(v):chunks.append(v)
 if not chunks:return None,0
 v=np.concatenate(chunks).astype(float);l=v@np.array([.299,.587,.114]);ok=(l>42)&(l<247)
 if ok.sum()<6:return None,int(ok.sum())
 v=v[ok];l=l[ok];lo,hi=np.percentile(l,[28,88]);v=v[(l>=lo)&(l<=hi)]
 # Tree canopy pixels often green; remove them only if enough actual non-green roof samples.
 nonGreen=v[:,1]<v[:,0]*1.04
 if nonGreen.sum()>max(8,len(v)*.4):v=v[nonGreen]
 c=np.clip(np.median(v,axis=0)*1.12,0,255);return '#'+''.join(f'{round(q):02x}' for q in c),len(v)
def shape_mesh(poly,eave,top,ref,mesh_step):
 # A constrained boundary triangulation, then subdivide each convex triangle
 # with interior DSM lattice points. Exact full footprint including holes.
 a,b,c,d=poly.bounds;inside=poly.buffer(-.45);pts=[]
 if not inside.is_empty:
  step=max(mesh_step,math.sqrt(poly.area)/13)
  for x in np.arange(math.floor(a/step)*step+step/2,c,step):
   for y in np.arange(math.floor(b/step)*step+step/2,d,step):
    q=Point(float(x),float(y))
    if not inside.contains(q):continue
    h=sample_at(float(x),float(y))
    if h is not None:pts.append((float(x),float(y),max(eave,min(top,h-ref))))
 vs=[];faces=[];index={};samples={(round(x,3),round(y,3)):z for x,y,z in pts}
 def vert(x,y):
  key=(round(x,3),round(y,3))
  if key not in index:index[key]=len(vs);vs.append([key[0],key[1],round(samples.get(key,eave),2)])
  return index[key]
 for tri in constrained_delaunay_triangles(poly).geoms:
  if tri.area<.015:continue
  base=list(tri.exterior.coords)[:-1]
  ip=[(x,y) for x,y,h in pts if tri.contains(Point(x,y)) and tri.boundary.distance(Point(x,y))>.05]
  for q in triangulate(MultiPoint(base+ip)):
   if q.area<.003 or not tri.buffer(.001).covers(q):continue
   ids=[vert(x,y) for x,y in list(q.exterior.coords)[:-1]]
   if len(set(ids))==3:faces.append(ids)
 # Full horizontal area must match within 0.2%; reject unstable approximations.
 area=0
 for i,j,k in faces:
  x,y,_=vs[i];a,b,_=vs[j];c,d,_=vs[k];area+=abs((a-x)*(d-y)-(b-y)*(c-x))*.5
 if not faces or abs(area-poly.area)>max(.03,poly.area*.002):return None,len(pts),round(area-poly.area,4)
 return {'v':vs,'f':faces},len(pts),round(area-poly.area,4)
# These named landmarks use ordinary extant museum/church public geometry data;
# no private interior or business identity is inferred.
refine={};stats=Counter();priority_ids=[]
for b in D['buildings']:
 if b['existing']:continue
 t=tags.get(b['id'],{});polys=[safe_poly(r) for r in b['polygons']];valid=[p for p in polys if p is not None]
 samples=[region_samples(p) for p in valid]
 s=np.concatenate([a[0] for a in samples]) if samples else np.array([]);g=np.concatenate([a[1] for a in samples]) if samples else np.array([])
 total=sum(a[2] for a in samples);rec={'id':b['id'],'originalHeight':b['height'],'samples':len(s),'candidateSamples':total,'coverage':round(len(s)/max(1,total),3),'footprintSource':'OpenStreetMap '+b['id'],'heightSource':'OSM / representative prior height','roofShapeSource':'representative footprint / OSM tag','roofColorSource':'representative default','tags':{k:v for k,v in t.items() if k in ('building','building:levels','building:colour','building:material','roof:shape','roof:colour','roof:material','roof:height','addr:street','addr:housenumber','name','shop','amenity')},'mesh':[]}
 rec['eave']=round(max(2,b['height']-(min(1.5,b['height']*.16) if b['height']>4.3 else 0)),2);rec['top']=b['height']
 if len(s)>=12 and len(s)/max(1,total)>=.30:
  ref=float(np.percentile(g,75));q=np.percentile(s,[12,22,50,85,92,97])-ref
  if 2.5<=q[2]<=75 and q[4]>2.8:
   eave=round(max(2.45,q[1]-.22),2);top=round(max(eave+.05,q[4]),2)
   if top-eave<.75:eave=round(max(2.45,q[2]-.12),2);top=round(max(eave+.04,q[4]),2);shape='DSM near-flat sample'
   else:shape='DSM constrained roof profile'
   rec.update(eave=eave,top=top,terrainReferenceASL=round(ref,2),dsmQuantiles=[round(float(v+ref),2) for v in q],heightSource='Comune Firenze DSM/DTM 2023 0.5m robust sample',roofShapeSource=shape,confidence='higher' if rec['coverage']>.68 and len(s)>35 else 'limited')
   stats['measuredHeight']+=1
   if shape=='DSM constrained roof profile':
    counts=[]
    for poly in polys:
     m,n,err=shape_mesh(poly,eave,top,ref,3.6) if poly is not None else (None,0,0);rec['mesh'].append(m);counts.append(n);stats['roofLatticeSamples']+=n
    rec['meshSamples']=sum(counts)
    if any(rec['mesh']) and rec['meshSamples']>0:stats['profileMesh']+=1
    else:rec['roofShapeSource']='DSM height/rise; no stable interior profile';stats['riseOnly']+=1
   else:stats['flat']+=1
 if rec['heightSource'].startswith('OSM'):stats['fallbackHeight']+=1;rec['confidence']='representative fallback'
 sw=[swatch(p) for p in valid];good=[r for r in sw if r[0]]
 if good:
  color,n=max(good,key=lambda r:r[1]);rec['roofColor']=color;rec['roofColorSamples']=n;rec['roofColorSource']='Regione Toscana 2023 CC BY 4.0 orthophoto representative RGB';stats['roofColor']+=1
 else:stats['fallbackColor']+=1
 fronts=[]
 for pi,rings in enumerate(b['polygons']):
  r=rings[0]
  for ei,(a,c) in enumerate(zip(r,r[1:]+r[:1])):
   L=math.dist(a,c)
   if L<3.6:continue
   q=nearest_road(a,c)
   if q and q[0] in priority:fronts.append({'polygon':pi,'edge':ei,'street':q[0],'distance':q[1],'length':round(L,2),'source':'Mapped frontage alignment; architecture typology unless separately documented'})
 if fronts:rec['frontages']=fronts;priority_ids.append(b['id']);stats['priorityBuildings']+=1
 anchor=b['polygons'][0][0][0];rec['footprintAnchor']=anchor;refine[b['id']+'@'+str(round(anchor[0]*1000))+','+str(round(anchor[1]*1000))]=rec
stats['total']=len(refine)
out={'sources':['https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','https://www502.regione.toscana.it/geonetwork/srv/api/records/r_toscan:66ca3807-815a-4bd1-b626-98ca240d72a2','https://www.openstreetmap.org/copyright'],'license':'Comune Firenze and Regione Toscana CC BY 4.0; OSM ODbL','stats':dict(stats),'records':refine,'notes':'Robust public DSM estimates relative to DTM p75, not a surveyed eave. Profile constrained to mapped footprint; local interior samples, eave boundary proxy. Roof color swatch only; no imagery used as texture.'}
(C/'florence-hill-buildings-refinement.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('REFINE',dict(stats),flush=True)
print('PRIORITY',priority_ids[:30],flush=True)

