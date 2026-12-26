"""Targeted original revision of Bandinelli's Hercules and Cacus. No photo textures or downloaded meshes."""
from pathlib import Path
import bpy,bmesh,json,math,hashlib,shutil
from mathutils import Vector,Matrix
from math import pi,sin,cos,atan2
R=Path(__file__).resolve().parents[1]; OUT=R/'assets/blender'; WEB=R/'public/models'
# Reuse sculpture helpers, then reopen source to preserve every unrelated object.
src=(R/'tools/build_blender_signoria_statues.py').read_text(encoding='utf8')
exec(compile(src[:src.index('west=atan2')],str(R/'tools/build_blender_signoria_statues.py'),'exec'))
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-signoria-statues.blend'))
scene=bpy.context.scene
M={n:bpy.data.materials['Signoria | '+n] for n in ('marble','stone')}
def mat(n,c):
 m=bpy.data.materials.get(n) or bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Roughness'].default_value=.87
 return m
M['club']=mat('Signoria | Hercules darkened club',(.115,.095,.067))
M['inlay']=mat('Signoria | Hercules pedestal reddish stone',(.43,.22,.16))
def is_target(o):return o.type=='MESH' and (o.name.startswith('Hercules') or o.name.startswith('Cacus'))
def digest(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(str(tuple(v.co)).encode())
 for p in o.data.polygons:h.update(str(tuple(p.vertices)).encode())
 h.update(str(tuple(tuple(r) for r in o.matrix_world)).encode())
 return h.hexdigest()
old={o.name:digest(o) for o in scene.objects if o.type=='MESH' and not is_target(o)}
for o in list(scene.objects):
 if is_target(o):bpy.data.objects.remove(o,do_unlink=True)
objects=[]
west=atan2(-.985,-.173);x,y=53.578,-95.862
P=(x,y,2.39);H=5.04
# Continuous volume with deliberately varied muscle masses and explicit posed limbs.
def sculpt(name,p,pos,H,yaw,headyaw):
 g=Geo();pel,wa,ch,neck,hd=map(Vector,[p[k] for k in ['pelvis','waist','chest','neck','head']])
 centers=[pel+Vector((0,0,-.072)),pel+Vector((0,0,-.036)),pel, pel.lerp(wa,.48),wa,wa.lerp(ch,.42),ch,ch.lerp(neck,.30),ch.lerp(neck,.65),neck,neck.lerp(hd,.42)]
 widths=[.035,.081,.104,.097,.090,.116,.132,.125,.088,.043,.038]
 depths=[.033,.064,.079,.077,.073,.081,.085,.072,.050,.043,.039]
 rings=[]
 for c,wi,di in zip(centers,widths,depths):rings.append([c+Vector((wi*cos(2*pi*i/32),di*sin(2*pi*i/32),0)) for i in range(32)])
 for j in range(len(rings)-1):
  for i in range(32):
   k=(i+1)%32;g.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]])
 g.face(rings[0][::-1]);g.face(rings[-1]);g.muscle(neck,hd,.044,.043,.72)
 for s in [-1,1]:
  g.ell(pel+Vector((s*.053,.041,-.012)),(.058,.053,.064))
  g.ell(ch+Vector((s*.055,-.048,.012)),(.075,.041,.049),Matrix.Rotation(s*.16,3,'Y'),20)
  # Broad paired abdomen and obliques taper naturally into pelvis.
  for j in range(3):
   g.ell(wa.lerp(ch,.11+j*.24)+Vector((s*.028,-.065,0)),(.039,.026,.035),res=20)
  g.muscle(pel+Vector((s*.084,-.024,.045)),ch+Vector((s*.102,-.005,-.065)),.038,.042,.58)
 for i in range(2):
  sh,el,ha=map(Vector,(p['shoulders'][i],p['elbows'][i],p['hands'][i]))
  g.ell(sh,(.053,.049,.059),res=20)
  g.muscle(sh,el,.043,.041,.67)
  g.muscle(sh.lerp(el,.15)+Vector((0,-.015,0)),el.lerp(sh,.14)+Vector((0,-.016,0)),.038,.035,.73)
  g.ell(el,(.032,.033,.035))
  g.muscle(el,ha,.037,.031,.66)
  g.ell(ha,(.029,.023,.038));g.ell(ha+Vector((-.016 if i else .016,-.014,0)),(.013,.014,.027))
  for j in range(3):g.ell(ha+Vector(((j-1)*.013,-.011,-.029)),(.011,.015,.022))
  hip,kn,ft=map(Vector,(p['hips'][i],p['knees'][i],p['feet'][i]))
  g.muscle(hip,kn,.067,.061,.67);g.muscle(hip.lerp(kn,.18)+Vector((0,-.027,0)),kn.lerp(hip,.23)+Vector((0,-.014,0)),.042,.038,.64)
  g.ell(kn,(.042,.038,.043));g.muscle(kn,ft,.044,.037,.57)
  g.muscle(kn.lerp(ft,.19)+Vector((0,.018,0)),kn.lerp(ft,.65)+Vector((0,.024,0)),.039,.035,.66)
  g.ell(ft,(.033,.036,.033));g.ell(ft+Vector((0,-.045,-.015)),(.038,.071,.023))
  for j in range(4):g.ell(ft+Vector(((j-1.5)*.013,-.096,-.016)),(.012,.022,.016))
 head(g,hd,True,headyaw)
 # Curled hair and beard silhouette, small locks with stylized irregular relief.
 rot=Matrix.Rotation(headyaw,3,'Z')
 for j in range(3):
  for i in range(13):
   a=2*pi*(i+.38*j)/13
   g.ell(hd+rot@Vector((.057*cos(a),.047*sin(a),.048+.018*j)),(.013,.014,.015),res=12)
 for j in range(4):
  for i in range(5):
   g.ell(hd+rot@Vector(((i-2)*.017,-.056-.004*cos(i),-.050-.014*j)),(.013,.015,.016),res=12)
 return add(name,g,'marble',pos,H,yaw,True,16000)
