"""Commit staged frontages only when verified source files are unchanged."""
import json,hashlib,shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'assets/blender';W=R/'public/models';C=R/'src/content';stage=O/'landmark-frontage-stage'
r=json.loads((stage/'receipt.json').read_text(encoding='utf8'))
for k,expected in r['oldFiles'].items():
    p=R/k
    assert p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==expected,'Source changed since staging: '+k
m=r['manifest']
assert hashlib.sha256((W/m['roof']['file']).read_bytes()).hexdigest()==r['roofSHA256Preserved']
for f in r['builds']:
    assert Path(f).name==f and (stage/f).is_file()
for f in r['exports']:
    assert Path(f).name==f and (stage/f).is_file()
for f in r['builds']:shutil.copy2(stage/f,O/f)
for f in r['exports']:shutil.copy2(stage/f,W/f)
m['landmarkFrontageCount']=r['buildingCount'];m['meshoptPrecisionBits']=24
(C/'florence-tiles.json').write_text(json.dumps(m,indent=2,ensure_ascii=False),encoding='utf8')
p=O/'city-manifest.json';cm=json.loads(p.read_text(encoding='utf8'));cm['tiles']=m['tiles'];cm['landmarkFrontageCount']=r['buildingCount'];p.write_text(json.dumps(cm,indent=2,ensure_ascii=False),encoding='utf8')
if 'pilot' in r['tiles']:
    t=r['tiles']['pilot'];p=O/'pilot-manifest.json';pm=json.loads(p.read_text(encoding='utf8'));pm.update({'glb_bytes':t['bytes'],'detail_triangles':t['triangles'],'landmarkFrontageCount':len(t['removedById'])});p.write_text(json.dumps(pm,indent=2,ensure_ascii=False),encoding='utf8')
(O/'landmark-frontages-integration.json').write_text(json.dumps({k:r[k] for k in ('roofSHA256Preserved','buildingCount','tiles')},indent=2,ensure_ascii=False),encoding='utf8')
print('COMMITTED',r['buildingCount'],len(r['tiles']))
