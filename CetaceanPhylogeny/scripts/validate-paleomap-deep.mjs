import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {learnedFit} from '../paleomap-ml-fit.mjs';
import {prepareTemporalModel} from '../paleomap-model.mjs';
import {selectTemporalWindow} from '../paleomap-window.mjs';

// Deep Ages are all outside the Cenozoic model fit's chronological window.
const targetAges=[70,120,170,220,270,320,370,420,470,520];
const data=new URL('../data/paleomap/deep/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',data),'utf8'));
const {agesMa:ages,grid:{width,height,latitudeStart,latitudeStep}}=manifest;
const coastalLimit=200;
const loaded=new Map();

async function raster(age){
 if(!loaded.has(age)){
  const {file}=manifest.slices[age];
  const raw=gunzipSync(await readFile(new URL(file,data)));
  if(raw.byteLength!==width*height*2)throw Error('Unexpected deep raster size for '+age);
  const floats=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  loaded.set(age,Int16Array.from({length:raw.byteLength/2},(_,i)=>floats.getInt16(2*i,true)));
 }
 return loaded.get(age);
}

function finish({weightedLinear,weightedLearned,weight,coastalLinear,coastalLearned,coastalWeight,samples}){
 return {
  samples,
  weight,
  linearRMSE:Math.sqrt(weightedLinear/weight),
  learnedRMSE:Math.sqrt(weightedLearned/weight),
  coastalWeight,
  coastalLinearAgreement:coastalLinear/coastalWeight,
  coastalLearnedAgreement:coastalLearned/coastalWeight,
 };
}

const empty=()=>({weightedLinear:0,weightedLearned:0,weight:0,coastalLinear:0,coastalLearned:0,coastalWeight:0,samples:0});
const all=empty();
const validation=[];
for(const age of targetAges){
 const window=selectTemporalWindow(ages.filter(value=>value!==age),age);
 const model=prepareTemporalModel(window,age,{method:'learned'});
 if(model.learnedWeights!==learnedFit.weights)throw Error('Expected the currently shipped fixed Cenozoic model');
 const [truth,...anchors]=await Promise.all([raster(age),...window.map(raster)]);
 const values=empty();
 for(let row=2;row<height-1;row+=4){
  const area=Math.cos((latitudeStart+row*latitudeStep)*Math.PI/180);
  for(let column=2;column<width-1;column+=4){
   const index=row*width+column,observed=truth[index];
   const linear=model.linearSample(anchors,index),learned=model.sample(anchors,index);
   values.weightedLinear+=(linear-observed)**2*area;
   values.weightedLearned+=(learned-observed)**2*area;
   values.weight+=area;
   values.samples++;
   if(Math.abs(observed)<=coastalLimit){
    values.coastalWeight+=area;
    if((linear>=0)===(observed>=0))values.coastalLinear+=area;
    if((learned>=0)===(observed>=0))values.coastalLearned+=area;
   }
  }
 }
 for(const key of Object.keys(all))all[key]+=values[key];
 validation.push({age,sourceAges:window,...finish(values)});
}
const report={
 schema:1,
 test:'Fixed Cenozoic learned-relief model applied to Phanerozoic PALEOMAP held-out snapshots',
 targetAges,
 description:'Ten 60–540 Ma reference slices were individually withheld. The current Cenozoic-trained weights were unchanged. Each slice was predicted using neighboring deep-earth source ages only. Sample spacing is 2° and errors are cosine-latitude weighted. Comparisons use modelled PALEOMAP maps as the reference.',
 coastalBandMetres:coastalLimit,
 sourceDoi:manifest.source.doi,
 weightsSha256:createHash('sha256').update(JSON.stringify([learnedFit.weights,learnedFit.coastalWeights??null])).digest('hex'),
 validation,
 summary:finish(all),
};
await writeFile(new URL('transfer-validation.json',data),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.summary));
