"""Original podium separate, licensed public David scan adapted to verdigris bronze."""
from pathlib import Path
import bpy, math, json
R=Path(r'C:\PunPun\history-walk')
bpy.ops.wm.open_mainfile(filepath=str(R/'assets/blender/florence-accademia-david.blend'))
o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
m=bpy.data.materials.new('Verdigris bronze, Piazzale public copy');m.diffuse_color=(.11,.27,.19,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.11,.27,.19,1);p.inputs['Metallic'].default_value=.63;p.inputs['Roughness'].default_value=.48;o.data.materials.clear();o.data.materials.append(m)
o.name='Piazzale Bronze David | Scan the World CC BY-SA 4.0';o.location=(807.72,-782.9,53.2934+3.85);o.rotation_euler.z+=-2.50
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(R/'assets/blender/florence-piazzale-david.blend'))
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.ops.export_scene.gltf(filepath=str(R/'public/models/florence-piazzale-david.glb'),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
credits=json.loads((R/'public/models/florence-accademia-david-CREDITS.json').read_text(encoding='utf8'));credits['title']='Piazzale Michelangelo bronze copy, 5.17m approximate';credits['adaptation']='Existing CC BY-SA 4.0 David scan, 35,000 triangle normalized, original verdigris bronze material, public outdoor podium location approximation. Not a scan of the bronze copy itself.';credits['placementSource']='https://www.openstreetmap.org/node/11514175156';credits['file']='florence-piazzale-david.glb';credits['bytes']=(R/'public/models/florence-piazzale-david.glb').stat().st_size
(R/'public/models/florence-piazzale-david-CREDITS.json').write_text(json.dumps(credits,indent=2),encoding='utf8')

