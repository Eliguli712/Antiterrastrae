import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findGeologicalUnit,geologicalAge,geologicalName,geologyBrowseHTML} from '../geology-context.mjs';
import {geologicalEvidence} from '../geology-evidence.mjs';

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
});

test('regional context recognizes a named formation independently of local age calibration',()=>{
 const bed={formation:'Kokoamu Greensand',regional:true,country:'NZ',older:27.3,younger:25.2};
 assert.match(geologicalEvidence(bed,'en').importance,/Tohoraonepu/);
 assert.equal(geologicalAge(bed,'en'),'27.3–25.2 Ma');
 assert.match(geologicalName(bed,'en'),/New Zealand/);
 assert.equal(geologicalEvidence({...bed,formation:'No editorial context'},'en'),null);
});
