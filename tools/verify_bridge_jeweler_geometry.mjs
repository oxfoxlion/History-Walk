/** Geometry audit: all 28 generated shop bays, both sides and exact production widths.
 * Run: node --experimental-strip-types tools/verify_bridge_jeweler_geometry.mjs
 * Detect same-facing surfaces whose projected rectangles overlap and depths differ <=10mm.
 * Opposite-facing contact surfaces within solid joints are deliberately excluded.
 */
import {addJewelerBay} from '../src/game/BridgeJeweler.ts'
let total=0,checked=0
for(const side of [-1,1])for(let index=0;index<14;index++){
  const boxes=[];const width=(index<7?38.85:40.75)/7-.10
  addJewelerBay(0,0,side,width,index+(side>0?13:0),(key,x,y,z,w,h,d)=>boxes.push({key,p:[x,y,z],s:[w,h,d]}),(key,g)=>g.dispose())
  checked+=boxes.length
  for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++)for(let axis=0;axis<3;axis++)for(const direction of [-1,1]){
    const a=boxes[i],b=boxes[j],pa=a.p[axis]+direction*a.s[axis]/2,pb=b.p[axis]+direction*b.s[axis]/2
    const diff=Math.abs(pa-pb);if(diff>.010001)continue
    const overlap=[0,1,2].filter(q=>q!==axis).reduce((acc,q)=>acc*Math.max(0,Math.min(a.p[q]+a.s[q]/2,b.p[q]+b.s[q]/2)-Math.max(a.p[q]-a.s[q]/2,b.p[q]-b.s[q]/2)),1)
    if(overlap>.0001){total++;console.error({side,index,i,j,first:a.key,second:b.key,axis,direction,depthDifference:diff,overlap})}
  }
}
console.log(`28 shop bays, ${checked} structural/detail boxes; ${total} overlapping same-facing planes within 10 mm`)
if(total)process.exitCode=1
