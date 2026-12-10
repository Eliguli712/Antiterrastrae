import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {coastalFeatureCount,coastalFeatures,featureCount,learnedHeight,reliefFeatures} from '../paleomap-ml.mjs';
import {learnedFit as cenozoicFit} from '../paleomap-ml-fit.mjs';

const data=new URL('../data/paleomap/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',data),'utf8'));
const deep=process.argv.includes('--deep');
const deepData=new URL('deep/',data);
const archive=deep?JSON.parse(await readFile(new URL('manifest.json',deepData),'utf8')):null;
const frames=new Map();
const ages=deep?[50,55,...archive.agesMa]:manifest.agesMa;
const heldAges=deep?[60,65,115,165,215,265,315,365,415,465,515,535]:ages.slice(1,-1);
const {width,height,latitudeStart,latitudeStep}=manifest.previewGrid;
for(const age of ages){
 const archiveSlice=archive?.slices[age];
 const info=archiveSlice??(age===0&&manifest.modernAnchor?manifest.modernAnchor:manifest.slices[age]);
 const raw=gunzipSync(await readFile(new URL(info.previewFile,archiveSlice?deepData:data)));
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
const coastalTrainingScaleM=1000;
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
  if(deep&&(!beforeGap||!afterGap))continue;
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
 return solveSymmetric(equations,ridgeStrength*mass).map(value=>Number(value.toPrecision(10)));
}

