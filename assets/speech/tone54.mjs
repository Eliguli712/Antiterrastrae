// V54 convolution-free tone continuation. Preserve the prior decision unless the new estimate clears both confidence guards.
import {refine} from './mandarin.mjs';
import {toneData as parent} from './model/tone-v52.mjs';
import {toneData54 as update} from './model/tone-v54.mjs';
import {toneData53 as model} from './model/tone-v53.mjs';

function score(table, keys, tone) {
 const scores=[0,0,0,0,0];
 scores[tone-1]=450;
 for(const key of keys){
  const row=table[key];
  if(row)for(let j=0;j<5;j++) scores[j]+=row[j];
 }
 const max=Math.max(...scores);
 const confidence=1/scores.reduce((sum,s)=>sum+Math.exp((s-max)/100),0);
 return [scores.indexOf(max)+1,confidence];
}
export function contextual54(text,raw) {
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
  if(x==='地'&&actual===5)return 'de5';
  if(x==='得'&&actual===3)return 'dei3';
  return word.slice(0,-1)+actual;
 });
}
