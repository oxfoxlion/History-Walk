"""Extract the same real window apertures used by the authored corridor geometry.
This is a deterministic pure-Python projection for conservative visibility culling."""
from pathlib import Path
import json,math
from collections import defaultdict
ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'assets/blender/vasari-scene-data.json').read_text(encoding='utf8'));P=D['path'];R=D['floor']
s=(ROOT/'tools/build_blender_vasari.py').read_text(encoding='utf8')
exec(s[s.index('def area'):s.index('# Main joined')])
exec(s[s.index('sgn=1 if'):s.index('# Physical 24cm')])
boxes=[]
for i,a,b,L,u,n in edges:
 mid=amid(a,b);is_garden=(mid[0]-P[-1][0])*D['endDir'][0]+(mid[1]-P[-1][1])*D['endDir'][1]>-1.5 and nearest(mid)[1]>D['length']-3
 if is_garden:continue
 cursor=0
 for t,d,central in sorted(windows[i]):
  hw=min(.96 if central else .60,t-.15,L-t-.15)
  if hw<.34:continue
  lo,hi=t-hw,t+hw;jamb=.88;top=3.10 if central else 2.78
  if lo<cursor+.08:continue
  pts=[pos(a,u,n,k,offset,h) for k in [lo-.14,hi+.14] for offset in [-.2,.4] for h in [jamb-.12,top+.12]]
  game=[(x,z,-y) for x,y,z in pts]
  boxes.append({'min':[round(min(v[i] for v in game),4) for i in range(3)],'max':[round(max(v[i] for v in game),4) for i in range(3)]})
  cursor=hi
# Open garden landing is conservatively always exposed from nearby (not the corridor's 73 windows).
out={'windowBoxes':boxes,'gardenEnd':[P[-1][0],-P[-1][1]],'note':'Exact window aperture bounds from the same game geometry generator, padded by a conservative 12–40 cm; no survey claim.'}
(ROOT/'src/content/vasari-window-apertures.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print('WINDOW VISIBILITY BOUNDS',len(boxes))
