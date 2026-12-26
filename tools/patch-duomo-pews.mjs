/** Targeted correction of the original production cathedral pews. Original
 * source must match pre-fix SHA; only asymmetric pew box POSITION buffers
 * are rewritten using 24-bit EXPONENTIAL Meshopt, with normals/indices,
 * artwork and all other mesh buffers preserved byte-for-byte. */
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer'
const source='assets/blender/duomo-interior-pre-pew-fix.glb'
const target='public/models/florence-duomo-interior.glb'
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=await readFile(source),before=hash(raw)
if(before!=='4d8e051f9f1aee5a6f525a523af234a760352d9863ba0a601565ae2361ca4ab4')throw Error('original production asset hash changed')
const jlen=raw.readUInt32LE(12),gltf=JSON.parse(raw.subarray(20,20+jlen).toString('utf8')),binLen=raw.readUInt32LE(20+jlen),original=raw.subarray(28+jlen,28+jlen+binLen)
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const near=(a,b)=>Math.abs(a-b)<.0006
const corner=(p,center,half)=>near(p,center-half)||near(p,center+half)
const boxes={Wood:[],'Pier dark':[]}
for(let x=15;x<77;x+=4)for(const n of [-5.7,5.7]){
 for(let j=0;j<5;j++){
   const z=-(n+(j-2)*.88)
   boxes.Wood.push({x:x+.39,y:.92,z,dx:.06,dy:.375,dz:.405,shift:-.78,kind:'backs'})
   boxes['Pier dark'].push({x:x+.32,y:1.26,z,dx:.08,dy:.06,dz:.415,shift:-.64,kind:'caps'})
 }
 boxes.Wood.push({x:x+.15,y:.16,z:-n,dx:.07,dy:.05,dz:2.175,shift:-.30,kind:'rails'})
}
const buffers=[original],stats={backs:0,caps:0,rails:0};let offset=original.length
for(const [material,parts] of Object.entries(boxes)){
 const m=gltf.meshes.find(m=>m.name==='Interior | '+material),primitive=m.primitives[0],acc=gltf.accessors[primitive.attributes.POSITION],v=gltf.bufferViews[acc.bufferView],ext=v.extensions.EXT_meshopt_compression
 if(ext.filter!=='EXPONENTIAL'||ext.byteStride!==12||acc.componentType!==5126)throw Error('unexpected position format')
 const decoded=new Uint8Array(ext.count*12)
 MeshoptDecoder.decodeGltfBuffer(decoded,ext.count,12,original.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter)
 const xyz=new Float32Array(decoded.buffer),changed=new Set(),hits=parts.map(()=>0)
 for(let i=0;i<xyz.length;i+=3){
   const [x,y,z]=xyz.subarray(i,i+3)
   const k=parts.findIndex(b=>corner(x,b.x,b.dx)&&corner(y,b.y,b.dy)&&corner(z,b.z,b.dz))
   if(k>=0){const b=parts[k];xyz[i]=x+b.shift;hits[k]++;stats[b.kind]++;changed.add(i/3)}
 }
 if(hits.some(n=>n<8||n>36))throw Error(material+' unmatched pew box vertices '+JSON.stringify(hits.filter(n=>n<8||n>36)))
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<xyz.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],xyz[i+a]);max[a]=Math.max(max[a],xyz[i+a])}
 acc.min=min;acc.max=max
 const filtered=MeshoptEncoder.encodeFilterExp(xyz,ext.count,12,24,'Separate')
 const encoded=MeshoptEncoder.encodeGltfBuffer(filtered,ext.count,12,'ATTRIBUTES')
 const pad=(4-offset%4)%4;if(pad){buffers.push(Buffer.alloc(pad));offset+=pad}
 ext.byteOffset=offset;ext.byteLength=encoded.length;buffers.push(Buffer.from(encoded));offset+=encoded.length
 // Verify all moved vertices and unaffected points match within 24-bit tolerance.
 const verify=new Uint8Array(decoded.length);MeshoptDecoder.decodeGltfBuffer(verify,ext.count,12,encoded,'ATTRIBUTES','EXPONENTIAL')
 const check=new Float32Array(verify.buffer);for(let i=0;i<check.length;i++)if(Math.abs(check[i]-xyz[i])>.00006)throw Error('precision loss '+i)
 console.log(material,'vertex changes',changed.size,'boxes',parts.length,'new compressed position bytes',encoded.length)
}
gltf.buffers[0].byteLength=offset
const tail=(4-offset%4)%4;if(tail)buffers.push(Buffer.alloc(tail))
const bin=Buffer.concat(buffers)
let json=Buffer.from(JSON.stringify(gltf),'utf8');const jpad=(4-json.length%4)%4;if(jpad)json=Buffer.concat([json,Buffer.alloc(jpad,32)])
const head=Buffer.alloc(20);head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+json.length+8+bin.length,8);head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16)
const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4)
const out=Buffer.concat([head,json,bh,bin]);await writeFile(target,out)
const report={before,after:hash(out),size:out.length,stats,only:'Wood and Pier dark POSITION buffers',precision:24}
await writeFile('assets/qa-duomo-pews-targeted-patch.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))
