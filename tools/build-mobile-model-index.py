"""Read authored GLB bounds and meshopt-decoded buffer sizes for mobile streaming."""
from pathlib import Path
import json, struct, itertools, math
ROOT=Path(__file__).resolve().parents[1]
MODELS=ROOT/'public/models'
LANDMARKS=[
 'florence-street-pilot.glb','florence-street-shops.glb','florence-duomo-exterior.glb',
 'florence-historic-landmarks.glb','florence-uffizi-exterior.glb','florence-arno-facades.glb',
 'florence-pitti-palace.glb','florence-novella-basilica.glb','florence-san-lorenzo-exterior.glb',
 'florence-smn-station.glb','florence-smn-terminal.glb','florence-mercato-centrale.glb',
 'florence-accademia-exterior.glb','florence-signoria-statues.glb','florence-signoria-edicola.glb',
 'florence-smn-edicola.glb','florence-piazzale-david.glb','florence-david.glb','florence-city-roofs.glb']
def transform(node,p):
    if 'matrix' in node:
        m=node['matrix'];return [sum(m[c*4+r]*p[c] for c in range(3))+m[12+r] for r in range(3)]
    v=[a*b for a,b in zip(p,node.get('scale',[1,1,1]))]
    q=node.get('rotation',[0,0,0,1]);x,y,z,w=q
    uv=[y*v[2]-z*v[1],z*v[0]-x*v[2],x*v[1]-y*v[0]]
    uuv=[y*uv[2]-z*uv[1],z*uv[0]-x*uv[2],x*uv[1]-y*uv[0]]
    return [v[i]+2*(w*uv[i]+uuv[i])+node.get('translation',[0,0,0])[i] for i in range(3)]
def info(name):
    path=MODELS/name
    with path.open('rb') as f:
        assert f.read(4)==b'glTF';f.read(8)
        length,kind=struct.unpack('<II',f.read(8));assert kind==0x4e4f534a
        doc=json.loads(f.read(length))
    boxes=[];triangles=0
    def node_bounds(idx,parents):
        nonlocal triangles
        n=doc['nodes'][idx];chain=[n]+parents
        if 'mesh' in n:
            pts=[]
            for prim in doc['meshes'][n['mesh']]['primitives']:
                a=doc['accessors'][prim['attributes']['POSITION']]
                triangles+=doc['accessors'][prim['indices']]['count']//3 if 'indices' in prim else a['count']//3
                for corner in itertools.product(*zip(a['min'],a['max'])):
                    p=corner
                    for t in chain:p=transform(t,p)
                    pts.append(p)
            if pts:boxes.append([round(min(p[0] for p in pts),1),round(min(p[2] for p in pts),1),round(max(p[0] for p in pts),1),round(max(p[2] for p in pts),1)])
        for child in n.get('children',[]):node_bounds(child,chain)
    for idx in doc['scenes'][doc.get('scene',0)]['nodes']:node_bounds(idx,[])
    return {'file':name,'bytes':path.stat().st_size,'decoded':sum(v['byteLength'] for v in doc.get('bufferViews',[])),'triangles':triangles,'boxes':boxes}
out={'landmarks':[info(n) for n in LANDMARKS],'tiles':[dict((k,v) for k,v in info(p.name).items() if k!='boxes') for p in sorted(MODELS.glob('florence-tile-*.glb'))]}
(ROOT/'src/content/mobile-model-index.json').write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8')
print('Desktop permanent models:',len(out['landmarks']), 'decoded MB:',round(sum(x['decoded'] for x in out['landmarks'])/1e6,2),'triangles:',sum(x['triangles'] for x in out['landmarks']))
