import {voicedPeriod} from './yi54.mjs';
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

// Productive adverbial 地 after manner adjectives. Avoid location and
// compound-noun uses, e.g. 基地, 当地, 地区 or 地面.
const manner=/(?:认真|認真|仔细|仔細|坚决|堅決|坚毅|坚定|堅定|坚强|堅強|坚韧|轻易|用力|猛烈|飞快|迅速|熟练|小心|缓慢|轻轻|轻声|细心|热情|紧张|谨慎|安静|轻快|高兴|深情|果断|温柔|耐心|从容|兴奋|极力|悄悄|努力|清晰|缓缓|静静|大胆|竭力|坚信不疑|毫不犹豫)$/u;
const noun=/^(?:区|區|点|點|面|带|帶|图|圖|板|球|址|理|震|方|段|铁|鐵|位|下|表|形|质|產|产|名|处|势|价|皮|砖|盘|貌)/u;
// Single-syllable T3 verbs that form a close prosodic foot with a pronoun.
const transitive=/^[找打等喊哄请請管惹想给給抢养选選躲挤指顶替捧赶讲寫写]/u;
export function refine55(text,phones){
 const c=Array.from(text);
 if(c.length!==phones.length)return phones;
 let result=phones;
 const set=(i,v)=>{if(result===phones)result=phones.slice();result[i]=v};
 for(let i=0;i<c.length;i++){
  if(c[i]==='地'&&phones[i]==='di4'&&i>1&&i+1<c.length&&manner.test(c.slice(Math.max(0,i-4),i).join(''))&&!noun.test(c[i+1]))set(i,'de5');
  // Neutral second syllable of a familiar diminutive, not the first syllable of a name.
  if(c[i]==='妞'&&c[i-1]===c[i]&&c[i+1]!==c[i]&&phones[i]==='niu1')set(i,'niu5');
 }
 // S | VO grouping in an initial three-low-tone sequence. No change
 // when the middle syllable is lexical T2 rather than a T3 transitive.
 if(c.length>=3&&/^[我你]$/.test(c[0])&&/^[我你]$/.test(c[2])&&c[0]!==c[2]&&transitive.test(c[1])&&
    phones[0].endsWith('2')&&phones[1].endsWith('2')&&phones[2].endsWith('3'))set(0,phones[0].slice(0,-1)+'3');
 return result;
}

export function repair55(x,t,lang,phon,mixed=false){
 if(lang!=='zh'||typeof phon!=='string')return x;
 const tokens=phon.split(/\s+/),at=tokens.findIndex((p,j)=>/^h[ae]o?3$/.test(p)&&tokens[j-1]?.endsWith('1')&&/^(de|le|ma|ne|ba)5$/.test(tokens[j+1]));
 // Do not globally retune a third tone. Require an actual high preceding
 // vowel, a short falling low vowel, and an even shorter neutral particle.
 if(at>0){
  const expected=(at+.5)/tokens.length*x.length;
  const rs=runs(x,432,x.length);
  for(let i=1;i<rs.length-1;i++){
   const prev=rs[i-1],r=rs[i],next=rs[i+1],k=r.q.length;
   if(Math.abs((r.a+r.b)/2-expected)>.125*fs||k<21||k>42||next.q.length>=k||
      r.a-prev.b<.038*fs||r.a-prev.b>.14*fs||next.a-r.b>.083*fs)continue;
   const fall=med(r.q.slice(-5))/med(r.q.slice(0,5));
   if(fall<1.045||fall>1.26||med(prev.q)/med(r.q)>.86||med(next.q)<med(r.q)*.94)continue;
   return retime(x,r,(u,hz)=>[hz*(1-.03*ramp(u/.33)*ramp((1-u)/.28)+.055*ramp((u-.45)/.49)),1]);
  }
 }
 // Very close /ei/ → front rounded glide: keep the diphthong audible by
 // restoring a shallow articulatory intensity minimum. No silence is inserted.
 if(/^(?:b|p|m|l|w|n)ei3 y(?:u|ue|uan|un)1(?: |$)/.test(phon)){
  const r=runs(x,432,Math.min(x.length,.63*fs))[0];
  if(!r||r.a>.145*fs||r.q.length<55||r.q.length>115)return x;
  const k=r.q.length;
  if(med(r.q.slice(5,Math.round(k*.37)))/med(r.q.slice(-12))<1.06)return x;
  const y=x.slice();
  for(let i=r.a;i<r.b;i++){const z=((i-r.a)/(r.b-r.a)-.48)/.053;y[i]*=1-.15*Math.exp(-.5*z*z)}
  return y;
 }
 return x;
}
