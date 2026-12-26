import fs from 'node:fs'
import crypto from 'node:crypto'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
function load(path){const b=fs.readFileSync(path),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(n+28,n+28+g.buffers[0].byteLength);return {b,g,bin}}
function acc(f,i){const a=f.g.accessors[i],v=f.g.bufferViews[a.bufferView],e=v.extensions?.EXT_meshopt_compression;let d;if(e){d=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(d,e.count,e.byteStride,f.bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter)}else d=f.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const components=a.type==='VEC3'?3:1;let T=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint32Array;return new T(d.buffer,d.byteOffset+(a.byteOffset||0),a.count*components)}
function crown(f){const node=f.g.nodes.find(o=>o.name.startsWith('Neptune | laurel-like crown'));if(!node)throw Error('Crown node missing');return {node,primitive:f.g.meshes[node.mesh].primitives[0]}}
const path='public/models/florence-signoria-statues.glb',staged='assets/blender/florence-signoria-statues.neptune-fixed.glb',a=load(path),b=load('assets/blender/neptune-crown-uncompressed-reference.glb'),p=crown(a),q=crown(b)
const old=acc(a,p.primitive.attributes.POSITION),actual=acc(b,q.primitive.attributes.POSITION),norm=acc(a,p.primitive.attributes.NORMAL),otherNorm=acc(b,q.primitive.attributes.NORMAL)
if(old.length!==actual.length||norm.length!==otherNorm.length||JSON.stringify([p.node.translation,p.node.rotation,p.node.scale])!==JSON.stringify([q.node.translation,q.node.rotation,q.node.scale]))throw Error('Crown transforms/size differ')
let neg=0,maxValidDiff=0,maxNormalDiff=0
for(let i=0;i<old.length;i++){const d=Math.abs(old[i]-actual[i]);if(i%3===1&&old[i]<0){if(Math.abs(old[i]+1)>1e-8||Math.abs(actual[i]-1)>1e-7)throw Error('Unexpected negative coordinate');neg++}else maxValidDiff=Math.max(maxValidDiff,d)}
for(let i=0;i<norm.length;i++)maxNormalDiff=Math.max(maxNormalDiff,Math.abs(norm[i]-otherNorm[i]))
if(neg!==320||maxValidDiff>2e-7||maxNormalDiff>2e-6)throw Error('Reference does not match vertex order')
const access=a.g.accessors[p.primitive.attributes.POSITION],viewID=access.bufferView,view=a.g.bufferViews[viewID]
if(a.g.accessors.filter(o=>o.bufferView===viewID).length!==1)throw Error('Shared bufferView')
const raw=Buffer.from(actual.buffer,actual.byteOffset,actual.byteLength),pad=(4-a.bin.length%4)%4,offset=a.bin.length+pad
const bin=Buffer.concat([a.bin,Buffer.alloc(pad),raw]);a.g.bufferViews[viewID]={buffer:0,byteOffset:offset,byteLength:raw.length,target:view.target};a.g.buffers[0].byteLength=bin.length
const jsonRaw=Buffer.from(JSON.stringify(a.g)),json=Buffer.concat([jsonRaw,Buffer.alloc((4-jsonRaw.length%4)%4,0x20)]),binPad=Buffer.alloc((4-bin.length%4)%4)
const header=Buffer.alloc(12);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+bin.length+binPad.length,8)
const jh=Buffer.alloc(8);jh.writeUInt32LE(json.length,0);jh.write('JSON',4)
const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length+binPad.length,0);bh.write('BIN\0',4)
fs.writeFileSync(staged,Buffer.concat([header,jh,json,bh,bin,binPad]))
const test=load(staged),fixed=acc(test,crown(test).primitive.attributes.POSITION)
if(fixed.some((x,i)=>x!==actual[i])||!test.bin.subarray(0,a.bin.length).equals(a.bin))throw Error('Invalid staged bytes')
const orig=load(path),before=JSON.stringify(orig.g.bufferViews.filter((v,i)=>i!==viewID)),after=JSON.stringify(test.g.bufferViews.filter((v,i)=>i!==viewID))
if(before!==after||JSON.stringify(orig.g.meshes)!==JSON.stringify(test.g.meshes)||JSON.stringify(orig.g.nodes)!==JSON.stringify(test.g.nodes)||JSON.stringify(orig.g.accessors)!==JSON.stringify(test.g.accessors)||JSON.stringify(orig.g.materials)!==JSON.stringify(test.g.materials))throw Error('Unexpected outside-view change')
const ys=Array.from({length:fixed.length/3},(_,i)=>fixed[i*3+1])
const sha=x=>crypto.createHash('sha256').update(x).digest('hex')
const report={corruptedVertices:neg,corruptionLocalY:-1,correctYBounds:[Math.min(...ys),Math.max(...ys)],maxValidDiff,maxNormalDiff,correctedBufferView:viewID,exactRawPositionBytes:raw.length,oldBinaryPreserved:true,otherBufferViewsNodesAccessorsMaterialsMeshPrimitivesIdentical:true,beforeSHA256:sha(orig.b),afterSHA256:sha(test.b),beforeBytes:orig.b.length,afterBytes:test.b.length}
fs.writeFileSync('assets/blender/neptune-crown-position-repair.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))
