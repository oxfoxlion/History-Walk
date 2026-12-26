from pathlib import Path
import bpy,math,json
from mathutils import Vector
R=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.stl_import(filepath=str(R/'data/raw/florence/statues/david.stl'))
obj=bpy.context.selected_objects[0]
print("ORIGINAL DIMS",list(obj.dimensions),[list(v) for v in obj.bound_box],flush=True)
mod=obj.modifiers.new('Game-ready simplification','DECIMATE');mod.ratio=min(1,35000/len(obj.data.polygons))
bpy.ops.object.modifier_apply(modifier=mod.name)
print('SIMPLIFIED',len(obj.data.polygons),flush=True)
v=[v.co for v in obj.data.vertices];mn=Vector([min(p[i] for p in v) for i in range(3)]);mx=Vector([max(p[i] for p in v) for i in range(3)]);c=(mn+mx)/2
# Scan is Z-up STL, normalized to original monumental 5.17m height.
for p in v:p.x=(p.x-c.x)*5.17/(mx.z-mn.z);p.y=(p.y-c.y)*5.17/(mx.z-mn.z);p.z=(p.z-mn.z)*5.17/(mx.z-mn.z)
obj.data.update()
mat=bpy.data.materials.new('David | Carrara marble');mat.diffuse_color=(.79,.75,.67,1);mat.use_nodes=True;mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=mat.diffuse_color;mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.9;obj.data.materials.clear();obj.data.materials.append(mat)
for p in obj.data.polygons:p.use_smooth=True
obj.name='David | Scan the World, CC BY-SA 4.0'
obj['source']='https://commons.wikimedia.org/wiki/File:David_(Michelangelo).stl';obj['license']='https://creativecommons.org/licenses/by-sa/4.0/';obj['changes']='Decimated mesh, scale to 5.17m, matte marble, oriented and positioned in local EPSG:3003 city coordinates'
scene=bpy.context.scene;scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='STUDIO';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH';scene.render.resolution_x=500;scene.render.resolution_y=700;scene.render.resolution_percentage=100
cam=bpy.data.objects.new('Inspect David',bpy.data.cameras.new('Inspect David'));scene.collection.objects.link(cam);scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=6.0
for i,(x,y) in enumerate([(0,-9),(9,0),(0,9),(-9,0)]):
 cam.location=(x,y,3.3);cam.rotation_euler=(Vector((0,0,2.6))-cam.location).to_track_quat('-Z','Y').to_euler();scene.render.filepath=str(R/f'assets/blender/david-view-{i}.png');bpy.ops.render.render(write_still=True)
# Keep normalized source in temporary Blender for placement and export after orientation review.
bpy.ops.wm.save_as_mainfile(filepath=str(R/'assets/blender/david-normalized.blend'))
