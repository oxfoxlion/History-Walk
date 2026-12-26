"""Stage a geometry-only public botanical garden opening within original facade tile.
Preserves other objects, roof, private walls and vertex colours.
"""
import bpy,bmesh,json,math,sys
from pathlib import Path
from mathutils import Vector,Matrix
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];OUT=R/'assets/blender'
D=json.loads((OUT/'botanical-entrance-staging.json').read_text())
F=(D['front'][0],-D['front'][1]);E=(D['rear'][0],-D['rear'][1]);L=math.dist(F,E);V=((E[0]-F[0])/L,(E[1]-F[1])/L);U=(-V[1],V[0])
def W(u,s,z):return (F[0]+U[0]*u+V[0]*s,F[1]+U[1]*u+V[1]*s,z)
def P(v):return ((v[0]-F[0])*U[0]+(v[1]-F[1])*U[1],(v[0]-F[0])*V[0]+(v[1]-F[1])*V[1],v[2])
def clip(poly,k,val,positive):
 out=[]
 for a,b in zip(poly,poly[1:]+poly[:1]):
  fa=(a[k]-val)*(1 if positive else -1);fb=(b[k]-val)*(1 if positive else -1);ia,ib=fa>=-1e-8,fb>=-1e-8
  if ia:out.append(a)
  if ia!=ib:
   t=fa/(fa-fb);out.append(tuple(a[i]+(b[i]-a[i])*t for i in range(3)))
 return out
def valid(q):
 if len(q)<3:return False
 a=Vector(q[1])-Vector(q[0]);return any(a.cross(Vector(v)-Vector(q[0])).length>1e-7 for v in q[2:])
bpy.ops.wm.open_mainfile(filepath=str(OUT/('florence-city-exteriors-before-botanical-entry.blend' if '--from-backup' in sys.argv else 'florence-city-exteriors.blend')))
obj=bpy.data.objects['Facade tile 2 5'];bm=bmesh.new();bm.from_mesh(obj.data);bm.normal_update()
clr=bm.loops.layers.float_color.get('Color') or bm.loops.layers.float_color.new('Color')
before=sum(max(1,len(f.verts)-2) for f in bm.faces);cuts=[]
for center in [0,L]:
 remove=[];add=[]
 for f in list(bm.faces):
  q=[P(v.co) for v in f.verts]
  if max(v[0] for v in q)<-1.75 or min(v[0] for v in q)>1.75 or min(v[1] for v in q)>center+.85 or max(v[1] for v in q)<center-.85 or min(v[2] for v in q)>4.18 or max(v[2] for v in q)<-.03:continue
  # Preserve the complement of the tiny publicly documented portal volume.
  r=q;parts=[]
  for k,v,positive in [(0,-1.75,True),(0,1.75,False),(1,center-.85,True),(1,center+.85,False),(2,-.03,True),(2,4.18,False)]:
   a=clip(r,k,v,not positive)
   if valid(a):parts.append(a)
   r=clip(r,k,v,positive)
   if len(r)<3:break
  if not valid(r):continue
  color=tuple(f.loops[0][clr]);material=f.material_index
  remove.append(f);add.extend((p,color,material) for p in parts)
 if not remove:raise RuntimeError('No faces clipped at door '+str(center))
 bmesh.ops.delete(bm,geom=remove,context='FACES')
 for p,col,mi in add:
  vs=[bm.verts.new(W(*v)) for v in p];f=bm.faces.new(vs);f.material_index=mi
  for loop in f.loops:loop[clr]=col
 cuts.append(len(remove))
 print('CLIPPED FACADE',center,len(remove),flush=True)
# Add only original passage geometry to tile; vertex color matches batched city materials.
def rgba(c):
 c=c.removeprefix('#')
 def lin(v):v=int(v,16)/255;return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 return tuple(lin(c[i:i+2]) for i in (0,2,4))+(1,)
def face(col,p):
 v=[bm.verts.new(W(*q)) for q in p];f=bm.faces.new(v)
 for l in f.loops:l[clr]=rgba(col)
def panel(col,a,b,s,z0,z1):face(col,[(a,s,z0),(b,s,z0),(b,s,z1),(a,s,z1)])
def box(col,u,s,z,w,d,h):
 pts=[(u+a,s+b,zz) for zz in [z-h/2,z+h/2] for a,b in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]]
 for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:face(col,[pts[i] for i in f])
# Lit but enclosed passage: two sides + overhead ceiling, no private lateral rooms.
pallet={'cream':'#d4c5a7','trim':'#a59579','floor':'#b8ac94','wall':'#c8b18b','metal':'#414943','sign':'#e5dcc5'}
for side in [-1,1]:
 face(pallet['cream'],[(side*1.55,0,0),(side*1.55,L,0),(side*1.55,L,4.07),(side*1.55,0,4.07)])
 box(pallet['trim'],side*1.49,L/2,.11,.13,L,.22)
 for k in range(1,4):box('#eee7d1',side*1.43,k*L/4,2.85,.13,.28,.17)
