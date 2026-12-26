"""Prepare genuine public economic and tram data, selecting only game-area records.
All coordinates are EPSG:3003, local X east / Y north, same origin as Florence.
Historic names and dates are municipal registry data; other locations only have
categories. Facade placement is an approximate nearest exterior wall, not a survey.
"""
from pathlib import Path
from math import hypot, floor
from collections import defaultdict
import json, struct, zipfile

ROOT=Path(__file__).resolve().parents[1]
CITY=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))
OX,OY=CITY['origin']; xmin,ymin,xmax,ymax=CITY['bounds']
RAW=ROOT/'data/raw/florence'
SOURCES={
'esercizi_storici': 'https://opendata.comune.fi.it/page_dataset_show?id=838a7711-92cc-441d-b0ad-a1bc75475d4c',
'pubblici_esercizi_od':'https://opendata.comune.fi.it/page_dataset_show?id=5c136300-59a8-4637-a29b-2d53bcf09e4a',
'commercio_sede_fissa_od':'https://opendata.comune.fi.it/page_dataset_show?id=dc6f1750-7dcb-4662-93bb-dbe5910610f2',
'tram_tracciato':'https://opendata.comune.fi.it/page_dataset_show?id=23160550-904f-4765-8fc9-89c88dc60226',
'tram_fermate':'https://opendata.comune.fi.it/page_dataset_show?id=607b8031-252b-4442-950a-7b4452d9db8f',
}
def local(x,y):return (float(x)-OX,float(y)-OY)
def in_bounds(x,y):return xmin<=x<=xmax and ymin<=y<=ymax
def ring(r):
    p=[tuple(x) for x in r]
    return p[:-1] if p[0]==p[-1] else p
