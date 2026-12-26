import fs from 'node:fs'
import crypto from 'node:crypto'
import * as THREE from 'three'
const old='public/models/florence-duomo-exterior.glb',newpath='assets/blender/florence-duomo-exterior.giotto-staged.glb'
function load(path){const b=fs.readFileSync(path),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(n+28,n+28+j.buffers[0].byteLength);return {b,j,bin}}
function acc(f,i){const a=f.j.accessors[i],v=f.j.bufferViews[a.bufferView],components=a.type==='VEC3'?3:1;let T=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint32Array;if(v.extensions?.EXT_meshopt_compression)throw Error('Expected raw GLB');return new T(f.bin.buffer,f.bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*components)}
function analyze(f){
 const outside=[],inside=[],all=[];let count=0
 const origin=new THREE.Vector3(38,1.55,-312.053),dir=new THREE.Vector3(-1,0,0),ray=new THREE.Ray(origin,dir),hits=[]
 for(const o of f.j.nodes.filter(n=>n.mesh!==undefined)){
  const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...(o.translation||[0,0,0])),new THREE.Quaternion(...(o.rotation||[0,0,0,1])),new THREE.Vector3(...(o.scale||[1,1,1])))
  for(const p of f.j.meshes[o.mesh].primitives){
   let pos=acc(f,p.attributes.POSITION),ix=acc(f,p.indices),v=Array.from({length:pos.length/3},(_,i)=>new THREE.Vector3(...pos.subarray(i*3,i*3+3)).applyMatrix4(matrix)),mat=f.j.materials[p.material].name
   for(let i=0;i<ix.length;i+=3){
    const pts=[v[ix[i]],v[ix[i+1]],v[ix[i+2]]];count++
    const tower=pts.every(q=>Math.abs(q.x-27.90587)<8.7&&Math.abs(q.z+309.970448)<8.7)
    const key=mat+'|'+pts.map(q=>q.toArray().map(x=>Math.round(x*1e5)).join(',')).sort().join(';')
    if(!tower)outside.push(key)
    else{inside.push(key);const hit=ray.intersectTriangle(...pts,false,new THREE.Vector3());if(hit&&hit.x>=20&&hit.x<=38)hits.push({x:hit.x,mat})}
   }
  }
 }
 hits.sort((a,b)=>b.x-a.x);outside.sort();inside.sort()
 return{outsideHash:crypto.createHash('sha256').update(outside.join('\n')).digest('hex'),outsideTriangles:outside.length,towerTriangles:inside.length,triangles:count,doorFirstHit:hits[0]??null,doorFrontObstructions:hits.filter(h=>h.x>32.8),bytes:f.b.length,sha256:crypto.createHash('sha256').update(f.b).digest('hex')}
}
const a=analyze(load(old)),b=analyze(load(newpath)),report={before:a,after:b,unchangedNonTower:a.outsideHash===b.outsideHash,doorRemainsOpen:b.doorFrontObstructions.length===0,interiorSHA256:crypto.createHash('sha256').update(fs.readFileSync('public/models/florence-giotto-interior.glb')).digest('hex')}
fs.writeFileSync('assets/blender/giotto-staged-geometry-validation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
if(!report.unchangedNonTower||!report.doorRemainsOpen)throw Error('Target scope or door validation failed')
