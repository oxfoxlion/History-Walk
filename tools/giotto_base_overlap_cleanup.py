"""Conservative planar overlap subtraction for authored Giotto base only.
No global depth/material hacks; keep exactly one face per planar surface patch."""
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from collections import defaultdict
from math import floor
EPS=1e-9
def area(p):return .5*sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))
def cross(a,b,p):return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
def bounds(p):return (min(v[0] for v in p),min(v[1] for v in p),max(v[0] for v in p),max(v[1] for v in p))
def overlap(a,b):return min(a[2],b[2])-max(a[0],b[0])>EPS and min(a[3],b[3])-max(a[1],b[1])>EPS
def split(p,a,b):
 inside=[];outside=[]
 for i,w in enumerate(p):
  v=p[i-1];d=cross(a,b,v);e=cross(a,b,w)
  if (d>=0)!=(e>=0):
   t=d/(d-e);q=(v[0]+(w[0]-v[0])*t,v[1]+(w[1]-v[1])*t);inside.append(q);outside.append(q)
  (inside if e>=0 else outside).append(w)
 return inside,outside
def sub(p,q):
 # Convex P minus convex Q, returned as disjoint convex pieces.
 if area(q)<0:q=q[::-1]
 inside=p;parts=[]
 for i,a in enumerate(q):
  if len(inside)<3:break
  inside,outside=split(inside,a,q[(i+1)%len(q)])
  if len(outside)>=3 and abs(area(outside))>1e-9:parts.append(outside)
 if len(inside)<3 or abs(area(inside))<=1e-9:return [p],0
 return parts,abs(area(inside))
def clean_giotto_base(groups,start,TX,TY):
 planes=defaultdict(list);count=0;skipped=0;keep={}
 priority={'Piazza stone':0,'Carrara marble':1,'Prato green':2,'Pink marble':3,'Shadowed stone':4,'Bronze portal':5,'Relief recess':6,'Blue majolica':6,'Relief ivory':7,'Relief light':8}
 for m,(vs,fs) in groups.items():
  rest=[]
  for fi,f in enumerate(fs):
   pts=[vs[i] for i in f]
   # Scope to tower-only authoring section and base; tall corner/shaft faces
   # that begin at the ground are included so they can be trimmed precisely.
   if fi<start.get(m,0) or min(p[2] for p in pts)>12.1 or any(abs(p[0]-TX)>8.7 or abs(p[1]-TY)>8.7 for p in pts):
    rest.append(f);continue
   count+=1
   for tri in tessellate_polygon([[Vector(p) for p in pts]]):
    xyz=[tuple(pts[v]) if isinstance(v,int) else tuple(v) for v in tri]
    n=(Vector(xyz[1])-Vector(xyz[0])).cross(Vector(xyz[2])-Vector(xyz[0]))
    if n.length<1e-9:skipped+=1;continue
    n.normalize()
    major=max(range(3),key=lambda i:abs(n[i]))
    orient=1 if n[major]>=0 else -1
    n*=orient
    # Plane is stable relative to local tower origin. Intentionally separated
    # decorative surfaces (millimetres distinct) remain completely untouched.
    origin=Vector((TX,TY,0))
    d=n.dot(Vector(xyz[0])-origin)
    key=tuple(round(v*100000) for v in (*n,d))
    axes=[i for i in range(3) if i!=major];poly=[tuple(v[i] for i in axes) for v in xyz]
    planes[key].append((priority.get(m,1),count,m,poly,xyz,tuple(n),d,major,axes))
  keep[m]=rest
 out=defaultdict(list);trimmed=0;removed=0;trim_area=0
 def cells(b):
  # coarse 0.8m spatial hash for efficient rejection of disjoint far panels
  return [(i,j) for i in range(floor(b[0]/.8),floor(b[2]/.8)+1) for j in range(floor(b[1]/.8),floor(b[3]/.8)+1)]
 for key,entries in planes.items():
  if len(entries)==1:
   _,_,m,poly,xyz,*_=entries[0];out[m].append(xyz);continue
  # Prefer decorative surface if a structural surface occupies the exact same
  # plane, then keep most recent authored detail. Same-color overlaps also
  # get trimmed, avoiding duplicated surfaces even along invisible seams.
  entries.sort(key=lambda q:(q[0],q[1]),reverse=True)
  accepted=[];grid=defaultdict(set)
  for _,_,m,poly,xyz,n,d,major,axes in entries:
   bb=bounds(poly);ids=set()
   for c in cells(bb):ids.update(grid[c])
   parts=[poly];delta=0
   for i in ids:
    blocker,bbox=accepted[i]
    if not overlap(bb,bbox):continue
    next=[]
    for p in parts:
     if not overlap(bounds(p),bbox):next.append(p);continue
     pieces,a=sub(p,blocker);delta+=a;next.extend(pieces)
    parts=next
    if not parts:break
   if delta<1e-8:
    out[m].append(xyz);parts=[poly]
   else:
    trimmed+=1;trim_area+=delta
    if not parts:removed+=1
    for p in parts:
     if area(p)*area(poly)<0:p=p[::-1]
     pts=[]
     for a,b in p:
      v=[0.,0.,0.];v[axes[0]]=a;v[axes[1]]=b
      off=(TX,TY,0);v[major]=off[major]+(d-sum(n[i]*(v[i]-off[i]) for i in axes))/n[major]
      pts.append(tuple(v))
     if len(pts)>=3 and abs(area(p))>1e-9:out[m].append(pts)
   for p in parts:
    b=bounds(p);idx=len(accepted);accepted.append((p,b))
    for c in cells(b):grid[c].add(idx)
 for m,(vs,fs) in groups.items():
  fs[:]=keep[m]
  for pts in out[m]:
   n=len(vs);vs.extend(pts);fs.append(tuple(range(n,n+len(pts))))
 return {'towerBaseSourceFaces':count,'planeBuckets':len(planes),'degenerateDiscarded':skipped,'trimmedTrianglePieces':trimmed,'fullyRemoved':removed,'overlappingPlanarAreaM2':round(trim_area,4),'outputFaces':sum(map(len,out.values()))}
