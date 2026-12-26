import fs from 'node:fs'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
const file='public/models/florence-signoria-statues.glb',b=fs.readFileSync(file),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n)
function decode(v){const e=v.extensions?.EXT_meshopt_compression;if(!e)return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const t=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(t,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);return t}
function acc(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],d=decode(v),count=a.count*(a.type==='VEC3'?3:1);let f=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint32Array;return new f(d.buffer,d.byteOffset+(a.byteOffset||0),count)}
const out={}
for(const o of g.nodes.filter(n=>/neptune/i.test(n.name))){
 const p=g.meshes[o.mesh].primitives[0],pos=acc(p.attributes.POSITION),nor=acc(p.attributes.NORMAL),idx=acc(p.indices),key=new Map(),ids=[]
 for(let i=0;i<pos.length;i+=3){const k=[...pos.subarray(i,i+3)].map(x=>Math.round(x*1e6)).join(',');if(!key.has(k))key.set(k,key.size);ids.push(key.get(k))}
 const edges=new Map(),tri=new Set();let dup=0,deg=0,min=Infinity,max=-Infinity,badNormal=0,wrongNormal=0
 for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2],t=[ids[a],ids[b],ids[c]].sort((a,b)=>a-b),k=t.join(',');if(tri.has(k))dup++;tri.add(k);if(new Set(t).size<3)deg++;
  for(const [u,v] of [[ids[a],ids[b]],[ids[b],ids[c]],[ids[c],ids[a]]]){const k=u<v?u+','+v:v+','+u;edges.set(k,(edges.get(k)||0)+1)}
  const u=[0,1,2].map(d=>pos[3*b+d]-pos[3*a+d]),v=[0,1,2].map(d=>pos[3*c+d]-pos[3*a+d]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],area=Math.hypot(...w);min=Math.min(min,area);max=Math.max(max,area);const mean=[0,1,2].map(d=>(nor[3*a+d]+nor[3*b+d]+nor[3*c+d])/3);if(w.reduce((s,x,i)=>s+x*mean[i],0)<0)wrongNormal++;
 }
 for(let i=0;i<nor.length;i+=3){const d=Math.hypot(nor[i],nor[i+1],nor[i+2]);if(!Number.isFinite(d)||Math.abs(d-1)>.01)badNormal++}
 out[o.name]={bounds:[0,1,2].map(d=>[Math.min(...Array.from({length:pos.length/3},(_,i)=>pos[i*3+d])),Math.max(...Array.from({length:pos.length/3},(_,i)=>pos[i*3+d]))]),verts:pos.length/3,unique:key.size,triangles:idx.length/3,duplicateFaces:dup,collapsed:deg,nonManifoldEdges:[...edges.values()].filter(n=>n!==2).length,wrongNormal,badNormal,minDoubleArea:min,maxDoubleArea:max}
}
fs.writeFileSync('assets/blender/neptune-topology-'+(process.argv[2]||'before')+'.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2))
