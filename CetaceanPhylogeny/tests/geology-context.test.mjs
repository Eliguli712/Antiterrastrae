import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findGeologicalUnit,geologicalAge,geologicalName,geologyBrowseHTML} from '../geology-context.mjs';
import {geologicalEvidence} from '../geology-evidence.mjs';
import {standardBandGeometry} from '../strata-shelf.mjs';

const {units,events}=JSON.parse(readFileSync(new URL('../data/stratigraphy.json',import.meta.url)));

test('every atlas interval has source-linked whale context and a keyboard-native browse control',()=>{
 for(const unit of [...units,...events]){
  for(const lang of ['en','zh']){
   const evidence=geologicalEvidence(unit,lang);
   assert.ok(evidence?.introduction&&evidence?.importance,geologicalName(unit,lang));
   assert.ok(evidence.references.every(reference=>reference?.[1].startsWith('https://')));
  }
 }
 const buttons=geologyBrowseHTML(units,'zh').match(/<button /g);
 assert.equal(buttons.length,units.length);
 for(const event of events){
  assert.match(event.name.zh,/\p{Script=Han}/u,event.name.en);
  assert.match(event.note.zh,/\p{Script=Han}/u,event.name.en);
  assert.equal(geologicalName(event,'zh'),event.name.zh);
 }
 assert.equal(events.find(event=>event.name.en==='Quaternary').note.zh,'冰期—间冰期旋回');
});

test('geological ages use a single interval at shared boundaries and express Holocene ages in ka',()=>{
 const chattian=units.find(unit=>unit.id==='Chattian');
 assert.equal(findGeologicalUnit(units,chattian.older),chattian);
 assert.equal(findGeologicalUnit(units,chattian.younger).id,'Aquitanian');
 assert.equal(findGeologicalUnit(units,0).id,'Meghalayan');
 assert.equal(findGeologicalUnit(units,NaN),null);
 const holoceneAge=units.find(unit=>unit.id==='Meghalayan');
 assert.equal(geologicalAge(holoceneAge,'en'),'4.2–0 ka');
 assert.equal(geologicalName(chattian,'zh'),'夏特期');
 assert.equal(geologicalAge(units.find(unit=>unit.id==='Pleistocene'),'en'),'2.58–0.0117 Ma');
});

test('international timing bands preserve shared boundaries and very short ages',()=>{
 const from=54.599363442687995,to=0;
 const at=id=>standardBandGeometry(units.find(unit=>unit.id===id),from,to);
 const endings=['Paleogene','Oligocene','Chattian'].map(at);
 const beginnings=['Neogene','Miocene','Aquitanian'].map(at);
 assert.ok(endings.every(unit=>unit.end===23.04&&unit.right===endings[0].right));
 assert.ok(beginnings.every(unit=>unit.start===23.04&&unit.left===beginnings[0].left));
 assert.ok(Math.abs(endings[0].right+beginnings[0].left-100)<1e-10);
 const recent=at('Meghalayan');
 assert.ok(100-recent.left>0&&100-recent.left<.01);
 for(const rank of ['period','epoch','age']){
  const width=units.filter(unit=>unit.rank===rank).map(unit=>standardBandGeometry(unit,from,to))
   .filter(Boolean).reduce((sum,unit)=>sum+100-unit.left-unit.right,0);
  assert.ok(Math.abs(width-100)<1e-10,rank);
 }
});

test('regional context recognizes a named formation independently of local age calibration',()=>{
 const bed={formation:'Kokoamu Greensand',regional:true,country:'NZ',older:27.3,younger:25.2};
 assert.match(geologicalEvidence(bed,'en').importance,/Tohoraonepu/);
 assert.equal(geologicalAge(bed,'en'),'27.3–25.2 Ma');
 assert.match(geologicalName(bed,'en'),/New Zealand/);
 assert.equal(geologicalEvidence({...bed,formation:'No editorial context'},'en'),null);
});
