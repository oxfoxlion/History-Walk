"""Validate and re-export the already positioned Signoria sculpture meshes."""
from pathlib import Path
import json,bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];OUT=R/'assets/blender';WEB=R/'public/models'
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-signoria-statues.blend'))
bpy.ops.object.select_all(action='DESELECT')
objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in objects:
 # Positioning is baked in the saved Blend and the generator; no movement on reruns.
 changed=o.data.validate(verbose=False,clean_customdata=False)
 if changed:print('REPAIRED',o.name,flush=True)
 o.data.update()
 o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
p=WEB/'florence-signoria-statues.glb'
bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'florence-signoria-statues.blend'))
m=OUT/'signoria-statues-manifest.json';data=json.loads(m.read_text());data['meshoptPositionPrecisionBits']=24;data['bytes']=p.stat().st_size
tri=0
for o in objects:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
data['triangles']=tri;m.write_text(json.dumps(data,indent=2),encoding='utf8')
print('FINAL SIGNORIA',tri,p.stat().st_size,flush=True)

