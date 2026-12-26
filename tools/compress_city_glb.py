from pathlib import Path
import json, bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24 # preserve centimetre-level facade separation in city coordinates
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-city-exteriors.blend'))
manifest=json.loads((ROOT/'src/content/florence-tiles.json').read_text())
def export(name,obj):
    for o in bpy.context.selected_objects:o.select_set(False)
    obj.select_set(True);bpy.context.view_layer.objects.active=obj
    path=WEB/name
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
    return path.stat().st_size
print('MESHOPT OPTIONS',[(i.identifier,i.name) for i in bpy.ops.export_scene.gltf.get_rna_type().properties['export_meshopt_extension'].enum_items])
manifest['roof']['bytes']=export(manifest['roof']['file'],bpy.data.objects['All city roofs'])
for tile in manifest['tiles']:
    key=tile['file'].removeprefix('florence-tile-').removesuffix('.glb')
    # File uses signed integers separated by '-' (e.g. -2--1).
    import re
    a,b=re.fullmatch(r'(-?\d+)-(-?\d+)',key).groups()
    tile['bytes']=export(tile['file'],bpy.data.objects['Facade tile '+a+' '+b])
(ROOT/'src/content/florence-tiles.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
p=OUT/'city-manifest.json';d=json.loads(p.read_text());d['roof']=manifest['roof'];d['tiles']=manifest['tiles'];p.write_text(json.dumps(d,indent=2),encoding='utf8')
print('COMPRESSED',manifest['roof']['bytes'],sum(t['bytes'] for t in manifest['tiles']))