function solveSymmetric(equations,ridge){
 const columns=equations.length;
 for(let i=0;i<columns;i++){
  equations[i][i]+=ridge;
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
 return equations.map(row=>row[columns]);
}

function fitCoastal(excluded){
 const dataset=ages.filter(age=>age!==excluded);
 const samples=[];
 let mass=0;
 for(const target of dataset.slice(1,-1)){
  const {source,observed,t}=cases(dataset,target);
  for(const [index,area] of trainingSamples){
   const [before,a,b,after]=source.map(frame=>frame[index]);
   if((a<0)===(b<0))continue;
   const height=observed[index];
   const weight=area*Math.exp(-Math.abs(height)/coastalTrainingScaleM);
   mass+=weight;
   samples.push({features:coastalFeatures(before,a,b,after,t),land:Number(height>=0),weight});
  }
 }
 const weights=new Float64Array(coastalFeatureCount);
 const penalty=ridgeStrength*mass;
 for(let iteration=0;iteration<15;iteration++){
  const equations=Array.from({length:coastalFeatureCount},()=>new Float64Array(coastalFeatureCount+1));
  for(const {features,land,weight} of samples){
   const score=weights.reduce((sum,coefficient,i)=>sum+coefficient*features[i],0);
   const probability=1/(1+Math.exp(-Math.max(-28,Math.min(28,score))));
   const variance=weight*probability*(1-probability);
   for(let i=0;i<coastalFeatureCount;i++){
    const value=features[i];
    equations[i][coastalFeatureCount]+=weight*value*(land-probability);
    for(let j=0;j<=i;j++)equations[i][j]+=variance*value*features[j];
   }
  }
  for(let i=0;i<coastalFeatureCount;i++)equations[i][coastalFeatureCount]-=penalty*weights[i];
  const step=solveSymmetric(equations,penalty);
  step.forEach((adjustment,i)=>{weights[i]+=adjustment;});
  if(Math.max(...step.map(Math.abs))<1e-7)break;
 }
 return Array.from(weights,value=>Number(value.toPrecision(10)));
}

let linearSquare=0,legacySquare=0,uncalibratedSquare=0,learnedSquare=0,weightSum=0;
let legacyCoastal=0,uncalibratedCoastal=0,learnedCoastal=0,coastalWeight=0,possibleCoastal=0;
const validation=[];
for(const age of heldAges){
 const {source,observed,interval,beforeGap,afterGap,t}=cases(ages.filter(value=>value!==age),age);
 const weights=deep&&(!beforeGap||!afterGap)?null:fit(age);
 const coastalWeights=deep?null:fitCoastal(age);
 const legacyWeights=deep?null:fit(age,legacyFeatures,12);
 let linear=0,legacy=0,uncalibrated=0,learned=0,weight=0;
 for(const [index,area] of validationSamples){
  const [before,a,b,after]=source.map(frame=>frame[index]);
  const truth=observed[index],baseline=(1-t)*a+t*b;
  const legacyHeight=deep
   ?learnedHeight(before,a,b,after,t,interval,beforeGap,afterGap,cenozoicFit.weights,cenozoicFit.coastalWeights)
   :priorHeight(before,a,b,after,t,interval,beforeGap,afterGap,baseline,legacyWeights);
  const uncalibratedHeight=learnedHeight(before,a,b,after,t,interval,beforeGap,afterGap,weights);
  const prediction=learnedHeight(before,a,b,after,t,interval,beforeGap,afterGap,weights,coastalWeights);
  linear+=area*(baseline-truth)**2;
  legacy+=area*(legacyHeight-truth)**2;
  uncalibrated+=area*(uncalibratedHeight-truth)**2;
  learned+=area*(prediction-truth)**2;
  if(Math.abs(truth)<=coastalBandM){
   coastalWeight+=area;
   if((legacyHeight>=-1e-6)===(truth>=0))legacyCoastal+=area;
   if((uncalibratedHeight>=-1e-6)===(truth>=0))uncalibratedCoastal+=area;
   if((prediction>=-1e-6)===(truth>=0))learnedCoastal+=area;
   if(truth>=0?Math.max(a,b)>=-1e-6:Math.min(a,b)<-1e-6)possibleCoastal+=area;
  }
  weight+=area;
 }
 linearSquare+=linear;legacySquare+=legacy;uncalibratedSquare+=uncalibrated;learnedSquare+=learned;weightSum+=weight;
 validation.push({age,linearRMSE:Math.sqrt(linear/weight),legacyRMSE:Math.sqrt(legacy/weight),learnedRMSE:Math.sqrt(learned/weight)});
}

function priorHeight(before,a,b,after,t,interval,beforeGap,afterGap,baseline,weights){
 const features=legacyFeatures(before,a,b,after,interval,beforeGap,afterGap);
 const residual=weights.reduce((sum,value,index)=>sum+value*features[index],0);
 return Math.max(Math.min(a,b),Math.min(Math.max(a,b),baseline+2000*t*(1-t)*residual));
}

const learnedFit={
 method:deep?'Deep-time supervised ridge relief residual with linear edge fallback':'Supervised ridge relief residual with a logistic nearshore correction on profiles that straddle sea level',
 ...(deep?{requiresBothShoulders:true,firstDeepSourceMa:archive.agesMa[0],lastDeepSourceMa:archive.agesMa.at(-1)}
  :{presentAnchor:manifest.modernAnchor?.file??manifest.slices[0].file}),
 spatialSampleCount:trainingSamples.length,
 validationSampleCount:validationSamples.length,
 targetDates:validation.length,
 validationDesign:'Each listed PALEOMAP slice is independently held out from training and reconstruction inputs. Training uses odd preview-grid rows, evaluation uses disjoint even rows. Cosine latitude weighting approximates equal-area error. Scores compare source-map reconstructions.',
 baseline:deep?'Cenozoic relief and nearshore coefficients transferred to the deep-time archive.':'Previous 12-feature relief model trained with the same fold.',
 coastalValidation:'Agreement compares the sign of elevations in withheld PALEOMAP cells within ±200 m of modeled sea level. The bracket limit assumes an oracle picks the correct sign whenever the two bracketing elevations allow it.',
 weights:fit(),
 ...(deep?{}:{coastalWeights:fitCoastal()}),
 validation,
 summary:{
  linearRMSE:Math.sqrt(linearSquare/weightSum),
  legacyRMSE:Math.sqrt(legacySquare/weightSum),
  learnedRMSE:Math.sqrt(learnedSquare/weightSum),
  linearMSE:linearSquare/weightSum,
  legacyMSE:legacySquare/weightSum,
  uncalibratedMSE:uncalibratedSquare/weightSum,
  learnedMSE:learnedSquare/weightSum,
  coastalBandM,
  legacyCoastalAgreement:legacyCoastal/coastalWeight,
  uncalibratedCoastalAgreement:uncalibratedCoastal/coastalWeight,
  learnedCoastalAgreement:learnedCoastal/coastalWeight,
  bracketCoastalLimit:possibleCoastal/coastalWeight,
 },
};
const output=deep?'paleomap-ml-deep-fit.mjs':'paleomap-ml-fit.mjs';
const exportName=deep?'deepLearnedFit':'learnedFit';
await writeFile(new URL('../'+output,import.meta.url),
 '// Generated by scripts/train-paleomap-ml.mjs'+(deep?' --deep':'')+'.\nexport const '+exportName+'='+JSON.stringify(learnedFit,null,1)+';\n');
console.log(learnedFit.summary,output);