# Pedestal retains OSM center and original footprint; additional pale cornices, relief stonework and inset panels.
pedestal('Hercules and Cacus',x,y,2.28,2.72,2.05,west,decor=False,relief=False)
g=Geo()
for z in (0.36,1.87,2.02):g.box((0,-1.025,z),(2.52,.065,.075))
for s in (-1,1):
 g.box((s*.76,-.86,.98),(.42,.085,.85))
 for k in range(10):
  a=k*2*pi/10;g.ell((s*.76+.115*cos(a),-.93,1.47+.11*sin(a)),(.045,.05,.048),res=12)
# Four projecting stylized heraldic masks above the pedestal cap.
for s in (-1,1):
 for d in (-1,1):
  g.ell((s*1.08,d*.80,2.32),(.20,.22,.19),res=16)
  g.ell((s*1.08,d*.98,2.29),(.13,.13,.095),res=16)
  for j in (-1,1):g.ell((s*1.08+j*.10,d*.80,2.45),(.075,.085,.10),res=12)
add('Hercules | pedestal molded bands and animal-mask capitals',g,'marble',(x,y,0),1,west)
g=Geo()
for s in (-1,1):g.box((s*.76,-.908,.98),(.32,.025,.70))
add('Hercules | pedestal reddish inlay panels',g,'inlay',(x,y,0),1,west)
g=Geo()
for i in range(21):
 t=(i-10)*.114
 g.ell((t,-1.035,2.085),(.045,.028,.045),res=10)
add('Hercules | carved scroll frieze',g,'stone',(x,y,0),1,west)
g=Geo();g.ell((-.035,.035,-.01),(.244,.176,.033),res=24)
for a,b,c in [(-.17,-.09,0),(.14,-.09,.0),(.09,.10,.008),(-.11,.10,-.005)]:g.ell((a,b,c),(.094,.087,.030),res=12)
add('Hercules | low rock plinth',g,'marble',P,H,west,True,2000)
hp=pose(pelvis=(-.030,.020,.505),waist=(-.016,.017,.613),chest=(-.007,-.003,.745),neck=(.015,.001,.855),head=(.025,-.014,.927),
 shoulders=[(-.132,-.006,.790),(.129,-.004,.775)],elbows=[(-.162,-.014,.620),(.163,-.014,.614)],hands=[(-.165,-.053,.475),(.141,-.111,.469)],
 hips=[(-.093,.019,.493),(.043,.022,.492)],knees=[(-.12,-.01,.268),(.105,.045,.267)],feet=[(-.126,.022,.048),(.125,.069,.045)])
