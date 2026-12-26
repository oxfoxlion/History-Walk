import * as THREE from 'three'

/** Daytime illustrative goldsmith boutiques, not verified shop names/hours.
 * Ponte Vecchio's jewelry tradition is documented by Visit Tuscany:
 * https://www.visittuscany.com/en/attractions/ponte-vecchio/
 * All doors, frames, plaques, jewelry and furniture are original geometry.
 */
export const jewelerPalette={shopWalnut:'#64402c',shopGreen:'#304e3e',shopWine:'#623d37',shopWarm:'#e6c6a1',shopIvory:'#f4e5cd',shopVelvet:'#443139',shopBrass:'#d6ad58',shopRuby:'#a4414d',shopJade:'#278b80',shopLight:'#ffe3aa',shopSilver:'#d8d8d4'} as const
export type JewelerMaterial=keyof typeof jewelerPalette
export type JewelerBlock=(key:JewelerMaterial,x:number,y:number,z:number,w:number,h:number,d:number)=>void
export type JewelerMesh=(key:JewelerMaterial,g:THREE.BufferGeometry)=>void
// Original small geometric lettering, not a photographic sign or a font bitmap.
const glyphs:Record<string,number[][][]>={
  A:[[[0,0],[.5,1],[1,0]],[[.22,.43],[.78,.43]]], B:[[[0,0],[0,1],[.65,1],[.9,.85],[.9,.66],[.65,.52],[0,.52]],[[.65,.52],[.98,.41],[.98,.16],[.7,0],[0,0]]],
  E:[[[1,1],[0,1],[0,0],[1,0]],[[0,.5],[.78,.5]]], F:[[[1,1],[0,1],[0,0]],[[0,.5],[.78,.5]]], G:[[[.96,.83],[.79,1],[.23,1],[0,.77],[0,.23],[.23,0],[.78,0],[1,.24],[1,.49],[.56,.49]]],
  I:[[[.1,1],[.9,1]],[[.5,1],[.5,0]],[[.1,0],[.9,0]]], L:[[[0,1],[0,0],[1,0]]],
  N:[[[0,0],[0,1],[1,0],[1,1]]], O:[[[.23,0],[0,.25],[0,.75],[.23,1],[.77,1],[1,.75],[1,.25],[.77,0],[.23,0]]],
  P:[[[0,0],[0,1],[.72,1],[1,.8],[1,.62],[.72,.48],[0,.48]]], R:[[[0,0],[0,1],[.72,1],[1,.8],[1,.62],[.72,.48],[0,.48]],[[.48,.48],[1,0]]],
  T:[[[0,1],[1,1]],[[.5,1],[.5,0]]],
}
function lettering(text:string,center:number,bottom:number,z:number,side:number,height:number,maxWidth:number){
  const step=Math.min(height*.83,maxWidth/Math.max(1,text.length)),letterWidth=step*.74,total=step*text.length-(step-letterWidth)
  const vertices:number[]=[]
  for(let i=0;i<text.length;i++)(glyphs[text[i]]??[]).forEach((original,pathIndex)=>{
    const raw=original.map(a=>new THREE.Vector2(center-side*(-total/2+i*step+a[0]*letterWidth),bottom+a[1]*height))
    if(raw.length<2)return
    const closed=raw[0].distanceToSquared(raw[raw.length-1])<1e-12
    const p=closed?raw.slice(0,-1):raw
    const segmentNormals=p.slice(0,closed?p.length:p.length-1).map((a,j)=>{
      const d=p[(j+1)%p.length].clone().sub(a).normalize();return new THREE.Vector2(-d.y,d.x)
    })
    const sw=Math.min(.027,height*.065)
    // Joined strips share edges (rather than overlapping quads at each stroke corner).
    // Separate crossbars stay on their own shallow raised level, so intersecting strokes
    // of A/E/R/T can never occupy the same depth plane.
    const zz=z-side*pathIndex*.012
    const offsets=p.map((_,j)=>{
      const prev=segmentNormals[(j-1+segmentNormals.length)%segmentNormals.length],next=segmentNormals[j%segmentNormals.length]
      if(!closed&&j===0)return next.clone().multiplyScalar(sw)
      if(!closed&&j===p.length-1)return prev.clone().multiplyScalar(sw)
      const n=prev.clone().add(next);if(n.lengthSq()<1e-10)return next.clone().multiplyScalar(sw)
      n.normalize();return n.multiplyScalar(Math.min(sw*1.8,sw/Math.max(.56,n.dot(next))))
    })
    for(let j=0;j<(closed?p.length:p.length-1);j++){
      const q=(j+1)%p.length,a=p[j],b=p[q],na=offsets[j],nb=offsets[q]
      vertices.push(a.x+na.x,a.y+na.y,zz,a.x-na.x,a.y-na.y,zz,b.x-nb.x,b.y-nb.y,zz,a.x+na.x,a.y+na.y,zz,b.x-nb.x,b.y-nb.y,zz,b.x+nb.x,b.y+nb.y,zz)
    }
  })
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g
}

