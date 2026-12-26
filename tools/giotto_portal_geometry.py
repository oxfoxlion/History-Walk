"""Authored east-side marble portal: based on public photographic proportions, not copied imagery.
Functions receive local Three x,y,z. Exterior caller transforms origins to EPSG:3003 Blender coordinates.
"""
import math
def giotto_portal(face,box,cz,wall=6.55,detail=True):
 # Actual rectangular opening beneath pointed tympanum. Columns and capitals flank it.
 # All geometry outside clear 1.60m width / 2.95m height.
 M='Carrara marble';P='Pink marble';G='Prato green';B='Bronze portal';D='Shadowed stone'
 def quad(m,x,z0,z1,y0,y1):
  face(m,[(x,y0,z0),(x,y0,z1),(x,y1,z1),(x,y1,z0)])
 def archband(m,x,r0,r1,base,top0,top1):
  # angular, nested pointed Gothic gable, many small stepped voussoirs
  def profile(r,top):
   return [(cz-r+t*r,base+(top-base)*(1-(1-t)**1.5)) for t in [i/16 for i in range(17)]]+[(cz+t*r,base+(top-base)*(1-t**1.5)) for t in [i/16 for i in range(1,17)]]
  a=profile(r0,top0);b=profile(r1,top1)
  for i in range(len(a)-1):face(m,[(x,a[i][1],a[i][0]),(x,a[i+1][1],a[i+1][0]),(x,b[i+1][1],b[i+1][0]),(x,b[i][1],b[i][0])])
 def ell(m,c,r,n=12,rows=8):
  x,y,z=c;rx,ry,rz=r
  for j in range(rows):
   p0=-math.pi/2+math.pi*j/rows;p1=-math.pi/2+math.pi*(j+1)/rows
   for i in range(n):
    a=i*math.tau/n;b=(i+1)*math.tau/n
    def pos(p,q):return (x+rx*math.cos(p)*math.cos(q),y+ry*math.sin(p),z+rz*math.cos(p)*math.sin(q))
    face(m,[pos(p0,a),pos(p0,b),pos(p1,b),pos(p1,a)])
 # jambs recessed in opening, moulded pilasters
 for side in [-1,1]:
  z=cz+side*.97
  box(M,wall+.10,1.55,z,.52,3.10,.30);box(P,wall+.38,1.55,z,.10,2.70,.13)
  z=cz+side*1.45
  box(G,wall+.03,2.72,z,.38,5.44,.36)
  box(M,wall+.30,2.72,z,.42,5.12,.31)
  for yy in [.18,.39,3.03,3.24,5.18,5.39]:
   box(M,wall+.25,yy,z,.64,.15,.53)
 # lintel and moulding above clear doorway
 for y,w,h,d,m in [(3.10,2.18,.23,.55,M),(3.29,2.90,.15,.63,M),(3.45,2.64,.14,.55,P)]:
  box(m,wall+.23,y,cz,d,h,w)
 # relief backing inside pointed gable, separate bands and pink outer triangular field
 face(P,[(wall+.15,3.46,cz-1.43),(wall+.15,3.46,cz+1.43),(wall+.15,5.75,cz)])
 face(M,[(wall+.21,3.48,cz-1.10),(wall+.21,3.48,cz+1.10),(wall+.21,5.28,cz)])
 archband(M,wall+.34,1.0,1.20,3.48,5.08,5.40)
 archband(P,wall+.38,1.20,1.34,3.48,5.40,5.63)
 archband(M,wall+.42,1.34,1.48,3.48,5.63,5.83)
 # circular Agnus Dei medallion, relief animal silhouette reads as sculpture
 for i in range(32):
  a=i*math.tau/32;b=(i+1)*math.tau/32
  face(M,[(wall+.47,4.15+.48*math.sin(a),cz+.48*math.cos(a)),(wall+.47,4.15+.48*math.sin(b),cz+.48*math.cos(b)),(wall+.47,4.15+.39*math.sin(b),cz+.39*math.cos(b)),(wall+.47,4.15+.39*math.sin(a),cz+.39*math.cos(a))])
  face(P,[(wall+.46,4.15,cz),(wall+.46,4.15+.39*math.sin(a),cz+.39*math.cos(a)),(wall+.46,4.15+.39*math.sin(b),cz+.39*math.cos(b))])
 ell(M,(wall+.51,4.12,cz),(.075,.14,.23))
 ell(M,(wall+.53,4.26,cz+.20),(.08,.09,.09))
 for offset in [-.13,.12]:box(M,wall+.52,3.99,cz+offset,.075,.18,.055)
 box(M,wall+.53,4.29,cz-.16,.06,.42,.045)
 box(M,wall+.53,4.42,cz-.08,.045,.13,.18)
 # small original saint/proph­et forms on pinnacles; no claim of exact statues
 for side,y in [(-1,5.58),(0,5.95),(1,5.58)]:
  z=cz+side*1.45
  box(M,wall+.23,y,z,.43,.15,.39)
  # tapered robe with pleat rib geometry and recognizable head/arms
  levels=[(y+.07,.16),(y+.24,.14),(y+.45,.115),(y+.65,.14),(y+.73,.08)]
  for (ya,ra),(yb,rb) in zip(levels,levels[1:]):
   for j in range(12):
    a=j*math.tau/12;b=(j+1)*math.tau/12
    face(M,[(wall+.25+ra*math.cos(a),ya,z+ra*math.sin(a)),(wall+.25+ra*math.cos(b),ya,z+ra*math.sin(b)),(wall+.25+rb*math.cos(b),yb,z+rb*math.sin(b)),(wall+.25+rb*math.cos(a),yb,z+rb*math.sin(a))])
  ell(M,(wall+.25,y+.84,z),(.105,.13,.105))
  ell(M,(wall+.34,y+.53,z-.10),(.075,.17,.075))
  ell(M,(wall+.34,y+.53,z+.10),(.075,.17,.075))
 # Door leaves are visibly open against the side reveals (not across opening).
 for side in [-1,1]:
  z=cz+side*.78
  box(B,wall-.65,1.45,z,1.17,2.82,.085)
  for i in range(3):
   x=wall-1.14+i*.39
   box(D,x,1.44,z,.025,2.65,.10)
  for yy in [.30,1.44,2.56]:box(D,wall-.65,yy,z,1.12,.07,.12)
 # Threshold floor; 3 shallow original stone steps outside, not part of 414 climb.
 for i in range(3):
  box(M,wall+.15+i*.25,.042*(3-i),cz,.28,.084*(3-i),2.02)

