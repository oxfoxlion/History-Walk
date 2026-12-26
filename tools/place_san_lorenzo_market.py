from shapely.geometry import Point, Polygon,LineString,box
from shapely.ops import unary_union
import json, math
from pathlib import Path
r=Path('.');city=json.load(open('src/content/florence.json',encoding='utf8'))
ls=json.load(open('src/content/florence-landscape.json',encoding='utf8'))['streets']
region=box(-315,600,-70,850)
bld=[]
for b in city['buildings']:
 for p in b['polygons']:
  poly=Polygon(p[0],p[1:]).buffer(0)
  if poly.intersects(region):bld.append(poly.intersection(region))
B=unary_union(bld)
lines=unary_union([LineString(v['points']).intersection(region) for v in ls if len(v['points'])>1 and LineString(v['points']).intersects(region)])
# major market edge door centers.
doors=[(-149.585,745.744),(-156.014,741.2155),(-160.9045,687.274),(-213.5305,700.8195),(-208.640,754.761)]
center=(-184.27225,721.0175)
# release the full central door approaches into the street, not just the wall threshold.
approaches=[]
for x,y in doors[1:]:
 dx=x-center[0];dy=y-center[1];n=math.hypot(dx,dy);approaches.append(LineString([(x,y),(x+dx/n*13,y+dy/n*13)]).buffer(2.6))
# representative continuous curb rows, following public mapped street axes.
segs=[("ariento",[(-246.389,737.164),(-190.255,657.671)]),
("panicale",[(-246.389,737.164),(-181.309,784.402)]),
("antonino",[(-190.255,657.671),(-112.875,709.735)]),
("piazza",[(-181.309,784.402),(-151.993,746.862)]),
("piazza2",[(-151.993,746.862),(-138.56,732.19)]),
("piazza3",[(-138.56,732.19),(-112.875,709.735)]),
("ariento-lower",[(-190.255,657.671),(-147.701,598.685)])]
placed=[]
def rect(x,y,w,d,tx,ty,nx,ny):
 return Polygon([(x+a*tx*w/2+b*nx*d/2,y+a*ty*w/2+b*ny*d/2) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]])
for name,(a,b) in segs:
 tx=b[0]-a[0];ty=b[1]-a[1];L=math.hypot(tx,ty);tx/=L;ty/=L;nx=-ty;ny=tx
 for side in [-1,1]:
  count=0
  for i in range(0,max(0,int((L-15)/4.5))+1):
   along=7.5+i*4.5
   if along>L-7.5:continue
   px=a[0]+along*tx;py=a[1]+along*ty;w=3.1+(i%3)*.20;d=2.1+(i%2)*.18
   for off in [3.5,4.0,4.5,3.1,5.0,5.5,6.0]:
    x=px+side*nx*off;y=py+side*ny*off
    p=rect(x,y,w,d,tx,ty,nx,ny)
    if B.distance(p)<.58 or lines.distance(p)<1.6 or any(p.distance(Point(dd))<6.2 for dd in doors) or any(p.intersects(q) for q in approaches):continue
    if any(p.distance(q[1])<.55 for q in placed):continue
    # front local +Z in game faces street (-side*normal), convert north to game z.
    yaw=math.atan2(-side*nx,side*ny)
    placed.append((dict(street=name,x=round(x,3),z=round(-y,3),yaw=round(yaw,6),width=round(w,2),depth=round(d,2)),p));count+=1;break
  print(name,side,count)
print('TOTAL',len(placed))
out={'note':'Illustrative placement using public EPSG:3003 street lines; not actual stall permits; four Mercato entrance approaches kept open.', 'sources':['https://affidamenti.comune.fi.it/node/15255','https://www.feelflorence.it/es/lugares-de-interes/mercatino-di-san-lorenzo','https://www.openstreetmap.org/copyright'],'marketDoorCenters':doors[1:],'positions':[v for v,p in placed]}
Path('src/content/san-lorenzo-market.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf8')
for name in sorted(set(v['street'] for v,p in placed)):print(name,sum(v['street']==name for v,p in placed))

