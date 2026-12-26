"""Targeted removal of legacy Uffizi and three validated corridor-only generic
mesh regions, keeping all other city mesh attributes & compressed files intact.
Original scene kept as a reversible backup. Re-run is harmless."""
from pathlib import Path
import json,math,shutil,bpy,bmesh
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/blender';WEB=ROOT/'public/models';CONTENT=ROOT/'src/content'
PRE=ROOT/'data/raw/florence/uffizi-precorrection-records.json'
ids=['osmW477279033','osmR21745400','osmW1394832039','osmW1394832041','osmW480015428']
old=json.loads(PRE.read_text(encoding='utf8'))
city=json.loads((CONTENT/'florence.json').read_text(encoding='utf8'))
records=[b for b in old if b['id']==ids[0]]+[b for b in city['buildings'] if b['id'] in ids[1:]]
assert len(records)==len(ids), [b['id'] for b in records]
from collections import defaultdict
groups=defaultdict(list)
def sqdist(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/max(1e-9,dx*dx+dy*dy)))
    return (p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2
def inring(p,r):
    x,y=p;yes=False
    for a,b in zip(r,r[1:]+r[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:yes=not yes
    return yes
def inside(p,rings):return inring(p,rings[0]) and not any(inring(p,r) for r in rings[1:])
for rec in records:
    for rings in rec['polygons']:
        x=[v[0] for v in rings[0]];y=[v[1] for v in rings[0]]
        bb=[min(x),min(y),max(x),max(y)]
        key=(math.floor((bb[0]+bb[2])/400),math.floor((bb[1]+bb[3])/400))
        segs=[(a,b) for r in rings for a,b in zip(r,r[1:]+r[:1])]
        groups[key].append((rec['id'],rings,bb,segs))
allpolys=[p for v in groups.values() for p in v]
blend=OUT/'florence-city-exteriors.blend';backup=OUT/'florence-city-exteriors.pre-uffizi-vasari.blend'
if not backup.exists():shutil.copy2(blend,backup)
bpy.ops.wm.open_mainfile(filepath=str(blend))
manifest_path=CONTENT/'florence-tiles.json';manifest=json.loads(manifest_path.read_text(encoding='utf8'))
def trim(obj,items,margin):
    bm=bmesh.new();bm.from_mesh(obj.data)
    removed=[]
    for f in bm.faces:
        c=f.calc_center_median();p=(c.x,c.y)
        for id,rings,bb,segs in items:
            if not (bb[0]-margin<=p[0]<=bb[2]+margin and bb[1]-margin<=p[1]<=bb[3]+margin):continue
            if inside(p,rings) or (margin>0 and min(sqdist(p,a,b) for a,b in segs)<=margin*margin):
                removed.append(f);break
    count=len(removed)
    if removed:
        bmesh.ops.delete(bm,geom=removed,context='FACES')
        orphan=[v for v in bm.verts if not v.link_faces]
        if orphan:bmesh.ops.delete(bm,geom=orphan,context='VERTS')
        bm.to_mesh(obj.data);obj.data.update()
    bm.free()
    return count
def tri(obj):return sum(max(1,len(p.vertices)-2) for p in obj.data.polygons)
def export(obj,file):
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    path=WEB/file
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    return {'file':file,'bytes':path.stat().st_size,'triangles':tri(obj)}
report={}
roof=bpy.data.objects['All city roofs'];before=tri(roof);n=trim(roof,allpolys,.005)
report['roof']={'removedFaces':n,'beforeTriangles':before,'afterTriangles':tri(roof)}
if n:manifest['roof']=export(roof,manifest['roof']['file'])
for (x,y),items in groups.items():
    name=f'Facade tile {x} {y}';file=f'florence-tile-{x}-{y}.glb'
    obj=bpy.data.objects[name];before=tri(obj);n=trim(obj,items,.26);report[file]={'beforeTriangles':before,'removedFaces':n,'afterTriangles':tri(obj),'ids':[i[0] for i in items]}
    if n:
        d=export(obj,file);m=next(q for q in manifest['tiles'] if q['file']==file);m.update(d)
reportfile=OUT/'uffizi-vasari-generic-trim.json'
previous=json.loads(reportfile.read_text(encoding='utf8')) if reportfile.exists() else {}
manifest['buildingCount']=manifest.get('buildingCount',5569)-len(set(ids)-set(previous.get('replaceIds',[])))
manifest['meshoptPrecisionBits']=24
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
citymanifest=OUT/'city-manifest.json'
if citymanifest.exists():
    d=json.loads(citymanifest.read_text(encoding='utf8'));d['roof']=manifest['roof'];d['tiles']=manifest['tiles'];d['building_count']=manifest['buildingCount'];d['roof_triangles']=manifest['roof']['triangles']
    citymanifest.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf8')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
if previous:
    old=previous['objects']
    for name,data in report.items():
        if name in old and data['removedFaces']==0:report[name]=old[name]
        elif name in old and name=='roof':
            report[name]['beforeTriangles']=old[name]['beforeTriangles'];report[name]['removedFaces']+=old[name]['removedFaces']
reportfile.write_text(json.dumps({'replaceIds':ids,'objects':report,'method':'Targeted source geometry trim using original mapped polygons; preserved untouched tiles'},indent=2),encoding='utf8')
print('CITY TRIM',json.dumps(report))