sculpt('Hercules | contrapposto hero, turned head and lowered arms',hp,P,H,west,.68)
# Darkened club points out toward the viewer rather than sideways from the wrist.
g=Geo();g.tube([(-.165,-.054,.475),(-.174,-.10,.482),(-.178,-.16,.495),(-.180,-.207,.503)],[.024,.025,.038,.035],14)
g.ell((-.18,-.207,.503),(.039,.033,.039),res=16);add('Hercules | dark club',g,'club',P,H,west)
# Cacus occupies the lower-right space, rotated torso leaning forward, legs folded beneath him rather than standing.
C=local(P,H,west,(.112,-.137,.006));HC=3.67
cp=pose(pelvis=(.018,.049,.172),waist=(.01,.009,.29),chest=(.010,-.045,.407),neck=(.00,-.066,.507),head=(.005,-.047,.574),
 shoulders=[(-.120,-.041,.443),(.125,-.038,.421)],elbows=[(-.115,-.108,.264),(.152,-.025,.279)],hands=[(.033,-.140,.092),(.155,-.119,.102)],
 hips=[(-.056,.053,.164),(.084,.059,.167)],knees=[(-.154,-.068,.132),(.158,-.084,.064)],feet=[(-.073,.09,.046),(.067,-.015,.040)])
sculpt('Cacus | defeated kneeling figure, folded legs and twisted head',cp,C,HC,west,-.79)
# All unchanged statue meshes must remain byte-for-byte geometrically identical in the editable source.
bpy.context.view_layer.update()
after={o.name:digest(o) for o in scene.objects if o.type=='MESH' and not is_target(o)}
assert old==after,('Unexpected other geometry change',[(k,old[k],after.get(k)) for k in old if old[k]!=after.get(k)])
# Explicitly reject degenerate faces and validate each targeted piece, and measure vertical bounds.
report=[]
for o in scene.objects:
 if is_target(o):
  changed=o.data.validate(verbose=False,clean_customdata=False);o.data.update();o.data.calc_loop_triangles()
  pts=[o.matrix_world@Vector(v) for v in o.bound_box];report.append({'name':o.name,'triangles':len(o.data.loop_triangles),'boundsZ':[min(p.z for p in pts),max(p.z for p in pts)],'repaired':changed})
# Isolated front preview, old model preview left untouched.
vis=[o for o in scene.objects if o.type=='MESH' and not is_target(o)]
for o in vis:o.hide_render=True
cam=scene.camera;cam.data.type='ORTHO';cam.data.ortho_scale=8.9
cam.location=(x+sin(west)*15,y-cos(west)*15,6.4);cam.rotation_euler=(Vector((x,y,3.8))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=750;scene.render.resolution_y=850;scene.render.filepath=str(OUT/'statue-hercules-repaired-preview.png');bpy.ops.render.render(write_still=True)
for o in vis:o.hide_render=False
bpy.ops.object.select_all(action='DESELECT')
meshes=[o for o in scene.objects if o.type=='MESH']
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
new=WEB/'florence-signoria-statues.repaired.glb'
bpy.ops.export_scene.gltf(filepath=str(new),export_format='GLB',use_selection=True,export_yup=True,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'florence-signoria-statues.repaired.blend'))
for o in meshes:o.data.calc_loop_triangles()
data={'unchangedOtherMeshes':len(old),'targetPieces':report,'triangles':sum(len(o.data.loop_triangles) for o in meshes),'bytes':new.stat().st_size,'sources':['https://www.comune.firenze.it/istruzione/istruzione/novita/area-stampa/comunicati-stampa/prosegue-intervento-di-restauro-dei-gruppi-scultorei-di-piazza','https://commons.wikimedia.org/wiki/File:Baccio_Bandinelli,_ercole_e_caco,_1530-1534,_in_marmo,_01.jpg','https://commons.wikimedia.org/wiki/File:Baccio_Bandinelli,_ercole_e_caco,_1530-1534,_in_marmo,_02.jpg','https://commons.wikimedia.org/wiki/File:Baccio_bandinelli,_base_dell%27ercole_e_caco,_1534,_01.jpg'],'precisionBits':24,'note':'Reference-based original sculptural interpretation; not a scan or measured anatomy.'}
(OUT/'hercules-repair-report.json').write_text(json.dumps(data,indent=2),encoding='utf8')
print('HERCULES STAGED',json.dumps(data),flush=True)
