"""Stair geometry shared by Blender generator and surgical GLB repair.
Public Opera del Duomo confirms 414 steps through three loggias; detailed
plans are unavailable, so preserve the existing interpretive path exactly.
Closed sawtooth solids, non-overlapping curved-corner landings, masonry
enclosures on the lower flight and low balustrade walls on upper flights.
"""
import math
def giotto_stairs(tower, face, box, beam):
    rise=tower['rise']
    seen=set()
    for s in tower['segments']:
        x,z=s['a']; u,q=s['b']; n=s['to']-s['from']; dx=u-x; dz=q-z; L=math.hypot(dx,dz)
        if not n:
            # Two half-landings meet at a corner. Export one exact corner slab.
            cx,cz=(x,z) if abs(x)==4 and abs(z)==4 else (u,q)
            key=(cx,cz,s['from'])
            if key in seen:continue
            seen.add(key)
            # inner edge .8; outer side reaches original wall at ±5.4.
            a,b=sorted([cx-(1.4 if cx<0 else .8),cx+(.8 if cx<0 else 1.4)])
            c,d=sorted([cz-(1.4 if cz<0 else .8),cz+(.8 if cz<0 else 1.4)])
            y=s['from']*rise
            # The roof slab already spans the final landing, and each intermediate gate overlaps an existing floor connector.
            if s['from']==414:continue
            if cx==-4 and cz==-4 and s['from'] in tower['rests']:
                box('stone',(a-4.8)/2,y-.28,(c+d)/2,-4.8-a,.56,d-c)
                box('stone',(-4.8+b)/2,y-.28,(c-4.8)/2,b+4.8,.56,-4.8-c)
            else:box('stone',(a+b)/2,y-.28,(c+d)/2,b-a,.56,d-c)
            continue
        nx=-dz/L;nz=dx/L; dy=n*rise; y0=s['from']*rise
        # inward = positive normal; outer = negative normal.
        def pt(t,h,w):return (x+dx*t+nx*w,h,z+dz*t+nz*w)
        def quad(m,a,b,c,d):face(m,[a,b,c,d])
        def bot(t):return y0+dy*t-.56
        lo,hi=-1.4,.8
        for i in range(n):
            a=i/n;b=(i+1)/n;y=y0+(i+1)*rise;prior=y-rise
            mat='tread'+str((s['from']+i)%4)
            quad(mat,pt(a,y,lo),pt(a,y,hi),pt(b,y,hi),pt(b,y,lo))
            quad('stone',pt(a,prior,lo),pt(a,prior,hi),pt(a,y,hi),pt(a,y,lo))
            quad('stone',pt(a,bot(a),lo),pt(a,y,lo),pt(b,y,lo),pt(b,bot(b),lo))
            quad('stone',pt(a,bot(a),hi),pt(b,bot(b),hi),pt(b,y,hi),pt(a,y,hi))
        quad('stone',pt(0,bot(0),lo),pt(1,bot(1),lo),pt(1,bot(1),hi),pt(0,bot(0),hi))
        quad('stone',pt(0,bot(0),lo),pt(0,bot(0),hi),pt(0,y0,hi),pt(0,y0,lo))
        quad('stone',pt(1,bot(1),lo),pt(1,y0+dy,lo),pt(1,y0+dy,hi),pt(1,bot(1),hi))
        # Inner wall is a continuous course, not floating disconnected bricks.
        # First lap is enclosed, upper flights have low stone guarding below railing.
        h=2.36 if s['from']<104 else .42
        a,b=.001,.999;w0=.84;w1=1.06
        p=[pt(a,y0+dy*a-.28,w0),pt(b,y0+dy*b-.28,w0),pt(b,y0+dy*b+h,w0),pt(a,y0+dy*a+h,w0)]
        r=[pt(a,y0+dy*a-.28,w1),pt(b,y0+dy*b-.28,w1),pt(b,y0+dy*b+h,w1),pt(a,y0+dy*a+h,w1)]
        face('ashlar2',p);face('ashlar3',list(reversed(r)))
        for j,k in [(0,1),(1,2),(2,3),(3,0)]:face('stone',[p[j],p[k],r[k],r[j]])
        # Retain authentic open high-level sightline above safe parapet.
        for side in [-1,1]:
            w=.68*side
            beam('rail',pt(0,y0+.95,w),pt(1,y0+dy+.95,w),.07)
            for i in range(1,7):
                t=i/6;xx,yy,zz=pt(t,y0+dy*t+.46,w);box('rail',xx,yy,zz,.06,.93,.06)

