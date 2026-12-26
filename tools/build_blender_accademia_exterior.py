"""Via Ricasoli Accademia entrance: original facade relief on mapped existing
OSM relation 1583912, no replacement city footprint or photograph texture.
References: official 2025 Social History p.5 and 2024 restoration report.
"""
from pathlib import Path
import math,json,bpy
from mathutils import Vector,Matrix
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];OUT=R/'assets'/'blender';WEB=R/'public'/'models'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.unit_settings.system='METRIC'
a=Vector((231.998,721.612));b=Vector((258.553,772.91));c=Vector((284.786,823.033));u=(b-a).normalized();v=(c-b).normalized();L=(b-a).length
def wall(s):
 p=a+u*s if s<=L else b+v*(s-L);t=u if s<=L else v
 n=Vector((-t.y,t.x))
 return p,t,n
def P(s,d,z):
 p,t,n=wall(s);return(p.x+n.x*d,p.y+n.y*d,z)
M={};B={}
def mat(n,h,metal=0,rough=.68):
 vals=[int(h.lstrip('#')[i:i+2],16)/255 for i in(0,2,4)];rgb=tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in vals)+(1,)
 m=bpy.data.materials.new(n);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=rgb;bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal;m.diffuse_color=rgb;M[n]=m
for n,h,me in[('plaster','#dfd3b7',0),('plaster-low','#d5c6a7',0),('stone','#a5a49a',0),('stone-dark','#898c83',0),('stone-light','#c5c1ae',0),('wood','#845637',0),('wood-shadow','#513824',0),('wood-light','#a16d40',0),('dark','#2c332f',0),('glass','#576d72',0),('frame','#5f5b4a',0),('iron','#343b37',.25),('terra','#925e40',0),('tile','#af754e',0),('navy','#294966',0),('navy-light','#416787',0),('text','#eee9cd',0),('brass','#bba35a',.35),('flag-green','#40834b',0),('flag-white','#f2eee1',0),('flag-red','#b94d48',0),('flag-blue','#315993',0),('flag-yellow','#ead362',0)]:mat(n,h,me)
def add(n,v,f):
 a,b=B.setdefault(n,([],[]));off=len(a);a.extend(v);b.extend(tuple(i+off for i in p) for p in f)
