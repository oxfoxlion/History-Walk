from pathlib import Path
p=Path('tools/giotto_relief_geometry.py');s=p.read_text(encoding='utf8')
a=s.index(' def oval(');b=s.index(' def rect(',a)
s=s[:a]+''' def oval(self,x,z,rx,rz,dep=.045,mat=M,rot=0):
  # Two low relief rings plus a true summit: 24 triangles rather than
  # redundant near-zero pole quads. Tiny motifs remain clean in close view.
  rings=[]
  for a in (0,pi/4):
   q=cos(a);y=.008+dep*sin(a)
   rings.append([self.T(x+q*(rx*cos(t)*cos(rot)-rz*sin(t)*sin(rot)),z+q*(rx*cos(t)*sin(rot)+rz*sin(t)*cos(rot)),y) for t in [2*pi*k/8 for k in range(8)]])
  tip=self.T(x,z,.008+dep)
  for i in range(8):
   j=(i+1)%8;self.face(mat,[rings[0][i],rings[0][j],rings[1][j],rings[1][i]])
   self.face(mat,[rings[1][i],rings[1][j],tip])
 def bar(self,a,b,w=.045,dep=.05,mat=M):
  dx=b[0]-a[0];dz=b[1]-a[1];l=hypot(dx,dz)
  if l<1e-6:return
  # A single shallow rounded capsule, not three intersecting ellipsoids.
  ux,uz=dx/l,dz/l;nx,nz=-uz,ux;r=w/2
  pts=[(a[0]+r*(ux*cos(t)+nx*sin(t)),a[1]+r*(uz*cos(t)+nz*sin(t))) for t in [pi/2,3*pi/4,pi,5*pi/4,3*pi/2]]
  pts+=[(b[0]+r*(ux*cos(t)+nx*sin(t)),b[1]+r*(uz*cos(t)+nz*sin(t))) for t in [-pi/2,-pi/4,0,pi/4,pi/2]]
  self.poly(pts,dep,mat)
'''+s[b:]
a=s.index(' def ring(');b=s.index(' def human(',a)
s=s[:a]+''' def ring(self,x,z,r,w=.025,dep=.05,mat=M):
  # Thin raised annulus, shared exact edges rather than overlapping capsules.
  lo=max(.003,r-w/2);hi=r+w/2
  for i in range(16):
   a=i*pi/8;b=(i+1)*pi/8
   self.face(mat,[self.T(x+lo*cos(a),z+lo*sin(a),dep),self.T(x+hi*cos(a),z+hi*sin(a),dep),self.T(x+hi*cos(b),z+hi*sin(b),dep),self.T(x+lo*cos(b),z+lo*sin(b),dep)])
   self.face(mat,[self.T(x+hi*cos(a),z+hi*sin(a),.012),self.T(x+hi*cos(b),z+hi*sin(b),.012),self.T(x+hi*cos(b),z+hi*sin(b),dep),self.T(x+hi*cos(a),z+hi*sin(a),dep)])
'''+s[b:]
p.write_text(s,encoding='utf8',newline='')
