"""Derive representative eave and roof rise from the 27 June 2023 public LiDAR grids.
DSM - DTM removes terrain elevation. Each block's interior pixels are sampled,
excluding a 0.8 m perimeter to reduce ground contamination. Generalized wall
and roof estimates do not resolve individual structures within merged GIS blocks.
Run under QGIS Python (NumPy, Shapely, pyproj)."""
from pathlib import Path
import json,math,statistics
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import transform
from shapely import contains_xy
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]; RAW=ROOT/'data/raw/florence/lidar2023'; P=ROOT/'src/content/florence.json'; data=json.loads(P.read_text(encoding='utf8'));ox,oy=data['origin'];T=Transformer.from_crs(3003,6707,always_xy=True)
files=sorted((RAW/'MDS').glob('*.ASC'));assert len(files)>=12 and len(list((RAW/'MDT').glob('*.ASC')))==len(files)
rasters=[]
for path in files:
 with path.open() as f: head={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}; dsm=np.loadtxt(f,dtype=np.float32)
 with (RAW/'MDT'/path.name).open() as f: groundhead={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}; dtm=np.loadtxt(f,dtype=np.float32)
 assert head==groundhead and dsm.shape==dtm.shape
 z=dsm-dtm;z[(dsm<0)|(dtm<0)]=np.nan
 x0=head['xllcenter'];y0=head['yllcenter'];c=head['cellsize'];xs=x0+np.arange(dsm.shape[1])*c;ys=y0+np.arange(dsm.shape[0]-1,-1,-1)*c
 rasters.append((xs,ys,z))

def project(x,y,z=None):return T.transform(np.asarray(x)+ox,np.asarray(y)+oy)
def sample(p):
 g=transform(project,Polygon(p[0],p[1:])).buffer(-.8)
 if g.is_empty:g=transform(project,Polygon(p[0],p[1:])).buffer(-.2)
 if g.is_empty:return np.array([])
 xmin,ymin,xmax,ymax=g.bounds;samples=[]
 for xs,ys,z in rasters:
  if xs[-1]<xmin or xs[0]>xmax or ys[0]<ymin or ys[-1]>ymax:continue
  i=np.flatnonzero((xs>=xmin)&(xs<=xmax));j=np.flatnonzero((ys>=ymin)&(ys<=ymax))
  if not len(i) or not len(j):continue
  X,Y=np.meshgrid(xs[i],ys[j]);zs=z[np.ix_(j,i)];mask=contains_xy(g,X,Y)&np.isfinite(zs)&(zs>2.8)&(zs<140)
  samples.append(zs[mask])
 return np.concatenate(samples) if samples else np.array([])
records=[]
for b in data['buildings']:
 values=np.concatenate([sample(p) for p in b['polygons']]);n=len(values)
 if n<12:continue
 p10,p30,p50,p85,p95=[float(x) for x in np.percentile(values,[10,30,50,85,95])]
 h=round(max(3.2,p30-.55),2);rise=round(max(.6,min(4.4,p85-h)),2)
 records.append({'id':b['id'],'samples':n,'p10':round(p10,2),'p30':round(p30,2),'p50':round(p50,2),'p85':round(p85,2),'p95':round(p95,2),'wallEstimate':h,'roofRise':rise})
 
 if b['id'] in ('osmPitti1637338','osmStation3324492'):b['lidarRepresentativeHeight']=h
 else:b['height']=h;b['heightStatus']='lidar-derived';b['roofRise']=rise
# Write backup once and keep versioned source metadata.
backup=P.with_name('florence.pre-lidar.json');
if not backup.exists():backup.write_text(P.read_text(encoding='utf8'),encoding='utf8')
data['heightStatus']='Representative eave estimates derived from 2023 municipal LiDAR DSM minus DTM; individual mapped units use representative roof height; residual blocks remain generalized, not surveyed facade.';data['heightSources']=['https://opendata.comune.fi.it/page_dataset_show?id=dsm-lidar-2023','https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023'];P.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False),encoding='utf8')
report={'license':'CC BY 4.0 Comune di Firenze','survey':'2023-06-27','resolutionM':.5,'method':'DSM-DTM; 0.8 m inward buffer; p30 minus 0.55m eave proxy and p85 minus eave roof rise; not a per-building survey','covered':len(records),'total':len(data['buildings']),'records':records,'sources':data['heightSources']}
(ROOT/'assets/blender/lidar-height-manifest.json').write_text(json.dumps(report,indent=2),encoding='utf8');print('COVERAGE',len(records),'of',len(data['buildings']),'heights',min(x['wallEstimate'] for x in records),statistics.median(x['wallEstimate'] for x in records),max(x['wallEstimate'] for x in records));print('LANDMARK',[(x['id'],x['wallEstimate'],x['p85'],x['samples']) for x in records if x['id'] in {'csEdiId_277','csEdiId_235','csEdiId_419','csEdiId_278','csEdiId_401','csEdiId_216','csEdiId_397'}])

