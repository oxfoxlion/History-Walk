"""Atomically merge verified new edge facades into existing stream tile GLBs and pilot.
Keep old roofs/colliders, unselected facade sides, and original component data.
Run after build_blender_landmark_frontages.py; safe to rerun."""
import bpy,bmesh,json,math,shutil,hashlib,sys
from pathlib import Path
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/blender';WEB=ROOT/'public/models';C=ROOT/'src/content'
source=OUT/'florence-landmark-frontages.blend'
m=json.loads((OUT/'landmark-frontages-manifest.json').read_text(encoding='utf8'))
manifest_path=C/'florence-tiles.json';manifest=json.loads(manifest_path.read_text(encoding='utf8'))
stage=OUT/'landmark-frontage-stage';stage.mkdir(exist_ok=True)
previous_path=OUT/'landmark-frontages-integration.json';previous=json.loads(previous_path.read_text(encoding='utf8')) if previous_path.exists() else {}
roofhash=hashlib.sha256((WEB/manifest['roof']['file']).read_bytes()).hexdigest()
bykey=defaultdict(list)
for r in m['records']:
    a,b=r['a'],r['b'];dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
    key=r['tile'];bykey[key].append((r['id'],a[0],a[1],dx/L,dy/L,L))
def triangles(o):return sum(max(1,len(p.vertices)-2) for p in o.data.polygons)
def trim(o,items):
    bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update();remove=[];counts=defaultdict(int);before=triangles(o)
    for f in bm.faces:
        n=f.normal
        if abs(n.z)>.10:continue
        p=f.calc_center_median();x,y=p.x,p.y
        match=None
        for id,a,b,tx,ty,L in items:
            u=(x-a)*tx+(y-b)*ty;off=(x-a)*ty-(y-b)*tx
            if -.025<=u<=L+.025 and -.007<=off<=.17 and n.x*ty-n.y*tx>.94:
                score=abs(off)
                if match is None or score<match[0]:match=(score,id)
        if match:remove.append(f);counts[match[1]]+=1
    if remove:
        bmesh.ops.delete(bm,geom=remove,context='FACES')
        orphan=[v for v in bm.verts if not v.link_faces]
        if orphan:bmesh.ops.delete(bm,geom=orphan,context='VERTS')
        bm.to_mesh(o.data);o.data.update()
    bm.free()
    return {'beforeTriangles':before,'afterTriangles':triangles(o),'removedFaces':len(remove),'counts':dict(counts)}
def append(key):
    label='Landmark frontage '+key
    old=bpy.data.objects.get(label)
    if old:bpy.data.objects.remove(old,do_unlink=True)
    with bpy.data.libraries.load(str(source),link=False) as (frm,to):
        wanted=m['tiles'][key]
        assert all(n in frm.objects for n in wanted),(key,wanted)
        to.objects=wanted
    coll=bpy.data.collections.get('Landmark frontage geometry')
    if not coll:
        coll=bpy.data.collections.new('Landmark frontage geometry');bpy.context.scene.collection.children.link(coll)
    objs=[o for o in to.objects if o is not None]
    for o in objs:coll.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    if len(objs)>1:bpy.ops.object.join()
    ob=bpy.context.view_layer.objects.active;ob.name=label;ob.data.name=label
    # All original geometry uses one vertex-color material; normalize slots
    # so each tile has one new render primitive rather than per-building draws.
    material=ob.data.materials[0]
    ob.data.materials.clear();ob.data.materials.append(material)
    for face in ob.data.polygons:face.material_index=0
    ob.data.color_attributes.active_color=ob.data.color_attributes['Color']
    ob['landmarkFrontageKey']=key
    return ob
def export(objs,file):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs:obj.select_set(True)
    bpy.context.view_layer.objects.active=objs[0];p=stage/file
    bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    return {'file':file,'bytes':p.stat().st_size,'triangles':sum(triangles(o) for o in objs)}
