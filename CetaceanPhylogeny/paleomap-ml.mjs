// A learned residual from adjacent source profiles, bounded by the two bracketing elevations.
// The parabolic envelope vanishes at each source snapshot.
import {spatialCoastalGLSL} from './paleomap-ml-coast.mjs';
import {broadCoastalGLSL,broadCoastalHeight} from './paleomap-ml-broad.mjs';

export const featureCount=28;
export const coastalFeatureCount=6;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const norm=value=>clamp(value,-6,6);
const featureSize=500;
const coastalScale=200;

export function reliefFeatures(before,younger,older,after,interval,beforeGap,afterGap){
 const mean=(younger+older)*.5;
 const difference=older-younger;
 const previous=beforeGap?before-younger:0;
 const following=afterGap?after-older:0;
 const change=norm(difference/featureSize);
 const left=beforeGap?norm((-previous*interval/beforeGap-difference)/featureSize):0;
 const right=afterGap?norm((following*interval/afterGap-difference)/featureSize):0;
 const shallow=1/(1+Math.abs(mean)/800);
 const wet=clamp(-mean/1600,-1,1);
 const rise=Math.abs(change),beforeBend=Math.abs(left),afterBend=Math.abs(right);
 const shoulder=Math.max(beforeBend,afterBend);
 const variation=Math.max(rise,shoulder);
 return [
  change,left,right,shallow*change,
  shallow*left,shallow*right,wet*change,wet*left,
  wet*right,rise,beforeBend,afterBend,
  wet*rise,wet*beforeBend,wet*afterBend,shallow*variation,
  wet*variation,wet*shoulder,variation*wet*wet,shallow*rise,
  shallow*shoulder,Math.abs(left+right),Math.abs(left-right),beforeBend*afterBend/6,
  norm(previous/featureSize),norm(following/featureSize),
  norm((previous+following)/featureSize),clamp(mean/3000,-1,1)*variation,
 ];
}

export function coastalFeatures(before,younger,older,after,t){
 const baseline=(1-t)*younger+t*older;
 return [
  1,clamp(baseline/coastalScale,-4,4),baseline/(Math.abs(younger)+Math.abs(older)+1),
  clamp((before+after-younger-older)/(2*coastalScale),-4,4),
  clamp(((1-t)*before+t*after)/coastalScale,-4,4),Math.sign(older-younger),
 ];
}

export function learnedHeight(before,younger,older,after,t,interval,beforeGap,afterGap,weights,coastalWeights,spatialFeatures,coastalSpatialAmplitude=140,broadCoastalFit){
 const baseline=(1-t)*younger+t*older;
 if(!weights||t===0||t===1||younger===older)return baseline;
 const features=reliefFeatures(before,younger,older,after,interval,beforeGap,afterGap);
 let residual=0;
 for(let i=0;i<featureCount;i++)residual+=weights[i]*features[i];
 const taper=4*t*(1-t);
 const lower=Math.min(younger,older),upper=Math.max(younger,older);
 const estimate=clamp(baseline+taper*residual*featureSize,lower,upper);
 // The correction acts only where the source pair straddles sea level.
 if(!coastalWeights||lower>=0||upper<0)return estimate;
 const coast=spatialFeatures??coastalFeatures(beforeGap?before:younger,younger,older,afterGap?after:older,t);
 let score=0;
 for(let i=0;i<coastalWeights.length;i++)score+=coastalWeights[i]*coast[i];
 const influence=taper*featureSize/(featureSize+Math.abs(estimate));
 const amplitude=spatialFeatures?coastalSpatialAmplitude:featureSize;
 const released=clamp(estimate+influence*(amplitude*Math.tanh(score)-estimate),lower,upper);
 return spatialFeatures&&broadCoastalFit?broadCoastalHeight(broadCoastalFit,spatialFeatures,before,younger,older,after,
  baseline,estimate,influence,released):released;
}

export const learnedReliefGLSL=`
uniform int u_learned;
uniform vec4 u_learnedWeights[${featureCount/4}];
uniform int u_coastal;
uniform vec4 u_coastalA;
uniform vec2 u_coastalB;
uniform float u_coastalSpatialAmplitude;
${spatialCoastalGLSL}
${broadCoastalGLSL}
float learnedHeight(ivec2 p,vec4 v,float a,float b,float baseline) {
 if(a==b)return baseline;
 float mean=(a+b)*.5;
 float difference=b-a;
 float previous=u_indices.x<0?0.:v[clamp(u_indices.x,0,3)]-a;
 float following=u_indices.w<0?0.:v[clamp(u_indices.w,0,3)]-b;
 float change=clamp(difference/500.,-6.,6.);
 float left=u_indices.x<0?0.:clamp((-previous*u_h/u_gap.x-difference)/500.,-6.,6.);
 float right=u_indices.w<0?0.:clamp((following*u_h/u_gap.y-difference)/500.,-6.,6.);
 float shallow=1./(1.+abs(mean)/800.);
 float wet=clamp(-mean/1600.,-1.,1.);
 float rise=abs(change),beforeBend=abs(left),afterBend=abs(right);
 float shoulder=max(beforeBend,afterBend);
 float variation=max(rise,shoulder);
 float adjustment=dot(u_learnedWeights[0],vec4(change,left,right,shallow*change))
  +dot(u_learnedWeights[1],vec4(shallow*left,shallow*right,wet*change,wet*left))
  +dot(u_learnedWeights[2],vec4(wet*right,rise,beforeBend,afterBend))
  +dot(u_learnedWeights[3],vec4(wet*rise,wet*beforeBend,wet*afterBend,shallow*variation))
  +dot(u_learnedWeights[4],vec4(wet*variation,wet*shoulder,variation*wet*wet,shallow*rise))
  +dot(u_learnedWeights[5],vec4(shallow*shoulder,abs(left+right),abs(left-right),beforeBend*afterBend/6.))
  +dot(u_learnedWeights[6],vec4(clamp(previous/500.,-6.,6.),clamp(following/500.,-6.,6.),
   clamp((previous+following)/500.,-6.,6.),clamp(mean/3000.,-1.,1.)*variation));
 float taper=4.*u_t*(1.-u_t);
 float lower=min(a,b),upper=max(a,b);
 float estimate=clamp(baseline+500.*taper*adjustment,lower,upper);
 if(u_coastal==0||lower>=0.||upper<0.)return estimate;
 vec4 features[8];
 float score;
 if(u_coastal==2){
  coastSpatialFeatures(p,v,a,b,baseline,previous,following,features);
  score=coastSpatialScore(features,a,b);
 }else{
  score=dot(u_coastalA,vec4(1.,clamp(baseline/200.,-4.,4.),baseline/(abs(a)+abs(b)+1.),clamp((previous+following)/400.,-4.,4.)))
   +dot(u_coastalB,vec2(clamp(mix(a+previous,b+following,u_t)/200.,-4.,4.),sign(difference)));
 }
 float influence=taper*500./(500.+abs(estimate));
 float released=clamp(mix(estimate,(u_coastal==2?u_coastalSpatialAmplitude:500.)*tanh(score),influence),lower,upper);
 return u_broadTreeCount>0&&u_coastal==2?broadCoastalHeight(features,v,a,b,baseline,estimate,influence,released):released;
}`;
