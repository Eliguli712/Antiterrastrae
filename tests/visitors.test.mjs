import {test} from 'node:test';
import assert from 'node:assert/strict';
import {otherPods} from '../game53/visitors.mjs';
import {visitorOdds} from '../game53/spirit-visitor.mjs';

const sample={lat:-6,lon:-145,paleSeed:9,seconds:6,depth:6,bottom:4200,speed:2.9,sonar:99};
function tangent(s){
 const eps=1e-5;
 const at=dt=>otherPods({...s,seconds:s.seconds+dt,sonar:s.sonar+dt}).list;
 const a=at(-eps),b=at(eps);
 for(const [i,p] of at(0).entries()){
  const dx=(b[i].x-a[i].x)/(2*eps)+s.speed*Math.cos(s.pitch||0);
  const dy=(b[i].y-a[i].y)/(2*eps);
  const dz=(b[i].z-a[i].z)/(2*eps);
  assert.ok(Math.hypot(p.vx-dx,p.vy-dy,p.vz-dz)<1e-7);
  assert.ok(Math.cos(p.yaw)*dx+Math.sin(p.yaw)*dz>.99999*Math.hypot(dx,dz));
 }
}
test('visitors follow the actual tangent on approach, during sonar and on departure',()=>{
 for(const habitat of [{lat:5,bottom:32},{lat:-46,bottom:2000},{lat:68,bottom:610}]){
  for(const seconds of [1.1,12,26.8,38.5])for(const speed of [0,2.9,4.8])for(const sonar of [1.67,5]){
   tangent({...sample,...habitat,visitStart:0,seconds,depth:15,speed,pitch:.17,sonar})
  }
 }
});
test('one apparition keeps its identity across boundaries, responds to sonar, then exits',()=>{
 const s={...sample},visit=otherPods(s);
 assert.equal(visit.type,'Spirit');
 const record=s.paleVisitor;
 s.seconds+=14;s.bottom=230;
 const p=otherPods(s).list[0];
 assert.equal(s.paleVisitor,record);
 tangent(s);
 s.sonar=1.4+Math.hypot(p.x,p.y,p.z)/14;
 const reply=otherPods(s).list[0];
 assert.equal(reply.activity,'应答');
 assert.ok(reply.spirit>p.spirit&&reply.spirit<=1);
 for(const exclusion of [{river:true},{encounter:{}},{crawling:true},{filmtime:0},{jellyShow:true}])
  assert.equal(otherPods({...s,...exclusion}),null);
 assert.notEqual(otherPods({...s,lon:120})?.type,'Spirit');
 assert.notEqual(otherPods({...s,seconds:35})?.type,'Spirit');
 assert.equal(otherPods({...s,rewind:true}).type,'Spirit');
 assert.equal(otherPods({...s,visitStart:20}).type,'Shelf');
});
test('the lottery is geography-dependent and stable across redraws',()=>{
 const cold={...sample,seconds:9,lat:62,bottom:130};
 assert.ok(visitorOdds(cold)>visitorOdds(sample));
 let n=0;
 for(let i=0;i<2000;i++){
  const s={...sample,paleSeed:i};
  if(otherPods(s))n++;
  const event=s.paleVisitor;
  s.seconds=7;
  otherPods(s);
  assert.equal(s.paleVisitor,event)
 }
 assert.ok(n>10&&n<55);
});
