"""Restore the missing halves of source-identical cross-boundary OSM structures.
Keep existing original-city GLB portions unchanged. Complementary exact geometry,
same eave/roof swatch and no overlapping footprint/collider. Raw/source evidence.
"""
from pathlib import Path
# Reuse only documented public raster loading and robust roof helpers; not the
# main all-1932 refinement loop, so existing refinement data stays unchanged.
src=Path(__file__).with_name('refine_hill_buildings.py').read_text(encoding='utf8')
exec(src.split('# These named landmarks')[0])
# R,C,D,CITY,tiles,ortho,tags,region_samples,shape_mesh already defined.
from collections import Counter
from shapely.ops import unary_union
from shapely import make_valid
from shapely.strtree import STRtree
audit=json.loads((R/'docs/hill-seam-crossing-audit.json').read_text(encoding='utf8'));land=json.loads((C/'florence-landscape.json').read_text(encoding='utf8'));old={b['id']:b for b in CITY['buildings']};oldIx={b['id']:i for i,b in enumerate(CITY['buildings'])}
baseOld={b['id']:b['base'] for b in D['buildings'] if b['existing']}
palette=['#c59b7a','#dfbc91','#b99176','#ddc9a4','#ba8873','#e1cec0']
def polys(g):
 if g.is_empty:return []
 if g.geom_type=='Polygon':return [g]
 return [p for q in getattr(g,'geoms',[]) for p in polys(q)]
def rings(p):return [[[round(x,3),round(y,3)] for x,y in r.coords[:-1]] for r in [p.exterior,*p.interiors]]
def ground(x,n):
 dem=json.loads((C/'florence-hill-terrain.json').read_text(encoding='utf8'))['near']
 z=-n;i=math.floor((x-dem['x0'])/dem['step']);j=math.floor((z-dem['z0'])/dem['step'])
 if not(0<=i<dem['width']-1 and 0<=j<dem['height']-1):return 0
 a,b,c,d=[dem['values'][k] for k in [j*dem['width']+i,(j+1)*dem['width']+i,j*dem['width']+i+1,(j+1)*dem['width']+i+1]]
 if None in [a,b,c,d]:return 0
 u=(x-dem['x0'])/dem['step']-i;v=(z-dem['z0'])/dem['step']-j;h=a+(c-a)*u+(b-a)*v if u+v<=1 else d+(b-d)*(1-u)+(c-d)*(1-v);q=min(1,max(0,(z-335)/205));return max(0,h)*q*q*(3-2*q)
# Exact already-modelled structure footprints, no buffering along the old seam.
existing=[pg(r) if False else make_valid(Polygon(r[0],r[1:])) for b in CITY['buildings']+D['buildings'] if not b.get('existing') for r in b['polygons']]
et=STRtree(existing)
# Paths and public green/water must remain open. Exclude only real overlaps
# and reject long conflicting portions rather than making artificial roofs.
barriers=[]
for p in D['paths']:barriers.append(LineString(p['points']).buffer(p['width']/2+.20,quad_segs=2))
for p in D['greens']+land['green']:barriers.append(Polygon(p['rings'][0],p['rings'][1:]).buffer(0))
for p in land['water']:barriers.append(Polygon(p).buffer(.5))
bt=STRtree(barriers)
# Existing known landmarks use only complement, no replacement GLB.
accepted=[];rejected=[];stats=Counter();rec={}
# Cache terrain to avoid reparsing per point.
dt=json.loads((C/'florence-hill-terrain.json').read_text(encoding='utf8'))['near']
def gh(x,n):
 z=-n;i=math.floor((x-dt['x0'])/dt['step']);j=math.floor((z-dt['z0'])/dt['step'])
 if not(0<=i<dt['width']-1 and 0<=j<dt['height']-1):return 0
 a,b,c,d=[dt['values'][k] for k in [j*dt['width']+i,(j+1)*dt['width']+i,j*dt['width']+i+1,(j+1)*dt['width']+i+1]]
 if None in [a,b,c,d]:return 0
 u=(x-dt['x0'])/dt['step']-i;v=(z-dt['z0'])/dt['step']-j;h=a+(c-a)*u+(b-a)*v if u+v<=1 else d+(b-d)*(1-u)+(c-d)*(1-v);q=min(1,max(0,(z-335)/205));return max(0,h)*q*q*(3-2*q)
