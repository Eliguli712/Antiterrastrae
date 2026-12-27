import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFjord,fjordWeight} from '../game53/fjord.mjs';
import {iceEdge} from '../game53/ice.mjs';

test('fjord relief follows both migrating ice margins and polar shores',()=>{
 for(const time of [0,105,210,315])for(const sign of [-1,1]){
  const lon=12,edge=iceEdge(lon,sign,time);
  const state={lon,lat:sign*(edge-.16),time,depth:.09};
  assert.equal(fjordWeight(state),1);
  assert.equal(fjordWeight({...state,river:true}),0);
  assert.equal(fjordWeight({...state,depth:24}),0);
  assert.equal(fjordWeight({...state,depth:19}),.5);
  assert.equal(fjordWeight({...state,lat:sign*(edge-5)}),0);
  assert.equal(fjordWeight({...state,lat:62*sign,crawling:true}),1);
  assert.equal(fjordWeight({...state,lat:45*sign,crawling:true}),0);
 }
});

test('terrain reuses one paired grid and restores the local ice frame on rewind',()=>{
 const U={t:{value:0},sun:{value:.41},windSea:{value:{z:.2}},travel:{value:900}};
 const {group,update}=createFjord(U,true);
 const s={lat:-69,lon:-115,time:0,depth:.4,heading:Math.PI,iceField:{x:11,z:2}};
 assert.equal(group.children.length,0);
 assert.equal(update(s),true);
 const [banks]=group.children;
 assert.equal(banks.count,2);
 assert.equal(group.rotation.y,0);
 assert.ok(s.landClimate&&s.fjord.weight===1);
 const frame=banks.material.uniforms.fjord.value.clone(),position=group.position.clone();
 update({...s,heading:0,iceField:{x:-26,z:-122}});
 assert.equal(group.rotation.y,-Math.PI);
 assert.equal(banks.material.uniforms.fjord.value.x,-26);
 assert.ok(Math.abs(group.position.z)<10);
 update(s);
 assert.deepEqual(group.position,position);
 assert.deepEqual(banks.material.uniforms.fjord.value,frame);
 assert.equal(group.children.length,1);
 s.river=true;
 assert.equal(update(s),false);
 assert.equal(group.visible,false);
 assert.equal(s.fjord,null);
});