face(pallet['floor'],[(-1.55,-.04,.105),(1.55,-.04,.105),(1.55,L+.04,.105),(-1.55,L+.04,.105)])
face('#d5cfbb',[(-1.55,0,4.07),(1.55,0,4.07),(1.55,L,4.07),(-1.55,L,4.07)])
spring=2.58;rad=1.44;outer=1.73
for at,out in [(0,-1),(L,1)]:
 d=at+out*.075
 # Arched opening with real carved upper wall and stone frame
 for side in [-1,1]:
  box(pallet['trim'],side*(rad+.15),at,1.29,.30,.28,2.58)
  a,b=sorted([side*rad,side*1.75]);panel(pallet['wall'],a,b,at,2.58,4.18)
  for j in range(4):box(pallet['cream'],side*1.59,d,0.33+j*.63,.36,.21,.61)
 for i in range(24):
  a=i*math.pi/24;b=(i+1)*math.pi/24
  u0,u1=rad*math.cos(a),rad*math.cos(b);z0,z1=spring+rad*math.sin(a),spring+rad*math.sin(b)
  # Above opening fill original front plane up to local cut top.
  face(pallet['wall'],[(u0,at,z0),(u1,at,z1),(u1,at,4.18),(u0,at,4.18)])
  face(pallet['trim'],[(u0,d,z0),(u1,d,z1),(outer*math.cos(b),d,spring+outer*math.sin(b)),(outer*math.cos(a),d,spring+outer*math.sin(a))])
  face(pallet['cream'],[(u0,at,z0),(u1,at,z1),(u1,at-out*.28,z1),(u0,at-out*.28,z0)])
 # Ironwork on open leaves folded back into passage, leaving 2.8m clearing.
 for side in [-1,1]:
  u=side*1.41
  for j in range(7):box(pallet['metal'],u,at-out*(.20+j*.17),1.23,.035,.037,2.35)
  for z in [.16,1.2,2.41]:box(pallet['metal'],u,at-out*.71,z,.055,1.24,.055)
# Sign blank board above arch? Preserve existing upper story; wall sign to side.
box(pallet['sign'],-2.20,-.08,2.06,.82,.12,1.02)
box(pallet['trim'],-2.20,-.10,1.44,.39,.13,.22)
# Front and garden readable text meshes, constructed with actual typography.
bm.normal_update();bm.to_mesh(obj.data);bm.free();obj.data.update()
collection=obj.users_collection[0];extras=[]
def inscription(body,u,s,z,size,front=True):
 cu=bpy.data.curves.new('Botanical entrance label','FONT');cu.body=body;cu.size=size;cu.align_x='CENTER';cu.align_y='CENTER';cu.extrude=.001
 name='Botanical passage | '+body;ob=bpy.data.objects.new(name,cu);collection.objects.link(ob)
 # x axis must face right of visitor looking at door; normal toward street.
 normal=(-V[0],-V[1]) if front else V;right=(-normal[1],normal[0]);x,y,zz=W(u,s,z)
 ob.matrix_world=Matrix(((right[0],0,normal[0],x),(right[1],0,normal[1],y),(0,1,0,zz),(0,0,0,1)))
 m=bpy.data.materials.get('Botanical entrance | inscription') or bpy.data.materials.new('Botanical entrance | inscription');m.use_nodes=True;m.diffuse_color=rgba('#384536');m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color;cu.materials.append(m)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');extras.append(bpy.context.object)
inscription('UNIFI',-2.20,-.155,2.42,.13)
inscription('ORTO BOTANICO',-2.20,-.155,2.20,.075)
inscription('GIARDINO DEI',-2.20,-.155,2.00,.073)
inscription('SEMPLICI',-2.20,-.155,1.84,.085)
inscription('3',-2.20,-.177,1.44,.14)
# A low plaque on the garden side makes the same passage identifiable for exit.
inscription('USCITA',0,L+.09,3.98,.17,False)
# Geometry-only QA: straight central ray must pass both facade openings.
scene=bpy.context.scene;dg=bpy.context.evaluated_depsgraph_get()
view=Vector(W(0,-4,1.72));direction=Vector((V[0],V[1],0))
bpy.context.view_layer.update()
hit,loc,n,i=obj.evaluated_get(dg).ray_cast(view,direction,distance=L+5.3)
if hit:raise RuntimeError('Expected clear public corridor, hit '+obj.name+' at '+str((loc-view).length))
print('THROUGH_RAY_PASS',L,flush=True)
bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
for e in extras:e.select_set(True)
bpy.context.view_layer.objects.active=obj
stageBlend=OUT/'florence-city-exteriors-botanical-entry-staging.blend';stageGLB=OUT/'florence-tile-2-5-botanical-entry-staging.glb'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(stageBlend))
bpy.ops.export_scene.gltf(filepath=str(stageGLB),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
stats={'tile':'florence-tile-2-5.glb','cutsFrontRear':cuts,'beforeTriangles':before,'afterTriangles':sum(sum(max(1,len(f.vertices)-2) for f in ob.data.polygons) for ob in [obj,*extras]),'bytes':stageGLB.stat().st_size,'rayPassM':L}
(OUT/'botanical-entrance-staging-report.json').write_text(json.dumps(stats,indent=2));print('BOTANICAL STAGE',stats,flush=True)
