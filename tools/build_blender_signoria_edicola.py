from pathlib import Path
import bpy, math, random
from mathutils import Vector
ROOT=Path(r'C:\PunPun\history-walk')
OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
random.seed(1084)
# coordinates are local x horizontal, Blender y north; selling front negative y.
M={}
hexes={'green':'#20534b','green2':'#347167','greenDark':'#183b35','black':'#202c2a','brass':'#bda36d','glass':'#597c78','roof':'#657f77','roofDark':'#39514b','cream':'#ede2c6','wall':'#e0d4bd','inside':'#2d3431','wood':'#765843','paper':'#f5ebd5','white':'#f2eee5','red':'#be5648','blue':'#527c9e','yellow':'#d8ae4f','pink':'#c68d9a','ink':'#3c4042','orange':'#c98a51','navy':'#345a6e'}
def col(h):
 s=h.lstrip('#'); c=[int(s[i:i+2],16)/255 for i in (0,2,4)]; return tuple(v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in c)+(1,)
for n,h in hexes.items():
 m=bpy.data.materials.new(n);m.diffuse_color=col(h);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=col(h);p.inputs['Roughness'].default_value=.37 if n in ('green','greenDark','green2','roof','brass','glass') else .70;p.inputs['Metallic'].default_value=.40 if n in ('green','greenDark','green2','roof','brass') else .0;M[n]=m
objs=[]
def add(o,m):
 o.data.materials.append(M[m]);objs.append(o);return o
def box(m,x,y,z,w,d,h,rz=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.scale=(w,d,h);o.rotation_euler.z=rz;return add(o,m)
def rod(m,a,b,r=.023):
 a=Vector(a);b=Vector(b);v=b-a;bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r,depth=v.length,location=(a+b)/2);o=bpy.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return add(o,m)
def poly(m,points):
 me=bpy.data.meshes.new(m);me.from_pydata(points,[],[list(range(len(points)))]);me.update();o=bpy.data.objects.new(m,me);bpy.context.collection.objects.link(o);return add(o,m)
def txt(m,label,x,y,z,size,rz=0):
 # text faces south, in Blender xz plane
 bpy.ops.object.text_add(location=(x,y,z),rotation=(math.pi/2,0,rz));o=bpy.context.object;o.data.body=label;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=size;o.data.extrude=.0008;add(o,m);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
# chamfered rectangle body approx 3.6x2.5m; roof cap bounds 4.2 x3.1; low base.
def ring(w,d,c): return [(-w/2+c,-d/2),(w/2-c,-d/2),(w/2,-d/2+c),(w/2,d/2-c),(w/2-c,d/2),(-w/2+c,d/2),(-w/2,d/2-c),(-w/2,-d/2+c)]
def band(m,w,d,c,z0,z1):
 r=ring(w,d,c)
 for a,b in zip(r,r[1:]+r[:1]):poly(m,[(a[0],a[1],z0),(b[0],b[1],z0),(b[0],b[1],z1),(a[0],a[1],z1)])
 poly(m,[(x,y,z1) for x,y in r])
def localbox(m,a,b,z,w,d,h,offset=0,along=0):
 a=Vector(a);b=Vector(b);v=b-a;n=Vector((v.y,-v.x)).normalized();c=(a+b)/2 +n*offset+v.normalized()*along;return box(m,c.x,c.y,z,w,d,h,math.atan2(v.y,v.x))
r=ring(3.58,2.47,.42)
band('greenDark',3.70,2.58,.45,.04,.18);band('green2',3.59,2.48,.42,.18,.32)
# rear and flanks have panels and shaded windows; open customer front.
for i,(a,b) in enumerate(zip(r,r[1:]+r[:1])):
 l=(Vector(b)-Vector(a)).length
 localbox('greenDark',a,b,.55,l,.12,.48)
 localbox('green2',a,b,.57,l-.14,.145,.32,.025)
 if i not in (0,1,7):
  localbox('green',a,b,1.62,l,.11,1.66)
  if l>.7:
   localbox('black',a,b,1.71,l-.21,.125,1.10,.027)
   localbox('glass',a,b,1.71,l-.30,.14,1.02,.036)
   for t in [-.23,.23]:localbox('green2',a,b,1.71,.042,.16,1.05,.045,along=l*t)
   localbox('green2',a,b,1.71,l-.25,.155,.055,.05)
 localbox('greenDark',a,b,2.49,l,.14,.32)
 localbox('green2',a,b,2.65,l+.02,.16,.065,.02)
 # octagonal corner pillars and thin brass inlays
 box('greenDark',a[0],a[1],1.37,.15,.15,2.45)
 box('brass',a[0],a[1]-.079,1.37,.023,.017,2.33)
# front interior behind serving window: deep dark recess, back stock
box('inside',0,.76,1.42,3.05,.12,2.14)
box('wood',0,-.65,.98,2.95,.90,.14)
box('green2',0,-1.25,.92,3.04,.20,.12)
box('wood',0,-1.34,1.04,3.30,.29,.11)
for z in [1.27,1.68,2.09]:box('wood',0,.22,z,2.93,.32,.05)
# shallow overhanging octagonal roof; panels slope to a central raised flat cap
outer=ring(4.18,3.05,.53);upper=ring(1.63,.80,.15)
band('greenDark',4.18,3.05,.53,2.68,2.77);band('green2',4.13,3.00,.53,2.77,2.84)
for i in range(8):
 j=(i+1)%8;poly('roof',[(outer[i][0],outer[i][1],2.84),(outer[j][0],outer[j][1],2.84),(upper[j][0],upper[j][1],3.31),(upper[i][0],upper[i][1],3.31)])
 rod('roofDark',(outer[i][0],outer[i][1],2.85),(upper[i][0],upper[i][1],3.32),.018)
