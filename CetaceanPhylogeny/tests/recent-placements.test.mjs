import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {inducedView,normalise,prepareTree} from '../tree-engine.mjs';
import {resolveRecentPlacements} from '../recent-placement.mjs';
import {chineseTaxon} from '../taxon-zh.mjs';
import {codaPattern} from '../coda-music.mjs';
import {tunedFrequency} from '../tuning.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url)));
const manifest=read('manifest.json');
const recent=read('new-species-2024-26.json');
const definitions=Object.fromEntries(Object.entries(read('recent-placements.json')).map(([name,value])=>[normalise(name),value]));
const sourceViews=manifest.datasets.map(meta=>prepareTree(read(meta.file).root,meta));

test('each of the 28 additions has a real source-tree reference in all six total-group views',()=>{
 const unions=new Set(sourceViews.flatMap(tree=>tree.leaves.map(tip=>normalise(tip.name))));
 assert.equal(unions.size,manifest.uniqueSourceLabels);
 for(const species of recent.taxa)unions.add(normalise(species.latinName));
 assert.equal(unions.size,manifest.uniqueDisplayedLabels);
 assert.equal(manifest.recentSpeciesCount,recent.taxa.length);
 for(const tree of sourceViews){
  const ids=new Set(inducedView(tree).nodes.map(node=>node.data.id));
  const rows=resolveRecentPlacements(tree,recent,definitions);
  assert.equal(rows.length,28);
  for(const row of rows){
   if(tree.meta.source==='lloyd')assert.ok(ids.has(row.anchorId),`${tree.meta.id}: ${row.record.latinName}`);
   else assert.ok(row.status==='outside'||ids.has(row.anchorId),`${tree.meta.id}: ${row.record.latinName}`);
  }
 }
 const physeters=resolveRecentPlacements(sourceViews.find(tree=>tree.meta.id==='physeteroidea-2026'),recent,definitions);
 assert.equal(physeters.find(row=>row.record.latinName==='Miophyseter gunmaensis').status,'native');
 assert.equal(physeters.find(row=>row.record.latinName==='Cochimicetus convexus').status,'outside');
});

test('Chinese names transliterate -cetus genera and place the epithet first in all source views',()=>{
 const terms=[...sourceViews.flatMap(tree=>tree.leaves.map(tip=>tip.name)),...recent.taxa.map(species=>species.latinName),
  ...read('catalogue.json').taxa.map(species=>species.latinName),...Object.values(read('taxon-profiles.json').profiles).map(profile=>profile.name)];
 for(const term of terms){
  const genus=normalise(term).match(/^(?:(?:cf\.?|aff\.?|\?) )?([a-z]+cetus)\b/u)?.[1];
  if(!genus)continue;
  const genusLabel=chineseTaxon(genus).label;
  const speciesLabel=chineseTaxon(term).label;
  assert.match(genusLabel,/^\p{Script=Han}+鲸$/u,genus);
  assert.ok(speciesLabel.includes(genusLabel),term);
  if(new RegExp('^'+genus+' [a-z]+$','u').test(normalise(term))&&!/(?:_| )sp$/iu.test(term)){
   assert.match(speciesLabel,/^\p{Script=Han}+鲸$/u,term);
   assert.ok(speciesLabel.endsWith(genusLabel)&&speciesLabel.length>genusLabel.length,term);
  }
 }
 assert.equal(chineseTaxon('Cynthiacetus_maxwelli').label,'麦斯韦尔氏辛西娅鲸');
 assert.ok(chineseTaxon('Cynthiacetus_maxwelli').aliases.includes('麦斯韦尔辛西娅鲸'));
 assert.equal(chineseTaxon('Cynthiacetus peruvianus').label,'佩鲁维亚努斯辛西娅鲸');
 assert.equal(chineseTaxon('Scaldicetus').label,'斯卡尔鲸');
 assert.ok(chineseTaxon('Scaldicetus').aliases.includes('斯卡尔迪鲸'));
 assert.equal(chineseTaxon('Scaldicetus caretti').label,'贾斯迪氏斯卡尔鲸');
 assert.ok(chineseTaxon('Scaldicetus caretti').aliases.includes('贾斯迪斯卡尔鲸'));
 assert.equal(chineseTaxon('Scaldicetus antwerpiensis').label,'安特卫普恩西斯斯卡尔鲸');
 assert.equal(chineseTaxon('Miminiacetus barrancai').label,'巴兰卡氏米米尼亚鲸');
 assert.equal(chineseTaxon('Rhaphicetus valenciae').label,'瓦伦西亚氏拉菲鲸');
 assert.equal(chineseTaxon('Tiucetus rosae').label,'罗萨蒂乌鲸');
 assert.ok(chineseTaxon('Ambulocetus').aliases.includes('游走鲸属'));
});

test('indeterminate source labels put the identified taxon before the museum accession',()=>{
 const terms=new Set(sourceViews.flatMap(tree=>tree.leaves.map(tip=>tip.display)));
 for(const term of terms){
  if(!/\b(?:indet|spp?)\b/u.test(term))continue;
  const translated=chineseTaxon(term);
  assert.match(translated.label,/^\p{Script=Han}/u,term);
  assert.ok(translated.aliases.includes(term),term);
  if(/\d/u.test(term)){
   const accession=translated.label.split(' · ')[1];
   assert.ok(accession,term);
   assert.deepEqual(accession.match(/\d+/gu),term.match(/\d+/gu),term);
  }else assert.match(translated.label,/未定/u,term);
 }
 assert.equal(chineseTaxon('Acrophyseter sp MUSM 2182').label,'尖㐱鲸属 · MUSM 2182');
 assert.equal(chineseTaxon('cf Cynthiacetus sp CCNHM 167').label,'近似辛西娅鲸 · CCNHM 167');
 assert.equal(chineseTaxon('Orycterocetus sp MAUL 29 slash 1').label,'奥里克特罗鲸 · MAUL 29/1');
 assert.equal(chineseTaxon('MUSM 1917').label,'塞莱内须牙鲸 · MUSM 1917');
 assert.equal(chineseTaxon('OU_22023').label,'凯克诺齿鲸科 · OU 22023');
});

test('X–XXXXX uses one gap then five clicks and 47-EDO closes an octave exactly',()=>{
 const {times}=codaPattern({rhythm:'one-five',kind:'split'});
 assert.equal(times.length,6);
 const gaps=times.slice(1).map((time,index)=>time-times[index]);
 assert.ok(gaps[0]>4*gaps[1]);
 assert.ok(gaps.slice(1).every(gap=>Math.abs(gap-gaps[1])<1e-12));
 assert.equal(tunedFrequency(69,47,47),880);
 assert.ok(Math.abs(tunedFrequency(69,47,1)-440*2**(1/47))<1e-10);
});
