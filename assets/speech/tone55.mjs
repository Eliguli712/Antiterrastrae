// The V55 context embedding can revise a V54 prediction after two confidence checks.
import {toneData55 as current} from './model/tone-v55.mjs';
import {refine} from './mandarin.mjs';
import {toneData as parent} from './model/tone-v52.mjs';
import {toneData54 as update} from './model/tone-v54.mjs';
import {toneData53 as model} from './model/tone-v53.mjs';

function score(table, keys, tone, more=null) {
 const scores=[0,0,0,0,0];
 scores[tone-1]=450;
 for(const key of keys){
  const row=table[key];
  if(row)for(let j=0;j<5;j++) scores[j]+=row[j];
 }
 if(more)for(const key of more){
  const row=current.context[key];
  if(row)for(let j=0;j<5;j++)scores[j]+=row[j];
 }
 const max=Math.max(...scores);
 const confidence=1/scores.reduce((sum,s)=>sum+Math.exp((s-max)/100),0);
 return [scores.indexOf(max)+1,confidence];
}
export function contextual55(text,raw) {
 const prior=refine(text,raw);
 for(let i=0;i+1<prior.length;i++){
  if(prior[i].endsWith('3')&&prior[i+1].endsWith('3'))prior[i]=prior[i].slice(0,-1)+'2';
 }
 const t=['^',...text,'$'],a=['_',...prior,'_'];
 return prior.map((word,i)=>{
  const j=i+1,x=t[j],prev=t[j-1],next=t[j+1];
  const u=a[j-1].at(-1),v=word.at(-1),w=a[j+1].at(-1);
  if(!/^[1-5]$/.test(v))return word;
  const keys=[x+v,prev+x+v,x+next+v,u+v+w,x+v+w,u+x+v,prev+'_'+v,v+'_'+next,(prev===x?'dup':'n')+v,word,raw[i].at(-1)+v,(w==='_'?'end':'mid')+v,(raw[i].endsWith('3')&&v==='2'?'3s':'same')+v];
  const [tone,confidence]=score(model.weights,keys,+v);
  const cfg=model.calibration;
  let actual=confidence>=cfg.thresholds[tone-1]?tone:+v;
  if(confidence<cfg.min_conf||cfg.retain>0){
   const [old,conf]=score(parent.weights,keys,+v);
   const previous=conf>=parent.threshold?old:+v;
   if(confidence<cfg.min_conf||(cfg.retain>0&&previous!==+v&&conf>=cfg.retain&&confidence<.98))actual=previous;
  }
  const [candidate,c]=score(update.weights,keys,+v);
  if(c>=update.calibration.cuts[candidate-1] && c-confidence>=update.calibration.margin)actual=candidate;
  const b=raw[i].at(-1),lt=raw[i-1]?.at(-1)??'_',rt=raw[i+1]?.at(-1)??'_';
  const ll=t[j-2]??'^',rr=t[j+2]??'$',pl=a[j-1],pr=a[j+1];
  const extra=['L'+prev+x,'R'+x+next,'P'+pl+x,'F'+x+pr,'X'+ll+x,'Y'+x+rr,
     'Z'+prev+next+v,'C'+lt+b+rt+v,'D'+x+rt+b,'E'+lt+x+b,'G'+word+rt,'K'+lt+word,
     'W'+ll+prev+x,'U'+x+next+rr,'M'+prev+x+next,'Q'+x+(next==='$'?'final':'inner'),
     'A'+v+Number(prev===next)+Number(x===prev)+Number(x===next),
     'B'+v+b+(raw[i-2]?.at(-1)??'_')+lt+rt+(raw[i+2]?.at(-1)??'_')];
  const [out,prob]=score(current.weights,keys,+v,extra);
  if(prob>=current.calibration.cuts[out-1] && prob-c>=current.calibration.margin)actual=out;
  if(x==='地'&&actual===5)return 'de5';
  if(x==='得'&&actual===3)return 'dei3';
  return word.slice(0,-1)+actual;
 });
}