def box(n,s,d,z,w,dep,h):
 v=[P(s+sx*w/2,d+sy*dep/2,z+sz*h/2) for sx,sy,sz in[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 add(n,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def sheet(n,p):add(n,p,[tuple(range(len(p)))])
def pipe(n,a,b,r1,r2=None):
 a,b=Vector(a),Vector(b);axis=(b-a).normalized();u=axis.cross(Vector((0,0,1)))
 if u.length<.001:u=axis.cross(Vector((1,0,0)))
 u.normalize();v=axis.cross(u).normalized();r2=r1 if r2 is None else r2;N=12
 pts=[tuple(p+rr*(math.cos(i*2*math.pi/N)*u+math.sin(i*2*math.pi/N)*v)) for p,rr in[(a,r1),(b,r2)] for i in range(N)]
 add(n,pts,[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)])
texts=[]
def label(txt,s,d,z,size,width=None):
 curve=bpy.data.curves.new('Accademia label '+txt,'FONT');curve.body=txt;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER';curve.extrude=.001
 ob=bpy.data.objects.new('Accademia label '+txt,curve);S.collection.objects.link(ob)
 p,t,n=wall(s)
 rot=Matrix(((-t.x,0,n.x),(-t.y,0,n.y),(0,1,0)))
 ob.rotation_euler=rot.to_euler();ob.location=P(s,d,z);ob.data.materials.append(M['text'])
 bpy.context.view_layer.update()
 if width and ob.dimensions.length>0:
  loc=ob.scale.copy()
  textwidth=max(curve.size*len(txt)*.51,.001)
  if textwidth>width:ob.scale*=width/textwidth
 texts.append(ob)
s0,s1=22.7,64.5; center=(s0+s1)/2; H=11.78
# Full relief strip projects beyond generic facade panels by >7cm, preserving
# collision and building height; break at existing footprint vertex.
for lo,hi in[(s0,L),(L,s1)]:
 box('plaster',(lo+hi)/2,.235,H/2,hi-lo,.18,H)
 box('plaster-low',(lo+hi)/2,.345,1.93,hi-lo,.04,3.86)
 box('stone',(lo+hi)/2,.365,.18,hi-lo,.09,.36)
 box('stone-light',(lo+hi)/2,.385,3.94,hi-lo,.12,.14)
 box('stone',(lo+hi)/2,.40,4.10,hi-lo,.11,.12)
 box('wood-shadow',(lo+hi)/2,.49,11.42,hi-lo,.53,.18)
 box('terra',(lo+hi)/2,.70,11.66,hi-lo,.89,.20)
# Timber exposed soffit rafters and terracotta overhang, photograph-informed.
for j in range(math.floor((s1-s0)/.34)):
 p=s0+(j+.5)*.34
 box('wood-shadow',p,.71,11.26,.075,.88,.20)
 box('wood',p,.74,11.36,.07,.94,.13)
 pipe('terra',P(p,.26,11.77),P(p,1.13,11.65),.085,.068)
# Pietra serena framed square windows at two levels, several infilled.
bays=[25.7,30.9,35.65,40.6,45.65,50.8,55.86,61.0]
windows_top={0:True,1:True,2:False,3:True,4:True,5:True,6:True,7:False}
windows_mid={0:False,1:False,2:False,3:True,4:True,5:True,6:True,7:False}
def window(s,z,w,h,active):
 box('stone',s,.365,z,w+.38,.11,h+.38)
 box('stone-dark',s,.431,z,w+.18,.035,h+.18)
 box('glass' if active else 'plaster-low',s,.465,z,w,.046,h)
 if active:
  for ss in[-w/2+.04,w/2-.04,0]:box('frame',s+ss,.50,z,.055,.045,h)
  for zz in[-h/2+.04,h/2-.04,0]:box('frame',s,.50,z+zz,w,.045,.054)
  for ss in[-w*.24,w*.24]:box('glass',s+ss,.527,z-h*.19,w*.35,.016,h*.18)
 box('stone-light',s,.52,z-h/2-.17,w+.31,.15,.10)
for i,s in enumerate(bays):
 window(s,9.43,1.48,1.50,windows_top[i]);window(s,6.72,1.44,1.12,windows_mid[i])
# Portal frames and carved timber double doors with grille transoms.
def door(s,w,h,marked=False):
 z=h/2
 box('stone',s,.382,z,w+.47,.16,h+.25)
 box('stone-dark',s,.47,z,w+.20,.042,h)
 box('wood-shadow',s,.506,z,w,.07,h-.14)
 woodH=h*.62
 box('wood',s,.555,woodH/2,w-.14,.055,woodH-.09)
 for ss in[-w*.25,w*.25]:
  for j in range(3):
   zz=.37+j*(woodH-.62)/3
   ww=w*.38;hh=(woodH-.62)/3*.79
   box('wood-light',s+ss,.598,zz,ww,.07,hh)
   box('wood-shadow',s+ss,.641,zz,ww-.12,.04,hh-.10)
   box('wood',s+ss,.668,zz,ww-.20,.025,hh-.18)
 box('wood-shadow',s,.675,woodH/2,.036,.025,woodH)
 box('brass',s-.13,.701,1.07,.037,.038,.09);box('brass',s+.13,.701,1.07,.037,.038,.09)
 # Deep gridded transom, diagonal diamonds.
 zt=woodH+(h-woodH)*.48;th=h-woodH-.15
 box('glass',s,.568,zt,w-.15,.045,th)
 for ss in[-w*.31,0,w*.31]:box('frame',s+ss,.605,zt,.045,.038,th)
 for zz in[-th*.33,0,th*.33]:box('frame',s,.605,zt+zz,w-.14,.038,.042)
 w0=w-.15
 for j in range(-3,4):
  m=j*w0/5
  aa=max(-w0/2,m-th*.38);bb=min(w0/2,m+th*.38)
  if bb>aa:
   pipe('iron',P(s+aa,.642,zt-th*.42),P(s+bb,.642,zt+th*.42),.013)
   pipe('iron',P(s+bb,.644,zt-th*.42),P(s+aa,.644,zt+th*.42),.013)
 box('stone-light',s,.58,.065,w+.28,.34,.13)
 if marked:
  box('navy',s,.675,woodH+.055,w+.10,.13,.27)
  label('GALLERIA DELL’ACCADEMIA',s,.746,woodH+.065,.134,w-.08)
  box('navy',s+1.4,.49,1.29,.65,.08,.42);label('INGRESSO',s+1.4,.535,1.29,.12,.60)
for i,s in enumerate(bays):
 if i in[0,3]:window(s,1.64,1.35,2.23,False)
 else:door(s,2.16 if i==1 else 1.85,3.63,i in[2,6])
# Tall dark blue museum banners; original graphic/type only, no photo.
for s in [33.30,58.75]:
 box('navy',s,.53,6.50,1.12,.075,5.21)
 box('navy-light',s,.575,7.15,.94,.016,3.38)
 for ss in[-.43,.43]:box('navy',s+ss,.612,6.55,.033,.017,4.97)
 label('GALLERIA',s,.605,4.32,.16,.96);label('DELL’ACCADEMIA',s,.61,4.08,.09,.98)
 label('FIRENZE',s,.613,3.89,.16,.91)
# Dark metal drainpipes and small projecting black heritage lamp.
for s in [27.2,43.8,57.15,63.7]:
 pipe('iron',P(s,.61,.48),P(s,.61,10.96),.056)
 pipe('iron',P(s,.61,10.96),P(s,.92,11.32),.058)
 for z in[2.6,6.1,9.65]:box('iron',s,.42,z,.14,.18,.07)
ls=41.9;pipe('iron',P(ls,.39,4.69),P(ls,.93,4.94),.035)
box('iron',ls,.94,4.80,.30,.28,.12);box('navy-light',ls,.94,4.62,.22,.20,.30);box('iron',ls,.94,4.39,.27,.24,.08)
# Italian and EU flags from original geometry, simple rectangular cloth folds.
for j,s in enumerate([31.25,31.95]):
 d0=.46;z=10.2;pipe('iron',P(s,d0,z),P(s,1.75,z+.78),.025)
 # Flag hangs in a three-panel folded cloth.
 cols=['flag-green','flag-white','flag-red'] if j==0 else ['flag-blue']*3
 for i in range(3):
  u0=i/3;u1=(i+1)/3
  def f(u,v):return P(s+.12*u,1.72-u*.74+.06*math.sin(u*math.pi*3),z+.76-v*.92-u*.40)
  sheet(cols[i],[f(u0,0),f(u1,0),f(u1,1),f(u0,1)])
 if j==1:
  for k in range(12):
   t=k*math.pi/6;uu=.52+.23*math.cos(t);vv=.48+.21*math.sin(t)
   def p(u,vv):return P(s+.13*u,1.725-u*.74+.06*math.sin(u*math.pi*3),z+.76-vv*.92-u*.40)
   sheet('flag-yellow',[p(uu-.018,vv),p(uu,vv-.027),p(uu+.018,vv),p(uu,vv+.027)])
# Batches and convert font signs to geometry for runtime.
objects=[]
for n,(v,f) in B.items():
 mesh=bpy.data.meshes.new('Via Ricasoli | '+n);mesh.from_pydata(v,[],f);mesh.update();o=bpy.data.objects.new('Via Ricasoli | '+n,mesh);S.collection.objects.link(o);o.data.materials.append(M[n]);objects.append(o)
for o in texts:
 for oo in S.objects:oo.select_set(False)
 o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');objects.append(bpy.context.object)
for o in S.objects:o.select_set(o in objects)
bpy.context.view_layer.objects.active=objects[0];bpy.context.preferences.filepaths.save_version=0
S['note']='Original geometry; OSM mapped street frontage and approximate current doorway proportions per museum 2025 Social History p5. Not a surveyed façade.'
blend=OUT/'florence-accademia-exterior.blend';glb=WEB/'florence-accademia-exterior.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
stat={'file':glb.name,'bytes':glb.stat().st_size,'buildingId':'osmR1583912','entry':{'x':254.5,'z':-772.8,'radius':5.5},'address':'Via Ricasoli 58/60, Firenze','streetSource':'https://www.openstreetmap.org/relation/1583912','entranceAddressNodes':['https://www.openstreetmap.org/node/2361894910','https://www.openstreetmap.org/node/2361901178'],'sources':[{'title':'Museum social history, p.5 publicly available façade reference','url':'https://www.galleriaaccademiafirenze.it/wp-content/uploads/2025/02/Galleria-Accademia-Fi-Social-History.pdf'},{'title':'Official façade restoration','url':'https://www.galleriaaccademiafirenze.it/news/lavori-di-restauro-della-facciata-del-museo/'},{'title':'Official address','url':'https://www.galleriaaccademiafirenze.it/en/visit/'}]}
(OUT/'accademia-exterior-manifest.json').write_text(json.dumps(stat,indent=2),encoding='utf8');(R/'src/content/accademia-exterior.json').write_text(json.dumps(stat,indent=2),encoding='utf8')
# Render original geometry; no embedded photographs.
S.world=bpy.data.worlds.new('Preview');S.world.color=(.32,.32,.32);S.render.engine='BLENDER_WORKBENCH';S.display.shading.light='STUDIO';S.display.shading.color_type='MATERIAL';S.display.shading.show_cavity=True;S.display.shading.cavity_type='BOTH'
cam=bpy.data.cameras.new('Facade preview');ob=bpy.data.objects.new('Facade preview',cam);S.collection.objects.link(ob);p,t,n=wall(44.0);ob.location=(p.x+n.x*39,p.y+n.y*39,9);ob.rotation_euler=(Vector((p.x,p.y,5.7))-ob.location).to_track_quat('-Z','Y').to_euler();S.camera=ob;cam.lens=31;S.render.resolution_x=1200;S.render.resolution_y=600;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.filepath=str(OUT/'accademia-exterior-preview.png');S.render.threads=2;bpy.ops.render.render(write_still=True)
print('ACCADEMIA_EXTERIOR',json.dumps(stat),flush=True)

