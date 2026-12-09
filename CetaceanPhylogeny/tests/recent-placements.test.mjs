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

test('Chinese names cover source genera ending in cetus and preserve Maxwell’s specified name',()=>{
 const terms=[...sourceViews.flatMap(tree=>tree.leaves.map(tip=>tip.name)),...recent.taxa.map(species=>species.latinName)];
 for(const term of terms){
  const genus=normalise(term).match(/^(?:(?:cf\.?|aff\.?|\?) )?([a-z]+cetus)\b/u)?.[1];
  if(!genus)continue;
  assert.match(chineseTaxon(genus).label,/^\p{Script=Han}+鲸$/u,genus);
  assert.ok(chineseTaxon(term).label.includes(chineseTaxon(genus).label),term);
 }
 assert.equal(chineseTaxon('Cynthiacetus_maxwelli').label,'麦斯韦尔辛西娅鲸');
 assert.ok(chineseTaxon('Ambulocetus').aliases.includes('游走鲸属'));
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
