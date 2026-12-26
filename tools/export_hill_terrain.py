"""Sample local 0.5m Comune 2023 DTM to a compact terrain grid. No arbitrary height multiplication.
Secondary far terrain uses the same public DTM at reduced resolution, with explicit coverage.
EPSG:3003 local east/north, runtime x,z=-north; existing Pitti datum 51.4m."""
from pathlib import Path
import json, numpy as np, math
from pyproj import Transformer
R=Path(__file__).resolve().parents[1]
d=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));ox,oy=d['origin']
T=Transformer.from_crs(3003,6707,always_xy=True);base=json.loads((R/'src/content/pitti-plaza-terrain.json').read_text(encoding='utf8'))['absoluteDatumM']
# Primary terrain covers the connected southern walk district; far terrain is visual-only.
specs=[('near',-1160,300,1200,1260,4),('far',-1800,-1000,2000,2210,20)]
queries={}
for name,x0,z0,x1,z1,step in specs:
 xs=np.arange(x0,x1+step,step,dtype=np.float64);zs=np.arange(z0,z1+step,step,dtype=np.float64)
 xx,zz=np.meshgrid(xs,zs);A,B=T.transform(xx+ox,oy-zz)
 queries[name]=[x0,z0,step,len(xs),len(zs),A,B,np.full(A.shape,np.nan,dtype=np.float32)]
# vectorized samples on each native ASC tile, one tile resident at a time
used=[]
for p in sorted((R/'data/raw/florence/lidar2023/MDT').glob('*.ASC')):
 with p.open() as f:
  h={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}
  x=h.get('xllcenter',h.get('xllcorner')+.5*h['cellsize'] if 'xllcorner'in h else 0)
  y=h.get('yllcenter',h.get('yllcorner')+.5*h['cellsize'] if 'yllcorner'in h else 0)
  c=h['cellsize'];nr=int(h['nrows']);nc=int(h['ncols'])
  targets=[]
  for name,q in queries.items():
   A,B,g=q[5:8];m=(A>=x)&(A<=x+(nc-1)*c)&(B>=y)&(B<=y+(nr-1)*c)
   if m.any():targets.append((A,B,g,m))
  if not targets:continue
  a=np.loadtxt(f,dtype=np.float32);used.append(p.name)
  for A,B,g,m in targets:
   ii=(A[m]-x)/c;jj=nr-1-(B[m]-y)/c
   i=np.clip(np.floor(ii).astype(int),0,nc-2);j=np.clip(np.floor(jj).astype(int),0,nr-2)
   u=np.clip(ii-i,0,1);v=np.clip(jj-j,0,1)
   q0,q1,q2,q3=a[j,i],a[j,i+1],a[j+1,i],a[j+1,i+1]
   ok=(q0>-100)&(q1>-100)&(q2>-100)&(q3>-100)
   val=np.where(ok,(1-v)*((1-u)*q0+u*q1)+v*((1-u)*q2+u*q3),np.nan)
   g[m]=np.where(np.isfinite(val),val,g[m])
# Occasional .5m seam samples filled only by nearest valid grid neighbor, not arbitrary far extrapolation.
def fill(g):
 for _ in range(2):
  old=g.copy();valid=np.isfinite(old);a=np.zeros_like(g);n=np.zeros_like(g)
  for di,dj in [(1,0),(-1,0),(0,1),(0,-1)]:
   b=np.roll(old,(di,dj),axis=(0,1));ok=np.roll(valid,(di,dj),axis=(0,1))
   if di==1:ok[0,:]=False
   if di==-1:ok[-1,:]=False
   if dj==1:ok[:,0]=False
   if dj==-1:ok[:,-1]=False
   a+=np.where(ok,b,0);n+=ok
  m=(~valid)&(n>=2);g[m]=a[m]/n[m]
 return g
result={'source':'https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','license':'CC BY 4.0 Comune di Firenze','nativeResolutionM':0.5,'absoluteDatumM':base,'tiles':used,'notes':'Near and far samples from actual terrain; central city retains existing flat datum, feathered south uphill; far cells lacking native data remain null, not invented.'}
for n,q in queries.items():
 x0,z0,step,width,height,A,B,g=q;g=fill(g);valid=np.isfinite(g)
 vals=[round(float(v-base),2) if np.isfinite(v) else None for v in g.ravel()]
 result[n]={'x0':x0,'z0':z0,'step':step,'width':width,'height':height,'values':vals,'valid':int(valid.sum()),'elevationASL':[round(float(np.nanmin(g)),2),round(float(np.nanmax(g)),2)]}
 print(n,width,height,'valid',valid.sum(),'of',g.size,'abs',result[n]['elevationASL'],flush=True)
 with (R/'src/content/florence-hill-terrain.json').open('w',encoding='utf8') as f:json.dump(result,f,separators=(',',':'))
# representative elevations
q=queries['near'];g=q[7]
for label,x,z in [('Piazzale-view',796.52,750.53),('Piazzale-David',807.72,782.9),('Boboli amphitheatre',-329.97,669.83),('Boboli hill',-270,884),('Porta San Niccolo',790.41,599.48),('Pitti',-310,550)]:
 i=int(round((x-q[0])/q[2]));j=int(round((z-q[1])/q[2]));print(label,x,z,round(float(g[j,i]),2),flush=True)

