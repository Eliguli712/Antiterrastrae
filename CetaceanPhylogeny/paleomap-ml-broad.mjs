const unit=value=>Math.max(0,Math.min(1,value));
const smooth=value=>{const x=unit(value);return x*x*(3-2*x);};
const within=(value,low,high)=>Math.max(low,Math.min(high,value));

export function broadCoastalHeight(fit,spatial,before,younger,older,after,baseline,estimate,influence,released){
 const distance=Math.abs(younger-older);
 const settings=fit.shallow&&Math.min(Math.abs(younger),Math.abs(older))<=fit.shallow.limit?fit.shallow:fit;
 if(distance<=settings.gateStart)return released;
 const lower=Math.min(younger,older),upper=Math.max(younger,older);
 let score=0;
 for(let i=0;i<spatial.length;i++)score+=spatial[i]*fit.weights[i];
 const wide=within(estimate+influence*(fit.priorAmplitude*Math.tanh(score)-estimate),lower,upper);
 const features=[...spatial,before/250,younger/250,older/250,after/250,estimate/250,influence,
  baseline/250,released/250,wide/250,(Math.abs(released)-Math.abs(wide))/250].map(Math.fround);
 let logit=fit.intercept;
 for(const root of fit.roots){
  let node=root*4;
  for(let level=0;level<5;level++){
   const feature=fit.nodes[node],threshold=fit.nodes[node+1];
   if(feature<0){logit+=threshold;break;}
   node=fit.nodes[node+(features[feature]<=threshold?2:3)]*4;
  }
 }
 const calibrated=within(estimate+influence*(settings.amplitude*Math.tanh(logit+settings.shift)-estimate),lower,upper);
 const height=released+smooth((distance-settings.gateStart)/settings.gateSpan)*(calibrated-released);
 // Smoothly retain most of the released magnitude when the signs agree.
 const retention=fit.retention*smooth(released*height/fit.productScale);
 return height+retention*(released-height);
}

export const broadCoastalGLSL=`
uniform highp sampler2D u_broadNodes;
uniform int u_broadTreeCount;
uniform int u_broadRoots[72];
uniform vec4 u_broadWeights[7];
uniform vec2 u_broadTail;
uniform vec4 u_broadSettings;
uniform vec4 u_broadShallowSettings;
uniform float u_broadShallowLimit;
uniform vec4 u_broadQuality;

float broadCoastalHeight(vec4 spatial[8],vec4 v,float a,float b,float baseline,float estimate,float influence,float released) {
 float distance=abs(a-b);
 vec4 settings=min(abs(a),abs(b))<=u_broadShallowLimit?u_broadShallowSettings:u_broadSettings;
 if(distance<=settings.x)return released;
 float lower=min(a,b),upper=max(a,b);
 float prior=dot(u_broadTail,spatial[7].xy);
 for(int i=0;i<7;i++)prior+=dot(u_broadWeights[i],spatial[i]);
 float wide=clamp(mix(estimate,u_broadQuality.y*tanh(prior),influence),lower,upper);
 int left=u_indices.x<0?u_indices.y:u_indices.x,right=u_indices.w<0?u_indices.z:u_indices.w;
 vec4 features[10];
 for(int i=0;i<7;i++)features[i]=spatial[i];
 features[7]=vec4(spatial[7].xy,v[left]/250.,a/250.);
 features[8]=vec4(b/250.,v[right]/250.,estimate/250.,influence);
 features[9]=vec4(baseline/250.,released/250.,wide/250.,(abs(released)-abs(wide))/250.);
 float logit=u_broadQuality.x;
 for(int i=0;i<72;i++){
  if(i>=u_broadTreeCount)break;
  int node=u_broadRoots[i];
  for(int level=0;level<5;level++){
   vec4 branch=texelFetch(u_broadNodes,ivec2(node,0),0);
   if(branch.x<0.){logit+=branch.y;break;}
   int index=int(branch.x);
   node=int(features[index/4][index%4]<=branch.y?branch.z:branch.w);
  }
 }
 float corrected=clamp(mix(estimate,settings.z*tanh(logit+settings.w),influence),lower,upper);
 float height=mix(released,corrected,smoothstep(0.,1.,(distance-settings.x)/settings.y));
 return mix(height,released,u_broadQuality.z*smoothstep(0.,1.,released*height/u_broadQuality.w));
}
`;
