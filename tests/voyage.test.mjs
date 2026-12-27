import {test,before} from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {loadOcean} from '../game53/ocean.mjs';
import {createVoyage} from '../game53/voyage.mjs';
import {direct,inverse,integrate} from '../game53/geodesy.mjs';
import {circle,pilot} from '../game53/patrol.mjs';
import {reefSites} from '../game53/reef-sites.mjs';
import {waterway,riverKeys,riverTracks,pickRiver} from '../game53/river-geometry.mjs';
before(async()=>{
 const fetch=globalThis.fetch;
 globalThis.fetch=async url=>new Response(await readFile(url));
 try{await loadOcean()}finally{globalThis.fetch=fetch}
});
const run=(v,t,keys)=>{for(let i=0;i<t*20;i++)v.tick(.05,typeof keys==='function'?keys(v.s):keys)};
test('WGS84 centimetric numerics at dateline, antipodes and repeated substeps',()=>{
 const d=inverse(0,0,-180,0);
 assert(Math.abs(d.metres-20003931.458625)<.01);
 assert(Math.abs(inverse(179,0,-179,0).metres-222638.98158655)<.01);
 let p={lon:178.9876,lat:70.857,bearing:1.2},q=p,s={};
 for(let i=0;i<300000;i++){
  q=direct(q.lon,q.lat,q.bearing,1.3333);
  integrate(s,'distance',1.3333)
 }
 assert.equal(s.distance,399990);
 const expected=direct(p.lon,p.lat,p.bearing,399990);
 assert(inverse(expected.lon,expected.lat,q.lon,q.lat).metres<.01);
});
test('patrol holds its geographic target and navigation releases it',()=>{
 const v=createVoyage(),s=v.s;
 assert.equal(s.travelScale,1);
 assert(circle(s,1,16));
 const {lon,lat}=s.circuit;
 run(v,60,pilot);
 assert.equal(s.circuit.lon,lon);assert.equal(s.circuit.lat,lat);
 assert(Math.abs(s.circuit.distance-16)<1.5);
 assert(v.travel('sea'));assert.equal(s.circuit,null);
 assert(v.setPace(3600));assert.equal(s.travelScale,3600);
 assert(v.setPace(1));assert.equal(s.travelScale,1)
});
for(const [i,zone] of riverKeys.entries())test(zone+' chart, upstream steering, bottom slide and reversible stranding',()=>{
 const v=createVoyage(),s=v.s;
 const way=waterway(i),j=12;
 const {riverMetres,lon,lat}=pickRiver([{x:90,y:10,x0:10,y0:10,i,j}],50,12);
 assert(riverMetres>way.total[j-1]&&riverMetres<way.total[j]);
 assert.equal(pickRiver([{x:90,y:10,x0:10,y0:10,i,j}],50,20),null);
 assert(v.travel(zone,riverMetres));
 assert(inverse(lon,lat,s.lon,s.lat).metres<.01);
 assert.equal(way.total.length,riverTracks[i].length);
 run(v,25,{down:true,right:true});
 assert(s.riverOffset>8);assert(s.bottom-s.depth>=1.35-1e-7);
 const distance=s.distance;
 run(v,45,{down:true,left:true});
 assert(s.riverOffset< -8);assert(s.distance>distance+10);
 assert(s.bottom-s.depth>=1.35-1e-7);assert(s.bottom-s.depth<4);
 run(v,2,{up:true});assert(s.bottom-s.depth>4);
 const from=s.riverMetres,travel=s.riverTravel,bank=s.riverBank;
 run(v,4,{downstream:true});
 assert(s.riverMetres<from);assert(s.riverTravel>travel);
 assert(s.riverOffset>0&&s.riverBank<0&&Math.abs(s.riverBank-bank)<.1);
 const here=s.riverOffset;
 run(v,3,{left:true});assert(s.riverOffset<here);
 const left=s.riverOffset;
 run(v,4,{right:true});assert(s.riverOffset>left+3);
 assert(v.travel('strand'));run(v,2,{dash:true});
 assert(s.crawling);run(v,2,{down:true});
 assert(!s.crawling&&s.river&&s.returned);
 assert.equal(s.riverIndex,i);
 assert(v.travel('strand'));run(v,8,{});
 assert(!s.crawling);v.tick(.05,{releaseShore:true});
 assert(s.river&&!s.beachRun);
});
test('reef rehearsal sites use local shoal depths',()=>{
 const v=createVoyage();
 for(const [z,r] of Object.entries(reefSites)){
  assert(v.travel(z));assert.equal(v.s.lon,r.lon);assert.equal(v.s.lat,r.lat);
  assert(v.s.bottom>8&&v.s.bottom<24);assert.equal(v.s.depth,r.depth);
 }
});

test('held downstream at a channel endpoint cannot pin a swimmer',()=>{
 const v=createVoyage(),s=v.s;
 v.travel('nile');
 run(v,10,{downstream:true});
 assert(s.riverMetres>1&&s.riverDirection===1);
 const before=s.riverMetres;
 run(v,1,{downstream:false});
 assert(s.riverMetres>before);
 run(v,3,{downstream:true});
 assert(s.riverMetres<before);
});
test('an open-water beach permits manual landing, retreat and early release',()=>{
 const v=createVoyage(),s=v.s;
 assert(v.travel('strand'));
 const d=inverse(s.lon,s.lat,s.beachRun.lon,s.beachRun.lat).metres;
 assert(Math.abs(d-22)<.01);
 run(v,2,{dash:true,up:true});
 assert(s.crawling&&!s.flight);
 run(v,3,{down:true});
 assert(!s.crawling&&!s.beachRun&&s.returned);
 assert(v.travel('shore'));v.tick(.05,{releaseShore:true});
 assert(!s.crawling);
});
test('parallel crawl, seaward turn and reverse all enter water at this beach',()=>{
 for(const mode of ['reverse','forward','button']){
  const v=createVoyage(),s=v.s;
  assert(v.travel('shore'));
  s.heading=s.coast.heading+Math.PI/2;
  run(v,2,{up:true});
  assert(s.crawling&&s.shoreAlong>2&&Math.abs(s.playa)<.01);
  const along=s.shoreAlong,from=[s.lon,s.lat];
  if(mode==='button')assert(v.returnToWater());
  else{
   if(mode==='forward')s.heading=s.coast.heading+Math.PI;
   for(let i=0;i<50&&s.crawling;i++)v.tick(.05,{up:mode==='forward',down:mode==='reverse'});
  }
  assert(s.returned&&!s.crawling&&s.bottom>=2&&s.depth>0);
  assert(Math.abs(inverse(...from,s.lon,s.lat).metres-2)<.01);
  assert(Math.abs(s.shoreAlong-along)<.01);
  run(v,5,{});
  assert(!s.crawling&&s.playa< -6&&s.bottom>=s.depth+1);
  assert(!v.returnToWater());
 }
});
test('map shore returns to the same bank and allows immediate steering',()=>{
 const v=createVoyage(),s=v.s;
 assert(v.travel('yangtze',2100));
 run(v,1,{left:true});
 const river=s.riverIndex,chain=s.riverMetres;
 assert(v.travel('shore'));
 assert(v.returnToWater());
 assert(s.river&&s.riverIndex===river&&s.riverBank<0&&!s.coast);
 assert(Math.abs(s.riverMetres-chain)<.01);
 const side=s.riverBank;
 run(v,2,{right:true});
 assert(s.riverBank>side+1&&s.depth<s.bottom-1);
});
