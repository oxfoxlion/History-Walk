"""Read-only geometry diagnosis: detect self-intersection in voxel-remeshed statue source."""
from pathlib import Path
import bpy,json,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parents[1];P=R/'assets/blender/florence-signoria-statues.blend'
bpy.ops.wm.open_mainfile(filepath=str(P))
out={}
for o in bpy.context.scene.objects:
 if o.type!='MESH' or not ('contrapposto hero' in o.name or 'defeated kneeling' in o.name or 'low rock plinth' in o.name):continue
 o.data.calc_loop_triangles()
 vs=[o.matrix_world@v.co for v in o.data.vertices]
 ts=[tuple(t.vertices) for t in o.data.loop_triangles]
 tree=BVHTree.FromPolygons(vs,ts,all_triangles=True,epsilon=0.0)
 pairs=tree.overlap(tree);nonAdjacent=[(i,j) for i,j in pairs if i<j and not set(ts[i])&set(ts[j])]
 # triangle aspect ratio based on longest edge squared / 2area. Large values indicate slivers.
 aspects=[]
 for t in ts:
  a,b,c=(vs[i] for i in t);area=(b-a).cross(c-a).length
  aspects.append(max((b-a).length_squared,(c-a).length_squared,(c-b).length_squared)/max(area,1e-14))
 aspects.sort()
 out[o.name]={'vertices':len(vs),'triangles':len(ts),'nonAdjacentBVHOverlaps':len(nonAdjacent),'sample':nonAdjacent[:25],'intersectionCentroids':[[(sum((vs[v] for v in ts[t]),Vector())/3)[:],(o.matrix_world.inverted()@(sum((vs[v] for v in ts[t]),Vector())/3))[:]] for pair in nonAdjacent[:25] for t in pair],'aspectP50':aspects[len(ts)//2],'aspectP95':aspects[int(len(ts)*.95)],'aspectP99':aspects[int(len(ts)*.99)],'maxAspect':aspects[-1]}
print('DIAGNOSIS',json.dumps(out),flush=True)
(R/'assets/blender/hercules-lines-source-bvh.json').write_text(json.dumps(out,indent=2),encoding='utf8')
