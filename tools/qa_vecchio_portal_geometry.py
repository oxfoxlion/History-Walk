from pathlib import Path
import sys,bpy
from mathutils import Vector
r=Path(__file__).resolve().parents[1];sys.path.insert(0,str(r/'tools'))
from vecchio_portal_geometry import W,N
bpy.ops.wm.open_mainfile(filepath=str(r/'assets/blender/florence-historic-landmarks.blend'))
scene=bpy.context.scene;dg=bpy.context.evaluated_depsgraph_get()
direction=Vector((-N[0],-N[1],0))
for u,z in [(0,1.72),(0,3.2),(0,4.8),(1.9,2.5),(-1.9,2.5),(0,6.3)]:
 o=Vector(W(u,z,6));hit,loc,n,i,ob,m=scene.ray_cast(dg,o,direction,distance=12)
 dist=(loc-o).length if hit else -1
 print('RAY',u,z,'distance',round(dist,3),'object',ob.name if hit else None,flush=True)
 if abs(u)<.01 and z<5.3:assert dist>7.5,'Opening blocked at facade'
 if abs(u)>1.8:assert 5.5<dist<6.3,'Missing jamb'
print('VECCHIO_PORTAL_RAY_PASS',flush=True)
