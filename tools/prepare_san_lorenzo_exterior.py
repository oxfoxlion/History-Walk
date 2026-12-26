"""Public OSM building parts and GIS-aligned exterior viewpoints for San Lorenzo."""
import json,math,xml.etree.ElementTree as E
from pathlib import Path
from shapely.geometry import Point,Polygon
from pyproj import Transformer
R=Path(__file__).resolve().parents[1];D=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'));ox,oy=D['origin'];T=Transformer.from_crs(4326,3003,always_xy=True);nodes={};ways={}
for f in (R/'data/raw/florence/osm-expanded').glob('*.osm'):
 for e in E.parse(f).getroot():
  if e.tag=='node':
   x,y=T.transform(float(e.get('lon')),float(e.get('lat')));nodes[e.get('id')]=(round(x-ox,3),round(y-oy,3))
  if e.tag=='way':ways[e.get('id')]=[n.get('ref') for n in e.findall('nd')]
ids=['osmW599900778','osmW24883267'];recs={b['id']:b for b in D['buildings'] if b['id'] in ids}
parts={n:[nodes[i] for i in ways[oid]][:-1] for n,oid in {'newSacristy':'599900772','oldSacristy':'599900777','tower':'662907266','oldSacristyDome':'673454442','crossing':'673454443','chapelDrum':'673454449','upperNave':'673454455'}.items()}
allb=[Polygon(p[0],p[1:]).buffer(0) for b in D['buildings'] for p in b['polygons'] if any(-240<x<-15 and 470<y<610 for x,y in p[0])]
def clear(p):return min(g.distance(Point(p)) for g in allb)
# Exact mapped front plane center, outward normal; 23m forecourt approach.
a=(-70.619,509.633);b=(-63.693,540.411);L=math.dist(a,b);Tn=((b[0]-a[0])/L,(b[1]-a[1])/L);N=(Tn[1],-Tn[0]);C=((a[0]+b[0])/2,(a[1]+b[1])/2);view=(C[0]+23*N[0],C[1]+23*N[1])
# Actual Medici chapel door 867469419, choose accessible northwest side of Piazza Aldobrandini.
entry=nodes['867469419'];choices=[]
for x in range(-220,-192):
 for y in range(530,566):
  if clear((x,y))>2.5:choices.append((abs(math.dist((x,y),entry)-18)+abs(y-entry[1])*.15,x,y))
_,mx,my=min(choices)
def visit(p,target,pitch,zoom):return dict(x=round(p[0],4),z=round(-p[1],4),yaw=math.atan2(p[0]-target[0],target[1]-p[1]),pitch=pitch,zoom=zoom)
sources=['https://www.visittuscany.com/en/attractions/basilica-of-san-lorenzo/','https://chieseitaliane.chiesacattolica.it/chieseitaliane/AccessoEsterno.do?code=88891&mode=guest&type=auto','https://www.italia.it/it/toscana/firenze/complesso-di-san-lorenzo','https://bargellomusei.it/en/museum/cappelle-medicee/','https://portalegiovani.comune.fi.it/urlnews/webzine/37660.html','https://www.openstreetmap.org/way/599900778','https://www.openstreetmap.org/way/24883267','https://www.openstreetmap.org/way/662907266','https://www.openstreetmap.org/way/673454449','https://www.openstreetmap.org/node/4200343201','https://www.openstreetmap.org/node/867469419']
out={'model':'florence-san-lorenzo-exterior.glb','buildingIds':ids,'church':recs[ids[0]]['polygons'][0][0],'chapel':recs[ids[1]]['polygons'][0][0],'parts':parts,'front':[list(a),list(b)],'visit':visit(view,C,.15,.79),'mediciVisit':visit((mx,my),entry,.53,.55),'chapelHeight':59,'towerHeight':54,'sources':sources,'notes':'Real municipal/OSM footprints, mapped roof subparts, documented Medici chapel near 60m and OSM 54m bell tower. Original exterior geometry; individual facade proportions/windows representative, no interior or photos.'}
(R/'assets/blender/san-lorenzo-exterior-stage.json').write_text(json.dumps(out,indent=2));print('view',out['visit'],clear(view),'medici',out['mediciVisit'],clear((mx,my)),'front',C)