band('roofDark',1.64,.82,.15,3.31,3.365)
box('brass',0,0,3.39,.088,.088,.06)
txt('cream','E D I C O L A',0,-1.318,2.49,.18)
# small traditional valance, projecting south but below main roof; narrow striped awning.
for i in range(10):
 x=-1.62+i*.324;colr='cream' if i%2==0 else 'green2'
 poly(colr,[(x,-1.29,2.34),(x+.324,-1.29,2.34),(x+.324,-1.67,2.12),(x,-1.67,2.12)])
 poly(colr,[(x,-1.67,2.12),(x+.324,-1.67,2.12),(x+.324,-1.67,2.03),(x,-1.67,2.03)])
rod('greenDark',(-1.65,-1.68,2.12),(1.65,-1.68,2.12),.022)
for x in [-1.62,1.62]:rod('greenDark',(x,-1.27,1.96),(x,-1.67,2.12),.021)
# Distinct original mock cover compositions, no existing titles/logos or image skins.
palette=['paper','white','red','blue','yellow','pink','navy','orange','cream','green2']
heads=['FIRENZE','OGGI','ARTE','VIAGGI','CULTURA','QUOTIDIANO','STORIE','LETTURE','TOSCANA','CITTA']
def issue(x,y,z,w,h,j,card=False):
 hue=palette[j%len(palette)]; base='paper' if j%3==0 else hue
 box('paper',x,y,z,w,.045,h);box(base,x,y-.027,z,w-.014,.007,h-.012)
 box('cream' if base not in ['cream','paper','white'] else 'navy',x,y-.033,z+h*.32,w-.026,.007,h*.20)
 txt('navy' if base not in ['cream','paper','white'] else 'cream',heads[j%len(heads)],x,y-.039,z+h*.325,min(.034,w*.12))
 if j%3==0:
  for k in range(5):box('ink',x-w*.17,y-.033,z+h*.14-k*h*.083,w*.53,.006,h*.015)
  box('blue' if j%2 else 'orange',x+w*.27,y-.034,z-h*.04,w*.30,.006,h*.27)
 else:
  box(palette[(j+3)%len(palette)],x,y-.034,z+.001,w*.73,.008,h*.45)
  box('cream',x-w*.13,y-.043,z+h*.01,w*.23,.004,h*.24)
 for k in range(2):box('ink',x,y-.035,z-h*.36-k*h*.05,w*.70,.005,.006)
# vertical display racks in front lower half; high density readable rectangular covers.
for row,z in enumerate([.53,.87,1.30,1.72]):
 for j in range(7):
  x=-1.32+j*.44
  y=-1.38 if row<2 else -.73
  issue(x,y,z,.32 if row<2 else .36,.40,row*7+j)
 rod('black',(-1.55,y-.08,z-.14),(1.55,y-.08,z-.14),.016)
 for x in [-1.55,-.77,0,.77,1.55]:rod('black',(x,y-.08,z-.17),(x,y-.08,z+.14),.012)
# freestanding narrow postcard racks on either side, kept within collision bounds
for s in [-1,1]:
 x=s*1.84;y=-.61
 box('greenDark',x,y,.71,.33,.41,1.31)
 for k in range(3):
  for j in range(2):issue(x-.078+j*.156,y-.24,.61+k*.29,.13,.22,10+k*2+j)
 box('green2',x,y,1.40,.40,.44,.10)
# cash drawer, reading stack and front counter newspapers
box('black',.72,-1.04,1.20,.26,.20,.19);box('cream',.72,-1.16,1.205,.19,.023,.08)
for i in range(5):
 x=-.95+i*.34
 box('paper',x,-1.34,1.115,.27,.22,.025);box('navy' if i%2 else 'red',x,-1.34,1.131,.22,.19,.004)
# batch per material, preserving source objects in local reusable blend before export transform
bpy.ops.object.select_all(action='DESELECT')
for o in list(bpy.context.scene.objects):
 if o.type=='MESH':o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.select_set(False)
for mat in M.values():
 sel=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.materials) and o.data.materials[0]==mat]
 if not sel:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in sel:o.select_set(True)
 bpy.context.view_layer.objects.active=sel[0];bpy.ops.object.join();bpy.context.object.name='Edicola | '+mat.name
bpy.ops.object.select_all(action='DESELECT')
# world translation only for GLB; .blend local asset centered, front south.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'florence-signoria-edicola.blend'))
for o in bpy.context.scene.objects:
 if o.type=='MESH':o.location.x+=14.33985;o.location.y-=10.57687;o.select_set(True)
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
bpy.ops.export_scene.gltf(filepath=str(WEB/'florence-signoria-edicola.glb'),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
print('EDICOLA exported', (WEB/'florence-signoria-edicola.glb').stat().st_size)

