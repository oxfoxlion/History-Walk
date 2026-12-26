from pathlib import Path
import zipfile,struct,collections,math,json,xml.etree.ElementTree as E
from pyproj import Transformer
from shapely.geometry import LineString,box
R=Path(__file__).resolve().parents[1]; C=json.loads((R/'src/content/florence.json').read_text());ox,oy=C['origin'];T=Transformer.from_crs(4326,3003,always_xy=True)
for file in ('areestradali','trattistradali'):
 z=zipfile.ZipFile(R/'data/raw/florence/landscape'/f'{file}.zip');d=z.read(next(n for n in z.namelist() if n.lower().endswith('.dbf')))
 q=32;fields=[]
 while d[q]!=13:
  fields.append((d[q:q+11].split(b'\0')[0].decode(),d[q+16]));q+=32
 n,h,l=struct.unpack_from('<IHH',d,4);print(file,n,fields)
 counts={k:collections.Counter() for k,w in fields}
 for i in range(n):
  r=d[h+i*l:h+(i+1)*l];pos=1
  for k,w in fields:counts[k][r[pos:pos+w].decode('latin1').strip()]+=1;pos+=w
 for k,w in fields:print(k,len(counts[k]),counts[k].most_common(5))
N={};W={}
for path in list((R/'data/raw/florence/osm-expanded').glob('*.osm'))+list((R/'data/raw/florence/gardens').glob('*.osm'))+[R/'data/raw/florence/tram-station-osm.osm']:
 if not path.exists():continue
 e=E.parse(path).getroot();N.update({n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in e.findall('node')});W.update({w.get('id'):w for w in e.findall('way')})
def tags(w):return {t.get('k'):t.get('v') for t in w.findall('tag')}
def points(w):
 return [(x-ox,y-oy) for x,y in [T.transform(*N[n.get('ref')]) for n in w.findall('nd')]]
city=box(*C['bounds']);station=box(-800,520,-400,850)
ways=[]
for id,w in W.items():
 t=tags(w)
 if 'highway' not in t or len(w.findall('nd'))<2 or any(n.get('ref') not in N for n in w.findall('nd')):continue
 p=points(w);l=LineString(p)
 if l.intersects(city):ways.append((id,t,p,l))
print('OSM COUNTS',len(ways),collections.Counter(t.get('surface','UNKNOWN') for _,t,_,_ in ways))
print('STATION named surface tags')
for id,t,p,l in ways:
 if l.intersects(station) and (t.get('name') or t.get('highway') in ('primary','secondary','tertiary')):print(id,t.get('name',''),t.get('highway'),t.get('surface'),t.get('lanes'),t.get('width'),t.get('area'),t.get('sidewalk'),round(l.length,1),[round(x,1) for x in l.bounds])
