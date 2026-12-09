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

test('all atlas labels have a Chinese reading with the original scientific spelling and evidence grade',()=>{
 const {rows,supplemental}=read('nomenclature-zh.json');
 const expected=new Set([...sourceViews.flatMap(tree=>tree.leaves.map(tip=>normalise(tip.name))),
  ...recent.taxa.map(record=>normalise(record.latinName))]);
 assert.equal(rows.length,manifest.uniqueDisplayedLabels);
 assert.deepEqual(new Set(rows.map(row=>normalise(row.scientific))),expected);
 for(const row of [...rows,...supplemental]){
  assert.match(row.zh,/\p{Script=Han}/u,row.scientific);
  assert.equal(chineseTaxon(row.scientific).label,row.zh,row.scientific);
  assert.equal(chineseTaxon(row.scientific).scientific,row.scientific);
  if(row.basis==='primary')assert.match(row.etymologySource,/^https:\/\//u,row.scientific);
  if(row.referenceScope==='该标签的命名文献索引')assert.ok(row.authority||row.reference,row.scientific);
 }
 const preferred={
  'Aulophyseter mediatlanticus':'中大西洋箫抹香鲸',
  'Cynthiacetus_maxwelli':'麦斯威尔辛西娅鲸',
  'Scaldicetus caretti':'加斯蒂斯卡尔鲸',
  'Coronodon havensteini':'哈维氏冠齿鲸',
  'Cynthiacetus peruvianus':'秘鲁辛西娅鲸',
  'Albertocetus meffordorum':'梅福德氏艾伯塔鲸',
  'Phiomicetus anubis':'法尤姆死神鲸',
  'Ankylorhiza tiedemani':'梯德曼轭根鲸',
  'Albicetus oxymycterus':'锐鼻白诡鲸',
  'Livyatan melvillei':'梅尔维尔鲸',
  'Llanocetus denticrenatus':'锐齿阔野鲸',
  'Physeter antiquus':'古抹香鲸',
  'Eophyseter':'始抹香鲸',
  'Eophyseter damarcoi':'达马尔科氏始抹香鲸',
  'Hoplocetus':'具装鲸',
  'Hoplocetus crassidens':'厚齿具装鲸',
  'Orcinus orca rectipinnus':'逆戟鲸',
  'Orcinus rectipinnus':'逆戟鲸',
  'Masracetus':'埃及鲸',
  'Masracetus markgrafi':'马克格拉夫氏埃及鲸',
  'Pachycetus':'宽椎鲸',
  'Pachycetinae':'宽椎鲸亚科',
  'Pachycetus sp GMTSNUK 15':'宽椎鲸 · GMTSNUK 15',
  'Antaecetus aithai':'真理安泰鲸',
  'Platyosphys aithai':'真理宽腰鲸',
  'Pachycetus aithai':'真理宽椎鲸',
  'Mesoplodon ginkgodens':'银杏齿中喙鲸',
  'Koristocetus':'具装小抹香鲸',
  'Koristocetus pescei':'佩谢氏具装小抹香鲸',
 };
 for(const [scientific,chinese] of Object.entries(preferred)){
  assert.equal(chineseTaxon(scientific).label,chinese,scientific);
 }
 assert.ok(chineseTaxon('Cynthiacetus_maxwelli').aliases.includes('麦斯韦尔辛西娅鲸'));
 assert.ok(chineseTaxon('Scaldicetus caretti').aliases.includes('贾斯迪氏斯卡尔鲸'));
 assert.ok(chineseTaxon('Hoplocetus').aliases.includes('武装鲸'));
 assert.ok(!chineseTaxon('Orcinus orca').aliases.includes('逆戟鲸'));
 assert.ok(chineseTaxon('Masracetus markgrafi').aliases.includes('马克格拉夫氏米斯尔鲸'));
 assert.ok(chineseTaxon('Pachycetus').aliases.includes('厚鲸'));
 assert.ok(chineseTaxon('Mesoplodon ginkgodens').aliases.includes('银杏齿喙鲸'));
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
 assert.match(chineseTaxon('Acrophyseter sp MUSM 2182').label,/ · MUSM 2182$/u);
 assert.equal(chineseTaxon('cf Cynthiacetus sp CCNHM 167').label,'近似辛西娅鲸 · CCNHM 167');
 assert.match(chineseTaxon('Orycterocetus sp MAUL 29 slash 1').label,/ · MAUL 29\/1$/u);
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
