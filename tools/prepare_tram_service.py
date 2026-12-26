"""Rebuild the service routes from municipal line labels, not greedy mixed-line joins.
The local CC BY 4.0 routeFeatures file is produced by export_tram_expansion.py.
Runtime committed JSON needs neither raw GIS nor this script to play.
"""
from pathlib import Path
import json, math, collections
ROOT=Path(__file__).resolve().parents[1]
life=json.loads((ROOT/'src/content/florence-city-life.json').read_text(encoding='utf8'))['tram']
source=json.loads((ROOT/'data/raw/florence/tram-expansion-route.json').read_text(encoding='utf8'))
features=[(tuple(a),tuple(b),f['properties']['linea']) for f in source['routeFeatures'] if f['properties'].get('linea') in ('1','2') for a,b in zip(f['points'],f['points'][1:])]
def distance_to_segment(p,a,b):
 dx,dy=b[0]-a[0],b[1]-a[1];length2=dx*dx+dy*dy
 t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/max(1e-9,length2)))
 return math.dist(p,(a[0]+t*dx,a[1]+t*dy))
graphs={k:collections.defaultdict(list) for k in ('1','2')}
for a,b in life['routeSegments']:
 a,b=tuple(a),tuple(b)
 lines={line for p,q,line in features if distance_to_segment(a,p,q)<.018 and distance_to_segment(b,p,q)<.018}
 assert lines, (a,b,'No attributed service line')
 for line in lines:
  graphs[line][a].append(b);graphs[line][b].append(a)
def path(line,start,end):
 graph=graphs[line];q=collections.deque([start]);prev={start:None}
 while q:
  a=q.popleft()
  if a==end:break
  for b in graph[a]:
   if b not in prev:prev[b]=a;q.append(b)
 assert end in prev,(line,start,end)
 reverse=[];a=end
 while a is not None:reverse.append(a);a=prev[a]
 return reverse[::-1]
def project(points,p):
 near=(1e9,0);s=0
 for a,b in zip(points,points[1:]):
  dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy)
  t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(l*l)))
  d=math.dist(p,(a[0]+dx*t,a[1]+dy*t))
  if d<near[0]:near=(d,s+t*l)
  s+=l
 return near
def make(id,line,start,end,stop_ids,initial,direction,lower,upper):
 points=path(line,start,end);length=sum(math.dist(a,b) for a,b in zip(points,points[1:]))
 stops=[]
 names={'ALAMANNI':'Alamanni – Santa Maria Novella','ROSSELLI':'Rosselli','UNITA':"Unità",'VALFONDA':'Valfonda – Santa Maria Novella','FORTEZZA':'Fortezza','SAN MARCO':'San Marco Università','LA MARMORA':'La Marmora – Orto Botanico'}
 for name in stop_ids:
  st=next(x for x in life['stops'] if name in x['properties']['nome_ferma'].upper())
  dd,s=project(points,(st['x'],st['y']));assert dd<.025,(id,name,dd)
  stops.append({'id':name,'label':names[name],'distance':round(s,3),'x':st['x'],'z':-st['y']})
 lo,hi=lower(stops,length),upper(stops,length)
 assert 16.15<=lo<hi<=length-16.15+.001
 for stop in stops:
  stop['platformDistance']=round(max(lo,min(hi,stop['distance'])),3)
  assert abs(stop['platformDistance']-stop['distance'])<5.2
 angles=[]
 for a,b,c in zip(points,points[1:],points[2:]):
  u=(b[0]-a[0],b[1]-a[1]);v=(c[0]-b[0],c[1]-b[1])
  cos=(u[0]*v[0]+u[1]*v[1])/(math.hypot(*u)*math.hypot(*v))
  angles.append(math.degrees(math.acos(max(-1,min(1,cos)))))
 assert max(angles)<35,(id,max(angles))
 return {'id':id,'line':line,'points':points,'length':round(length,3),'range':[round(lo,3),round(hi,3)],'stops':stops,'initialStop':initial,'initialDirection':direction,'maxTurnDegrees':round(max(angles),2)}
def at(stops,id):return next(s['distance'] for s in stops if s['id']==id)
routes=[
 make('alamanni','2',(-435.999,527.095),(-1036.704,1250.0),['UNITA','ALAMANNI','ROSSELLI'],'ALAMANNI',-1,lambda s,l:16.2,lambda s,l:min(l-16.2,at(s,'ROSSELLI')+28)),
 make('valfonda','1',(-524.887,580.968),(-272.929,1250.0),['VALFONDA','FORTEZZA'],'VALFONDA',1,lambda s,l:48.0,lambda s,l:min(l-16.2,at(s,'FORTEZZA')+28)),
 make('san-marco','2',(414.791,1250.0),(508.497,1250.0),['SAN MARCO','LA MARMORA'],'SAN MARCO',1,lambda s,l:max(16.2,at(s,'SAN MARCO')-102),lambda s,l:l-16.2),
]
def samples(route):
 lo,hi=route['range'];out=[];s=0
 for a,b in zip(route['points'],route['points'][1:]):
  l=math.dist(a,b);n=max(1,math.ceil(l))
  for i in range(n+1):
   t=i/n;d=s+l*t
   if lo-16.2<=d<=hi+16.2:out.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
  s+=l
 return out
separations={}
for i,a in enumerate(routes):
 for b in routes[i+1:]:
  closest=min(math.dist(p,q) for p in samples(a) for q in samples(b))
  assert closest>5,(a['id'],b['id'],closest)
  separations[a['id']+' / '+b['id']]=round(closest,2)
# Check the active train centerline envelope against the mapped city footprint
# polygons using the same map coordinates. This is an audit, not a collider.
buildings=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))['buildings']
def inside(p,r):
 x,y=p;ok=False
 for a,b in zip(r,r[1:]+r[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:ok=not ok
 return ok
footprints=[]
for b in buildings:
 for rings in b['polygons']:
  xs=[p[0] for p in rings[0]];ys=[p[1] for p in rings[0]]
  if max(xs)<-1100 or min(xs)>550 or max(ys)<500 or min(ys)>1250:continue
  footprints.append((min(xs),min(ys),max(xs),max(ys),b['id'],rings))
clearance={}
for route in routes:
 pts=samples(route);hits=[]
 for p in pts:
  for x,y,X,Y,id,rings in footprints:
   if x<=p[0]<=X and y<=p[1]<=Y and inside(p,rings[0]) and not any(inside(p,h) for h in rings[1:]):hits.append(id)
 assert not hits,(route['id'],set(hits))
 clearance[route['id']]={'centerlineSamples':len(pts),'insideMappedFootprints':len(hits)}
out={'license':'CC BY 4.0','attribution':'Comune di Firenze — tram alignment and stops','sources':source['sources'][:2],'note':'Original mapped line-specific segments inside current map. Three clipped and non-overlapping demonstration services, intentionally stop dwell, endpoint reversals and local speed; not real vehicle dispatch, route schedule, or real service status. The western T2 serves the shared Alamanni section; T1 stays north of the common junction by an explicit buffer. The separate north/east T2 fragment serves San Marco and La Marmora.','routes':routes,'minimumSampledActiveTrainEnvelopeDistanceM':separations,'mappedFootprintCenterlineAudit':clearance}
(ROOT/'src/content/tram-operations.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'routes':[(r['id'],r['range'],r['maxTurnDegrees']) for r in routes],'minimumSeparatedEnvelopeM':separations},indent=2))
