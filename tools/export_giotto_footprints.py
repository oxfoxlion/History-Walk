"""Extract independently mapped tower and east door; trim only municipality's conflated tower appendage."""
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import Polygon,Point
import json,xml.etree.ElementTree as E
R=Path(__file__).resolve().parents[1]
D=json.loads((R/'data/raw/florence/florence-v2-blocks.json').read_text(encoding='utf-8-sig'));ox,oy=D['origin'];T=Transformer.from_crs(4326,3003,always_xy=True)
r=E.parse(R/'data/raw/florence/osm-expanded/1_1.osm').getroot();N={x.attrib['id']:x for x in r.findall('node')}
def pt(n):
 x,y=T.transform(float(n.attrib['lon']),float(n.attrib['lat']));return [round(x-ox,3),round(y-oy,3)]
def ring(id):
 w=next(x for x in r.findall('way') if x.attrib['id']==id);return [pt(N[n.attrib['ref']]) for n in w.findall('nd')][:-1]
a,b=ring('251650632'),ring('43768260');pa,pb=Polygon(a),Polygon(b)
m=next(x for x in D['buildings'] if x['id']=='csEdiId_397')['polygons'][0][0]
assert m[53]==[34.579,321.311] and m[77]==[19.307,320.646]
# Preserve original cathedral perimeter except the tower/neck appendage.
# Use OSM near-parallel south wall; keep municipal western facade aligned.
cut=m[:54]+[[19.307,321.25]]+m[78:]
pc=Polygon(cut);assert pc.is_valid
center=[round(pa.centroid.x,6),round(pa.centroid.y,6)];door=pt(N['4129833605'])
assert pa.distance(pb)>3.7 and pa.intersection(pb).area==0
assert pc.distance(pa)>3.7 and pc.intersection(pa).area==0
data={'center':center,'door':door,'entrance':[37.1,-door[1]],'towerRing':a,'cathedralRing':cut,'osmCathedralRing':b,'osmGapM':pa.distance(pb),'correctedGapM':pc.distance(pa),'sources':['https://www.openstreetmap.org/way/251650632','https://www.openstreetmap.org/way/43768260','https://www.openstreetmap.org/node/4129833605','https://duomo.firenze.it/en/58/giotto-s-bell-tower']}
(R/'src/content/giotto-footprints.json').write_text(json.dumps(data,indent=2),encoding='utf8')
print('center',center,'door',door,'approach',data['entrance'],'corrected gap',data['correctedGapM'],'OSM gap',data['osmGapM'])

