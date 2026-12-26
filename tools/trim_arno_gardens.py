"""Remove only the two orthophoto-confirmed false garden polygons from
old city roof and wall geometry. Their neighboring mapped buildings remain."""
import bpy,bmesh,json,math,shutil,hashlib
from pathlib import Path
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1];C=ROOT/'src/content';OUT=ROOT/'assets/blender';WEB=ROOT/'public/models'
D=json.loads((C/'arno-gardens.json').read_text(encoding='utf8'))
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def inside(x,y,r):
    ans=False
    for a,b in zip(r,r[1:]+r[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:ans=not ans
    return ans
items=[];groups=defaultdict(list)
for p in D['gardens']:
    rings=p['rings'];r=rings[0];bb=(min(x for x,y in r),min(y for x,y in r),max(x for x,y in r),max(y for x,y in r));segs=[]
    for j,r in enumerate(rings):
        r=list(r);r=r[:-1] if r[0]==r[-1] else r
        if (area(r)>0)!=(j==0):r.reverse()
        for a,b in zip(r,r[1:]+r[:1]):
            dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
            if L>.024:segs.append((a[0],a[1],dx/L,dy/L,L))
    item=(p['id'],bb,rings,segs);items.append(item);groups[math.floor((bb[0]+bb[2])/400),math.floor((bb[1]+bb[3])/400)].append(item)
blend=OUT/'florence-city-exteriors.blend';backup=OUT/'florence-city-exteriors.pre-arno-gardens.blend'
if not backup.exists():shutil.copy2(blend,backup)
bpy.ops.wm.open_mainfile(filepath=str(blend))
path=C/'florence-tiles.json';manifest=json.loads(path.read_text(encoding='utf8'))
def tris(o):return sum(max(1,len(f.vertices)-2) for f in o.data.polygons)
def trim(o,items,roof=False):
    b=bmesh.new();b.from_mesh(o.data);b.normal_update();remove=[];counts=defaultdict(int);before=tris(o)
    for f in b.faces:
        c=f.calc_center_median();x,y=c.x,c.y;n=f.normal
        for id,bb,rings,segs in items:
            if not bb[0]-.17<x<bb[2]+.17 or not bb[1]-.17<y<bb[3]+.17:continue
            if roof:match=inside(x,y,rings[0]) and not any(inside(x,y,r) for r in rings[1:])
            else:match=any(-.03<=(x-a)*tx+(y-b)*ty<=L+.03 and -.006<=(x-a)*ty-(y-b)*tx<=.16 and n.x*ty-n.y*tx>.91 for a,b,tx,ty,L in segs)
            if match:remove.append(f);counts[id]+=1;break
    if remove:
        bmesh.ops.delete(b,geom=remove,context='FACES');orphan=[v for v in b.verts if not v.link_faces]
        if orphan:bmesh.ops.delete(b,geom=orphan,context='VERTS')
        b.to_mesh(o.data);o.data.update()
    b.free();return {'removedFaces':len(remove),'beforeTriangles':before,'afterTriangles':tris(o),'counts':dict(counts)}
def export(o,file):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;p=WEB/file
    bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    return {'file':file,'bytes':p.stat().st_size,'triangles':tris(o)}
report={}
roof=bpy.data.objects['All city roofs'];report['roof']=trim(roof,items,True)
if report['roof']['removedFaces']:manifest['roof']=export(roof,manifest['roof']['file'])
for (ix,iy),ps in groups.items():
    file=f'florence-tile-{ix}-{iy}.glb';o=bpy.data.objects[f'Facade tile {ix} {iy}'];report[file]=trim(o,ps)
    if report[file]['removedFaces']:next(x for x in manifest['tiles'] if x['file']==file).update(export(o,file))
print('ARNO GARDEN TRIM',report)
manifest['removedFalseGardenPolygons']=2
path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf8')
citym=OUT/'city-manifest.json';m=json.loads(citym.read_text(encoding='utf8'));m['tiles']=manifest['tiles'];m['roof']=manifest['roof'];m['roof_triangles']=manifest['roof']['triangles'];m['removedFalseGardenPolygons']=2;citym.write_text(json.dumps(m,indent=2,ensure_ascii=False),encoding='utf8')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
(OUT/'arno-garden-trim.json').write_text(json.dumps(report,indent=2),encoding='utf8')
