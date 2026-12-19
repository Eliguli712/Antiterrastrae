// Local pulse-synchronous sandhi for the connected /ou-i/ before /ɕ/.
// Input is the unpadded 24 kHz mono output of the Mandarin vocoder.
const fs=24000, hop=96, radius=168;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];

// Use the first strong normalized correlation peak, with fractional lag.
// No pitch is assigned to the initial and final fricatives.
export function voicedPeriod(x,c){
  let energy=0;
  for(let n=c-radius;n<c+radius;n++)energy+=x[n]*x[n];
  if(energy<2*radius*.009**2)return 0;
  const a=new Float64Array(150);
  let best=-1;
  for(let k=62;k<=149;k++){
    let dot=0,p=0,q=0;
    for(let j=c-radius-(k>>1),end=j+2*radius;j<end;j++){
      const u=x[j],v=x[j+k];dot+=u*v;p+=u*u;q+=v*v;
    }
    a[k]=dot/Math.sqrt(p*q+1e-20);best=Math.max(best,a[k]);
  }
  if(best<.62)return 0;
  for(let k=63;k<149;k++)if(a[k]>=best-.055&&a[k]>a[k-1]&&a[k]>=a[k+1])
    return k+.5*(a[k-1]-a[k+1])/(a[k-1]-2*a[k]+a[k+1]);
  return 0;
}
function locate(x){
  const limit=Math.min(x.length-radius-150,Math.round(.77*fs));
  let frames=[],miss=0,start=0;
  for(let c=hop*10;c<limit;c+=hop){
    const period=voicedPeriod(x,c);
    if(!period){
      if(++miss>=3){
        if(frames.length>=40)break;
        frames=[];
      }
    }else{
      if(miss>0&&frames.length){
        const last=frames.at(-1);
        for(let j=1;j<=miss;j++)frames.push(last+(period-last)*j/(miss+1));
      }
      if(!frames.length)start=c;
      frames.push(period);miss=0;
    }
  }
  if(frames.length<42||frames.length>120||miss<3)return;
  const end=start+(frames.length-1)*hop;
  // The following x-initial should be noisy. Reject an uncertain boundary.
  let crossings=0;
  for(let i=end+192;i<end+960&&i<x.length;i++)if(x[i]*x[i-1]<0)crossings++;
  if(crossings<92||start>.32*fs)return;
  const periods=frames.map((p,i)=>median(frames.slice(Math.max(0,i-2),i+3)));
  return {start,end,periods};
}
function sample(x,t){
  const j=Math.floor(t);
  return x[j]+(x[j+1]-x[j])*(t-j);
}
export function shapeYi53(x,txt){
  if(!/^\s*嗖\s*一\s*下/u.test(txt)||x.length<fs*.35)return x;
  const region=locate(x);
  if(!region)return x;
  const {start,end,periods}=region,span=end-start;
  const from=(lo,hi)=>median(periods.slice(Math.floor(lo*periods.length),Math.floor(hi*periods.length)));
  const ref=from(.13,.39),early=from(.54,.68),late=from(.84,.97);
  if(early/late>=1.105||periods.some(p=>p/ref<.72||p/ref>1.51))return x;
  const period=t=>sample(periods,clamp((t-start)/hop,0,periods.length-1.0001));
  // Track pitch marks bidirectionally from a strong local pulse.
  let seed=Math.round(start+.58*span),peak=seed;
  for(let i=seed+1;i<seed+Math.round(period(seed));i++)if(Math.abs(x[i])>Math.abs(x[peak]))peak=i;
  const source=[peak];
  while(source[0]>start+.28*span){
    const t=source[0];source.unshift(t-period(t-period(t)*.5));
  }
  while(source.at(-1)<end){
    const t=source.at(-1);source.push(t+period(t+period(t)*.5));
  }
  // Integrate the requested pitch along the original epoch grid. Close the
  // phase difference to an integer number of periods before the fricative.
  const phase=[0],env=[0];
  for(let i=1;i<source.length;i++){
    const c=(source[i]+source[i-1])/2,u=(c-start)/span;
    const w=smooth((u-.36)/.20)*smooth((1-u)/.052);
    const hz=fs/ref*(.766+.331*smooth((u-.54)/.39));
    const ratio=clamp(hz*period(c)/fs,.75,1.24);
    phase.push(phase[i-1]+1+w*(ratio-1));
    env.push(env[i-1]+w);
  }
  const error=Math.round(phase.at(-1))-phase.at(-1);
  for(let i=1;i<phase.length;i++)phase[i]+=error*env[i]/env.at(-1);
  const first=Math.floor(source[0]),last=Math.ceil(source.at(-1));
  const y=x.slice(),sum=new Float64Array(last-first),weight=new Float64Array(last-first);
  // Interpolate the two neighboring source epochs at every output mark.
  // The normalized Hann overlap retains the original duration and gain.
  for(let q=0,i=1;q<=Math.round(phase.at(-1));q++){
    while(i<phase.length-1&&phase[i]<q)i++;
    const blend=clamp((q-phase[i-1])/(phase[i]-phase[i-1]),0,1);
    const center=source[i-1]+blend*(source[i]-source[i-1]);
    const half=period(center)*1.12;
    for(let j=Math.max(first,Math.ceil(center-half));j<Math.min(last,center+half);j++){
      const d=j-center,w=.5+.5*Math.cos(Math.PI*d/half);
      const a=sample(x,source[i-1]+d),b=sample(x,source[i]+d);
      sum[j-first]+=w*(a+(b-a)*blend);
      weight[j-first]+=w;
    }
  }
  for(let j=first;j<last;j++){
    const wet=smooth((j-first)/(ref*3))*smooth((last-j)/(ref*1.7));
    y[j]=x[j]+wet*(sum[j-first]/Math.max(weight[j-first],1e-8)-x[j]);
  }
  return y;
}
