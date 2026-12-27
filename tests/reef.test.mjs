import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reefSites,reefFrame,reefFloor,reefPatch} from '../game53/reef-sites.mjs';
import {director} from '../game53/director.mjs';
import {Vector3,Matrix4} from '../design/megalodon/vendor/three.module.js';
import {captureRate,feed} from '../game53/reef-feeding.mjs';
import {coralShelf,colonies} from '../game53/coral-shelf.mjs';
import {riverbed} from '../game53/sediments.mjs';
for(const [key,site] of Object.entries(reefSites)){
 test(key+' · position, reef slope, habitat and spacing',()=>{
  const {lon,lat}=site,f=reefFrame(lon,lat);
  assert.equal(f.east,0);assert.equal(f.north,0);
  assert.equal(reefFloor(lon+1,lat,1500),1500);
  assert.equal(reefFloor(lon,lat+1),null);
  assert(reefFloor(lon,lat)>site.depth+2);
  const p=colonies(f.davies);
  assert.deepEqual(p,colonies(f.davies));
  assert(p.length>200&&p.length<=440);
  assert.equal(new Set(p.map(c=>c.kind)).size,3);
  for(let i=0;i<p.length;i++){
   const c=p[i];
   assert(reefPatch(c.x,c.y,f.davies).rock>=.31);
   for(let j=0;j<i;j++){
    const a=p[j],dx=Math.abs(a.x-c.x),dy=Math.abs(a.y-c.y);
    assert(Math.hypot(Math.min(dx,64-dx),Math.min(dy,64-dy))>=.91*(c.s+a.s))
   }
  }
 });
 test(key+' · resolve a unique polyp, follow flow, freeze and leave',()=>{
  const mesh=coralShelf({floorGap:{value:1}},'');
  const s={...site,bottom:reefFloor(site.lon,site.lat),time:1,heading:0,reefDetail:true,flowSense:true,
   oceanState:{east:.22,north:.12,vertical:0,rough:.1}};
  mesh.update(s);
  const p=s.reefProbe;
  assert(p&&p.site===key&&p.polyp.startsWith(p.colony+'-'));
  assert(p.polyps>=12&&p.distance>0&&p.speed>0);
  assert(p.rate>0&&p.rate<=p.food);
  assert.equal(p.polyp,key==='davies'?'DA6DC-141-02':'FU6DC-310-18');
  const bed=mesh.mesh.children[0],tufts=bed.getObjectByName('reef-crowns').geometry;
  assert(tufts.instanceCount>=p.polyps&&tufts.instanceCount<=54);
  const idx=Number(p.polyp.slice(-2))-1;
  const anchor=tufts.getAttribute('anchor');
  assert(Math.hypot(anchor.getX(idx)-p.point.x,anchor.getY(idx)-p.point.y,anchor.getZ(idx)-p.point.z)<1e-5);
  assert(Math.abs(tufts.getAttribute('motion').getZ(idx)-p.extension)<1e-6);
  const layers=bed.children.filter(o=>o.geometry.attributes.site);
  const count=items=>items.reduce((n,o)=>n+o.geometry.instanceCount,0);
  assert.equal(count(layers),colonies(key==='davies').length);
  assert.equal(count(layers.filter(o=>o.name.startsWith('near-'))),12);
  assert(bed.getObjectByName('near-2').geometry.userData.tips.length>=100);
  const branch=bed.getObjectByName('near-2').geometry;
  assert(branch.attributes.growth.array.some(g=>g<0));
  assert(branch.attributes.tone.getY(0)!==branch.attributes.tone.getY(1));
  const tris=layers.reduce((n,o)=>n+o.geometry.index.count/3*o.geometry.instanceCount,0);
  assert(tris<430000);
  assert(Object.values(p.point).every(Number.isFinite));
  mesh.update(s);assert.deepEqual(s.reefProbe,p);
  s.time+=.04;s.heading+=.3;s.oceanState.east=.64;mesh.update(s);
  assert.equal(s.reefProbe.polyp,p.polyp);assert.notEqual(s.reefProbe.extension,p.extension);
  assert(s.reefProbe.speed>p.speed);
  for(const child of mesh.mesh.children[0].children){
   assert(child.geometry.attributes.position.array.every(Number.isFinite))
  }
  s.river=true;mesh.update(s);assert.equal(s.reefProbe,null);assert.equal(mesh.mesh.visible,false)
  assert.equal(s.reefDetail,false);
 })
}
test('Reef flow · low supply and excessive velocity reduce capture',()=>{
 for(let kind=0;kind<3;kind++){
  const best=captureRate(.11,kind);
  assert.equal(captureRate(0,kind),0);assert.equal(captureRate(.11,kind,0),0);
  assert(best>captureRate(.04,kind));assert(best>captureRate(.4,kind));assert(best<=1)
 }
});
test('Riverbed · clustered river life, mineral gravel and channel slopes',()=>{
 const m=riverbed({},'');
 assert.equal(m.children.length,2);
 assert(m.children[0].geometry.instanceCount>100);
 assert.equal(new Set(m.children[1].geometry.attributes.detail.array.filter((v,i)=>i%3===0)).size,3);
 for(const ob of [m,...m.children]){
  assert(ob.geometry.attributes.position.array.every(Number.isFinite));
  assert(ob.material.vertexShader.includes('riverOffset'))
 }
});

test('Feeding phase wraps at the disc, closes the crown and pulses on capture',()=>{
 const bud={phase:.9999,extension:.71},colony={kind:2,x:0,y:0,angle:0,color:.5,buds:[bud]};
 const current={east:.22,north:.06};
 feed(colony,current,0,.8,.1);
 assert(bud.phase<.1&&bud.capture>0&&bud.opening<bud.extension);
 const snapshot={...bud};feed(colony,current,0,.8,0);
 assert.deepEqual(bud,snapshot)
});
test('Polyp framing compensates for drift on narrow and wide screens',()=>{
 for(const aspect of [390/844,1280/800]){
  const frame=director(),eye=new Vector3(),focus=new Vector3(),animal={matrix:new Matrix4(),position:new Vector3()};
  const point=new Vector3(1,-2,1);
  const s={time:0,reefDetail:true,flowSense:true,reefProbe:{point},depth:7};
  for(let i=0;i<10;i++){
   s.time+=.04;point.x-=.16;point.z+=.14;
   frame(s,.04,{aspect},eye,focus,animal,[],[],{drifters:{visible:false}},5,false,false);
   assert(focus.distanceTo(point)<1e-5);
   assert(eye.distanceTo(point)<2.5)
  }
 }
});
