import {test,before} from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {loadOcean} from '../game53/ocean.mjs';
import {createVoyage} from '../game53/voyage.mjs';
import {advanceBoundary,boundaryStep,apothem} from '../game53/patrol.mjs';
import {direct} from '../game53/geodesy.mjs';
import {startDuel} from '../game53/confrontation.mjs';
import {swimYaw,trimFlukes} from '../game53/swim-pose.mjs';
import {fitSpine,createSwimmer} from '../game53/motion.mjs';
before(async()=>{
 const f=globalThis.fetch;globalThis.fetch=async url=>new Response(await readFile(url));
 try{await loadOcean()}finally{globalThis.fetch=f}
});
test('all six edges accept crossings including near either corner',()=>{
 for(let i=0;i<6;i++)for(const side of [-.51,0,.51]){
  const a=i*Math.PI/3+side,dist=(apothem+1)/Math.cos(side);
  const edge=boundaryStep({x:0,y:0},Math.sin(a)*dist,Math.cos(a)*dist,a);
  assert.equal(edge.edge,i);assert(edge.fraction>0&&edge.fraction<=1)
 }
});
test('oxygen is tested at boundary crossing within the physics step',()=>{
 const origin={lon:0,lat:0},pt=direct(0,0,0,97);
 for(const [air,result] of [[.3,'lost'],[0,'lost'],[1.4,'won']]){
  const s={...pt,oxygen:0,rawOxygen:-1,heading:0},b={origin,bounds:{x:0,y:95,air}};
  assert.equal(advanceBoundary(s,b),result)
 }
});
test('full deep duel can be escaped at every heading without firing',()=>{
 for(let i=0;i<6;i++){
  const v=createVoyage(),s=v.s;assert(v.relay(-145,-6,4200,true));
  s.heading=i*Math.PI/3;startDuel(s);
  for(let j=0;j<250&&!s.encounter.result;j++)v.tick(.05,{dash:true});
  assert.equal(s.encounter.result,'won');assert(s.encounter.escaped);
  assert.equal(s.encounter.locks,0);assert(s.oxygen>0)
 }
});
test('a whale that falls back past the player still faces its actual velocity',()=>{
 for(const vx of [-10,-5,1,8])for(const vz of [-4,0,5]){
  const a=swimYaw({vx,vz,x:0,z:0},{speed:3},0,.016);
  assert(Math.cos(a)*(vx+3)-Math.sin(a)*vz>0)
 }
});
test('a normal surface stroke stays submerged and preserves axial lengths',()=>{
 const s=createSwimmer(),joints=Array.from({length:44},()=>({set(x,y,z){Object.assign(this,{x,y,z})}}));
 const ds=7.8/43;
 for(let i=0;i<52;i++){
  Object.assign(s,{phase:i*.135,amplitude:.069,depth:.05});
  const obj={position:{y:.01},rotation:{x:.09,z:.03},scale:{x:1,y:1,z:1}};
  fitSpine(s,joints);trimFlukes(obj,joints,s);
  for(let j=1;j<44;j++){
   const a=joints[j-1],b=joints[j];
   assert(Math.abs(Math.hypot(a.x-b.x+ds,a.y-b.y,a.z-b.z)-ds)<1e-8)
  }
  assert(obj.position.y-.12+joints[41].y+.15<s.depth+.16)
 }
});
