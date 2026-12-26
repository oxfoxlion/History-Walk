"""Validate measured hill profile data, Float32 raw position bounds, and source references."""
from pathlib import Path
import json,math
import numpy as np
from shapely.geometry import Polygon,Point
from shapely import make_valid
R=Path(__file__).resolve().parents[1];C=R/'src/content'
h=json.loads((C/'florence-hill-district.json').read_text(encoding='utf8'));d=json.loads((C/'florence-hill-buildings-refinement.json').read_text(encoding='utf8'))
rec=d['records'];keys=set();meshes=verts=faces=0;max_error=0.;maxAreaError=0.;issues=[]
for b in h['buildings']:
 if b['existing']:continue
 a=b['polygons'][0][0][0];key=b['id']+'@'+str(round(a[0]*1000))+','+str(round(a[1]*1000));keys.add(key)
 q=rec[key];assert q['eave']>0 and q['top']>=q['eave'] and q['facadeReference']['status']
 for i,m in enumerate(q['mesh']):
  if m is None:continue
  meshes+=1;verts+=len(m['v']);faces+=len(m['f']);v=np.array(m['v'],float);f=np.array(m['f'],int);p=make_valid(Polygon(b['polygons'][i][0],b['polygons'][i][1:]))
  assert (f>=0).all() and (f<len(v)).all() and np.isfinite(v).all()
  assert min(v[:,2])>=q['eave']-.011 and max(v[:,2])<=q['top']+.011
  world=np.column_stack((v[:,0],b['base']+v[:,2],-v[:,1]));decoded=world.astype(np.float32).astype(float);max_error=max(max_error,float(np.max(np.abs(decoded-world))))
  for xy in v[:,:2]:
   if not p.buffer(.003).covers(Point(*xy)):issues.append((key,'outside',xy.tolist()))
  a2=v[f[:,1],:2]-v[f[:,0],:2];b2=v[f[:,2],:2]-v[f[:,0],:2];area=np.abs(a2[:,0]*b2[:,1]-a2[:,1]*b2[:,0]).sum()/2;maxAreaError=max(maxAreaError,abs(area-p.area))
  if abs(area-p.area)>max(.04,p.area*.003):issues.append((key,'area',float(area),p.area))
  if not np.allclose(np.min(decoded,axis=0),np.min(world,axis=0),atol=.0002) or not np.allclose(np.max(decoded,axis=0),np.max(world,axis=0),atol=.0002):issues.append((key,'float bounds'))
assert len(keys)==len(rec)==1932
assert max_error<.00013 and not issues,issues[:10]
report={'records':len(rec),'meshes':meshes,'vertices':verts,'faces':faces,'maxFloat32PositionErrorM':max_error,'maxFootprintAreaErrorM2':maxAreaError,'issues':issues,'stats':d['stats'],'notes':'Raw Three.js Float32 BufferGeometry, no meshopt encoding; full raw decoded positions checked.'}
(R/'docs/hill-refinement-geometry-qa.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report),flush=True)

