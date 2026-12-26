"""Extract locally cached public OpenStreetMap street lamps near the Arno.
QGIS pyproj/shapely: EPSG:3003 -> existing game origin. No new network data."""
from pathlib import Path
from xml.etree.ElementTree import iterparse
from pyproj import Transformer
from shapely.geometry import Polygon,Point,LineString
from shapely.ops import unary_union
import json
R=Path(__file__).resolve().parents[1]
d=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));ox,oy=d['origin'];T=Transformer.from_crs(4326,3003,always_xy=True)
land=json.loads((R/'src/content/florence-landscape.json').read_text(encoding='utf8'))
w=unary_union([Polygon(r).buffer(0) for r in land['water']])
bridges=unary_union([Polygon(r).buffer(0) for b in land['bridges'] for r in b['rings']])
streets=[(s['name'],LineString(s['points'])) for s in land['streets'] if s['name'].lower().startswith('lungarno') and len(s['points'])>1]
lamps={}
for p in (R/'data/raw/florence').glob('osm-*/*.osm'):
 for _,n in iterparse(p,events=['end']):
  if n.tag=='node':
   t={x.attrib['k']:x.attrib['v'] for x in n.findall('tag')}
   if (t.get('highway')=='street_lamp' or t.get('man_made')=='street_lamp') and t.get('lamp_mount')!='wall' and t.get('support')!='wall_mount':
    x,y=T.transform(float(n.attrib['lon']),float(n.attrib['lat']));q=Point(x-ox,y-oy);d=w.boundary.distance(q)
    if d<10 and bridges.distance(q)>1.2:
     near=min(streets,key=lambda s:s[1].distance(q))
     if near[1].distance(q)<30 and not w.contains(q):
      lamps[n.attrib['id']]={'id':n.attrib['id'],'x':round(q.x,3),'z':round(-q.y,3),'street':near[0],'mountTag':t.get('lamp_mount','unknown')}
   n.clear()
out={'attribution':'OpenStreetMap contributors / ODbL','url':'https://www.openstreetmap.org/copyright','note':'Existing local OSM files; subset within 10 m of river and not bridges. True mounting height not encoded and inferred from geometric/photo support.', 'sites':sorted(lamps.values(),key=lambda l:(l['street'],l['x']))}
(R/'src/content/arno-mapped-lamps.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print('Mapped Arno lamp points:',len(lamps))