# Roof heights on the same 4 m lattice used by the Blender triangulation.
# Median of nearby lidar samples, independent of generalized wall height.
from shapely.geometry import box as sbox
roof_samples={}
for b in data['buildings']:
 if b.get('heightStatus')!='lidar-derived' or b['id'] in ('osmPitti1637338','osmStation3324492'):continue
 out={}
 for raw in b['polygons']:
  poly=Polygon(raw[0],raw[1:]).buffer(-.55)
  if poly.is_empty:continue
  a,c,e,f=poly.bounds;X=np.arange(math.floor(a/4)*4+2,e,4);Y=np.arange(math.floor(c/4)*4+2,f,4);XX,YY=np.meshgrid(X,Y);mask=contains_xy(poly,XX,YY);VX=XX[mask];VY=YY[mask];PX,PY=T.transform(VX+ox,VY+oy)
  for x,y,px,py in zip(VX,VY,PX,PY):
   for xs,ys,z in rasters:
    if px<xs[0]-.25 or px>xs[-1]+.25 or py<ys[-1]-.25 or py>ys[0]+.25:continue
    ix=int(np.argmin(abs(xs-px)));iy=int(np.argmin(abs(ys-py)));vals=z[max(0,iy-2):iy+3,max(0,ix-2):ix+3];vals=vals[np.isfinite(vals)&(vals>2.8)&(vals<140)]
    if len(vals):out[f'{int(x)},{int(y)}']=round(float(np.median(vals)),1)
    break
 if out:roof_samples[b['id']]=out
(ROOT/'assets/blender/lidar-roof-samples.json').write_text(json.dumps(roof_samples,separators=(',',':')),encoding='utf8');print('ROOF SAMPLES',sum(len(x) for x in roof_samples.values()))

from PIL import Image
ORTHO=ROOT/'data/raw/florence/ortho2023';tiles=[]
for path in ORTHO.glob('*.jpg'):
 if path.stem=='test':continue
 x,y=[float(v) for v in path.stem.split('_')];rgb=np.asarray(Image.open(path).convert('RGB'));xx=x+(np.arange(rgb.shape[1])+.5)*500/rgb.shape[1];yy=y+500-(np.arange(rgb.shape[0])+.5)*500/rgb.shape[0];tiles.append((xx,yy,rgb))
color_count=0
for b in data['buildings']:
 if b['id'] in ('osmPitti1637338','osmStation3324492'):continue
 vals=[]
 for p in b['polygons']:
  g=Polygon(p[0],p[1:]).buffer(-.65)
  if g.is_empty:g=Polygon(p[0],p[1:]).buffer(-.15)
  if g.is_empty:continue
  a,c,e,f=g.bounds
  for xs,ys,rgb in tiles:
   if xs[-1]<a or xs[0]>e or ys[0]<c or ys[-1]>f:continue
   i=np.flatnonzero((xs>=a)&(xs<=e));j=np.flatnonzero((ys>=c)&(ys<=f));
   if not len(i) or not len(j):continue
   X,Y=np.meshgrid(xs[i],ys[j]);pixels=rgb[np.ix_(j,i)];mask=contains_xy(g,X,Y);v=pixels[mask]
   if len(v):vals.append(v)
 if not vals:continue
 v=np.concatenate(vals).astype(float);l=v@np.array([.299,.587,.114]);mask=(l>45)&(l<247);
 if mask.sum()<6:continue
 v=v[mask];l=l[mask];lo,hi=np.percentile(l,[35,90]);sel=v[(l>=lo)&(l<=hi)];
 if len(sel)<4:continue
 c=np.median(sel,axis=0);c=np.minimum(255,np.maximum(0,c*1.10));b['roofColor']='#'+''.join(f'{round(x):02x}' for x in c);b['roofColorStatus']='ortho2023-sampled';color_count+=1
data['roofColorSource']='https://www502.regione.toscana.it/geonetwork/srv/api/records/r_toscan:66ca3807-815a-4bd1-b626-98ca240d72a2';data['roofColorStatus']='Median representative roof color derived from 2023 CC BY 4.0 Tuscany orthophoto; no aerial photo texture used';P.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False),encoding='utf8');print('ROOF COLORS',color_count,flush=True)
