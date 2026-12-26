# Reuse original local newsstand mesh as a station variant; no external image surfaces.
from pathlib import Path
import bpy, math
R=Path(r'C:\PunPun\history-walk')
bpy.ops.wm.open_mainfile(filepath=str(R/'assets/blender/florence-signoria-edicola.blend'))
def c(h):
 a=[int(h[i:i+2],16)/255 for i in (0,2,4)];return tuple(v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in a)+(1,)
# Warm burgundy metal, copper/brass details and slate green roof.
colors={'green':'73413C','green2':'925C50','greenDark':'563631','roof':'6B746B','roofDark':'484D48','glass':'777E75'}
for k,v in colors.items():
 m=bpy.data.materials[k];m.diffuse_color=c(v);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=c(v)
# Secondary original station label on its side plinth.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-1.345,.31))
o=bpy.context.object;o.scale=(1.56,.045,.16);o.data.materials.append(bpy.data.materials['greenDark']);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
bpy.ops.object.text_add(location=(0,-1.37,.31),rotation=(math.pi/2,0,0))
o=bpy.context.object;o.data.body='S T A Z I O N E';o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=.103;o.data.extrude=.0008;o.data.materials.append(bpy.data.materials['cream']);bpy.ops.object.convert(target='MESH')
for o in bpy.context.scene.objects:
 if o.type=='MESH':o.select_set(True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(R/'assets/blender/florence-smn-edicola.blend'))
for o in bpy.context.scene.objects:
 if o.type=='MESH':o.location.x-=613;o.location.y+=617
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.ops.export_scene.gltf(filepath=str(R/'public/models/florence-smn-edicola.glb'),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')

