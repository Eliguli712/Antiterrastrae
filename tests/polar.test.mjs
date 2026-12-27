import {test} from 'node:test';
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {loadOcean} from '../game53/ocean.mjs'
import {iceSteer,iceGap,iceLoad,polarPack} from '../game53/ice.mjs'
import {inverse} from '../game53/geodesy.mjs'
import {createVoyage} from '../game53/voyage.mjs'
const original=globalThis.fetch;globalThis.fetch=async url=>new Response(await readFile(url))
await loadOcean();globalThis.fetch=original;
assert.deepEqual(polarPack(11),polarPack(11))
assert.notDeepEqual(polarPack(11),polarPack(12))
for(const pole of ['arctic','antarctic'])test(pole+' soundings, load limits, breakage and continuous retreat',()=>{
 for(const input of [{up:true},{dash:true},{}]){
  const v=createVoyage(),s=v.s
  assert(v.travel(pole))
  s.sonar=0
  const boards=[],breaks=[]
  let prev,maxJump=0,retreat=0,steps=0
  for(let i=1;i<=1000;i++){
   const {lon,lat}=s
   v.tick(.05,input)
   const d=inverse(lon,lat,s.lon,s.lat).metres;
   maxJump=Math.max(d,maxJump)
   if(iceGap(s.lon,s.lat,s.time)<0){retreat+=d;steps++}
   if(i===1){
    const {near,far,phase}=s.iceProbe
    assert(20<=near.range&&near.range<=25)
    assert(45<=far.range&&far.range<=90)
    assert.equal(phase,'points')
    assert(near.kg<near.capacity)
    assert(far.depth>10)
   }
   if(i===21)assert.equal(s.iceProbe.phase,'surface')
   if(i===82)assert(!s.iceProbe)
   if(s.iceCrawl?.id!==prev){prev=s.iceCrawl?.id;boards.push([+s.time.toFixed(1),prev])}
   if(s.iceField?.lastBreak?.time===s.time)breaks.push(s.iceField.lastBreak)
  }
  if(input.up){assert(boards[0][1]===6&&boards.length>=2);assert(breaks[0].kg>breaks[0].capacity)}
  if(input.dash){assert(breaks.some(b=>b.count>1));assert(breaks.some(b=>b.count===1))}
  if(!input.dash&&!input.up)assert(!breaks.length)
  assert(maxJump<1.2);assert(steps>0&&retreat>10)
 }
 for(const controlled of [7,-1]){
  const v=createVoyage(),s=v.s;assert(v.travel(pole))
  s.controlled=controlled
  v.tick(9,{up:true});assert(s.iceCrawl&&s.iceCrawl.capacity>=s.iceCrawl.kg)
  if(controlled===7){
   v.tick(7.1,{up:true});assert(s.iceCrawl&&s.iceCrawl.id!==6)
  }
  v.tick(.05,{releaseShore:true});assert(!s.iceCrawl&&!s.crawling)
 }
 const v=createVoyage();v.travel(pole);v.tick(2,{dash:true})
 assert(v.s.iceField.lastBreak);assert(v.rewind());v.tick(2.5)
 assert(!v.s.iceField.lastBreak);assert.equal(Object.keys(v.s.iceField.broken).length,0)
 assert.equal(iceSteer(v.s,{left:true}),undefined)
 assert(iceLoad(v.s.iceField.pieces[0],3.7).kg<iceLoad(v.s.iceField.pieces[0],7.8).kg)
});
