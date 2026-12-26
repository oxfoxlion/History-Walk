"""CPU-light targeted GLB update, preserving every non-stair index and vertex.
Regenerates the existing stair solids by matching the original procedural
face vertex sets. New closed geometry is shared with Blender source.
"""
import json, struct, pathlib, math, random, itertools, hashlib, collections
from giotto_stair_geometry import giotto_stairs
R=pathlib.Path(__file__).resolve().parents[1]
D=json.loads((R/'src/content/giotto-interior.json').read_text(encoding='utf8'))['tower']
P=R/'public/models/florence-giotto-interior.glb'
S=R/'assets/blender/florence-giotto-interior.stairs-staged.glb'
groups=collections.defaultdict(list)
def face(m,v):groups[m].append(v)
def box(m,x,y,z,w,h,d):
 a,b=x-w/2,x+w/2;c,e=y-h/2,y+h/2;f,g=z-d/2,z+d/2
 v=[(a,c,f),(b,c,f),(b,c,g),(a,c,g),(a,e,f),(b,e,f),(b,e,g),(a,e,g)]
 for ids in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:face(m,[v[i] for i in ids])
def beam(m,a,b,w):
 x,y,z=a;u,v,q=b;dx=u-x;dz=q-z;L=math.hypot(dx,dz)
 if L<.001:return box(m,x,(y+v)/2,z,w,abs(y-v),w)
 nx=-dz/L*w/2;nz=dx/L*w/2
 p=[(x+nx,y-w/2,z+nz),(x-nx,y-w/2,z-nz),(u-nx,v-w/2,q-nz),(u+nx,v-w/2,q+nz)]
 p += [(x,y+w,z) for x,y,z in p]
 for ids in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:face(m,[p[i] for i in ids])
rng=random.Random(312053);rise=D['rise']
for s in D['segments']:
 x,z=s['a'];u,q=s['b'];n=s['to']-s['from'];dx=u-x;dz=q-z;L=math.hypot(dx,dz)
 if n:
  for i in range(n):
   t=(i+.5)/n;y=(s['from']+i+1)*rise
   box('tread'+str(rng.randrange(4)),x+dx*t,y-.12,z+dz*t,abs(dx)/n+.006 if dx else 1.65,.24,abs(dz)/n+.006 if dz else 1.65)
  if s['from']<104:
   nx=-dz/L*.98;nz=dx/L*.98
   for i in range(3,n-2):
    t=(i+.5)/n;y=(s['from']+i+1)*rise
    box('ashlar'+str(rng.randrange(6)),x+dx*t+nx,y+1.2,z+dz*t+nz,abs(dx)/n+.006 if dx else .24,2.4,abs(dz)/n+.006 if dz else .24)
  for side in [-1,1]:
   nx=-dz/L*.78*side;nz=dx/L*.78*side
   beam('rail',(x+nx,s['from']*rise+.95,z+nz),(u+nx,s['to']*rise+.95,q+nz),.07)
   for i in range(1,7):
    t=i/6;box('rail',x+dx*t+nx,(s['from']+n*t)*rise+.46,z+dz*t+nz,.06,.93,.06)
 else:
  y=s['from']*rise
  box('stone',(x+u)/2,y-.15,(z+q)/2,abs(dx)+1.66,.30,abs(dz)+1.66)
