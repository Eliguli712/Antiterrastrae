import {voicedPeriod} from './yi54.mjs';
import {effects} from './phrasing.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), med=a=>a.slice().sort((a,b)=>a-b)[a.length>>1];
const read=(x,t)=>{const i=Math.floor(t);return x[i]+(x[i+1]-x[i])*(t-i)};
// Pitch-synchronous overlap-add on confident voiced islands only. Source
// time is kept fixed, including the noise, consonants and silence between them.
export function contour(x,mixed,mood,tonal){
 const groups=[],periods=[];let run=[];
 for(let i=420;i<x.length-420;i+=144){
  const p=voicedPeriod(x,i);
  if(!p||run.length&&Math.abs(p-run.at(-1)[1])>p*.20){if(run.length>=7)groups.push(run);run=[]}
  if(p){run.push([i,p]);periods.push(p)}
 }
 if(run.length>=7)groups.push(run);
 if(!groups.length)return x;
 const ref=med(periods), shift=mixed?clamp(234*ref/24000,.89,1.10):1;
 const y=x.slice(),[,,accent,tail]=effects[mood];
 for(const region of groups){
  const a=region[0][0],b=region.at(-1)[0];
  const period=t=>region[clamp(Math.round((t-a)/144),0,region.length-1)][1];
  const ratio=t=>shift*(1+(tonal?.25:1)*tail*clamp((t/x.length-.53)/.35,0,1));
  let start=a;
  for(let j=a+1;j<a+period(a);j++)if(Math.abs(x[j])>Math.abs(x[start]))start=j;
  const epochs=[start];while(epochs.at(-1)<b)epochs.push(epochs.at(-1)+period(epochs.at(-1)));
  const sum=new Float32Array(b-a),weight=new Float32Array(b-a);
  for(let t=start,i=0;t<b+period(b);t+=period(t)/ratio(t)){
   while(i+1<epochs.length&&t>(epochs[i+1]+epochs[i])*.5)i++;
   const r=period(t)*1.15;
   for(let j=Math.max(a,Math.ceil(t-r));j<Math.min(t+r,b);j++){
    const w=.5+.5*Math.cos(Math.PI*(j-t)/r);
    sum[j-a]+=w*read(x,epochs[i]+j-t);weight[j-a]+=w;
   }
  }
  for(let j=a;j<b;j++){
   const wet=clamp(Math.min(j-a,b-j)/(2.4*ref),0,1);
   const gain=1+(accent-1)*Math.sin(Math.PI*Math.min(1,j/x.length*1.24))**2;
   if(weight[j-a]>.09)y[j]=clamp(x[j]+wet*(gain*sum[j-a]/weight[j-a]-x[j]),-.985,.985);
  }
 }
 return y;
}
