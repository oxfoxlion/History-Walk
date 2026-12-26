import fs from 'node:fs'
import * as THREE from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
const bytes=fs.readFileSync(process.argv[3]||'public/models/florence-duomo-exterior.glb'),n=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+n)),bin=bytes.subarray(28+n)
function decode(v){const e=v.extensions?.EXT_meshopt_compression;if(!e)return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const t=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(t,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);return t}
function acc(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],d=decode(v),count=a.count*(a.type==='VEC3'?3:1);let f=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint32Array;return new f(d.buffer,d.byteOffset+(a.byteOffset||0),count)}
const groups=new Map()
const V=(x,y,z)=>new THREE.Vector3(x,y,z)
for(const o of g.nodes.filter(n=>n.mesh!==undefined)){
 const p=g.meshes[o.mesh].primitives[0],pos=acc(p.attributes.POSITION),idx=acc(p.indices)
 const m=new THREE.Matrix4().compose(new THREE.Vector3(...(o.translation||[0,0,0])),new THREE.Quaternion(...(o.rotation||[0,0,0,1])),new THREE.Vector3(...(o.scale||[1,1,1])))
 const vertices=Array.from({length:pos.length/3},(_,i)=>V(...pos.subarray(i*3,i*3+3)).applyMatrix4(m))
 for(let i=0;i<idx.length;i+=3){const pts=[vertices[idx[i]],vertices[idx[i+1]],vertices[idx[i+2]]];if(!pts.every(v=>Math.abs(v.x-27.90587)<8.6&&Math.abs(v.z+309.970448)<8.6)||Math.min(...pts.map(p=>p.y))>12)continue;const norm=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();const major=norm.toArray().map(Math.abs).indexOf(Math.max(...norm.toArray().map(Math.abs)));if(norm.getComponent(major)<0)norm.negate();const cent=V(27.90587,0,-309.970448);const plane=norm.dot(pts[0].clone().sub(cent));const key=[...norm.toArray(),plane].map(x=>Math.round(x*1e4)).join(',');const arr=groups.get(key)||[];const xy=pts.map(v=>v.toArray().filter((p,i)=>i!==major));arr.push({name:o.name,i:i/3,xy,norm:norm.toArray(),plane});groups.set(key,arr)}
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const area=p=>Math.abs(p.reduce((sum,a,i)=>{let b=p[(i+1)%p.length];return sum+a[0]*b[1]-b[0]*a[1]},0))/2
function overlap(p,q){let poly=p;const sign=Math.sign(cross(q[0],q[1],q[2]));for(let k=0;k<3;k++){const a=q[k],b=q[(k+1)%3];let r=[];for(let i=0;i<poly.length;i++){let v=poly[(i+poly.length-1)%poly.length],w=poly[i],d=cross(a,b,v)*sign,e=cross(a,b,w)*sign;if((d>=0)!==(e>=0)){const t=d/(d-e);r.push([v[0]+(w[0]-v[0])*t,v[1]+(w[1]-v[1])*t])}if(e>=0)r.push(w)}poly=r;if(!poly.length)return 0}return area(poly)}
const results=[]
for(const [key,arr] of groups)if(arr.length>1)for(let i=0;i<arr.length;i++)for(let k=i+1;k<arr.length;k++){const a=arr[i],b=arr[k];const ov=overlap(a.xy,b.xy);if(ov>1e-5)results.push({a:a.name,aTri:a.i,b:b.name,bTri:b.i,area:ov,plane:key})}
results.sort((a,b)=>b.area-a.area)
const summary={}
for(const r of results){const k=[r.a,r.b].sort().join(' <-> ');summary[k]=(summary[k]||0)+r.area}
console.log(JSON.stringify({pairs:results.length,summary,largest:results.slice(0,12)},null,2))
fs.writeFileSync('assets/blender/giotto-base-coplanar-overlap-'+(process.argv[2]||'before')+'.json',JSON.stringify({pairs:results.length,summary,largest:results.slice(0,80)},null,2))
