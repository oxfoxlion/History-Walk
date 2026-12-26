"""Download local 0.5 m samples of CC BY 4.0 Tuscany 2023 orthophoto via public WMS.
These JPEGs are NOT game textures; use them only to estimate color swatches."""
from pathlib import Path
import urllib.request,urllib.parse,json,concurrent.futures,math,time,sys
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'data/raw/florence/ortho2023';OUT.mkdir(exist_ok=True)
d=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'));ox,oy=d['origin'];bounds=json.loads(sys.argv[1]) if len(sys.argv)>1 else [-1100,-700,600,1250]
base='https://www502.regione.toscana.it/ows_ofc/com.rt.wms.RTmap/wms';TILE=500;size=1000
xs=range(math.floor(bounds[0]/TILE)*TILE,math.ceil(bounds[2]/TILE)*TILE,TILE);ys=range(math.floor(bounds[1]/TILE)*TILE,math.ceil(bounds[3]/TILE)*TILE,TILE)
def get(pt):
 x,y=pt;p=OUT/f'{x}_{y}.jpg'
 if p.exists() and p.stat().st_size>1000:return p.name,p.stat().st_size
 b=[ox+x,oy+y,ox+x+TILE,oy+y+TILE];params={'map':'owsofc_rt','SERVICE':'WMS','VERSION':'1.1.1','REQUEST':'GetMap','LAYERS':'rt_ofc.5k23.32bit','STYLES':'','SRS':'EPSG:3003','BBOX':','.join(f'{v:.3f}' for v in b),'WIDTH':str(size),'HEIGHT':str(size),'FORMAT':'image/jpeg'}
 for attempt in range(3):
  try:
   with urllib.request.urlopen(base+'?'+urllib.parse.urlencode(params),timeout=40) as r:d=r.read()
   assert d.startswith(b'\xff\xd8') and len(d)>1000;p.write_bytes(d);return p.name,len(d)
  except Exception:
   if attempt==2:raise
   time.sleep(1+attempt)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 for r in pool.map(get,[(x,y) for x in xs for y in ys]):print(r,flush=True)
(OUT/'source.json').write_text(json.dumps({'title':'Regione Toscana - Ortofoto 2023','source':'https://www502.regione.toscana.it/geonetwork/srv/api/records/r_toscan:66ca3807-815a-4bd1-b626-98ca240d72a2','license':'CC BY 4.0','resolutionMeters':.5,'tileMeters':500,'origin':d['origin'],'bounds':bounds},indent=2))
