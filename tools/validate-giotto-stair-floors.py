"""Validate exact decoded staged GLB for every tread and both legal lateral edges."""
import json,struct,pathlib,math,collections
R=pathlib.Path(__file__).resolve().parents[1]
G=R/'assets/blender/florence-giotto-interior.stairs-staged.glb'
data=G.read_bytes();n=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+n]);b=data[28+n:]
D=json.loads((R/'src/content/giotto-interior.json').read_text(encoding='utf8'))['tower']
def acc(i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC3':3}[a['type']];fmt={5126:'f',5123:'H',5125:'I'}[a['componentType']];off=v.get('byteOffset',0)+a.get('byteOffset',0)
 return list(struct.iter_unpack('<'+fmt*c,b[off:off+a['count']*struct.calcsize('<'+fmt*c)]))
S=collections.defaultdict(list)
for m in j['meshes']:
 if not m['name'].startswith('Giotto continuous stair | tread'):continue
 p=m['primitives'][0];pos=acc(p['attributes']['POSITION']);ix=acc(p['indices'])
 for q in range(0,len(ix),3):
  a,c,d=[pos[v[0]] for v in ix[q:q+3]]
  assert max(a[1],c[1],d[1])-min(a[1],c[1],d[1])<1e-6
  idx=round(a[1]/D['rise']);S[idx].append((a,c,d))
def has(x,z,a,b,c):
 def cross(u,v,w):return (v[0]-u[0])*(w[2]-u[2])-(v[2]-u[2])*(w[0]-u[0])
 p=(x,0,z);v=[cross(a,b,p),cross(b,c,p),cross(c,a,p)]
 return min(v)>=-1e-6 or max(v)<=1e-6
n=0;error=0
for s in D['segments']:
 k=s['to']-s['from']
 if not k:continue
 x,z=s['a'];u,q=s['b'];dx=u-x;dz=q-z;L=math.hypot(dx,dz)
 for i in range(k):
  idx=s['from']+i+1;t=(i+.5)/k
  for side in [-.55,0,.55]:
   xx=x+dx*t-dz/L*side;zz=z+dz*t+dx/L*side
   h=[a[1] for a,b,c in S[idx] if has(xx,zz,a,b,c)]
   assert h,(idx,xx,zz)
   error=max(error,max(abs(y-idx*D['rise']) for y in h));n+=1
assert len(S)==414 and n==1242 and error<1e-4
print('PASS',len(S),'treads',n,'walkable samples, max height error',error,'m')
report=R/'assets/blender/giotto-stair-repair-report.json';r=json.loads(report.read_text());r['decodedTreads']=len(S);r['walkableFloorSamples']=n;r['maxTreadHeightErrorM']=error;report.write_text(json.dumps(r,indent=2))
