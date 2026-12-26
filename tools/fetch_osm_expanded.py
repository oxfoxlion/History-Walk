"""Download bounded public OSM map data for the expanded Florence study area.
Data remains in the local project; use only mapped building/park/water geometry.
Copyright OpenStreetMap contributors; Open Database License (ODbL)."""
from pathlib import Path
import urllib.request,concurrent.futures,json,math,xml.etree.ElementTree as ET,time
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'data/raw/florence/osm-expanded';OUT.mkdir(exist_ok=True)
d=json.loads((ROOT/'src/content/florence.json').read_text());ox,oy=d['origin'];T=Transformer.from_crs(3003,4326,always_xy=True)
B=[-1100,-700,600,1250];tiles=[]
for ix in range(3):
 for iy in range(3):
  a=B[0]+(B[2]-B[0])*ix/3-20;b=B[1]+(B[3]-B[1])*iy/3-20;c=B[0]+(B[2]-B[0])*(ix+1)/3+20;f=B[1]+(B[3]-B[1])*(iy+1)/3+20
  pts=[T.transform(ox+x,oy+y) for x in (a,c) for y in (b,f)];bbox=(min(x for x,y in pts),min(y for x,y in pts),max(x for x,y in pts),max(y for x,y in pts));tiles.append((ix,iy,bbox))
def download(t):
 ix,iy,bbox=t;p=OUT/f'{ix}_{iy}.osm'
 if p.exists() and p.stat().st_size>1000:return p.name,p.stat().st_size
 url='https://api.openstreetmap.org/api/0.6/map?bbox='+','.join(f'{v:.7f}' for v in bbox)
 for j in range(3):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'HistoryWalk local educational GIS project'}),timeout=55) as r:data=r.read()
   root=ET.fromstring(data);assert root.tag=='osm';p.write_bytes(data);return p.name,len(data)
  except Exception:
   if j==2:raise
   time.sleep(1+j*2)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for result in pool.map(download,tiles):print(result,flush=True)
(OUT/'source.json').write_text(json.dumps({'attribution':'© OpenStreetMap contributors','license':'ODbL','url':'https://www.openstreetmap.org/copyright','bounds':B,'coordinates':'same EPSG:3003 origin as city','tiles':tiles},indent=2))
