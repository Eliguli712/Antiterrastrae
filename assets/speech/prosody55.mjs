import {voicedPeriod,shapeYi53} from './yi54.mjs';
const fs=24000,hop=96;
const clip=(t,a=0,b=1)=>Math.min(b,Math.max(a,t));
const ramp=t=>{t=clip(t);return t*t*(3-2*t)};
const med=a=>a.slice().sort((a,b)=>a-b)[a.length>>1];
function runs(x,start,stop){
 const regions=[];let p=[],a=0;
 function save(){
  if(p.length>=14){
   const q=p.map((u,i)=>med(p.slice(Math.max(i-2,0),i+3)));
   if(q.every((u,i)=>!i||Math.abs(Math.log(u/q[i-1]))<.19))regions.push({a,b:a+(q.length-1)*hop,q});
  }
  p=[];
 }
 for(let c=Math.max(432,start);c<Math.min(x.length-432,stop);c+=hop){
  const d=voicedPeriod(x,c);
  if(!d)continue;
  let n=Math.round((c-a)/hop)-p.length;
  if(p.length&&(n>2||Math.abs(Math.log(d/p.at(-1)))>.24))save();
  if(!p.length)a=c;
  else for(;n>0;n--)p.push(p.at(-1)+(d-p.at(-1))/(n+1));
  p.push(d)
 }
 save();return regions;
}
// Duration-preserving pitch-synchronous reshaping of one reliable vowel pair. All other samples
// are copied as-is. Leave turbulent onsets and the release of fricatives alone.
function retime(x,{a,b,q},curve){
 const span=b-a,n=span,at=t=>q[clip(Math.round((t-a)/hop),0,q.length-1)];
 const pitch=t=>fs/at(t);
 let seed=a;
 for(let j=a;j<a+at(a);j++)if(Math.abs(x[j])>Math.abs(x[seed]))seed=j;
 const marks=[seed];
 while(marks.at(-1)<b)marks.push(marks.at(-1)+at(marks.at(-1)));
 const y=x.slice(),sum=new Float32Array(n),weight=new Float32Array(n);
 for(let t=seed,i=0;t<b+at(b);){
  while(i+1<marks.length&&t>.5*(marks[i]+marks[i+1]))i++;
  const src=marks[i],u=clip((src-a)/span),r=at(src)*1.18;
  const [hz,gain]=curve(u,pitch(src));
  for(let j=Math.max(a,Math.ceil(t-r));j<Math.min(b,t+r);j++){
   const d=j-t,s=src+d,k=Math.floor(s),w=.5+.5*Math.cos(Math.PI*d/r);
   sum[j-a]+=w*gain*(x[k]+(s-k)*(x[k+1]-x[k]));weight[j-a]+=w;
  }
  t+=fs/clip(hz,pitch(src)*.70,pitch(src)*1.24);
 }
 for(let j=0;j<n;j++){
  const dry=x[a+j];
  const mix=ramp(j/360)*ramp((n-j)/360);
  y[a+j]=weight[j]>.05?clip(dry+mix*(sum[j]/weight[j]-dry),-.985,.985):dry;
 }
 return y;
}
export function greek55(t){
 return {phonetic:'kˈozme'+(t.trim().endsWith('!')?'!':'.'),speed:.90};
}
function firstStress(x){
 const P=[.9,.6,.85];
 // Find the voiced fricative between the two nuclei, using local short-time
 // high-frequency energy and voiced context rather than a fixed time offset.
 let peak=0,z=0;
 for(let c=Math.floor(.32*x.length);c<.60*x.length;c+=hop){
  let e=.0001,h=0;
  for(let k=c-180;k<c+180;k++){e+=x[k]*x[k];h+=(x[k]-x[k-1])**2}
  if(e>.01&&h/e>peak){peak=h/e;z=c}
 }
 if(peak<.18||!voicedPeriod(x,z-2800)||!voicedPeriod(x,z+3100))return x;
 const y=x.slice();
 for(let i=0;i<y.length;i++){
  const u=(i-z)/fs;
  const level=P[0]*ramp((u+.34)/.09)*ramp((-.018-u)/.07)-P[1]*ramp((u-.03)/.06)*ramp((.48-u)/.10)-P[2]*ramp((u-.038)/.04)*ramp((.19-u)/.04);
  y[i]=clip(x[i]*10**(level/20),-.985,.985);
 }
 return y;
}
export function accent55(x,text,lang,phon){
 if(lang==='el'&&/^κόσμε[.!,;?]?$/iu.test(text.trim()))return firstStress(x);
 if(lang!=='zh'||typeof phon!=='string')return x;
 if(/^sou1 yi2 xia4(?: |$)/.test(phon)){
  const y=shapeYi53(x,text);
  const run=runs(y,960,Math.min(y.length,.71*fs)).find(r=>r.q.length>=43&&r.q.length<=112);
  if(!run||run.a>.30*fs||run.b>.59*fs)return y;
  const ref=fs/med(run.q.slice(5,Math.round(run.q.length*.37)));
  let noise=0;
  for(let i=run.b+210;i<run.b+1030&&i<y.length;i++)if(y[i-1]*y[i]<0)noise++;
  if(noise<94)return y;
  // Increase the audibility of the short rising vowel without stretching
  // the syllable into the following /ɕ/. Preserve already strong rises.
  const k=run.q.length;
  const early=med(run.q.slice(Math.floor(.55*k),Math.floor(.67*k)));
  const late=med(run.q.slice(Math.floor(.84*k),Math.floor(.96*k)));
  if(early/late<1.08||ref<165||ref>345)return y;
  const z=y.slice();
  for(let i=run.a;i<run.b;i++){
   const u=(i-run.a)/(run.b-run.a);
   z[i]=clip(y[i]*(1+.095*ramp((u-.46)/.18)*ramp((1-u)/.115)),-.985,.985);
  }
  return z;
 }
 // A high nasal-final syllable merges easily with the following low
 // palatal glide. Preserve a clear low target and release before a pause.
 if(/(?:^| )[a-z]+ng1 yan3$/.test(phon)){
  const r=runs(x,Math.max(432,x.length-15000),x.length).at(-1);
  if(!r||r.q.length<60||r.q.length>130||x.length-r.b>6000)return x;
  const {q}=r,k=q.length,ref=fs/med(q.slice(5,Math.round(k*.34)));
  const tail=fs/med(q.slice(-7));
  if(tail/ref>.935||tail/ref<.796)return x;
  const lo=.77,hi=.835,dip=.89;
  return retime(x,r,(u,hz)=>{
   const mask=ramp((u-.36)/.22);
   const goal=ref*(.99-(.99-lo)*ramp((u-.40)/(dip-.40))+(hi-lo)*ramp((u-dip)/(1-dip)));
   return [hz+(goal-hz)*mask,1+.08*mask];
  });
 }
 return x;
}
