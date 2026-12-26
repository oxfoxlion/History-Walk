import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import roads from '../content/road-surfaces.json'
import {drapeTerrainGeometry} from './Terrain'
type Res=THREE.BufferGeometry|THREE.Material|THREE.Texture
type Rings=number[][][]
export type SurfaceKey='asphalt'|'sett'|'paving'|'concrete'|'gravel'|'neutral'|'sidewalk'|'tram'
export const roadSurfaceStyles:Record<SurfaceKey,{walk:string,map:string,scale:number,texture:'asphalt'|'sett'|'slab'|'concrete'|'gravel'|'neutral'}>={
  asphalt:{walk:'#646768',map:'#848987',scale:2.6,texture:'asphalt'},
  sett:{walk:'#aaa69e',map:'#b8af9d',scale:2.8,texture:'sett'},
  paving:{walk:'#c0bbb0',map:'#c9c0ae',scale:3.0,texture:'slab'},
  concrete:{walk:'#a7a9a7',map:'#b9b9b0',scale:2.7,texture:'concrete'},
  gravel:{walk:'#b6a38a',map:'#c7b796',scale:2.5,texture:'gravel'},
  neutral:{walk:'#b8b5ac',map:'#d1c7b4',scale:3,texture:'neutral'},
  sidewalk:{walk:'#c4c4be',map:'#d0cbbd',scale:3.0,texture:'slab'},
  tram:{walk:'#aeb0ac',map:'#a7aaa6',scale:3.1,texture:'concrete'}
}
type TexKind=typeof roadSurfaceStyles[SurfaceKey]['texture']
function seeded(seed:number){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function grain(size:number,kind:TexKind){
  const c=document.createElement('canvas');c.width=c.height=size
  const ctx=c.getContext('2d')!,r=seeded(1337+kind.length*29),img=ctx.createImageData(size,size)
  for(let i=0;i<size*size;i++){
    const v=kind==='asphalt'?Math.round(214+r()*31-(r()<.07?23:0)):kind==='gravel'?Math.round(196+r()*51-(r()<.14?20:0)):Math.round(224+r()*20)
    const j=i*4;img.data[j]=v;img.data[j+1]=v;img.data[j+2]=v;img.data[j+3]=255
  }
  ctx.putImageData(img,0,0)
  return c
}
export function originalTexture(kind:TexKind){
  const S=384,canvas=document.createElement('canvas');canvas.width=canvas.height=S
  const c=canvas.getContext('2d')!,r=seeded(kind==='sett'?1096:2053)
  const gray=(v:number)=>'rgb('+v+','+v+','+v+')'
  if(kind==='sett'||kind==='slab'){
    // Subtle irregular masonry joints with narrow seams, not high-contrast checkerboards.
    const rows=kind==='sett'?14:6,rh=S/rows
    c.fillStyle=gray(kind==='sett'?183:190);c.fillRect(0,0,S,S)
    for(let j=0;j<rows;j++){
      let x=-(j%2?rh*.62:0)
      while(x<S){
        const w=(kind==='sett'?rh*1.43:rh*1.60)*(.80+r()*.42),y=j*rh
        const v=Math.round(225+r()*16),gap=kind==='sett'?1.04:1.25
        c.fillStyle=gray(v)
        c.beginPath();c.moveTo(x+gap,y+gap+.5*r());c.lineTo(x+w-gap,y+gap+r());c.lineTo(x+w-gap-.5*r(),y+rh-gap);c.lineTo(x+gap+r()*.7,y+rh-gap-.5*r());c.closePath();c.fill()
        // A single muted highlight along the stone's top edge; joints still visible.
        c.strokeStyle=gray(Math.min(255,v+9));c.lineWidth=.55;c.beginPath();c.moveTo(x+gap+1,y+gap+1);c.lineTo(x+w-gap-1,y+gap+1);c.stroke()
        x+=w
      }
    }
    c.globalAlpha=.19;c.globalCompositeOperation='multiply';c.drawImage(grain(S,kind),0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over'
  }else{
    c.drawImage(grain(S,kind),0,0)
    if(kind==='concrete'){
      c.strokeStyle='rgba(155,155,155,.28)';c.lineWidth=1
      c.beginPath();c.moveTo(0,1);c.lineTo(S,1);c.stroke()
    }
  }
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8
  return t
}
function shapeOf(rings:Rings){
  const outer=rings[0],s=new THREE.Shape()
  if(outer.length){s.moveTo(outer[0][0],outer[0][1]);outer.slice(1).forEach(([x,y])=>s.lineTo(x,y));s.closePath()}
  for(const ring of rings.slice(1)){const h=new THREE.Path();h.moveTo(ring[0][0],ring[0][1]);ring.slice(1).forEach(([x,y])=>h.lineTo(x,y));h.closePath();s.holes.push(h)}
  return s
}
function surface(rings:Rings,y:number,scale:number){
  const g=new THREE.ShapeGeometry(shapeOf(rings));g.rotateX(-Math.PI/2);g.translate(0,y,0)
  const p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/scale,p.getZ(i)/scale)
  const draped=drapeTerrainGeometry(g,4);if(draped.index){const q=draped.toNonIndexed();draped.dispose();return q}return draped
}
function geometry(polygons:Rings[],y:number,scale:number){
  const parts=polygons.filter(r=>r[0]?.length>=3).map(r=>surface(r,y,scale))
  if(!parts.length)return null
  const g=mergeGeometries(parts);parts.forEach(x=>x.dispose());return g
}
export class RoadSurfaceLayer{
  private rows:{material:THREE.MeshLambertMaterial,key:SurfaceKey,texture:THREE.Texture}[]=[]
  private marking?:THREE.Mesh
  constructor(parent:THREE.Group,resources:Res[]){
    const group=new THREE.Group();group.name='Public road areas and OSM surface-classified lanes'
    const textures=new Map<TexKind,THREE.Texture>()
    for(const [key,polys] of Object.entries(roads.surfacePolygons) as [SurfaceKey,Rings[]][]){
      const cfg=roadSurfaceStyles[key];if(!cfg)continue
      let texture=textures.get(cfg.texture)
      if(!texture){texture=originalTexture(cfg.texture);textures.set(cfg.texture,texture);resources.push(texture)}
      const g=geometry(polys,key==='asphalt'?.071:.046,cfg.scale);if(!g)continue
      // Asphalt sits 25mm above its 6cm hidden lower-surface underlap, eliminating coplanar cracks.
      const m=new THREE.MeshLambertMaterial({color:cfg.walk,map:texture,side:THREE.DoubleSide});m.userData.weatherSurface='ground'
      const mesh=new THREE.Mesh(g,m);mesh.name='Road surface — '+key
      group.add(mesh);resources.push(g,m);this.rows.push({material:m,key,texture})
    }
    const mark=geometry(roads.markingPolygons as Rings[],.087,1)
    if(mark){const m=new THREE.MeshLambertMaterial({color:'#e9e6dc',side:THREE.DoubleSide});const o=new THREE.Mesh(mark,m);o.name='Station mapped multi-lane and crossing marks (representative paint)';this.marking=o;group.add(o);resources.push(mark,m)}
    group.userData={source:roads.sources,counts:roads.counts,areaM2:roads.areaM2,notes:roads.notes}
    parent.add(group)
  }
  mode(map:boolean){
    for(const {material,key,texture} of this.rows){const cfg=roadSurfaceStyles[key];material.color.set(map?cfg.map:cfg.walk);material.map=map?null:texture;material.needsUpdate=true}
    if(this.marking)this.marking.visible=!map
  }
}

