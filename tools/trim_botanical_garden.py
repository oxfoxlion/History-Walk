"""Targeted botanical municipal residual correction. No other buildings edited."""
import bpy,bmesh,json,math,shutil
from pathlib import Path
from collections import defaultdict
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24
R=Path(__file__).resolve().parents[1];C=R/'src/content';OUT=R/'assets/blender';WEB=R/'public/models'
D=json.loads((C/'botanical-footprint-correction.json').read_text())
r=D['original'][0];bb=(min(p[0] for p in r),min(p[1] for p in r),max(p[0] for p in r),max(p[1] for p in r))
def area(r):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))/2
def inside(x,y,r):
 return sum((a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a,b in zip(r,r[1:]+r[:1]))%2==1
def orient(rs):
 return [r if (area(r)>0)==(i==0) else r[::-1] for i,r in enumerate(rs)]
segs=[]
for r in orient(D['original']):
 for a,b in zip(r,r[1:]+r[:1]):
  dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
  if L>.024:segs.append((a[0],a[1],dx/L,dy/L,L))
def matches(f,roof):
 c=f.calc_center_median();x,y=c.x,c.y;n=f.normal
 if not (bb[0]-.18<x<bb[2]+.18 and bb[1]-.18<y<bb[3]+.18):return False
 if roof:return inside(x,y,D['original'][0]) and not any(inside(x,y,r) for r in D['original'][1:])
 return any(-.03<=(x-a)*tx+(y-b)*ty<=L+.03 and -.006<=(x-a)*ty-(y-b)*tx<=.16 and n.x*ty-n.y*tx>.91 for a,b,tx,ty,L in segs)
blend=OUT/'florence-city-exteriors.blend';backup=OUT/'florence-city-exteriors.pre-botanical.blend'
if not backup.exists():shutil.copy2(blend,backup)
bpy.ops.wm.open_mainfile(filepath=str(blend))
manifest_path=C/'florence-tiles.json';manifest=json.loads(manifest_path.read_text())
def linear(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def rgba(c):
 return tuple(linear(int(c[i:i+2],16)/255) for i in (1,3,5))+(1,)
roofcolor=rgba(D['roofColor']);wallcolor=rgba('#c6b69d');trimcolor=rgba('#a89c83');darkcolor=rgba('#4f5754')
h=D['height']
def tris(o):return sum(max(1,len(f.vertices)-2) for f in o.data.polygons)
def edit(o,roof,removeOld,kept):
 bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update();before=tris(o);rm=[]
 if removeOld:rm=[f for f in bm.faces if matches(f,roof)]
 if rm:
  bmesh.ops.delete(bm,geom=rm,context='FACES')
  orphan=[v for v in bm.verts if not v.link_faces]
  if orphan:bmesh.ops.delete(bm,geom=orphan,context='VERTS')
 clr=bm.loops.layers.float_color.get('Color') or bm.loops.layers.float_color.new('Color')
 added=0
 def face(points,color):
  nonlocal added
  if len(points)<3:return
  verts=[bm.verts.new(p) for p in points]
  f=bm.faces.new(verts);added+=1
  for loop in f.loops:loop[clr]=color
 for p in kept:
  if roof:
   for t in p['triangles']:
    if area(t)<0:t=t[::-1]
    face([(x,y,h+.055) for x,y in t],roofcolor)
  else:
   for r in orient(p['rings']):
    for a,b in zip(r,r[1:]+r[:1]):
     dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
     if L<.025:continue
     tx,ty=dx/L,dy/L;nx,ny=ty,-tx
     def q(u,v,z0,z1,o,col):
      if v<=u or z1<=z0:return
      face([(a[0]+tx*t+nx*o,a[1]+ty*t+ny*o,z) for t,z in [(u,z0),(v,z0),(v,z1),(u,z1)]],col)
     q(0,L,0,h,0,wallcolor);q(0,L,0,.6,.025,trimcolor)
     q(0,L,h-.22,h,.045,trimcolor)
     if L>=2.8:
      n=max(1,round(L/3))
      for j in range(n):
       u=(j+.5)*L/n;w=min(.57,L/n*.22)
       for y in [1.25,4.2]:
        q(u-w-.08,u+w+.08,y-.07,min(h-.5,y+1.53),.065,trimcolor)
        q(u-w,u+w,y,min(h-.5,y+1.44),.088,darkcolor)
 bm.normal_update();bm.to_mesh(o.data);bm.free();o.data.update()
 return {'removedFaces':len(rm),'addedFaces':added,'beforeTriangles':before,'afterTriangles':tris(o)}
def export(o,file):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;p=WEB/file
 bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
 return {'file':file,'bytes':p.stat().st_size,'triangles':tris(o)}
report={};roof=bpy.data.objects['All city roofs']
report['roof']=edit(roof,True,True,D['kept']);assert report['roof']['removedFaces']>0
manifest['roof']=export(roof,manifest['roof']['file'])
oldkey=(math.floor((bb[0]+bb[2])/400),math.floor((bb[1]+bb[3])/400))
tiles=defaultdict(list)
for p in D['kept']:tiles[tuple(p['tile'])].append(p)
tiles.setdefault(oldkey,[])
for key,ps in tiles.items():
 ix,iy=key;file=f'florence-tile-{ix}-{iy}.glb';o=bpy.data.objects[f'Facade tile {ix} {iy}']
 report[file]=edit(o,False,key==oldkey,ps)
 if key==oldkey:assert report[file]['removedFaces']>0
 next(x for x in manifest['tiles'] if x['file']==file).update(export(o,file))
manifest['botanicalResidualCorrection']={'building':D['id'],'removedAreaM2':D['removedAreaM2'],'retainedAreaM2':D['remainingAreaM2']}
manifest_path.write_text(json.dumps(manifest,indent=2),encoding='utf8')
p=OUT/'city-manifest.json';m=json.loads(p.read_text());m.update({'roof':manifest['roof'],'tiles':manifest['tiles'],'roof_triangles':manifest['roof']['triangles'],'botanicalResidualCorrection':manifest['botanicalResidualCorrection']});p.write_text(json.dumps(m,indent=2),encoding='utf8')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
(OUT/'botanical-trim-report.json').write_text(json.dumps(report,indent=2))
print('BOTANICAL TRIM',report,flush=True)

