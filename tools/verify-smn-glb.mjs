import fs from 'node:fs'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
const files=process.argv.slice(2),out={}
for(const file of files){
 let bytes=fs.readFileSync(file);if(bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw Error('Bad GLB '+file)
 const n=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+n)),bin=bytes.subarray(28+n)
 function decode(v){const e=v.extensions?.EXT_meshopt_compression;if(!e)return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const t=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(t,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);return t}
 let bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]},tri=0,vertices=0,maxDeclaredError=0,primitives=0,compressed=0
 for(const m of g.meshes)for(const p of m.primitives){
  const a=g.accessors[p.attributes.POSITION],v=g.bufferViews[a.bufferView],d=decode(v),f=new Float32Array(d.buffer,d.byteOffset+(a.byteOffset||0),a.count*3),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  if(a.componentType!==5126||a.type!=='VEC3')throw Error('Unexpected position format')
  for(let i=0;i<f.length;i++){let x=f[i],k=i%3;if(!Number.isFinite(x))throw Error('NaN');lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)}
  for(let k=0;k<3;k++){maxDeclaredError=Math.max(maxDeclaredError,Math.abs(lo[k]-a.min[k]),Math.abs(hi[k]-a.max[k]));bounds.min[k]=Math.min(bounds.min[k],lo[k]);bounds.max[k]=Math.max(bounds.max[k],hi[k])}
  if(v.extensions?.EXT_meshopt_compression)compressed++
  const ia=g.accessors[p.indices],iv=g.bufferViews[ia.bufferView],id=decode(iv),A=ia.componentType===5123?Uint16Array:Uint32Array,idx=new A(id.buffer,id.byteOffset+(ia.byteOffset||0),ia.count)
  for(const i of idx)if(i>=a.count)throw Error('Index outside decoded vertex count')
  if(ia.count%3)throw Error('Non triangular primitive')
  primitives++;tri+=idx.length/3;vertices+=a.count
 }
 if(maxDeclaredError>.005)throw Error('Meshopt declared bounds drift: '+maxDeclaredError)
 out[file]={bytes:bytes.length,primitives,compressed,triangles:tri,vertices,maxDeclaredError,bounds}
}
console.log(JSON.stringify(out,null,2))