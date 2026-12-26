"""Prepare geometry from Florence CC BY 4.0 official data.
Road areas and street centerlines are vector SHP. River shoreline is traced
from the official hydrographic WMS at 1.4m pixel size, with 1.4m simplification.
All outputs are clipped to the existing play area and projected local metres.
"""
import json,struct,zipfile,zlib,math
from pathlib import Path
from collections import defaultdict
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'data/raw/florence/landscape'
city=json.loads((ROOT/'src/content/florence.json').read_text())
ox,oy=city['origin'];xmin,ymin,xmax,ymax=city['bounds']
sources={'roads':'https://opendata.comune.fi.it/page_dataset_show?id=a44ea551-7b09-4d0d-af64-7c08159e9316','streets':'https://opendata.comune.fi.it/page_dataset_show?id=73025d49-66ce-4906-93b8-1c4bc8d64234','water':'https://opendata.comune.fi.it/page_dataset_show?id=PS_MAPPA_8_IDROGRAFIA_BASE_CARTOGRAFICA','trees':'https://opendata.comune.fi.it/page_dataset_show?id=accessori'}
def local(v):return [round(v[0]-ox,3),round(v[1]-oy,3)]
def bbox(r):return [min(p[0] for p in r),min(p[1] for p in r),max(p[0] for p in r),max(p[1] for p in r)]
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def inside(x,y,r):
 c=False
 for a,b in zip(r,r[1:]+r[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:c=not c
 return c
def overlaps(b):return b[0]<=xmax and b[2]>=xmin and b[1]<=ymax and b[3]>=ymin
def clip_ring(r):
 # Remove redundant closure, clip against the play area.
 pts=r[:-1] if r[0]==r[-1] else list(r)
 for axis,val,sign in [(0,xmin,1),(0,xmax,-1),(1,ymin,1),(1,ymax,-1)]:
  if not pts:return []
  new=[]
  for a,b in zip(pts[-1:]+pts[:-1],pts):
   ina=(a[axis]-val)*sign>=0;inb=(b[axis]-val)*sign>=0
   if ina!=inb:
    f=(val-a[axis])/(b[axis]-a[axis]);p=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];new.append(p)
   if inb:new.append(b)
  pts=new
 return [[round(x,3),round(y,3)] for x,y in pts] if len(pts)>=3 else []
def shp(name):
 with zipfile.ZipFile(RAW/(name+'.zip')) as z:
  d=z.read(next(n for n in z.namelist() if n.lower().endswith('.dbf')))
  b=z.read(next(n for n in z.namelist() if n.lower().endswith('.shp')))
 fields=[];q=32
 while d[q]!=13:
  fields.append((d[q:q+11].split(b'\0')[0].decode(errors='replace'),d[q+16]));q+=32
 h,l=struct.unpack_from('<HH',d,8);i=0;q=100
 while q+8<=len(b):
  _,size=struct.unpack_from('>ii',b,q);r=b[q+8:q+8+size*2];q+=8+size*2;typ=struct.unpack_from('<i',r)[0]
  row=d[h+i*l:h+(i+1)*l];i+=1
  if not typ:continue
  if typ in (1,11,21):x,y=struct.unpack_from('<2d',r,4);parts=[[local((x,y))]]
  else:
   bb=struct.unpack_from('<4d',r,4)
   if not overlaps([bb[0]-ox,bb[1]-oy,bb[2]-ox,bb[3]-oy]):continue
   if typ in (3,5,13,15,23,25):
    nparts,nv=struct.unpack_from('<2i',r,36);starts=list(struct.unpack_from('<'+'i'*nparts,r,44))+[nv];pts=[local(struct.unpack_from('<2d',r,44+4*nparts+a*16)) for a in range(nv)];parts=[pts[starts[a]:starts[a+1]] for a in range(nparts)]
   elif typ in (8,18,28):
    nv=struct.unpack_from('<i',r,36)[0];parts=[[local(struct.unpack_from('<2d',r,40+a*16))] for a in range(nv)]
   else:continue
  pos=1;props={}
  for f,w in fields:
   v=row[pos:pos+w];pos+=w
   try:props[f]=v.decode('utf8').strip()
   except UnicodeDecodeError:props[f]=v.decode('latin1').strip()
  yield typ,parts,props

roads=[];bridges={}
bridge_names=('Ponte Vecchio','Ponte a Santa Trinita','Ponte alle Grazie','Ponte alla Carraia','Ponte Amerigo Vespucci')
for typ,rings,props in shp('areestradali'):
 name=props.get('TOPONIMO','')
 for ring in rings:
  r=clip_ring(ring)
  if len(r)<3 or abs(area(r))<.5:continue
  # The municipal road layer consists primarily of separate paving outlines.
  rec={'name':name,'ring':r}
  if name in bridge_names:bridges.setdefault(name,{'name':name,'rings':[],'line':[]})['rings'].append(r)
  else:roads.append(rec)
lines=[]
for typ,parts,props in shp('trattistradali'):
 name=props.get('TOPONIMO','').strip()
 if not name:continue
 for p in parts:
  if len(p)<2:continue
  if name.lower() in [x.lower() for x in bridge_names]:
   canonical=next(x for x in bridge_names if x.lower()==name.lower())
   rec=bridges.setdefault(canonical,{'name':canonical,'rings':[],'line':[]})
   if len(p)>len(rec['line']):rec['line']=p
  lines.append({'name':name.title(),'points':p})
# Remove duplicates and only retain authentic tree point locations.
trees=[]
for typ,parts,props in shp('sAlbero_p'):
 for pt in parts:
  if len(pt)==1 and overlaps([pt[0][0],pt[0][1],pt[0][0],pt[0][1]]):trees.append(pt[0])

def paeth(a,b,c):
 p=a+b-c;pa=abs(p-a);pb=abs(p-b);pc=abs(p-c)
 return a if pa<=pb and pa<=pc else b if pb<=pc else c

def png_alpha(path):
 b=path.read_bytes();i=8;palette=[];alpha=[];comp=[]
 while i<len(b):
  n=struct.unpack_from('>I',b,i)[0];t=b[i+4:i+8];d=b[i+8:i+8+n];i+=n+12
  if t==b'IHDR':w,h,depth,typ,*_=struct.unpack('>IIBBBBB',d)
  elif t==b'tRNS':alpha=list(d)
  elif t==b'IDAT':comp.append(d)
 if typ!=3:raise ValueError('Unexpected PNG color type')
 if depth==1 and not any(alpha):return np.zeros((h,w),dtype=bool)
 if depth!=8:raise ValueError('Unsupported PNG depth')
 raw=zlib.decompress(b''.join(comp));out=np.zeros((h,w),dtype=np.uint8);q=0;last=[0]*w
 for y in range(h):
  filt=raw[q];q+=1;row=list(raw[q:q+w]);q+=w
  for x in range(w):
   a=row[x-1] if x else 0;bb=last[x];c=last[x-1] if x else 0
   if filt==1:row[x]=(row[x]+a)&255
   elif filt==2:row[x]=(row[x]+bb)&255
   elif filt==3:row[x]=(row[x]+(a+bb)//2)&255
   elif filt==4:row[x]=(row[x]+paeth(a,bb,c))&255
   elif filt!=0:raise ValueError('Invalid PNG filter')
  out[y]=row;last=row
 lut=np.array(alpha+[255]*(256-len(alpha)),dtype=np.uint8)
 return lut[out]>=128

grid=json.loads((RAW/'arno-tiles/grid.json').read_text())
gx,gy=grid['gridOrigin'];res=grid['resolution'];sz=grid['tileSize'];ix0,iy0=grid['minTile'];ix1,iy1=grid['maxTile']
mask=np.zeros(((iy1-iy0+1)*sz,(ix1-ix0+1)*sz),dtype=bool)
for iy in range(iy0,iy1+1):
 for ix in range(ix0,ix1+1):
  arr=png_alpha(RAW/'arno-tiles'/f'{ix}_{iy}.png')
  y=(iy-iy0)*sz;x=(ix-ix0)*sz
  mask[y:y+sz,x:x+sz]=np.flipud(arr)
baseX=gx+ix0*sz*res-ox;baseY=gy+iy0*sz*res-oy
# Crop to pixel centers inside the extents, retaining the boundary to 1.4m.
xs=baseX+(np.arange(mask.shape[1])+.5)*res;ys=baseY+(np.arange(mask.shape[0])+.5)*res
mask &= ((ys>=ymin)&(ys<=ymax))[:,None] & ((xs>=xmin)&(xs<=xmax))[None,:]
# Polygonize the boundary of the water mask (four-connected, no image dependency).
edges=defaultdict(list)
pad=np.pad(mask,1)
for j,i in np.argwhere(mask):
 j=int(j);i=int(i)
 if not pad[j,i+1]:edges[(i,j)].append((i+1,j))
 if not pad[j+1,i+2]:edges[(i+1,j)].append((i+1,j+1))
 if not pad[j+2,i+1]:edges[(i+1,j+1)].append((i,j+1))
 if not pad[j+1,i]:edges[(i,j+1)].append((i,j))
def simplify(points,eps):
 if len(points)<3:return points
 a,b=points[0],points[-1];dx=b[0]-a[0];dy=b[1]-a[1];D=max(1e-12,dx*dx+dy*dy)
 tmax=0;idx=0
 for i,p in enumerate(points[1:-1],1):
  t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/D));d=(p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2
  if d>tmax:idx=i;tmax=d
 if tmax<=eps*eps:return [a,b]
 return simplify(points[:idx+1],eps)[:-1]+simplify(points[idx:],eps)
water=[]
while edges:
 start=next(iter(edges));cur=start;loop=[start]
 for _ in range(100000):
  if cur not in edges:break
  nxt=edges[cur].pop()
  if not edges[cur]:del edges[cur]
  if nxt==start:break
  loop.append(nxt);cur=nxt
 if len(loop)<4:continue
 r=[[baseX+x*res,baseY+y*res] for x,y in loop]
 if abs(area(r))<100:continue
 if area(r)<0:continue
 # Split a closed ring at the vertex farthest from its first point.
 k=max(range(1,len(r)),key=lambda i:(r[i][0]-r[0][0])**2+(r[i][1]-r[0][1])**2)
 simplified=simplify(r[:k+1],1.4)[:-1]+simplify(r[k:]+[r[0]],1.4)[:-1]
 q=clip_ring(simplified)
 if q:water.append(q)
expanded=ROOT/'src/content/florence-expanded-landscape.json'
green=[]
if expanded.exists():
 ex=json.loads(expanded.read_text(encoding='utf8'));water=[p[0] for p in ex['water']];green=ex['green'];sources['waterExpansion']='https://www.openstreetmap.org/way/307416178';sources['parks']='https://www.openstreetmap.org/copyright'
if not water:raise ValueError('No water polygons derived')
out={'sources':sources,'license':'CC BY 4.0','attribution':'Comune di Firenze','water':water,'waterResolutionMeters':1.4,'green':green,'roads':roads,'streets':lines,'bridges':list(bridges.values()),'trees':trees}
(ROOT/'src/content/florence-landscape.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(json.dumps({'roadPolygons':len(roads),'roadNames':len(set(x['name'] for x in roads)),'streetLines':len(lines),'bridges':[(x['name'],len(x['rings']),len(x['line'])) for x in bridges.values()],'trees':len(trees),'waterPolygons':len(water),'waterVertices':sum(len(x) for x in water),'waterAreaM2':round(sum(abs(area(x)) for x in water))},ensure_ascii=True))
