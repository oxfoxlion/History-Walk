"""Fetch bounded OSM public south/east expansion; leave original cache untouched."""
from pathlib import Path
import json,urllib.request,xml.etree.ElementTree as ET,concurrent.futures,time
from pyproj import Transformer
R=Path(__file__).resolve().parents[1];OUT=R/'data/raw/florence/osm-hills';OUT.mkdir(exist_ok=True)
d=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));ox,oy=d['origin'];T=Transformer.from_crs(3003,4326,always_xy=True)
bounds=[]
# South strip and eastern transition to city; overlap existing boundary by 30m.
for x0,x1 in [(-1100,-530),(-530,40),(40,600),(600,1200)]: bounds.append((x0,-1250,x1,-665))
for y0,y1 in [(-700,-40),(-40,620),(620,1250)]:bounds.append((570,y0,1200,y1))
jobs=[]
for i,(a,b,c,f) in enumerate(bounds):
 pts=[T.transform(ox+x,oy+y) for x in [a-15,c+15] for y in [b-15,f+15]]
 bb=(min(x for x,y in pts),min(y for x,y in pts),max(x for x,y in pts),max(y for x,y in pts));jobs.append((i,bb))
def download(t):
 i,bb=t;p=OUT/f'hill_{i}.osm'
 if p.exists() and p.stat().st_size>1000:return (p.name,p.stat().st_size)
 url='https://api.openstreetmap.org/api/0.6/map?bbox='+','.join(f'{v:.7f}' for v in bb)
 for retry in range(3):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'HistoryWalk local educational GIS project'}),timeout=60) as r:data=r.read()
   assert ET.fromstring(data).tag=='osm';p.write_bytes(data);return(p.name,len(data))
  except Exception:
   if retry==2:raise
   time.sleep(2+retry*3)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for result in pool.map(download,jobs):print(result,flush=True)
(OUT/'source.json').write_text(json.dumps({'source':'https://www.openstreetmap.org/copyright','attribution':'OpenStreetMap contributors','license':'ODbL','tiles':jobs,'playBounds':[-1100,-1200,1150,1250]},indent=2),encoding='utf8')