report={};builds=[];exports=[]
city=OUT/'florence-city-exteriors.blend';pilot=OUT/'florence-street-pilot.blend'
for original in (city,pilot):
    keys=[k for k in bykey if (k=='pilot')==(original==pilot)]
    if not keys:continue
    backup=original.with_name(original.stem+'.pre-landmark-frontages.blend')
    if not backup.exists():shutil.copy2(original,backup)
    bpy.ops.wm.open_mainfile(filepath=str(original))
    for key in keys:
        if key=='pilot':
            objs=[o for o in bpy.data.objects if o.type=='MESH' and (o.name.startswith('Detail | ') or o.name=='Pilot paving')]
            trimobjs=[o for o in objs if not o.name.startswith('Detail | Roof') and o.name!='Pilot paving']
            file='florence-street-pilot.glb'
        else:
            obj=bpy.data.objects['Facade tile '+key];objs=[obj];trimobjs=[obj]
            file='florence-tile-'+key.replace(' ','-')+'.glb'
        counts=defaultdict(int);rows=[]
        for obj in trimobjs:
            v=trim(obj,bykey[key]);rows.append(v)
            for id,n in v['counts'].items():counts[id]+=n
        old_report=previous.get('tiles',{}).get(key,{})
        targets=set(i[0] for i in bykey[key]);missing=targets-set(counts)-set(old_report.get('removedById',{}))
        if missing:raise RuntimeError(f'{key}: unmatched old facade buildings {missing}')
        new=append(key);meta=export(objs+[new],file);exports.append(meta)
        report[key]={'file':file,'removedById':{**old_report.get('removedById',{}),**dict(counts)},'removedFaces':sum(row['removedFaces'] for row in rows),'newTriangles':triangles(new),'triangles':meta['triangles'],'bytes':meta['bytes']}
        if key!='pilot':next(q for q in manifest['tiles'] if q['file']==file).update(meta)
        print('FRONTAGE TILE',key,report[key])
    target=stage/original.name;bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(target),copy=True);builds.append((target,original))
# Record source state for deferred atomic commit after actual before screenshots.
if '--stage-only' in sys.argv:
    oldfiles={str(y.relative_to(ROOT)):hashlib.sha256(y.read_bytes()).hexdigest() for x,y in builds}
    oldfiles.update({str((WEB/e['file']).relative_to(ROOT)):hashlib.sha256((WEB/e['file']).read_bytes()).hexdigest() for e in exports})
    oldfiles[str(manifest_path.relative_to(ROOT))]=hashlib.sha256(manifest_path.read_bytes()).hexdigest()
    receipt={'oldFiles':oldfiles,'roofSHA256Preserved':roofhash,'buildingCount':m['buildingCount'],'tiles':report,'manifest':manifest,'builds':[y.name for x,y in builds],'exports':[e['file'] for e in exports]}
    (stage/'receipt.json').write_text(json.dumps(receipt,indent=2,ensure_ascii=False),encoding='utf8')
    print('FRONTAGES STAGED',len(report),m['buildingCount'])
    sys.exit(0)
# Commit after all exports verified. The global roof is untouched.
assert roofhash==hashlib.sha256((WEB/manifest['roof']['file']).read_bytes()).hexdigest()
for x,y in builds:shutil.copy2(x,y)
for e in exports:shutil.copy2(stage/e['file'],WEB/e['file'])
manifest['landmarkFrontageCount']=m['buildingCount'];manifest['meshoptPrecisionBits']=24
manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf8')
citym=OUT/'city-manifest.json'
if citym.exists():
    cm=json.loads(citym.read_text(encoding='utf8'));cm['tiles']=manifest['tiles'];cm['landmarkFrontageCount']=m['buildingCount'];citym.write_text(json.dumps(cm,indent=2,ensure_ascii=False),encoding='utf8')
if 'pilot' in report:
    p=OUT/'pilot-manifest.json';pm=json.loads(p.read_text(encoding='utf8'));pm.update({'glb_bytes':report['pilot']['bytes'],'detail_triangles':report['pilot']['triangles'],'landmarkFrontageCount':len(report['pilot']['removedById'])});p.write_text(json.dumps(pm,indent=2,ensure_ascii=False),encoding='utf8')
previous_path.write_text(json.dumps({'roofSHA256Preserved':roofhash,'buildingCount':m['buildingCount'],'tiles':report},indent=2,ensure_ascii=False),encoding='utf8')
print('FRONTAGES INTEGRATED',len(report),m['buildingCount'])
