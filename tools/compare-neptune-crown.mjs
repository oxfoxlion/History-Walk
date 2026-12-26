import fs from 'node:fs'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
function load(path){const b=fs.readFileSync(path),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(n+28,n+28+g.buffers[0].byteLength);return {b,g,bin}}
function acc(f,i){const a=f.g.accessors[i],v=f.g.bufferViews[a.bufferView],e=v.extensions?.EXT_meshopt_compression;let d;if(e){d=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(d,e.count,e.byteStride,f.bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter)}else d=f.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const components=a.type==='VEC3'?3:1;let T=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint32Array;return new T(d.buffer,d.byteOffset+(a.byteOffset||0),a.count*components)}
function crown(f){const node=f.g.nodes.find(o=>o.name.startsWith('Neptune | laurel-like crown'));return {node,primitive:f.g.meshes[node.mesh].primitives[0]}}
const a=load('public/models/florence-signoria-statues.glb'),b=load('assets/blender/neptune-crown-uncompressed-reference.glb'),p=crown(a),q=crown(b)
const old=acc(a,p.primitive.attributes.POSITION),actual=acc(b,q.primitive.attributes.POSITION),ix=acc(a,p.primitive.indices),iy=acc(b,q.primitive.indices),norm=acc(a,p.primitive.attributes.NORMAL),n2=acc(b,q.primitive.attributes.NORMAL)
let neg=0,maxValidDiff=0,maxDiff=0,badXorZ=0,badNormal=0,indexDiff=0,negativeIndices=[]
for(let i=0;i<old.length;i++){const d=Math.abs(old[i]-actual[i]);maxDiff=Math.max(maxDiff,d);if(i%3===1&&old[i]<0){neg++;negativeIndices.push(i/3|0);continue}maxValidDiff=Math.max(maxValidDiff,d);if(i%3!==1&&d>1e-5)badXorZ++}
for(let i=0;i<ix.length;i++)if(ix[i]!==iy[i])indexDiff++
for(let i=0;i<norm.length;i++)if(Math.abs(norm[i]-n2[i])>1e-5)badNormal++
console.log(JSON.stringify({oldVertices:old.length/3,referenceVertices:actual.length/3,indexCount:ix.length,refIndexCount:iy.length,neg,maxDiff,maxValidDiff,badXorZ,badNormal,indexDiff,negativeIndices:negativeIndices.slice(0,30),oldTransform:[p.node.translation,p.node.rotation,p.node.scale],referenceTransform:[q.node.translation,q.node.rotation,q.node.scale]},null,2))
