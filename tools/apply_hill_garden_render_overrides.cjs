const fs=require('fs');
const p='src/game/HillDistrict.ts';
const d='src/content/florence-hill-garden-render-overrides.json';
const staging='data/raw/florence/hill-garden-render-overrides-staging.json';
let s=fs.readFileSync(p,'utf8');
const target="import data from '../content/florence-hill-district.json'";
if(!s.includes(target))throw Error('HillDistrict import changed');
s=s.replace(target,target+"\nimport gardenRender from '../content/florence-hill-garden-render-overrides.json'");
// Derived visual overrides keyed by original geometry, so source reorder/additions
// cannot accidentally suppress the wrong road or lawn.
s=s.replace('export const hillDistrict=data',`const gardenPathOverrides=gardenRender.pathOverrides as Record<string,number[][][]>
const gardenGreenOverrides=gardenRender.greenOverrides as Record<string,number[][][][]>
const geometryKey=(points:number[][])=>points.map(([x,n])=>Math.round(x*1000)+','+Math.round(n*1000)).join(';')
export const hillDistrict=data`)
const road="  add(key,pathStrip(p.points,p.width,key==='asphalt'?.079:.054))";
if(!s.includes(road))throw Error('path render loop changed');
s=s.replace(road,`  // Garden.ts owns these exact mapped OSM footways. Keep only the visually
  // independent remainder, without touching routing/obstacle data.
  for(const points of gardenPathOverrides[geometryKey(p.points)]??[p.points])add(key,pathStrip(points,p.width,key==='asphalt'?.079:.054))`);
const lawn=" const lawns=data.newGreens.filter(q=>!q.name.toLowerCase().includes('boboli')&&!q.name.toLowerCase().includes('cavaliere')).map(q=>surface(q.rings,.028))";
if(!s.includes(lawn))throw Error('green loop changed');
s=s.replace(lawn,` const lawns=data.newGreens.filter(q=>!q.name.toLowerCase().includes('boboli')&&!q.name.toLowerCase().includes('cavaliere')).flatMap(q=>(gardenGreenOverrides[geometryKey(q.rings[0])]??[q.rings]).map(rings=>surface(rings,.028)))`)
const json=JSON.parse(fs.readFileSync(staging,'utf8'));const hill=JSON.parse(fs.readFileSync('src/content/florence-hill-district.json','utf8'));
const k=points=>points.map(([x,n])=>Math.round(x*1000)+','+Math.round(n*1000)).join(';');
const pm=hill.paths.filter(q=>Object.hasOwn(json.pathOverrides,k(q.points))).length,gm=hill.newGreens.filter(q=>Object.hasOwn(json.greenOverrides,k(q.rings[0]))).length;
if(pm!==json.stats.paths||gm!==json.stats.greens)throw Error('stale overrides '+JSON.stringify({pm,gm,stats:json.stats}));
fs.writeFileSync(d,JSON.stringify(json));fs.writeFileSync(p,s);console.log('exact keyed overrides matched',pm,gm,json.stats)
