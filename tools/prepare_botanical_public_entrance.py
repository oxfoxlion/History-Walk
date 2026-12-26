"""Prepare only verified publicly mapped botanical entrance passage collision.
Official UniFI visitor plan and OSM indoor=yes footway 1393272374.
No protected/private building path is opened."""
from pathlib import Path
import json,sys,math
from shapely.geometry import Polygon,LineString,Point
R=Path(__file__).resolve().parents[1]
city=json.loads((R/'src/content/florence.json').read_text(encoding='utf8'))
b=next(x for x in city['buildings'] if x['id']=='osmW155516379')
front=(494.9628783476,1051.8435881734);mid=(489.56,1045.44);rear=(486.912,1042.298)
L=math.dist(front,rear);dx=(rear[0]-front[0])/L;dy=(rear[1]-front[1])/L
outside=(front[0]-dx*5.0,front[1]-dy*5.0);end=(rear[0]+dx*1.7,rear[1]+dy*1.7)
line=LineString([(front[0]-dx*1.5,front[1]-dy*1.5),mid,end]);cut=line.buffer(1.55,cap_style=2,join_style=2)
def parts(g):
 if g.geom_type=='Polygon':return [g] if not g.is_empty else []
 return [q for p in getattr(g,'geoms',[]) for q in parts(p)]
def rings(g):return [[[round(x,5),round(y,5)] for x,y in rr.coords[:-1]] for rr in [g.exterior,*g.interiors]]
original=[Polygon(p[0],p[1:]).buffer(0) for p in b['polygons']]
kept=[p for g in original for p in parts(g.difference(cut)) if p.area>.01]
removed=sum(g.area for g in original)-sum(g.area for g in kept)
# Garden-side pedestrian route follows mapped ramps/steps connector geometry;
# no need to cut greenhouse or other records.
routeNorth=[outside,front,mid,rear,(485.81,1041.02),(489.95,1037.86),(489.69,1034.44),(485.16,1036.27),(483.04,1032.96),(475.56,1020.29),(465.39,1003.04),(459.04,992.29)]
out={'buildingId':b['id'],'front':[front[0],-front[1]],'rear':[rear[0],-rear[1]],'visit':[outside[0],-outside[1]],'yaw':math.atan2(-dx,dy),'route':[[round(x,5),round(-n,5)] for x,n in routeNorth],'corridorWidthM':3.1,'passageLengthM':L,'collisionPolygons':[rings(p) for p in kept],'removedCollisionAreaM2':round(removed,4),'source':'https://www.openstreetmap.org/way/1393272374','sources':['https://www.sma.unifi.it/vp-244-orto-botanico.html','https://www.sma.unifi.it/upload/sub/immagini_interne/mappe/mappa_orto_botanico_firenze_italiano_breve.pdf','https://www.openstreetmap.org/node/2361797193','https://www.openstreetmap.org/node/11211858863','https://www.openstreetmap.org/way/1393272374'],'notes':'Public entrance indoor path across existing long greenhouse/museum block. Width/arch/trim are representative not survey; only the verified route is carved, all other building footprint/collision remains.'}
for x,z in out['route']:
 if any(p.buffer(.65).covers(Point(x,-z)) for p in kept):print('ROUTE_NEAR_OWN_WALL',x,z)
for x,z in out['route']:
 blockers=[b['id'] for b in city['buildings'] if b['id']!=out['buildingId'] and any(Polygon(p[0],p[1:]).buffer(.65).covers(Point(x,-z)) for p in b['polygons'])]
 if blockers:print('ROUTE_OTHER_BLOCKERS',x,z,blockers)
out['walkSurface']=rings(LineString(routeNorth[1:]).buffer(1.15,cap_style=2,join_style=2))
dest=Path(sys.argv[1]) if len(sys.argv)>1 else R/'src/content/florence-botanical-entrance.json';dest.write_text(json.dumps(out,indent=2),encoding='utf8');print('BOTANIC ENTRY',out['visit'],out['yaw'],out['passageLengthM'],'cut',removed,'kept',len(kept))