def area(p):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))/2
def in_ring(x,y,r):
    c=False
    for a,b in zip(r,r[1:]+r[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
def bbox(r):return min(p[0] for p in r),min(p[1] for p in r),max(p[0] for p in r),max(p[1] for p in r)
POLY=[]
for b in CITY['buildings']:
    for poly in b['polygons']:
        r=[ring(x) for x in poly]
        if len(r[0])<3:continue
        if area(r[0])<0:r[0].reverse()
        POLY.append((r,bbox(r[0])))
grid=defaultdict(list)
for r,bb in POLY:
    for a in range(floor(bb[0]/32),floor(bb[2]/32)+1):
        for b in range(floor(bb[1]/32),floor(bb[3]/32)+1):grid[a,b].append((r,bb))
def occupied(x,y):
    return any(bb[0]<=x<=bb[2] and bb[1]<=y<=bb[3] and in_ring(x,y,r[0]) and not any(in_ring(x,y,h) for h in r[1:]) for r,bb in grid.get((floor(x/32),floor(y/32)),[]))
EDGES=[]
for r,bb in POLY:
    if not (bb[0]<xmax and bb[2]>xmin and bb[1]<ymax and bb[3]>ymin):continue
    for a,b in zip(r[0],r[0][1:]+r[0][:1]):
        dx,dy=b[0]-a[0],b[1]-a[1];L=hypot(dx,dy)
        if L<2.2:continue
        tx,ty=dx/L,dy/L;nx,ny=ty,-tx
        if occupied(a[0]+dx*.5+nx*.5,a[1]+dy*.5+ny*.5):continue
        EDGES.append((a,L,tx,ty,nx,ny))

records=[];counts={}
for dataset in ('esercizi_storici','pubblici_esercizi_od','commercio_sede_fissa_od'):
    j=json.loads((RAW/'shops'/f'{dataset}.json').read_text(encoding='utf-8-sig'))
    assert '3003' in j['crs']['properties']['name']
    count=0
    for f in j['features']:
        if not f.get('geometry') or f['geometry']['type']!='Point':continue
        x,y=local(*f['geometry']['coordinates'][:2])
        if not in_bounds(x,y):continue
        p=f['properties'];historical=dataset=='esercizi_storici'
        if historical:
            label=str(p.get('denominazione') or '').strip()
            category=str(p.get('categoria') or '')
            if not label:continue
        elif dataset=='pubblici_esercizi_od':
            category=str(p.get('tipologiaattivita') or '')
            if 'SOMMINISTRAZIONE DI ALIMENTI E BEVANDE' not in category:continue
            label='CIBO E BEVANDE'
        else:
            category=str(p.get('macro_attivita') or '')
            if 'ESERCIZIO DI VICINATO' not in str(p.get('tipologiaattivita') or ''):continue
            label={'ALIMENTARE':'ALIMENTARI','MISTO':'BOTTEGA','NON ALIMENTARE':'NEGOZIO'}.get(category,'NEGOZIO')
        record={'id':str(p.get('id') or f.get('id') or len(records)),'source':dataset,'historical':historical,'label':label,'category':category,'x':round(x,3),'y':round(y,3)}
        if historical:
            record['address']=str(p.get('indirizzo') or '')
            record['since']=str(p.get('inizio_attivita') or '')
        records.append(record);count+=1
    counts[dataset]=count
centers=[(0,0),(40,342),(-426,-520),(-568,630),(-683,650),(-167,-240),(50,-160)]
near=[r for r in records if any(hypot(r['x']-x,r['y']-y)<105 for x,y in centers)]
edgegrid=defaultdict(list)
for e in EDGES:
    a,L,tx,ty,nx,ny=e;end=(a[0]+L*tx,a[1]+L*ty)
    for gx in range(floor((min(a[0],end[0])-12)/32),floor((max(a[0],end[0])+12)/32)+1):
        for gy in range(floor((min(a[1],end[1])-12)/32),floor((max(a[1],end[1])+12)/32)+1):edgegrid[gx,gy].append(e)
near.sort(key=lambda r:(not r['historical'],0 if r['source']=='pubblici_esercizi_od' else 1,hypot(r['x'],r['y']),r['id']))
placed=[]
for r in near:
    if len(placed)>=150:break
    x,y=r['x'],r['y']
    # Suppress duplicate permit records for the same premises.
    if any(hypot(x-o['x'],y-o['y'])<1.0 for o in placed):continue
    choices=[]
    for a,L,tx,ty,nx,ny in edgegrid.get((floor(x/32),floor(y/32)),[]):
        w=min(3.5,L-.35)
        if w<1.75:continue
        t=max(w/2+.12,min(L-w/2-.12,(x-a[0])*tx+(y-a[1])*ty))
        cx,cy=a[0]+tx*t,a[1]+ty*t
        d=hypot(x-cx,y-cy)
        if d>10.0:continue
        if occupied(cx+nx*.7,cy+ny*.7):continue
        if any(hypot(cx-o['wall'][0],cy-o['wall'][1])<(w+o['width'])/2+.15 for o in placed):continue
        choices.append((d,cx,cy,tx,ty,nx,ny,w))
    if not choices:continue
    d,cx,cy,tx,ty,nx,ny,w=min(choices)
    placed.append({**r,'wall':[round(cx,3),round(cy,3)],'tangent':[tx,ty],'normal':[nx,ny],'width':round(w,3),'placementOffsetM':round(d,2)})

# ESRI Shapefile geometry (tiny source ZIPs); no Python GIS dependency required.
def read_shp(name):
    with zipfile.ZipFile(RAW/'tram'/f'{name}.zip') as z:
        prj=z.read(next(n for n in z.namelist() if n.lower().endswith('.prj'))).decode(errors='replace')
        if 'Monte Mario / Italy zone 1' not in prj:raise ValueError('Unexpected tram CRS')
        data=z.read(next(n for n in z.namelist() if n.lower().endswith('.shp')))
        dbf=z.read(next(n for n in z.namelist() if n.lower().endswith('.dbf')))
    fields=[];p=32
    nrows=struct.unpack_from('<I',dbf,4)[0];header,recordlen=struct.unpack_from('<HH',dbf,8)
    while dbf[p]!=13:
        fields.append((dbf[p:p+11].split(b'\0')[0].decode(errors='replace'),dbf[p+16]));p+=32
    attrs=[]
    for i in range(nrows):
        row=dbf[header+i*recordlen:header+(i+1)*recordlen];q=1;props={}
        for field,w in fields:
            props[field]=row[q:q+w].decode('utf8',errors='replace').strip();q+=w
        attrs.append(props)
    p=100;features=[]
    while p+8<=len(data):
        _,size=struct.unpack_from('>2i',data,p);body=data[p+8:p+8+2*size];p+=8+2*size
        typ=struct.unpack_from('<i',body)[0];parts=[]
        if typ in (1,11,21):parts=[[local(*struct.unpack_from('<2d',body,4))]]
        elif typ in (3,13,23):
            np,nv=struct.unpack_from('<2i',body,36)
            starts=list(struct.unpack_from('<'+'i'*np,body,44))+[nv]
            pts=[local(*struct.unpack_from('<2d',body,44+4*np+i*16)) for i in range(nv)]
            parts=[pts[starts[i]:starts[i+1]] for i in range(np)]
        props=attrs[len(features)] if len(features)<len(attrs) else {}
        features.append((parts,props))
    return features
def clip(a,b):
    # Liang-Barsky clipping against the existing map bounds.
    x,y=a;dx=b[0]-x;dy=b[1]-y;t0=0.;t1=1.
    for p,q in ((-dx,x-xmin),(dx,xmax-x),(-dy,y-ymin),(dy,ymax-y)):
        if abs(p)<1e-10:
            if q<0:return None
        else:
            t=q/p
            if p<0:t0=max(t0,t)
            else:t1=min(t1,t)
            if t0>t1:return None
    return [[round(x+dx*t0,3),round(y+dy*t0,3)],[round(x+dx*t1,3),round(y+dy*t1,3)]]
tracks=[];full_count=0
for parts,props in read_shp('tram_tracciato'):
    if 'fuori linea' in str(props).lower():continue
    for line in parts:
        full_count+=1
        for a,b in zip(line,line[1:]):
            c=clip(a,b)
            if c and c[0]!=c[1]:tracks.append(c)
tracks=list({tuple(sorted((tuple(a),tuple(b)))):(a,b) for a,b in tracks}.values())
stops=[]
for parts,props in read_shp('tram_fermate'):
    for pts in parts:
        for x,y in pts:
            if in_bounds(x,y) and not any(hypot(s['x']-x,s['y']-y)<1 for s in stops):
                stops.append({'x':round(x,3),'y':round(y,3),'properties':props})
output={'license':'CC BY 4.0','attribution':'Comune di Firenze','sources':SOURCES,'shops':{'registryCountsInMap':counts,'historicalInMap':[r for r in records if r['historical']],'modeled':placed},'tram':{'routeSegments':tracks,'stops':stops,'fullLineParts':full_count,'coverage':'Actual municipal tram routes clipped to extended old-city and station district; off-line tracks omitted.'}}
out=ROOT/'src/content/florence-city-life.json';out.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(json.dumps({'registry_counts':counts,'modeled':len(placed),'historical_modeled':[(r['label'],r['placementOffsetM']) for r in placed if r['historical']],'tram_segments':len(tracks),'tram_stops':stops},ensure_ascii=True))
