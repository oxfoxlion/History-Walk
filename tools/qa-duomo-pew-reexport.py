"""Checks that only the intended pew mesh batches change on reexport."""
from pathlib import Path
from hashlib import sha256
import struct,json,sys
root=Path(__file__).resolve().parents[1]
glb=root/'public/models/florence-duomo-interior.glb';raw=glb.read_bytes()
n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);bin0=20+n+8;payload=raw[bin0:]
def digest(d):return sha256(d).hexdigest()
def view(i):
 v=j['bufferViews'][i];c=v.get('extensions',{}).get('EXT_meshopt_compression',v)
 start=c.get('byteOffset',0);return digest(payload[start:start+c['byteLength']])
def accessor(i):
 a=j['accessors'][i];return {'count':a['count'],'componentType':a['componentType'],'type':a['type'],'hash':view(a['bufferView'])}
meshes={m['name']:[{'material':j['materials'][p['material']]['name'],'attributes':{k:accessor(a) for k,a in p['attributes'].items()},'indices':accessor(p['indices'])} for p in m['primitives']] for m in j['meshes']}
snapshot={'meshes':meshes,'imageHashes':{str(i):view(im['bufferView']) for i,im in enumerate(j.get('images',[])) if 'bufferView' in im},'collisionHash':digest((root/'src/content/duomo-interior.json').read_bytes()),'frescoSourceHash':digest((root/'public/textures/duomo-dome-fresco.jpg').read_bytes()),'extensions':j.get('extensionsUsed',[])}
before=root/'assets/qa-duomo-pews-before-signatures.json'
if '--before' in sys.argv:
 before.write_text(json.dumps(snapshot,indent=2));print('Saved pre-fix material signatures:',len(meshes));sys.exit()
old=json.loads(before.read_text());assert set(old['meshes'])==set(meshes),'mesh set changed'
changed=[k for k,v in meshes.items() if old['meshes'][k]!=v]
assert set(changed)=={'Interior | Wood','Interior | Pier dark'},changed
for name in meshes:
 for p,q in zip(meshes[name],old['meshes'][name]):
  assert p['indices']['count']==q['indices']['count'],name
  assert {k:a['count'] for k,a in p['attributes'].items()}=={k:a['count'] for k,a in q['attributes'].items()},name
for key in ('imageHashes','collisionHash','frescoSourceHash','extensions'):assert snapshot[key]==old[key],key
print('PASS unchanged',len(meshes)-len(changed),'material batches, all topology counts, artwork/image, collision and meshopt extension. Changed only',changed)
