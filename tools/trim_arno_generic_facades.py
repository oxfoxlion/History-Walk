"""Remove replaced facade faces only (not roof, map, collision or adjacent tiles).
Match old wall faces to source polygon edge and outward normal, which avoids
removal of another building's touching opposite-normal facade."""
import bpy,bmesh,json,math,hashlib,shutil
from pathlib import Path
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1];C=ROOT/'src/content';OUT=ROOT/'assets/blender';WEB=ROOT/'public/models'
s=json.loads((C/'arno-facades.json').read_text(encoding='utf8'));d=json.loads((C/'florence.json').read_text(encoding='utf8'))
target=set(s['renderIds'])-{'csEdiId_419'} # separate Uffizi annex generator suppresses its facade
groups=defaultdict(list)
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
for rec in d['buildings']:
    if rec['id'] not in target:continue
    for poly in rec['polygons']:
        box=(min(x for x,y in poly[0]),min(y for x,y in poly[0]),max(x for x,y in poly[0]),max(y for x,y in poly[0]))
        key=math.floor((box[0]+box[2])/400),math.floor((box[1]+box[3])/400)
        segs=[]
        for j,r in enumerate(poly):
            r=list(r)
            if r[0]==r[-1]:r.pop()
            if (area(r)>0)!=(j==0):r.reverse()
            for a,b in zip(r,r[1:]+r[:1]):
                dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
                if L>.024:segs.append((a[0],a[1],dx/L,dy/L,L))
        groups[key].append((rec['id'],box,segs))
blend=OUT/'florence-city-exteriors.blend';backup=OUT/'florence-city-exteriors.pre-arno.blend'
if not backup.exists():shutil.copy2(blend,backup)
bpy.ops.wm.open_mainfile(filepath=str(blend))
manifest_path=C/'florence-tiles.json';manifest=json.loads(manifest_path.read_text(encoding='utf8'))
roofhash=hashlib.sha256((WEB/manifest['roof']['file']).read_bytes()).hexdigest()
def tris(obj):return sum(max(1,len(p.vertices)-2) for p in obj.data.polygons)
def export(obj,file):
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    p=WEB/file
    bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    return {'file':file,'bytes':p.stat().st_size,'triangles':tris(obj)}
report={}
for (ix,iy),items in groups.items():
    obj=bpy.data.objects.get(f'Facade tile {ix} {iy}');file=f'florence-tile-{ix}-{iy}.glb'
    if obj is None:raise RuntimeError(file+' missing')
    bm=bmesh.new();bm.from_mesh(obj.data);bm.normal_update();before=tris(obj);remove=[];counts=defaultdict(int)
    for f in bm.faces:
        c=f.calc_center_median();x,y=c.x,c.y;n=f.normal
        if abs(n.z)>.1:continue
        best=None
        for id,bb,segs in items:
            if not (bb[0]-.20<=x<=bb[2]+.20 and bb[1]-.20<=y<=bb[3]+.20):continue
            for a,b,tx,ty,L in segs:
                u=(x-a)*tx+(y-b)*ty;off=(x-a)*ty-(y-b)*tx
                # old facade quads from the generator: offsets .025 to .128.
                if -.03<=u<=L+.03 and -.006<=off<=.16 and n.x*ty-n.y*tx>.91:
                    score=abs(off)
                    if best is None or score<best[0]:best=(score,id)
        if best:remove.append(f);counts[best[1]]+=1
    if remove:
        bmesh.ops.delete(bm,geom=remove,context='FACES')
        orphan=[v for v in bm.verts if not v.link_faces]
        if orphan:bmesh.ops.delete(bm,geom=orphan,context='VERTS')
        bm.to_mesh(obj.data);obj.data.update()
    bm.free()
    report[file]={'beforeTriangles':before,'afterTriangles':tris(obj),'removedFaces':len(remove),'buildingFaces':dict(counts),'targetIds':[i[0] for i in items]}
    if remove:
        meta=next(x for x in manifest['tiles'] if x['file']==file);meta.update(export(obj,file))
    print(file,dict(counts))
reportpath=OUT/'arno-generic-trim.json'
prev=json.loads(reportpath.read_text(encoding='utf8')) if reportpath.exists() else {}
if prev:
    for k,v in report.items():
        if v['removedFaces']==0 and k in prev.get('tiles',{}):report[k]=prev['tiles'][k]
missing=target-set(x for r in report.values() for x in r['buildingFaces'])
if missing:raise RuntimeError('No facade faces matched '+str(missing))
manifest['facadeReplacementCount']=len(target)
manifest['meshoptPrecisionBits']=24
manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf8')
citym=OUT/'city-manifest.json'
if citym.exists():
    m=json.loads(citym.read_text(encoding='utf8'));m['tiles']=manifest['tiles'];m['facadeReplacementCount']=len(target);citym.write_text(json.dumps(m,indent=2,ensure_ascii=False),encoding='utf8')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
assert roofhash==hashlib.sha256((WEB/manifest['roof']['file']).read_bytes()).hexdigest()
reportpath.write_text(json.dumps({'facadeOnly':True,'targetIds':sorted(target),'uffiziAnnexSeparate':'csEdiId_419','roofSHA256Preserved':roofhash,'tiles':report},indent=2),encoding='utf8')
print('TRIM DONE',len(groups),sum(r['removedFaces'] for r in report.values()))