for q in audit['records']:
 id=q['id'];b=old[id];t=tags.get(id,{})
 if q['outsideMissing']<5:continue
 if t.get('building') in ('fort','military','roof','bridge','construction','ruins','demolished') or t.get('military') or t.get('amenity') in ('police','prison'):
  rejected.append({'id':id,'area':q['outsideMissing'],'reason':'non-solid fort / excluded category'});stats['rejectedNonSolid']+=1;continue
 if q['oldMatchesRawInside']<.92:
  rejected.append({'id':id,'area':q['outsideMissing'],'reason':'old geometry differs from same-ID raw source'});stats['rejectedSourceMatch']+=1;continue
 n=0
 for rings0 in q['missingPolygons']:
  p=make_valid(Polygon(rings0[0],rings0[1:]));p=p.difference(unary_union([existing[i] for i in et.query(p) if existing[i].intersects(p)]))
  if p.is_empty:continue
  blocked=unary_union([barriers[i] for i in bt.query(p) if barriers[i].intersects(p)])
  fraction=p.intersection(blocked).area/max(.01,p.area)
  # An outside raw structure conflicting substantially with a real walkway or
  # known garden is not restored in this safe pass.
  if fraction>.16:
   rejected.append({'id':id,'area':round(p.area,2),'reason':'public green/road overlap','fraction':round(fraction,3)});stats['rejectedPublicArea']+=1;continue
  p=p.difference(blocked)
  for piece in polys(p):
   if piece.area<8 or piece.buffer(-.55).is_empty:stats['rejectedTiny']+=1;continue
   ss,gg,total=region_samples(piece);cov=len(ss)/max(1,total)
   if len(ss)<12 or cov<.68 or np.median(ss-gg)<3.4:
    rejected.append({'id':id,'area':round(piece.area,2),'reason':'DSM insufficient roof evidence','coverage':round(cov,3)});stats['rejectedDSM']+=1;continue
   base=baseOld.get(id,0.0);actualBase=max(gh(x,y) for x,y in list(piece.exterior.coords)[:-1])
   if actualBase>base+6:
    rejected.append({'id':id,'area':round(piece.area,2),'reason':'steep terrain would require full building rebase'});stats['rejectedTerrain']+=1;continue
   eave=float(b['height'])+.055
   ref=float(np.percentile(gg,75));top=max(eave+.1,min(eave+max(4.5,b.get('roofRise',2)+3.5),float(np.percentile(ss,92)-ref)))
   # Same eave as old roof at former boundary, constrain outside roof to DSM samples.
   m,ns,err=shape_mesh(piece,eave,top,ref,3.6)
   # Existing left shell remains; no duplicate full structure. Collision is union of both pieces.
   iid='seam-'+id+'-'+str(n);n+=1
   color=b.get('roofColor') or swatch(piece)[0] or '#b48973'
   wall=b.get('building:colour')
   if not isinstance(wall,str) or not wall.startswith('#'):wall=palette[oldIx[id]%len(palette)]
   obj={'id':iid,'name':b.get('name',''),'height':round(top,3),'heightSource':'source-identical OSM seam complement; old eave + public DSM roof profile','base':round(base,2),'polygons':[rings(piece)],'existing':False,'seamSourceId':id,'roofColor':color}
   accepted.append(obj)
   anchor=obj['polygons'][0][0][0];key=iid+'@'+str(round(anchor[0]*1000))+','+str(round(anchor[1]*1000))
   rec[key]={'eave':eave,'top':top,'mesh':[m],'roofColor':color,'roofShapeSource':'DSM constrained seam-complement roof' if m else 'matching old eave, no stable profile','heightSource':obj['heightSource'],'confidence':'same source ID and measured roof evidence','tags':{'building':t.get('building','yes'),'building:colour':wall,'name':b.get('name','')},'frontages':[],'sourceId':id,'oldEaveM':b['height'],'newAreaM2':round(piece.area,2),'roofCoverage':round(cov,3),'dsmSamples':len(ss),'meshSamples':ns,'note':'Original old half retained, no duplicate footprint. Shared eave at exact former map clipping boundary; original old clipped roof remains approximate, no full original-model re-export.'}
   stats['restoredParts']+=1;stats['restoredAreaM2']+=piece.area;stats['roofMeshes']+=bool(m)
# Avoid duplication of separate municipal confirmed candidates with restored raw OSM.
stage=json.loads((R/'assets/blender/florence-hill-municipal-gapfill-stage.json').read_text(encoding='utf8'));uu=unary_union([Polygon(b['polygons'][0][0],b['polygons'][0][1:]) for b in accepted]);municipal=[]
for b in stage['buildings']:
 p=Polygon(b['polygons'][0][0],b['polygons'][0][1:])
 if p.intersection(uu).area>.1:stats['municipalSkippedOverlap']+=1;continue
 municipal.append(b);a=b['polygons'][0][0][0];k=b['id']+'@'+str(round(a[0]*1000))+','+str(round(a[1]*1000))
 rec[k]={'eave':b['eave'],'top':b['height'],'mesh':[],'roofColor':b['roofColor'],'roofShapeSource':'municipal residual roof rise proxy','heightSource':b['heightSource'],'confidence':'strong public DSM + orthophoto evidence','tags':{'building':'yes'},'frontages':[],'provenance':b['provenance']}
stats['restoredSourceIds']=len(set(b['seamSourceId'] for b in accepted));stats['restoredAreaM2']=round(stats['restoredAreaM2'],2);stats['municipalAccepted']=len(municipal);stats['municipalAreaM2']=round(sum(b['provenance']['areaM2'] for b in municipal),2)
out={'stats':dict(stats),'records':rec,'buildings':accepted+municipal,'rejected':rejected,'sources':stage['sources'],'notes':'Verified source-identical missing outside components, no duplication of original-city side. No re-export of old GLB; old cut roof eave remains approximate but new side matches same eave and color. Added conservative LiDAR-confirmed municipal residual where not overlapping. All true data only.'}
(R/'assets/blender/florence-hill-seam-restore-stage.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('SEAM RESTORE',dict(stats),flush=True)
print('REJECTIONS',rejected[:15],flush=True)

