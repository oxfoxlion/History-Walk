"""Build an illustrative storefront layer from official business coordinates.
Historic shop names are actual registry names, but storefront styles are original
approximations. Retail/food permit locations receive generic category signs.
Keeps the original Blender pilot and exports a separate lightweight GLB.
"""
from pathlib import Path
from collections import defaultdict
import json, random
import bpy
from io_scene_gltf2.io.exp import meshopt
meshopt.EXP_FILTER_BITS=24 # preserve centimetre-level facade separation in city coordinates

ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'src/content/florence-city-life.json').read_text(encoding='utf8'))
OUT=ROOT/'assets/blender'; WEB=ROOT/'public/models'
bpy.ops.wm.open_mainfile(filepath=str(OUT/'florence-street-pilot.blend'))
scene=bpy.context.scene; col=bpy.data.collections.new('05 Storefronts - municipal point data, illustrative facades');scene.collection.children.link(col)
scene['shop_source']='Comune di Firenze; Esercizi storici, Pubblici Esercizi, Commercio in sede fissa; CC BY 4.0'
scene['shop_note']='Real business points, nearby illustrative shopfront placements, not actual surveyed signage or business interiors.'
def linear(h):
    c=int(h,16)/255
    return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def mat(name,hexcol):
    m=bpy.data.materials.new('Shop | '+name);m.use_nodes=True
    c=tuple(linear(hexcol[i:i+2]) for i in (0,2,4))+(1,)
    m.diffuse_color=c
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=c;p.inputs['Roughness'].default_value=.8
    m.use_backface_culling=False
    return m
mats={n:mat(n,c) for n,c in {
    'Oak':'6c4f37','Dark recess':'2f302c','Window':'4c6367','Window glint':'9ba9a4',
    'Cream':'dfceaa','Forest':'3e5346','Burgundy':'753e3b','Navy':'3d4955',
    'Brass':'b99962','Warm fabric':'cda779','Olive fabric':'8c936d',
    'Red fabric':'b36c57','Display':'ad9674'
}.items()}
groups=defaultdict(lambda:[[],[]])
def face(m,points):
    if len(points)<3:return
    vs,fs=groups[m];n=len(vs);vs.extend(points);fs.append(tuple(range(n,len(vs))))
def sign_letters(text,center,width,height,tangent,normal):
    curve=bpy.data.curves.new('Temporary letters','FONT');curve.body=text;curve.align_x='CENTER';curve.align_y='CENTER';curve.size=1
    o=bpy.data.objects.new('Temporary letters',curve);col.objects.link(o)
    bpy.context.view_layer.update()
    evaluated=o.evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=evaluated.to_mesh()
    if len(mesh.vertices):
        vs=[v.co.copy() for v in mesh.vertices]
        x0,x1=min(v.x for v in vs),max(v.x for v in vs);y0,y1=min(v.y for v in vs),max(v.y for v in vs)
        scale=min(width/max(.001,x1-x0),height/max(.001,y1-y0))
        tx,ty=tangent;nx,ny=normal;cx,cy,cz=center
        av=[(cx+tx*(v.x-(x0+x1)/2)*scale+nx*v.z,cy+ty*(v.x-(x0+x1)/2)*scale+ny*v.z,cz+(v.y-(y0+y1)/2)*scale) for v in vs]
        for p in mesh.polygons:face('Cream',[av[i] for i in p.vertices])
    evaluated.to_mesh_clear();bpy.data.objects.remove(o,do_unlink=True);bpy.data.curves.remove(curve)

