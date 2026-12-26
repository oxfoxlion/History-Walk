from pathlib import Path
p=Path('tools/build_blender_duomo.py');s=p.read_text(encoding='utf8')
changes=[
 ('import bpy\nimport sys','import bpy\nimport os\nimport sys'),
 ('from giotto_portal_geometry import giotto_portal','from giotto_portal_geometry import giotto_portal\nfrom giotto_relief_geometry import tower_reliefs,sources as relief_sources\nfrom giotto_base_overlap_cleanup import clean_giotto_base'),
 ("DATA=json.loads((ROOT/'src/content/florence.json').read_text())","DATA=json.loads((ROOT/'src/content/florence.json').read_text(encoding='utf8'))"),
 (" 'Gold':'d6ad55','Roof lead':'81918b','Piazza stone':'b7ac99'"," 'Gold':'d6ad55','Roof lead':'81918b','Piazza stone':'b7ac99',\n 'Relief ivory':'d7cfc1','Relief light':'e8deca','Relief recess':'a79b8c','Blue majolica':'426a83'"),
 ("TX,TY=geo['center']","tower_start={m:len(fs) for m,(vs,fs) in groups.items()}\nTX,TY=geo['center']"),
 ("for z in [3,9,19,29]:","for z in [19,29]:"),
 ("# Baptistery octagonal cap follows the GIS footprint; decorative roof and marble.","reliefs=tower_reliefs(face,TX,TY,W,U)\nassert len(reliefs)==54\nbase_cleanup=clean_giotto_base(groups,tower_start,TX,TY)\nprint('GIOTTO_BASE_CLEANUP',json.dumps(base_cleanup),flush=True)\n# Baptistery octagonal cap follows the GIS footprint; decorative roof and marble."),
 ("blend=OUT/'florence-duomo-exterior.blend';glb=WEB/'florence-duomo-exterior.glb'","stage=os.getenv('GIOTTO_STAGE')=='1'\nblend=OUT/('florence-duomo-exterior.giotto-staged.blend' if stage else 'florence-duomo-exterior.blend')\nglb=(OUT/'florence-duomo-exterior.giotto-staged.glb' if stage else WEB/'florence-duomo-exterior.glb')"),
 ("(OUT/'duomo-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')","manifest['giottoReliefs']={'hexagonal':26,'lozenge':28,'approximateOriginalGeometry':True,'sources':relief_sources,'baseCleanup':base_cleanup}\n(OUT/('duomo-manifest.giotto-staged.json' if stage else 'duomo-manifest.json')).write_text(json.dumps(manifest,indent=2),encoding='utf8')\n(OUT/'giotto-relief-panels.json').write_text(json.dumps({'panels':reliefs,'sources':relief_sources,'note':'Reconstructed iconographic subjects and order; not surveyed or scanned. Originals in Opera Museum, exterior replicas.'},indent=2),encoding='utf8')")
]
for a,b in changes:
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b,1)
p.write_text(s,encoding='utf8',newline='')
p=Path('tools/giotto_relief_geometry.py');s=p.read_text(encoding='utf8');s=s.replace("if side==0 and row==0 and i==3:u=-.18","if side==0 and row==0 and i==3:u=-.30");p.write_text(s,encoding='utf8',newline='')
