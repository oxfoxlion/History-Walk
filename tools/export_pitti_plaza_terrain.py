"""Extract Comune di Firenze 2023 0.5m DTM for Piazza Pitti, local game coordinates.
Sample a compact regular grid with bilinear interpolation. Values are absolute DTM minus
representative lowest northern/outer street-edge level (metadata records datum)."""
from pathlib import Path
import json,math
import numpy as np
from pyproj import Transformer
from shapely.geometry import Polygon,Point
ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'src/content/pitti-palace.json').read_text(encoding='utf8'));ox,oy=D['origin']
LIDAR=Transformer.from_crs(3003,6707,always_xy=True)
r=Polygon(D['plaza']); A=np.array(D['front']['a']);B=np.array(D['front']['b']);n=np.array(D['front']['outward']);t=(B-A)/np.linalg.norm(B-A);L=float(np.linalg.norm(B-A))
x0=math.floor((r.bounds[0]-6)/2)*2;z0=math.floor((-r.bounds[3]-6)/2)*2
step=2;nx=math.ceil((r.bounds[2]+6-x0)/step)+1;ny=math.ceil((-r.bounds[1]+6-z0)/step)+1
xs=np.arange(nx)*step+x0;zs=np.arange(ny)*step+z0
XX,ZZ=np.meshgrid(xs,zs);XXp,YYp=LIDAR.transform(XX+ox,oy-ZZ)
tiles=[]
for p in sorted((ROOT/'data/raw/florence/lidar2023/MDT').glob('*.ASC')):
 with p.open() as f:
  h={k.lower():float(v) for k,v in (f.readline().split() for _ in range(6))}
  xx=h['xllcenter'];yy=h['yllcenter'];c=h['cellsize'];nr=int(h['nrows']);nc=int(h['ncols'])
  if XXp.min()>xx+nc*c or XXp.max()<xx or YYp.min()>yy+nr*c or YYp.max()<yy:continue
  arr=np.loadtxt(f,dtype=np.float32);tiles.append((xx,yy,c,arr,p.name))
def sample(x,y):
 a,b=LIDAR.transform(float(x)+ox,float(y)+oy)
 for x0,y0,c,m,name in tiles:
  i=(a-x0)/c;j=m.shape[0]-1-(b-y0)/c;ii=int(np.floor(i));jj=int(np.floor(j))
  if 0<=ii<m.shape[1]-1 and 0<=jj<m.shape[0]-1:
   q=m[jj:jj+2,ii:ii+2];u=i-ii;v=j-jj
   if np.isfinite(q).all() and (q>0).all():return float((1-v)*((1-u)*q[0,0]+u*q[0,1])+v*((1-u)*q[1,0]+u*q[1,1]))
  i=round(i);j=round(j)
  if 0<=i<m.shape[1] and 0<=j<m.shape[0] and m[j,i]>0:return float(m[j,i])
 return None
grid=np.array([[sample(x,-z) or np.nan for x in xs] for z in zs])
mask=np.array([[r.covers(Point(x,-z)) for x in xs] for z in zs])
inside=grid[mask];assert not np.isnan(grid).any()
# Facade-facing slope profile, excluding side wings and nearby buildings.
profile=[]
for u in [.20,.35,.50,.65,.80]:
 samples=[]
 for v in np.arange(2,68,2):
  p=A+L*u*t+v*n
  if not r.covers(Point(*p)):continue
  value=sample(*p)
  if value is not None:samples.append({'distanceFromFacadeM':float(v),'elevationM':round(value,2),'x':round(float(p[0]),3),'z':round(-float(p[1]),3)})
 profile.append({'facadeFraction':u,'samples':samples})
far=[q['elevationM'] for p in profile for q in p['samples'][-3:]]
base=round(float(np.median(far)),2)
out={'x0':x0,'z0':z0,'step':step,'width':nx,'height':ny,'values':np.round(grid-base,3).ravel().tolist(),'absoluteDatumM':base,'absoluteElevationRangeM':[round(float(inside.min()),3),round(float(inside.max()),3)],'plazaRelativeRangeM':[round(float(inside.min()-base),3),round(float(inside.max()-base),3)],'gridAbsoluteElevationRangeM':[round(float(grid.min()),3),round(float(grid.max()),3)],'plazaPolygon':D['plaza'],'polygonCoordinateConvention':'local EPSG:3003 x,north; Three z=-north','baseDescription':'Median of the outermost three DTM samples from five facade-normal cross-sections; representative street-facing lower datum. Actual facade median 56.99 m ASL. Values are DTM minus this datum; no arbitrary amplification.','profiles':profile,'terrainSource':'https://opendata.comune.fi.it/page_dataset_show?id=dtm-lidar-2023','terrainLicense':'CC BY 4.0 Comune di Firenze','nativeResolutionM':.5,'sampling':'2m grid, bilinear native DTM interpolation, bounds contain plaza + 6m','tiles':[q[-1] for q in tiles]}
(ROOT/'src/content/pitti-plaza-terrain.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
print('PITTI_TERRAIN',nx,ny,'base',base,'inside range',out['absoluteElevationRangeM'],'relative',out['plazaRelativeRangeM'],'grid',out['gridAbsoluteElevationRangeM'],'profiles',[(p['facadeFraction'],p['samples'][0],p['samples'][-1]) for p in profile])
