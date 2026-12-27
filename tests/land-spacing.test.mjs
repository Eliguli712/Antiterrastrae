import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadOcean} from '../game53/ocean.mjs';
import {createVoyage} from '../game53/voyage.mjs';
import {describe} from '../game53/pod.mjs';

before(async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async url=>new Response(await readFile(url));
 try{await loadOcean()}finally{globalThis.fetch=original}
});
function spacing(s){
 const group=[{x:0,z:0},...s.eco.pod];
 for(const [j,p] of group.entries())for(let k=0;k<j;k++){
  const q=group[k],d=Math.hypot(p.x-q.x,p.z-q.z);
  const needed=.49*(describe(s,j-1).length+describe(s,k-1).length);
  assert(d>needed,`animals ${j}, ${k} at ${s.time} s: ${d} < ${needed}`);
 }
}
function beachFrame(s){
 const a=s.eco.waiting.heading-s.coast.heading,c=Math.cos(a),b=Math.sin(a);
 return s.eco.pod.map(({x,z})=>[c*x-b*z+s.eco.waiting.playa,b*x+c*z+s.eco.waiting.along]);
}
test('shore crawls do not tow a pod or transfer steering to a follower',()=>{
 const v=createVoyage(),w=createVoyage(),s=v.s;
 assert(v.travel('shore'));assert(w.travel('shore'));
 s.follow=true;s.targetMember=0;
 v.tick(.4,{});w.tick(.4,{});
 assert.equal(s.heading,w.s.heading);
 const frozen=s.eco,past=structuredClone(frozen.pod);
 for(let i=0;i<140;i++){
  v.tick(.1,{up:true,right:i<12});w.tick(.1,{});
  spacing(s);
  const resting=beachFrame(w.s);
  for(const [j,[x,z]] of beachFrame(s).entries()){
   assert(x< -9);
   assert(Math.hypot(x-resting[j][0],z-resting[j][1])<1e-8);
  }
 }
 assert(s.landTravelM>10);
 assert.deepEqual(frozen.pod,past);
 assert(new Set(s.eco.pod.map(p=>p.speed)).size===5);
});
for(const zone of ['sea','yangtze','arctic'])test(zone+' · distinct tracks through haul-out and return',()=>{
 const v=createVoyage(),s=v.s;
 assert(v.travel(zone));
 if(zone==='arctic')v.tick(9,{up:true});
 else {assert(v.travel('strand'));v.tick(2,{dash:true})}
 assert(s.crawling&&s.eco.waiting);spacing(s);
 if(s.iceCrawl)assert(s.eco.pod.every(p=>p.y< -4));
 v.tick(.05,{releaseShore:true});
 assert(!s.crawling);
 for(let i=0;i<55;i++){v.tick(.1,{});spacing(s)}
 assert(!s.eco.waiting)
});
