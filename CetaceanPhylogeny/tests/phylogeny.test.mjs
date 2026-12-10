import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {prepareTree,inducedView,layoutTree,normalise,nearestTaxa,phyloDistance,viewToNewick,descendants} from '../tree-engine.mjs';
import {TEXT} from '../locale.mjs';
import {prepareAtlasTree} from '../tree-supplements.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
const manifest=read('data/manifest.json'),catalogue=read('data/catalogue.json');
const loaded=new Map(manifest.datasets.map(meta=>[meta.id,prepareTree(read('data/'+meta.file).root,meta)]));

test('all published datasets retain their declared terminal counts and original Newick hashes',()=>{
 for(const meta of manifest.datasets){const tree=loaded.get(meta.id);assert.equal(tree.leaves.length,meta.tipCount);assert.equal(tree.root.count,meta.tipCount);assert.equal(tree.byId.size,tree.nodes.length);assert.equal(tree.byName.size,meta.tipCount);assert.equal(createHash('sha256').update(readFileSync(join(root,meta.newick))).digest('hex'),meta.sha256);assert.ok(tree.leaves.every(n=>n.name!=='allzero'));}
});
test('the annotated dated view adds the molecular split and labels unresolved fossil age separately',()=>{
 const meta=manifest.datasets.find(dataset=>dataset.id==='cetacea-time');
 const raw=read('data/'+meta.file).root;
 const tree=prepareAtlasTree(raw,meta);
 const eueu=tree.byName.get('mesoplodon eueu'),mirus=tree.byName.get('mesoplodon mirus');
 const fossil=tree.byName.get('mesoplodon blasiusi');
 assert.equal(tree.leaves.length,meta.tipCount+2);
 assert.equal(eueu.parent,mirus.parent);
 assert.equal(eueu.parent.age,2);
 assert.deepEqual(fossil.occurrenceMa,[11.63,13.82]);
 assert.equal(fossil.provisionalPlacement,true);
 assert.equal(fossil.parent.id,'cetacea-time:156');
 assert.equal(prepareTree(raw,meta).leaves.length,meta.tipCount);
});
test('rectangular and radial views preserve identical topology membership',()=>{
 for(const tree of loaded.values())for(const group of ['all','basilosaurids','physeteroids','mysticetes','ziphiids']){
  const view=inducedView(tree,group),ids=view.leaves.map(n=>n.data.id);if(!view.root)continue;
  layoutTree(view,'rectangular',tree.meta.dated);assert.ok(view.nodes.every(n=>Number.isFinite(n.px)&&Number.isFinite(n.py)));assert.deepEqual(view.leaves.map(n=>n.data.id),ids);
  layoutTree(view,'radial',tree.meta.dated);assert.ok(view.nodes.every(n=>Number.isFinite(n.px)&&Number.isFinite(n.py)));assert.deepEqual(view.leaves.map(n=>n.data.id),ids);
 }
});
test('the basilosaurid filter includes only basilosaurids in each source tree',()=>{
 for(const tree of loaded.values()){
  const filtered=inducedView(tree,'basilosaurids').leaves.map(leaf=>leaf.data.id);
  assert.deepEqual(filtered,tree.leaves.filter(leaf=>leaf.group==='basilosaurids').map(leaf=>leaf.id));
 }
 const tree=loaded.get('cetacea-time');
 assert.equal(tree.byName.get('balaenoptera musculus').group,'mysticetes');
 assert.equal(tree.byName.get('physeter macrocephalus').group,'physeteroids');
 assert.equal(tree.byName.get('georgiacetus vogtlensis').group,'archaeocetes');
});
test('time trees keep source root-to-tip distances and living Physeter at the present',()=>{
 for(const tree of loaded.values())if(tree.meta.dated){assert.ok(Math.abs(tree.byName.get(normalise('Physeter macrocephalus')).age)<1e-6);for(const node of tree.nodes){assert.ok(node.age>=0);if(node.parent)assert.ok(node.parent.age+1e-6>=node.age);}}
});
test('nearby taxa use source-tree distances and identify the Cynthiacetus sister species',()=>{
 const tree=loaded.get('cetacea-time'),n=tree.byName.get(normalise('Cynthiacetus peruvianus'));const nearby=nearestTaxa(tree,n,3);assert.equal(nearby[0].name,'Cynthiacetus_maxwelli');assert.ok(nearby.every(v=>v.id!==n.id));assert.ok(phyloDistance(n,nearby[0],true)<=phyloDistance(n,nearby[1],true));
});
test('source-specific 2026 polytomies remain unresolved',()=>{
 const tree=loaded.get('physeteroidea-2026');assert.equal(tree.meta.MPTCount,154092);assert.equal(tree.meta.characterCount,59);assert.ok(tree.nodes.filter(n=>n.children?.length>2).length>=5);for(const name of ['Livyatan melvillei','Acrophyseter deinodon','Brygmophyseter shigensis','Zygophyseter varolai','Miophyseter gunmaensis'])assert.ok(tree.byName.has(normalise(name)));
});
test('focused Newick exports preserve all selected tips and source branch lengths',()=>{
 const tree=loaded.get('cetacea-time'),node=tree.byName.get(normalise('Cynthiacetus peruvianus')).parent;const v=inducedView(tree,'all',node.id);layoutTree(v,'rectangular',true);const nwk=viewToNewick(v,true);for(const leaf of descendants(node))assert.ok(nwk.includes(leaf.name));assert.equal(v.leaves.length,descendants(node).length);assert.ok(nwk.endsWith(';\n'));assert.ok(!nwk.includes('NaN'));
});
test('all three languages and every curated record have complete translated text',()=>{
 assert.deepEqual(Object.keys(TEXT.de).sort(),Object.keys(TEXT.en).sort());assert.deepEqual(Object.keys(TEXT.el).sort(),Object.keys(TEXT.en).sort());for(const record of catalogue.taxa){for(const lang of ['en','de','el'])assert.ok(record.description[lang]?.length>20);assert.ok(record.sourceURL.startsWith('https://'));if(record.ageRangeMa)assert.ok(record.ageRangeMa[0]>=0&&record.ageRangeMa[1]>=record.ageRangeMa[0]);for(const id of record.treeDatasets)assert.ok(loaded.get(id).byName.has(normalise(record.latinName)));}
});
test('source supplement bytes and entry assets remain locally available',()=>{
 assert.equal(createHash('sha256').update(readFileSync(join(root,manifest.sourcePDF.file))).digest('hex'),manifest.sourcePDF.sha256);for(const file of ['index.html','atlas.html','app.mjs','renderer.mjs','tree-engine.mjs','locale.mjs','style.css','favicon.svg'])assert.ok(existsSync(join(root,file)));assert.equal(readFileSync(join(root,'index.html'),'utf8'),readFileSync(join(root,'atlas.html'),'utf8'));
});
