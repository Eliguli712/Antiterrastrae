import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {featureCount,learnedHeight,reliefFeatures} from '../paleomap-ml.mjs';

const data=new URL('../data/paleomap/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',data),'utf8'));
const frames=new Map();
const ages=manifest.agesMa;
const {width,height,latitudeStart,latitudeStep}=manifest.previewGrid;
for(const age of ages){
 const info=age===0&&manifest.modernAnchor?manifest.modernAnchor:manifest.slices[age];
 const raw=gunzipSync(await readFile(new URL(info.previewFile,data)));
 const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 if(raw.length!==width*height*2)throw Error('Unexpected fit raster size for '+age);
 frames.set(age,Int16Array.from({length:raw.length/2},(_,index)=>view.getInt16(index*2,true)));
}
function spatialSamples(firstRow){
 const samples=[];
 for(let y=firstRow;y<height-1;y+=2)for(let x=y%4===firstRow?1:3;x<width-1;x+=4){
  const index=y*width+x;
  const area=Math.cos((latitudeStart+y*latitudeStep)*Math.PI/180);
  if(area>0)samples.push([index,area]);
 }
 return samples;
}
const trainingSamples=spatialSamples(1);
const validationSamples=spatialSamples(2);
const coastalBandM=200;
const ridgeStrength=.003;

function cases(dataset,target){
 const younger=dataset.filter(age=>age<target).at(-1),older=dataset.find(age=>age>target);
 if(younger===undefined||older===undefined)return null;
 const left=dataset[dataset.indexOf(younger)-1],right=dataset[dataset.indexOf(older)+1];
 const beforeGap=younger-left||0,afterGap=right-older||0,interval=older-younger,t=(target-younger)/interval;
 const frame=age=>frames.get(age);
 return {source:[frame(left)??frame(younger),frame(younger),frame(older),frame(right)??frame(older)],
  observed:frame(target),interval,beforeGap,afterGap,t};
}

function legacyFeatures(...values){
 const features=reliefFeatures(...values);
 const [change,left,right]=features;
 return [...features.slice(0,9),change*Math.abs(change)/6,left*Math.abs(left)/6,right*Math.abs(right)/6];
}

function fit(excluded,featuresFor=reliefFeatures,columns=featureCount){
 const dataset=ages.filter(age=>age!==excluded);
 const equations=Array.from({length:columns},()=>new Float64Array(columns+1));
 let mass=0;
 for(const target of dataset.slice(1,-1)){
  const {source,observed,interval,beforeGap,afterGap,t}=cases(dataset,target);
  const taper=4*t*(1-t);
  for(const [index,area] of trainingSamples){
   const a=source[1][index],b=source[2][index];
   if(a===b)continue;
   const features=featuresFor(source[0][index],a,b,source[3][index],interval,beforeGap,afterGap);
   const targetResidual=(observed[index]-(1-t)*a-t*b)/500;
   mass+=area;
   for(let i=0;i<columns;i++){
    const weight=area*features[i]*taper;
    equations[i][columns]+=weight*targetResidual;
    for(let j=0;j<=i;j++)equations[i][j]+=weight*features[j]*taper;
   }
  }
 }
 for(let i=0;i<columns;i++){
  equations[i][i]+=ridgeStrength*mass;
  for(let j=0;j<i;j++)equations[j][i]=equations[i][j];
 }
 for(let column=0;column<columns;column++){
  let pivot=column;
  for(let row=column+1;row<columns;row++)if(Math.abs(equations[row][column])>Math.abs(equations[pivot][column]))pivot=row;
  [equations[column],equations[pivot]]=[equations[pivot],equations[column]];
  const diagonal=equations[column][column];
  for(let j=column;j<=columns;j++)equations[column][j]/=diagonal;
  for(let i=0;i<columns;i++)if(i!==column){
   const offset=equations[i][column];
   for(let j=column;j<=columns;j++)equations[i][j]-=offset*equations[column][j];
  }
 }
 return equations.map(row=>Number(row[columns].toPrecision(10)));
}

let linearSquare=0,legacySquare=0,learnedSquare=0,weightSum=0;
let legacyCoastal=0,learnedCoastal=0,coastalWeight=0;
const validation=[];
for(const age of ages.slice(1,-1)){
 const weights=fit(age);
 const legacyWeights=fit(age,legacyFeatures,12);
 const {source,observed,interval,beforeGap,afterGap,t}=cases(ages.filter(value=>value!==age),age);
 let linear=0,legacy=0,learned=0,weight=0;
 for(const [index,area] of validationSamples){
  const [before,a,b,after]=source.map(frame=>frame[index]);
  const truth=observed[index],baseline=(1-t)*a+t*b;
  const features=legacyFeatures(before,a,b,after,interval,beforeGap,afterGap);
  const residual=legacyWeights.reduce((sum,value,index)=>sum+value*features[index],0);
  const legacyHeight=Math.max(Math.min(a,b),Math.min(Math.max(a,b),baseline+2000*t*(1-t)*residual));
  const prediction=learnedHeight(before,a,b,after,t,interval,beforeGap,afterGap,weights);
  linear+=area*(baseline-truth)**2;
  legacy+=area*(legacyHeight-truth)**2;
  learned+=area*(prediction-truth)**2;
  if(Math.abs(truth)<=coastalBandM){
   coastalWeight+=area;
   if((legacyHeight>=-1e-6)===(truth>=0))legacyCoastal+=area;
   if((prediction>=-1e-6)===(truth>=0))learnedCoastal+=area;
  }
  weight+=area;
 }
 linearSquare+=linear;legacySquare+=legacy;learnedSquare+=learned;weightSum+=weight;
 validation.push({age,linearRMSE:Math.sqrt(linear/weight),legacyRMSE:Math.sqrt(legacy/weight),learnedRMSE:Math.sqrt(learned/weight)});
}

const learnedFit={
 method:'Supervised ridge residual with depth, signed and absolute temporal variation, and neighboring elevation features',
 presentAnchor:manifest.modernAnchor?.file??manifest.slices[0].file,
 spatialSampleCount:trainingSamples.length,
 validationSampleCount:validationSamples.length,
 targetDates:validation.length,
 validationDesign:'Ten interior PALEOMAP slices held out from each fold’s training and reconstruction inputs. Training uses odd preview-grid rows, evaluation uses disjoint even rows. Cosine latitude weighting approximates equal-area error. Scores compare source-map reconstructions.',
 weights:fit(),
 validation,
 summary:{
  linearRMSE:Math.sqrt(linearSquare/weightSum),
  legacyRMSE:Math.sqrt(legacySquare/weightSum),
  learnedRMSE:Math.sqrt(learnedSquare/weightSum),
  linearMSE:linearSquare/weightSum,
  legacyMSE:legacySquare/weightSum,
  learnedMSE:learnedSquare/weightSum,
  coastalBandM,
  legacyCoastalAgreement:legacyCoastal/coastalWeight,
  learnedCoastalAgreement:learnedCoastal/coastalWeight,
 },
};
await writeFile(new URL('../paleomap-ml-fit.mjs',import.meta.url),
 '// Generated by scripts/train-paleomap-ml.mjs.\nexport const learnedFit='+JSON.stringify(learnedFit,null,1)+';\n');
console.log(learnedFit.summary,learnedFit.presentAnchor);