/** Build lower storey only; upper historic bridge massing is owned by Landscape. */
export function addJewelerBay(cx:number,face:number,side:number,width:number,index:number,block:JewelerBlock,mesh:JewelerMesh){
  const depth=3.38,top=3.23,frame=(['shopWalnut','shopGreen','shopWine'] as const)[index%3],sign=(['GIOIELLI','ORAFO','ARGENTO','ORO','BOTTEGA ORAFA'] as const)[index%5]
  // d is positive into the shop; decorative objects never extend onto the mapped lane.
  const B=(key:JewelerMaterial,x:number,y:number,d:number,w:number,h:number,thick:number)=>block(key,cx+x,y,face+side*d,w,h,thick)
  const G=(key:JewelerMaterial,g:THREE.BufferGeometry,x:number,y:number,d:number)=>{g.translate(cx+x,y,face+side*d);mesh(key,g)}
  // Open room built as separate panels: the side/ceiling shells used to share the
  // exact d=0 plane with the timber storefront (large visible z-fighting area).
  // Their front edge now starts well behind the finish, and walls fit between sides.
  B('shopWarm',0,1.67,depth-.11,width-.46,2.98,.20)
  for(const x of [-width/2+.11,width/2-.11])B('shopWarm',x,1.64,(.23+depth-.04)/2,.22,3.12,depth-.27)
  B('shopIvory',0,.15,(.10+depth-.12)/2,width-.51,.13,depth-.22)
  B('shopWarm',0,top-.12,(.34+depth-.06)/2,width-.52,.16,depth-.40)
  // Traditional timber storefront with plinth, pilasters and brass sign moulding.
  for(const x of [-width/2+.10,width/2-.10]){
    B(frame,x,1.61,.105,.22,3.02,.21)
    B('shopBrass',x,1.55,-.025,.043,2.74,.028)
  }
  B(frame,0,2.92,.105,width-.46,.51,.26)
  B('shopBrass',0,3.12,-.035,width-.56,.040,.026);B('shopBrass',0,2.70,-.035,width-.56,.035,.026)
  mesh('shopBrass',lettering(sign,cx,2.79,face-side*.055,side,.25,width-.72))
  // Shallow traditional canopy over the storefront, within its edge line.
  B(frame,0,3.23,.135,width-.08,.13,.38)
  // Doorway occupies one side of the bay, with an open inward-folded wood leaf.
  const doorSide=index%3===0?-1:1,doorX=doorSide*(width/2-.98),doorW=1.40
  const split=doorX-doorSide*(doorW/2+.10)
  B(frame,split,1.45,.065,.18,2.57,.13)
  B(frame,doorX,2.57,.08,doorW,.18,.16)
  B('shopBrass',doorX,2.64,-.029,doorW-.12,.032,.025)
  // Narrow open sign attached above the door (generic simulated state, not a real timetable).
  B('shopGreen',doorX,2.37,.16,.70,.28,.08)
  mesh('shopIvory',lettering('APERTO',cx+doorX,2.29,face+side*.088,side,.14,.60))
  // Open wood-and-glass door leaf turned back into the room, not across the pavement.
  const hingeX=doorX+doorSide*.50,leafAngle=side*doorSide*.90
  const leaf=(key:JewelerMaterial,xx:number,yy:number,w:number,h:number,d:number)=>{
    const g=new THREE.BoxGeometry(w,h,d);g.translate(xx,yy,0);g.rotateY(leafAngle);g.translate(cx+hingeX,0,face+side*.49);mesh(key,g)
  }
  leaf(frame,-doorSide*.32,1.25,.08,2.38,.07);leaf(frame,doorSide*.32,1.25,.08,2.38,.07);leaf(frame,0,2.42,.552,.12,.07);leaf(frame,0,.40,.552,.64,.07)
  // Window bay is transparent/open: brass rails imply a glazed vitrine without a fake opaque pane.
  const lo=doorSide>0?-width/2+.26:split+.11,hi=doorSide>0?split-.11:width/2-.26
  const win=(lo+hi)/2,winW=hi-lo
  B(frame,win,.56,.095,winW,.66,.19)
  B('shopBrass',win,.88,-.032,winW-.06,.065,.025)
  B('shopIvory',win,.92,.40,winW-.09,.10,.77)
  B('shopWarm',win,1.005,.51,winW-.18,.07,.83)
  B('shopBrass',win,1.015,.078,winW-.21,.024,.040)
  B(frame,win,2.51,.08,winW,.14,.16)
  B('shopBrass',win,2.43,-.031,winW-.06,.035,.028)
  B('shopBrass',win,1.665,.165,.048,1.43,.050)
  // Brass lamps and lit display shelves, using one inexpensive emissive material.
  B('shopLight',win,2.41,.32,winW-.16,.08,.20)
  B('shopLight',doorX,2.76,1.15,.80,.07,.15)
  // The old lower shelf duplicated the platform's top y=1.08. One platform +
  // separate upper shelf guarantees a single visible top surface at each level.
  B('shopWarm',win,1.525,.75,winW-.23,.070,.64)
  B('shopBrass',win,1.525,.392,winW-.27,.027,.040)
  // Velvet-backed tray, little ring busts and jewel silhouettes, arranged for sidewalk visibility.
  B('shopVelvet',win,1.085,.52,winW-.26,.070,.49)
  for(let i=0;i<5;i++){
    const xx=win+(i-2)*(winW-.26)/5,key=i%2?'shopSilver':'shopBrass'
    const ring=new THREE.TorusGeometry(.078,.013,6,10);G(key,ring,xx,1.22,.49+(i%2)*.06)
    const stone=new THREE.OctahedronGeometry(.035);G(i%2?'shopJade':'shopRuby',stone,xx,1.31,.49+(i%2)*.06)
    B('shopIvory',xx,1.14,.55,.18,.075,.17)
  }
  // Necklace display stands: carved backs, collar forms and small faceted pendants.
  for(const xx of [win-winW*.26,win+winW*.23]){
    B('shopIvory',xx,1.61,.83,.39,.10,.27)
    const bust=new THREE.CylinderGeometry(.10,.22,.37,8);bust.scale(1,1,.53);G('shopVelvet',bust,xx,1.84,.80)
    const chain=new THREE.TorusGeometry(.16,.014,6,14,Math.PI*1.10);chain.rotateZ(Math.PI*.95);G('shopBrass',chain,xx,1.90,.64)
    const gem=new THREE.OctahedronGeometry(.055);G(index%2?'shopRuby':'shopJade',gem,xx,1.75,.64)
  }
  // Interior counter, shelf and a second set of jewelry behind the open door.
  B(frame,-doorSide*.28,.57,2.31,width*.56,.85,.54)
  B('shopIvory',-doorSide*.28,1.04,2.31,width*.60,.095,.62)
  B('shopWarm',0,1.75,depth-.37,width-.63,.12,.34)
  B('shopLight',0,2.62,depth-.48,width-.77,.08,.16)
  for(const xx of [-width*.25,0,width*.25]){
    B('shopVelvet',xx,1.89,depth-.40,.43,.16,.25)
    const jewel=new THREE.OctahedronGeometry(.11);G('shopBrass',jewel,xx,2.06,depth-.48)
  }
}
