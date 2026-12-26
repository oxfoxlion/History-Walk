from pathlib import Path
import bpy,json,math
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(R/'assets/blender/david-normalized.blend'))
obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
obj.rotation_euler.z=math.atan2(-.985,-.173)
obj.location=(55.308,-85.444,2.18)
for o in bpy.context.selected_objects:o.select_set(False)
obj.select_set(True);bpy.context.view_layer.objects.active=obj
bpy.context.scene['license']='CC BY-SA 4.0; Scan the World @ MyMiniFactory, source linked in public model credits'
p=R/'public/models/florence-david.glb'
bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(R/'assets/blender/florence-david.blend'))
credits={"title":"David (Michelangelo); scan adapted for History Walk","scanCreator":"Scan the World @ MyMiniFactory","source":"https://commons.wikimedia.org/wiki/File:David_(Michelangelo).stl","sourceSha1":"4d9648fad3882ea2fcb5c17232ef4826b23c045c","license":"CC BY-SA 4.0","licenseURL":"https://creativecommons.org/licenses/by-sa/4.0/","adaptation":"Decimated to 35,000 triangles, matte marble material, uniformly scaled to 5.17m and placed at Piazza della Signoria replica's survey position. The adapted GLB is also CC BY-SA 4.0; no claim of endorsement. Separate from original artwork models.","placementSource":"https://www.openstreetmap.org/node/1280727034","heightSource":"https://www.galleriaaccademiafirenze.it/en/artworks/david-michelangelo/","file":p.name,"triangles":35000,"bytes":p.stat().st_size}
(R/'public/models/florence-david-CREDITS.json').write_text(json.dumps(credits,indent=2),encoding='utf8');print('DAVID',json.dumps(credits))

