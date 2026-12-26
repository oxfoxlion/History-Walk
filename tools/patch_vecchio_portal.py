from pathlib import Path
import json,sys,bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'tools'))
from vecchio_portal_geometry import add_portal
name='florence-historic-landmarks';src=R/'assets/blender'/f'{name}.blend'
bpy.ops.wm.open_mainfile(filepath=str(src))
scene=bpy.context.scene
if any(o.name.startswith('Vecchio portal |') for o in scene.objects):raise RuntimeError('Portal already present')
meshes=[o for o in scene.objects if o.type=='MESH']
collection=next(c for c in scene.collection.children if c.name.startswith('Florence |'))
result=add_portal(collection,meshes)
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
stage=R/'assets/blender'/f'{name}-portal-staging.blend';glb=R/'assets/blender'/f'{name}-portal-staging.glb'
scene['vecchioPortal']=json.dumps(result);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(stage))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
result['glbBytes']=glb.stat().st_size;result['triangles']=sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in meshes)
(R/'assets/blender/vecchio-portal-staging.json').write_text(json.dumps(result,indent=2))
print('PORTAL_STAGED',result,flush=True)
