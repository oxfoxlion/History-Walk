import json,xml.etree.ElementTree as E
from pathlib import Path
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
from pyproj import Transformer
R=Path(__file__).resolve().parents[1];ox,oy=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'))['origin'];T=Transformer.from_crs(4326,3003,always_xy=True);nodes={};ways={}
for f in list((R/'data/raw/florence/gardens').glob('*.osm'))+list((R/'data/raw/florence/osm-hills').glob('*.osm')):
 for n in E.parse(f).getroot():
  t={i.attrib['k']:i.attrib['v'] for i in n.findall('tag')}
  if n.tag=='node':
   x,y=T.transform(float(n.attrib['lon']),float(n.attrib['lat']));nodes[n.attrib['id']]=(x-ox,y-oy)
  if n.tag=='way':ways[n.attrib['id']]=([i.attrib['ref'] for i in n.findall('nd')],t)
def line(i):return LineString([nodes[x] for x in ways[i][0]])
def parts(g):return [g] if g.geom_type=='LineString' and g.length>.2 else [x for q in getattr(g,'geoms',[]) for x in parts(q)]
def width(t):
 try:return max(.8,min(10,float(t['width'])))
 except:return {'footway':1.8,'path':1.4,'steps':2.15,'pedestrian':3.1,'track':2.75,'service':3.0}.get(t['highway'],1.8)
c=Polygon(line('473825741')); lines=[]
# Subtract mapped path corridors only where lines actually meet real entrances.
walks=[]
for i,(ns,t) in ways.items():
 if len(ns)<2 or not all(n in nodes for n in ns) or t.get('area')=='yes' or t.get('highway') not in ['footway','path','steps','pedestrian','track','service']:continue
 l=line(i)
 if l.distance(c)<30 or l.bounds[1]<-820:walks.append((l,width(t)))
def append(l,style,source,widthM,heightM,inferred=False):
 gaps=unary_union([p.buffer(w/2+.85) for p,w in walks if p.intersects(l)])
 for q in parts(l.difference(gaps)):
  lines.append(dict(style=style,source=source,width=widthM,height=heightM,inferred=inferred,points=[[round(x,3),round(-y,3)] for x,y in q.coords]))
# On the documented Cavaliere bastion terrace, only the outward-facing sides
# and east side toward the museum. Keep original double stairs/gate side clear.
v=list(c.exterior.coords)
for a,b in [(v[4],v[5]),(v[5],v[6]),(v[6],v[0])]:
 append(LineString([a,b]),'parapet','OSM way 473825741 + Uffizi bastion + Palazzo Spinelli enclosure photographs; height/profile approximate',.48,.96,True)
# A mapped historic wall west of the bastion and mapped southern garden perimeter.
for i in ('119943564','781628029','1382048846','1558637634'):
 t=ways[i][1];f=t['barrier']=='fence';append(line(i),'fence' if f else 'wall','OSM way '+i,.15 if f else .6,1.35 if f else 1.25)
out={'lines':lines,'sources':['https://www.uffizi.it/opere/palazzina-e-bastione-del-cavaliere','https://www.palazzospinelli.org/architetture/scheda.asp?ID=1850&offset=1500','https://www.consiglio.regione.toscana.it/upload/crt/eventi/Homes_Boboli%20Cat%20Rid.pdf#page=12','https://commons.wikimedia.org/wiki/File:Florence,_view_from_Giardino_di_Boboli.jpg'],'notes':'Mapped wall/fence positions; Cavaliere parapet inferred from public documented enclosing bastion/terrace and OSM boundary (not surveyed parapet). Heights and wall profiles approximate. Preserve mapped pedestrian intersections.'}
(R/'src/content/florence-garden-barriers.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
print('lines',len(lines),'length',sum(LineString(r['points']).length for r in lines))
for r in lines:print(r['style'],r['points'][0],r['points'][-1])