for i,s in enumerate(DATA['shops']['modeled']):
    cx,cy=s['wall'];tx,ty=s['tangent'];nx,ny=s['normal'];w=s['width'];left=-w/2;right=w/2
    hist=s['historical'];cat=s['category'].lower()
    is_food=s['source']=='pubblici_esercizi_od' or 'ristoranti' in cat
    sign_color=('Forest','Burgundy','Navy')[i%3]
    frame=('Oak','Forest','Oak','Burgundy')[i%4]
    def at(u,z,d):
        # Give the storefront and glazing real stand-off from the GIS facade.
        # The closest layers were separated by only millimetres, shimmering
        # when viewed obliquely. Keep the awning projection unchanged.
        if d<=.30:d=.27+(d-.155)*2.0
        return (cx+tx*u+nx*d,cy+ty*u+ny*d,z)
    def q(m,a,b,c,d,offset):
        if b>a and d>c:face(m,[at(a,c,offset),at(b,c,offset),at(b,d,offset),at(a,d,offset)])
    # A deep storefront surround covers the provisional ground-floor window
    # layout. Painted timber panels and darker glazing remain lightweight.
    q('Cream',left,right,.045,2.99,.155)
    q(frame,left+.09,right-.09,.08,2.85,.182)
    split=left+w*.37
    q('Dark recess',left+.20,split-.045,.12,2.35,.205)
    q('Dark recess',split+.055,right-.20,.38,2.35,.205)
    q('Window',left+.30,split-.14,1.05,2.20,.225)
    q('Window',split+.13,right-.29,.52,2.20,.225)
    q(frame,left+.23,split-.07,.16,.98,.238)
    q('Brass',split-.22,split-.16,.93,1.04,.26)
    q(frame,split+.075,right-.22,.43,.60,.238)
    q('Cream',left+.09,right-.09,.08,.21,.246)
    for j in range(1,3):
        u=split+(right-split)*j/3
        q(frame,u-.028,u+.028,.56,2.20,.245)
    q(frame,split+.09,right-.25,1.78,1.82,.245)
    # A softly colored glint and miniature display silhouettes in the window.
    for j in range(2):
        u=split+.16+(right-split-.32)*(j+.35)/2
        q('Window glint',u,u+.045,.72,2.19,.248)
    for j in range(3):
        u=split+.17+(right-split-.42)*j/3
        q('Display',u,u+.16,.58,.78+.08*(j%2),.249)
    q('Cream',left+.035,right-.035,2.42,2.94,.245)
    q(sign_color,left+.09,right-.09,2.47,2.89,.268)
    label=s['label']
    sign_letters(label,at(0,2.68,.280),w-.25,.245,(tx,ty),(nx,ny))
    # A conservative, original cloth awning only for food/drink locations.
    if is_food:
        stripe_count=8
        for j in range(stripe_count):
            a=left+.015+(right-left-.03)*j/stripe_count
            b=left+.015+(right-left-.03)*(j+1)/stripe_count
            m='Warm fabric' if j%2 else ('Red fabric' if i%2 else 'Olive fabric')
            face(m,[at(a,2.96,.3),at(b,2.96,.3),at(b,2.66,.95),at(a,2.66,.95)])
            q(m,a,b,2.53,2.66,.95)
        # Slim support edges above head height (no blocking the path).
        face('Brass',[at(left,2.96,.30),at(left+.035,2.96,.30),at(left+.035,2.66,.95),at(left,2.66,.95)])
        face('Brass',[at(right-.035,2.96,.30),at(right,2.96,.30),at(right,2.66,.95),at(right-.035,2.66,.95)])

objects=[]
for m,(vs,fs) in groups.items():
    mesh=bpy.data.meshes.new('Storefront | '+m);mesh.from_pydata(vs,[],fs);mesh.update()
    o=bpy.data.objects.new('Storefront | '+m,mesh);col.objects.link(o);o.data.materials.append(mats[m]);objects.append(o)
for o in bpy.context.selected_objects:o.select_set(False)
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.context.preferences.filepaths.save_version=0
blend=OUT/'florence-street-shops.blend';glb=WEB/'florence-street-shops.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')
stats={'storefronts':len(DATA['shops']['modeled']),'historic_names':sum(s['historical'] for s in DATA['shops']['modeled']),'materials':len(objects),'triangles':sum(sum(max(1,len(p.vertices)-2) for p in o.data.polygons) for o in objects),'glb_bytes':glb.stat().st_size,'blend_bytes':blend.stat().st_size}
(OUT/'shops-manifest.json').write_text(json.dumps(stats,indent=2),encoding='utf8')
print('SHOP_STATS '+json.dumps(stats))
