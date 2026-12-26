"""Re-export original model geometry with full 24-bit Meshopt exponential precision.
The previous Blender default 12-bits quantized centimetre relief on absolute city
coordinates into coplanar surfaces. Fix in Blender process only; preserve assets
and replace atomically after every export succeeds."""
from pathlib import Path
from io_scene_gltf2.io.exp import meshopt
import bpy,json,re,os
meshopt.EXP_FILTER_BITS=24
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'; STAGE=OUT/'precision-stage'; STAGE.mkdir(exist_ok=True)
exported={}
def export(name,objects):
    for o in bpy.context.selected_objects:o.select_set(False)
    for o in objects:o.select_set(True)
    assert objects,name
    bpy.context.view_layer.objects.active=objects[0]
    path=STAGE/name
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    exported[name]=path.stat().st_size
    print('PRECISE',name,exported[name],flush=True)
manifest=json.loads((ROOT/'src/content/florence-tiles.json').read_text(encoding='utf8'))
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-city-exteriors.blend'))
export(manifest['roof']['file'],[bpy.data.objects['All city roofs']])
for tile in manifest['tiles']:
    a,b=re.fullmatch(r'(-?\d+)-(-?\d+)',tile['file'].removeprefix('florence-tile-').removesuffix('.glb')).groups()
    export(tile['file'],[bpy.data.objects['Facade tile '+a+' '+b]])
for basename in ['florence-street-pilot','florence-street-shops','florence-duomo-interior']:
    bpy.ops.wm.open_mainfile(filepath=str(OUT/(basename+'.blend')))
    selected=[o for o in bpy.context.selected_objects if o.type=='MESH']
    export(basename+'.glb',selected)
for name,size in exported.items():
    os.replace(STAGE/name,WEB/name)
manifest['roof']['bytes']=exported[manifest['roof']['file']]
for tile in manifest['tiles']:tile['bytes']=exported[tile['file']]
manifest['meshoptPrecisionBits']=24
(ROOT/'src/content/florence-tiles.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
p=OUT/'city-manifest.json';d=json.loads(p.read_text(encoding='utf8'));d.update(roof=manifest['roof'],tiles=manifest['tiles'],meshoptPrecisionBits=24);p.write_text(json.dumps(d,indent=2),encoding='utf8')
for file,asset,key in [('pilot-manifest.json','florence-street-pilot.glb','glb_bytes'),('shops-manifest.json','florence-street-shops.glb','glb_bytes'),('duomo-interior-manifest.json','florence-duomo-interior.glb','bytes')]:
    p=OUT/file;d=json.loads(p.read_text(encoding='utf8'));d[key]=exported[asset];d['meshoptPrecisionBits']=24;p.write_text(json.dumps(d,indent=2),encoding='utf8')
print('PRECISION_COMPLETE',len(exported),sum(exported.values()),flush=True)

