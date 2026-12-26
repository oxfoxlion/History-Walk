"""Local repair of confirmed non-adjacent intersections in two existing statue figures.
Only the two smooth organic meshes are changed. No scene/material/camera edits."""
from pathlib import Path
import bpy,bmesh,json,hashlib,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1]; OUT=R/'assets/blender'; WEB=R/'public/models'
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-signoria-statues.blend'))
scene=bpy.context.scene
def target(o):return o.type=='MESH' and ('contrapposto hero' in o.name or 'defeated kneeling' in o.name)
def digest(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(str(tuple(v.co)).encode())
 for p in o.data.polygons:h.update(str(tuple(p.vertices)).encode())
 h.update(str(tuple(tuple(r) for r in o.matrix_world)).encode())
 return h.hexdigest()
def check(o):
 o.data.calc_loop_triangles();vs=[o.matrix_world@v.co for v in o.data.vertices];ts=[tuple(t.vertices) for t in o.data.loop_triangles]
 tree=BVHTree.FromPolygons(vs,ts,all_triangles=True,epsilon=0.0)
 overlaps=[(i,j) for i,j in tree.overlap(tree) if i<j and not set(ts[i])&set(ts[j])]
 return {'vertices':len(vs),'triangles':len(ts),'intersections':len(overlaps)},vs,tree
before_other={o.name:digest(o) for o in scene.objects if o.type=='MESH' and not target(o)}
report={}
for o in [o for o in scene.objects if target(o)]:
 pre,vs,old_tree=check(o)
 # No post-remesh decimation: the original aggressive triangle collapse was the
 # source of these confirmed self-intersections. Voxel resolution <25mm world.
 material=o.data.materials[0];bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
 backup=o.data.copy();chosen=None
 for resolution in (.0048,.0054,.0042):
  o.data=backup.copy()
  o.data.remesh_voxel_size=resolution;o.data.remesh_voxel_adaptivity=0.0
  bpy.ops.object.voxel_remesh()
  bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free()
  o.data.materials.clear();o.data.materials.append(material)
  for f in o.data.polygons:f.use_smooth=True
  o.data.update();post,after,new_tree=check(o)
  if post['intersections']==0:
   # Point-to-surface displacement, not nearest vertex distance, preserves form.
   distances=sorted(new_tree.find_nearest(v)[3] for v in vs)
   reverse=sorted(old_tree.find_nearest(v)[3] for v in after)
   post['p95WorldDisplacementM']=max(distances[int(len(distances)*.95)],reverse[int(len(reverse)*.95)])
   post['maxWorldDisplacementM']=max(distances[-1],reverse[-1])
   if post['p95WorldDisplacementM']<.035 and post['maxWorldDisplacementM']<.085:
    chosen=(resolution,post);break
 if chosen is None:raise RuntimeError('Repair failed for '+o.name)
 report[o.name]={'before':pre,'after':chosen[1],'voxelSizeLocal':chosen[0],'smoothNormals':True}
 print('REPAIRED',o.name,report[o.name],flush=True)
 if backup.users==0:bpy.data.meshes.remove(backup)
bpy.context.view_layer.update()
after_other={o.name:digest(o) for o in scene.objects if o.type=='MESH' and not target(o)}
assert before_other==after_other,'Unrelated sculpture geometry changed'
bpy.ops.object.select_all(action='DESELECT')
meshes=[o for o in scene.objects if o.type=='MESH']
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
p=WEB/'florence-signoria-statues.lines-repaired.glb';bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'florence-signoria-statues.lines-repaired.blend'))
for o in meshes:o.data.calc_loop_triangles()
out={'unchangedOtherMeshes':len(before_other),'figures':report,'triangles':sum(len(o.data.loop_triangles) for o in meshes),'bytes':p.stat().st_size,'meshoptPrecisionBits':24,'note':'Confirmed local self-intersections were removed. Strong vertical lines as described by user were not fully reproduced; no claim the exact visual defect has been identified.'}
(OUT/'hercules-lines-repair-report.json').write_text(json.dumps(out,indent=2),encoding='utf8');print('STAGED',json.dumps(out),flush=True)