def key(v):return tuple(round(struct.unpack('<f',struct.pack('<f',float(x)))[0]*10000) for x in v)
def tri_key(v):return tuple(sorted(key(p) for p in v))
old={k:{tri_key(tri) for v in faces for tri in itertools.combinations(v,3)} for k,faces in groups.items()}
expect={k:len(v)*2 for k,v in groups.items()}
data=P.read_bytes();jl=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+jl]);binary=bytearray(data[28+jl:28+jl+j['buffers'][0]['byteLength']])
assert not j.get('extensionsUsed')
def read_acc(i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC3':3}[a['type']];fmt={5126:'f',5123:'H',5125:'I'}[a['componentType']]
 assert 'byteStride' not in v or v['byteStride']==struct.calcsize('<'+fmt*c)
 return list(struct.iter_unpack('<'+fmt*c,binary[v.get('byteOffset',0)+a.get('byteOffset',0):v.get('byteOffset',0)+a.get('byteOffset',0)+a['count']*c*struct.calcsize('<'+fmt)]))
def append_access(rows,ty,comp,fmt,target,mins=False):
 while len(binary)%4:binary.append(0)
 offset=len(binary)
 for row in rows:binary.extend(struct.pack('<'+fmt*len(row),*row))
 vi=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':len(binary)-offset,'target':target})
 ai=len(j['accessors']);acc={'bufferView':vi,'componentType':comp,'count':len(rows),'type':ty}
 if mins:acc.update(min=[min(row[k] for row in rows) for k in range(len(rows[0]))],max=[max(row[k] for row in rows) for k in range(len(rows[0]))])
 j['accessors'].append(acc);return ai
removed={}
for mesh in j['meshes']:
 m=mesh['name']
 if m not in old:continue
 assert len(mesh['primitives'])==1
 p=mesh['primitives'][0];pos=read_acc(p['attributes']['POSITION']);ix=[x[0] for x in read_acc(p['indices'])]
 keep=[];rm=0
 for k in range(0,len(ix),3):
  seq=ix[k:k+3]
  if tri_key([pos[i] for i in seq]) in old[m]:rm+=1
  else:keep.extend(seq)
 removed[m]=rm
 if keep:p['indices']=append_access([(i,) for i in keep],'SCALAR',5125,'I',34963)
 else:mesh['primitives']=[]
print('expected',expect,'removed',removed)
assert removed==expect,(removed,expect)
groups.clear();giotto_stairs(D,face,box,beam)
def normal(a,b,c):
 q=[b[i]-a[i] for i in range(3)];w=[c[i]-a[i] for i in range(3)]
 n=[q[1]*w[2]-q[2]*w[1],q[2]*w[0]-q[0]*w[2],q[0]*w[1]-q[1]*w[0]]
 k=math.sqrt(sum(x*x for x in n));assert k>1e-12
 return tuple(v/k for v in n)
added={}
for mat,faces in groups.items():
 verts=[];norms=[];ix=[]
 for v in faces:
  for tri in [(v[0],v[1],v[2]),(v[0],v[2],v[3])]:
   n=normal(*tri);i=len(verts);verts.extend(tri);norms.extend([n]*3);ix.extend([(i,),(i+1,),(i+2,)])
 mi=next(i for i,m in enumerate(j['materials']) if m['name']==mat)
 p={'attributes':{'POSITION':append_access(verts,'VEC3',5126,'f',34962,True),'NORMAL':append_access(norms,'VEC3',5126,'f',34962)},'indices':append_access(ix,'SCALAR',5125,'I',34963),'material':mi}
 mesh_index=len(j['meshes']);j['meshes'].append({'name':'Giotto continuous stair | '+mat,'primitives':[p]})
 ni=len(j['nodes']);j['nodes'].append({'name':'Giotto continuous stair | '+mat,'mesh':mesh_index});j['scenes'][j['scene']]['nodes'].append(ni);added[mat]=len(ix)//3
# Original meshes with all their faces replaced are referenced by empty nodes; keep GLTF valid.
for node in j['nodes']:
 if 'mesh' in node and not j['meshes'][node['mesh']]['primitives']:node.pop('mesh')
# Empty unreferenced mesh array entries need valid primitive arrays. Re-use triangle of
# new mesh but leave unreferenced; exact old view data is preserved in original buffers.
for m in j['meshes']:
 if not m['primitives']:m['primitives']=[j['meshes'][-1]['primitives'][0]]
while len(binary)%4:binary.append(0)
j['buffers'][0]['byteLength']=len(binary)
raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
S.write_bytes(b'glTF'+struct.pack('<II',2,28+len(raw)+len(binary))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(binary),b'BIN\x00')+binary)
report={'oldSHA':hashlib.sha256(data).hexdigest(),'stagedSHA':hashlib.sha256(S.read_bytes()).hexdigest(),'removed':removed,'added':added,'trianglesRemoved':sum(removed.values()),'trianglesAdded':sum(added.values()),'stepCount':sum(x['to']-x['from'] for x in D['segments']),'rests':D['rests']}
print(report)
(R/'assets/blender/giotto-stair-repair-report.json').write_text(json.dumps(report,indent=2))

