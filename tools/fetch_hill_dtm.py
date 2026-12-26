from pathlib import Path
import io,urllib.request,zipfile,struct,zlib,concurrent.futures,math,json,sys,subprocess,tempfile
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'data/raw/florence/lidar2023'; OUT.mkdir(parents=True,exist_ok=True)
D=json.loads((ROOT/'src/content/florence.json').read_text()); T=Transformer.from_crs(3003,6707,always_xy=True)
ox,oy=D['origin']; xmin,ymin,xmax,ymax=json.loads(sys.argv[1]) if len(sys.argv)>1 else D['bounds']; C=[T.transform(ox+x,oy+y) for x in [xmin,xmax] for y in [ymin,ymax]]
xs=range(math.floor(min(x for x,y in C)/500)*500,math.floor(max(x for x,y in C)/500)*500+500,500);ys=range(math.floor(min(y for x,y in C)/500)*500,math.floor(max(y for x,y in C)/500)*500+500,500)
NAMES={f'32_{x}_{y}.ASC' for x in xs for y in ys}
class RangeFile(io.RawIOBase):
 def __init__(self,url):
  self.url=url;self.pos=0
  with urllib.request.urlopen(urllib.request.Request(url,method='HEAD'),timeout=30) as z:self.size=int(z.headers['Content-Length'])
 def seekable(self):return True
 def readable(self):return True
 def tell(self):return self.pos
 def seek(self,offset,whence=0):
  self.pos=offset if whence==0 else self.pos+offset if whence==1 else self.size+offset;return self.pos
 def read(self,n=-1):
  if n<0:n=self.size-self.pos
  if n<=0:return b''
  n=min(n,self.size-self.pos);data=rangeget(self.url,self.pos,n);self.pos+=len(data);return data

def rangeget(url,start,n):
 for attempt in range(3):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'Range':f'bytes={start}-{start+n-1}','User-Agent':'HistoryWalk GIS research'}),timeout=60) as r:
    if r.status!=206:raise ValueError(f'Expected partial content, got {r.status}')
    if not str(r.headers.get('Content-Range')).startswith(f'bytes {start}-{start+n-1}/'):raise ValueError(f'Unexpected range {r.headers.get("Content-Range")} wanted {start}-{start+n-1}')
    d=r.read(n)
   if len(d)!=n:raise ValueError(f'Incomplete range {len(d)} of {n}')
   return d
  except Exception:
   if attempt==2:raise

def download(task):
 prefix,url,i,size=task; out=OUT/prefix/i.filename;out.parent.mkdir(exist_ok=True)
 if out.exists() and out.stat().st_size==i.file_size:return i.filename+' cached'
 size=min(size-i.header_offset,i.compress_size+1024); chunk=rangeget(url,i.header_offset,size)
 header=struct.unpack('<4s5H3L2H',chunk[:30]);assert header[0]==b'PK\x03\x04';offset=30+header[-2]+header[-1]
 if offset+i.compress_size>len(chunk):chunk=rangeget(url,i.header_offset,offset+i.compress_size)
 encoded=chunk[offset:offset+i.compress_size]
 if i.compress_type==9:
  sys.path.insert(0,str(OUT/'_deps'));from inflate64 import Inflater
  data=Inflater().inflate(encoded)
 elif i.compress_type==8:data=zlib.decompress(encoded,-15)
 elif i.compress_type==0:data=encoded
 else:raise ValueError(f'unsupported ZIP compression method {i.compress_type}')
 if len(data)!=i.file_size or zlib.crc32(data)!=i.CRC:raise ValueError(f"tile {i.filename} expected {i.file_size},{i.CRC:x}, got {len(data)},{zlib.crc32(data):x} header {header} local name {chunk[30:30+header[-2]]!r}")
 out.write_bytes(data);return prefix+' '+i.filename+' '+str(len(data))

tasks=[]
for prefix in ('MDT',):
 url=f'https://datigis.comune.fi.it/grid/{prefix}_LIDAR_2023_ASCII.zip'; rf=RangeFile(url)
 with zipfile.ZipFile(rf) as z:
  matches=[i for i in z.infolist() if i.filename in NAMES];print(prefix,'matched',len(matches),'of',len(NAMES),'compressed MB',round(sum(i.compress_size for i in matches)/1e6,2),flush=True)
  print('missing outside available municipal area',sorted(NAMES-{i.filename for i in matches}),flush=True);tasks.extend((prefix,url,i,rf.size) for i in matches)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for result in pool.map(download,tasks):print(result,flush=True)

