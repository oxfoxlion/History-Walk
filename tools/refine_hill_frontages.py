"""Refine public street-facing edge provenance and market paving for hill models.
Use exact OSM centerlines and frontage orientation. Does not change building footprints."""
from pathlib import Path
import json,math,xml.etree.ElementTree as ET
from shapely.geometry import Point,Polygon,LineString
from shapely.strtree import STRtree
from pyproj import Transformer
R=Path(__file__).resolve().parents[1];C=R/'src/content';p=C/'florence-hill-buildings-refinement.json';d=json.loads(p.read_text(encoding='utf8'));h=json.loads((C/'florence-hill-district.json').read_text(encoding='utf8'));city=json.loads((C/'florence.json').read_text(encoding='utf8'))
priority=["Via Tripoli","Piazza Lorenzo Ghiberti","Via dell'Agnolo","Via Andrea del Verrocchio","Borgo Allegri","Via San Niccolò","Via di San Niccolò","Piazza Giuseppe Poggi","Viale Giuseppe Poggi","Viale Michelangiolo","Piazza Pietro Annigoni","Via delle Casine","Via dei Malcontenti","Piazza Piave","Via della Mattonaia","Via Santa Verdiana","Piazza dei Ciompi","Via Ghibellina","Lungarno Serristori","Via Pietrapiana","Via dei Macci","Via Mino"]
roads=[p for p in h['streets'] if p['name'] and len(p['points'])>1]
lines=[LineString(p['points']) for p in roads];tree=STRtree(lines)
refs=json.loads((R/'docs/hill-district-individual-references.json').read_text(encoding='utf8'))
count=0;edges=0
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))
for b in h['buildings']:
 if b['existing']:continue
 a=b['polygons'][0][0][0];key=b['id']+'@'+str(round(a[0]*1000))+','+str(round(a[1]*1000));q=d['records'][key];out=[]
 for pi,rings in enumerate(b['polygons']):
  r=rings[0];sg=1 if area(r)>0 else -1
  for ei,(a,b) in enumerate(zip(r,r[1:]+r[:1])):
   dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
   if L<3.6:continue
   m=Point((a[0]+b[0])/2,(a[1]+b[1])/2);nx,ny=dy/L*sg,-dx/L*sg
   options=[]
   for i in tree.query(m.buffer(18)):
    line=lines[i];z=line.interpolate(line.project(m));delta=(z.x-m.x,z.y-m.y);dist=m.distance(z)
    if dist>18 or dist<.1:continue
    # Face must point toward the actual public street, not back courtyard.
    if (delta[0]*nx+delta[1]*ny)/dist<.55:continue
    options.append((dist,i,z))
   if options:
    dist,i,z=min(options,key=lambda a:a[0]);name=roads[i]['name']
    if name in priority:out.append({'polygon':pi,'edge':ei,'street':name,'distance':round(dist,2),'length':round(L,2),'roadPoint':[round(z.x,3),round(z.y,3)],'source':'Mapped outward-facing public street alignment; architectural typology unless individually documented'})
 q['frontages']=out
 if q.get('facadeReference',{}).get('status') in ('district photo typology','representative mapped building typology'):q['facadeReference']['status']='district photo typology' if out else 'representative mapped building typology'
 if q['id'] in refs:q.update(refs[q['id']])
 else:q['facadeReference']={'status':'district photo typology' if out else 'representative mapped building typology','note':'Material and architectural accents vary per footprint; no exact facade survey or named shop claimed.'}
 if out:count+=1;edges+=len(out)
d['stats']['priorityBuildings']=count;d['stats']['priorityFrontageEdges']=edges
d['stats']['photoIdentifiedFacades']=sum(q['facadeReference']['status']=='photo-identified' for q in d['records'].values())
d['stats']['individualDocumentedFacades']=sum(q['id'] in refs for q in d['records'].values());d['stats']['displayHeightOverrides']=sum('displayHeight' in q for q in d['records'].values())
# 25025766 is signed market precinct, 788615414 is its covered hall; fill only precinct
# under the existing road strips with representative historic stone.
r=ET.parse(R/'data/raw/florence/osm-hills/hill_5.osm').getroot();N={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in r.findall('node')};W={w.get('id'):w for w in r.findall('way')};T=Transformer.from_crs(4326,3003,always_xy=True);ox,oy=city['origin']
def poly(i):return Polygon([(a-ox,b-oy) for a,b in [T.transform(*N[n.get('ref')]) for n in W[i].findall('nd')]]).buffer(0)
market=poly('25025766');hall=poly('788615414');assert hall.intersection(market).area/hall.area>.999
d['marketPaving']={'rings':[[[round(x,3),round(y,3)] for x,y in market.exterior.coords[:-1]]],'source':'https://www.openstreetmap.org/way/25025766','municipalSource':'https://www.comune.firenze.it/novita/area-stampa/comunicati-stampa/inaugurato-il-mercato-di-santambrogio-dopo-i-lavori-di','notes':'Representative stone paving under existing classified street ribbons; no encroachment on buildings/collision or vendor positions.'}
p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('verified public facing priority buildings/edges',count,edges,'market area',round(market.area),flush=True)

