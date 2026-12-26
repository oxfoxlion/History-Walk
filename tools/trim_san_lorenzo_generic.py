"""Trim only the two San Lorenzo original footprints from generic roof and
facade tiles. Neighboring cloister, market and all other geometry remain.
"""
import bpy,bmesh,json,math,shutil
from pathlib import Path
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];O=R/'assets/blender';C=R/'src/content'
D=json.loads((O/'san-lorenzo-exterior-stage.json').read_text());city=json.loads((C/'florence.json').read_text(encoding='utf8'));ids=set(D['buildingIds'])
recs=[b for b in city['buildings'] if b['id'] in ids];assert len(recs)==2
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))*.5
def inside(x,y,r):return sum((a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a,b in zip(r,r[1:]+r[:1]))%2==1
items=defaultdict(list)
for b in recs:
 for rs in b['polygons']:
  ring=rs[0];bb=(min(p[0] for p in ring),min(p[1] for p in ring),max(p[0] for p in ring),max(p[1] for p in ring));key=(math.floor((bb[0]+bb[2])/400),math.floor((bb[1]+bb[3])/400));segs=[]
  for i,r in enumerate(rs):
   if (area(r)>0)!=(i==0):r=r[::-1]
   for a,z in zip(r,r[1:]+r[:1]):
    L=math.dist(a,z)
    if L>.025:segs.append((a[0],a[1],(z[0]-a[0])/L,(z[1]-a[1])/L,L))
  items[key].append((b['id'],rs,bb,segs))
bpy.ops.wm.open_mainfile(filepath=str(O/'florence-city-exteriors.blend'))
def tris(o):return sum(max(1,len(f.vertices)-2) for f in o.data.polygons)
def trim(o,records,roof):
 before=tris(o);bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update();removed=defaultdict(int);rm=[]
 for f in bm.faces:
  c=f.calc_center_median();x,y=c.x,c.y;n=f.normal
  for id,rs,bb,segs in records:
   if not(bb[0]-.3<=x<=bb[2]+.3 and bb[1]-.3<=y<=bb[3]+.3):continue
   if roof:match=inside(x,y,rs[0]) and not any(inside(x,y,r) for r in rs[1:])
   else:match=any(-.04<=(x-ax)*tx+(y-ay)*ty<=L+.04 and -.025<=(x-ax)*ty-(y-ay)*tx<=.30 and n.x*ty-n.y*tx>.88 for ax,ay,tx,ty,L in segs)
   if match:rm.append(f);removed[id]+=1;break
 if rm:
  bmesh.ops.delete(bm,geom=rm,context='FACES')
  orphan=[v for v in bm.verts if not v.link_faces];bmesh.ops.delete(bm,geom=orphan,context='VERTS')
  bm.to_mesh(o.data);o.data.update()
 bm.free()
 return {'before':before,'triangles':tris(o),'removed':dict(removed)}
def export(o,file):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;p=O/('san-lorenzo-stage-'+file)
 bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
 return p.stat().st_size
report={}
roof=bpy.data.objects['All city roofs'];p='florence-city-roofs.glb';q=trim(roof,[i for a in items.values() for i in a],True);assert q['removed'],q
q['bytes']=export(roof,p);report[p]=q
for (x,y),rs in items.items():
 p=f'florence-tile-{x}-{y}.glb';o=bpy.data.objects[f'Facade tile {x} {y}'];q=trim(o,rs,False);assert q['removed'],q
 q['bytes']=export(o,p);report[p]=q
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'florence-city-exteriors-san-lorenzo-staging.blend'))
(O/'san-lorenzo-generic-trim-stage.json').write_text(json.dumps(report,indent=2));print('SAN_LORENZO_TRIM',json.dumps(report),flush=True)
