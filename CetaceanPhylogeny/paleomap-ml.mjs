// A linear learned residual over nonlinear, bounded local relief features.
// The parabolic envelope vanishes at source snapshots.
export const featureCount=12;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const norm=value=>clamp(value,-6,6);
const featureSize=500;

export function reliefFeatures(before,younger,older,after,interval,beforeGap,afterGap){
 const mean=(younger+older)*.5;
 const change=norm((older-younger)/featureSize);
 const left=beforeGap?norm(((younger-before)*interval/beforeGap-(older-younger))/featureSize):0;
 const right=afterGap?norm(((after-older)*interval/afterGap-(older-younger))/featureSize):0;
 const shallow=1/(1+Math.abs(mean)/800);
 const wet=clamp(-mean/1600,-1,1);
 return [change,left,right,shallow*change,shallow*left,shallow*right,
  wet*change,wet*left,wet*right,change*Math.abs(change)/6,left*Math.abs(left)/6,right*Math.abs(right)/6];
}

export function learnedHeight(before,younger,older,after,t,interval,beforeGap,afterGap,weights){
 const baseline=(1-t)*younger+t*older;
 if(!weights||t===0||t===1||younger===older)return baseline;
 const features=reliefFeatures(before,younger,older,after,interval,beforeGap,afterGap);
 let residual=0;
 for(let i=0;i<featureCount;i++)residual+=weights[i]*features[i];
 return clamp(baseline+4*t*(1-t)*residual*featureSize,Math.min(younger,older),Math.max(younger,older));
}

export const learnedReliefGLSL=`
uniform int u_learned;
uniform vec4 u_learnedA,u_learnedB,u_learnedC;
float learnedHeight(vec4 v,float a,float b,float baseline) {
 if(a==b)return baseline;
 float mean=(a+b)*.5;
 float difference=b-a;
 float change=clamp(difference/500.,-6.,6.);
 float left=u_indices.x<0?0.:clamp(((a-v[clamp(u_indices.x,0,3)])*u_h/u_gap.x-difference)/500.,-6.,6.);
 float right=u_indices.w<0?0.:clamp(((v[clamp(u_indices.w,0,3)]-b)*u_h/u_gap.y-difference)/500.,-6.,6.);
 float shallow=1./(1.+abs(mean)/800.);
 float wet=clamp(-mean/1600.,-1.,1.);
 float adjustment=dot(u_learnedA,vec4(change,left,right,shallow*change))
  +dot(u_learnedB,vec4(shallow*left,shallow*right,wet*change,wet*left))
  +dot(u_learnedC,vec4(wet*right,change*abs(change)/6.,left*abs(left)/6.,right*abs(right)/6.));
 return clamp(baseline+2000.*u_t*(1.-u_t)*adjustment,min(a,b),max(a,b));
}`;
