from pathlib import Path
import bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1]
for name in ['florence-pitti-palace','florence-historic-landmarks','florence-david','florence-signoria-statues']:
 bpy.ops.wm.open_mainfile(filepath=str(R/'assets/blender'/f'{name}.blend'))
 bpy.ops.object.select_all(action='DESELECT')
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
 for obj in meshes:obj.select_set(True)
 bpy.context.view_layer.objects.active=meshes[0]
 path=R/'public/models'/f'{name}.glb'
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
 print('REEXPORT_24BITS',name,path.stat().st_size,flush=True)
