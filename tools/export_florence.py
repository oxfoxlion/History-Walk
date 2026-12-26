"""Export the QGIS-selected GPKG into a small local-metre JSON asset.
Standard library only; never edits the original file.
"""
from pathlib import Path
import sqlite3, struct, json, math, statistics
base=Path(__file__).resolve().parents[1]
src=base/"data"/"florence-pilot-buildings.gpkg"
out=base/"src"/"content"/"florence.json"
db=sqlite3.connect(src.as_uri()+"?mode=ro",uri=True)
table, col, kind, srid, z, m = db.execute("SELECT table_name, column_name, geometry_type_name, srs_id, z, m FROM gpkg_geometry_columns").fetchone()
assert (table,col,srid)==("csedi_s","geom",3003)
rows=db.execute('SELECT fid,csediid,csedi_sup,geom FROM csedi_s ORDER BY fid').fetchall()
assert len(rows)==178
xmin,ymin,xmax,ymax=db.execute("SELECT min_x,min_y,max_x,max_y FROM gpkg_contents WHERE table_name=?", (table,)).fetchone()
ox,oy=(xmin+xmax)/2,(ymin+ymax)/2

def gpkg_polygons(blob):
    assert blob[:2]==b"GP"
    flags=blob[3]; envelope=(flags>>1)&7
    offset=8+{0:0,1:32,2:48,3:48,4:64}[envelope]
    def parse(i):
        order="<" if blob[i]==1 else ">"
        typ=struct.unpack_from(order+"I",blob,i+1)[0]; i+=5
        if typ>=3000 and typ<4000: dim=4; typ-=3000
        elif typ>=1000: dim=3; typ%=1000
        else: dim=2
        def ui():
            nonlocal i
            x=struct.unpack_from(order+"I",blob,i)[0]; i+=4; return x
        if typ==3:
            rings=[]
            for _ in range(ui()):
                points=[]
                for _ in range(ui()):
                    point=struct.unpack_from(order+"d"*dim,blob,i); i+=8*dim
                    x,y=round(point[0]-ox,3),round(point[1]-oy,3)
                    if not points or points[-1]!=[x,y]:points.append([x,y])
                if len(points)>1 and points[0]==points[-1]:points.pop()
                if len(points)>=3:rings.append(points)
            return ([rings] if rings else []),i
        if typ==6:
            result=[]
            for _ in range(ui()):
                p,i=parse(i); result.extend(p)
            return result,i
        raise ValueError(f"Unsupported WKB type {typ}")
    polygons,end=parse(offset)
    return polygons

buildings=[]
for fid,sid,area,blob in rows:
    polys=gpkg_polygons(blob)
    if not polys: raise ValueError(f"Empty geometry: {fid}")
    # Placeholder only: original dataset has no verified building-height field.
    height=round(9+(fid*37%7)*0.9,1)
    buildings.append(dict(id=sid or str(fid),height=height,heightStatus="estimated",polygons=polys))
allrings=[ring for b in buildings for polygon in b["polygons"] for ring in polygon]
def contains(x,y,ring):
    inside=False
    for i,(a,b) in enumerate(ring):
        c,d=ring[(i+1)%len(ring)]
        if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a: inside=not inside
    return inside
def clearance(x,y):
    best=1e30
    for building in buildings:
        for polygon in building["polygons"]:
            if contains(x,y,polygon[0]) and not any(contains(x,y,hole) for hole in polygon[1:]):return 0
            for ring in polygon:
                for i,(a,b) in enumerate(ring):
                    c,d=ring[(i+1)%len(ring)]; dx,dy=c-a,d-b
                    t=max(0,min(1,((x-a)*dx+(y-b)*dy)/max(dx*dx+dy*dy,1e-9)))
                    best=min(best,(x-a-t*dx)**2+(y-b-t*dy)**2)
    return math.sqrt(best)
# Test near a central mapped street rather than assuming the bounding-box centre is clear.
candidates=sorted(((x,y) for x in range(-200,201,10) for y in range(-200,201,10)),key=lambda p:p[0]**2+p[1]**2)
spawn=None
for x,y in candidates:
    distance=clearance(x,y)
    if 2.0<=distance<=15:
        spawn=[x,-y];break
if spawn is None:
    raise RuntimeError("Could not find a clear starting position")
data={"name":"Firenze pilot","source":"Comune di Firenze, Antropico - Cassone Edilizio; CC BY 4.0","sourceUrl":"https://opendata.comune.fi.it/page_dataset_show?id=6a0a42f0-3b1f-4498-8de1-a57b592cee59","sourceCrs":"EPSG:3003","origin":[ox,oy],"bounds":[xmin-ox,ymin-oy,xmax-ox,ymax-oy],"spawn":spawn,"heightStatus":"Estimated placeholders; no verified height attribute in this layer","buildingCount":len(buildings),"buildings":buildings}
out.parent.mkdir(exist_ok=True,parents=True)
out.write_text(json.dumps(data,separators=(",",":"),ensure_ascii=False),encoding="utf-8")
print(f"Exported {len(buildings)} features; {sum(len(b['polygons']) for b in buildings)} polygons; {sum(len(r) for r in allrings)} points; {out.stat().st_size:,} bytes; spawn={spawn}")
