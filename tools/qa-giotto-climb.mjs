import ts from 'typescript';import fs from 'node:fs';
const source=fs.readFileSync('src/game/TowerClimb.ts','utf8')
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const {TowerClimb}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))
const spec=JSON.parse(fs.readFileSync('src/content/giotto-interior.json','utf8')).tower
let p=new TowerClimb(spec)
function toward(x,z){let n=0;while(Math.hypot(x-p.x,z-p.z)>.020&&n++<1000){const d=Math.hypot(x-p.x,z-p.z);let len=Math.min(.065,d);p.move((x-p.x)/d*len,(z-p.z)/d*len)}if(n>=1000)throw Error('blocked '+JSON.stringify({x,z,p:p.progress,pos:[p.x,p.z],s:p.s}))}
function gate(up){toward(-4,-4);p.move(up ? .065 : 0,up?0:.065)}
toward(2.6,spec.doorZ);toward(0,0);toward(-2.75,-2.75);toward(-4,-4)
for(let tier=0;tier<4;tier++){
 gate(true)
 for(const corner of [[4,-4],[4,4],[-4,4],[-4,-4]])toward(...corner)
 console.log('UP',p.progress,p.x,p.z,p.s)
 if(p.rest!==tier+1)throw Error('missing rest')
 toward(-2.75,-2.75);toward(0,0);toward(-2.75,-2.75);toward(-4,-4)
}
for(let tier=4;tier>0;tier--){
 gate(false)
 for(const corner of [[-4,4],[4,4],[4,-4],[-4,-4]])toward(...corner)
 console.log('DOWN',p.progress,p.x,p.z,p.s)
 if(p.rest!==tier-1)throw Error('missing rest')
}
toward(-2.75,-2.75);toward(0,0);toward(2.6,spec.doorZ);toward(5.85,spec.doorZ);console.log('returned',p.progress)

