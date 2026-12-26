"""Export only the existing Neptune bronze crown mesh as an uncompressed GLB for comparison."""
from pathlib import Path
import bpy,json
R=Path(__file__).resolve().parents[1]; P=R/'assets/blender/florence-signoria-statues.blend'
bpy.ops.wm.open_mainfile(filepath=str(P));bpy.ops.object.select_all(action='DESELECT')
o=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('Neptune | laurel-like crown'));o.select_set(True);bpy.context.view_layer.objects.active=o
bounds=[[min(v.co[i] for v in o.data.vertices),max(v.co[i] for v in o.data.vertices)] for i in range(3)]
print('SOURCE_CROWN',json.dumps({'bounds':bounds,'vertices':len(o.data.vertices)}),flush=True)
bpy.ops.export_scene.gltf(filepath=str(R/'assets/blender/neptune-crown-uncompressed-reference.glb'),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=False)
