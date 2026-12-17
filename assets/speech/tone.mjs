// Lightweight V52 residual classifier. Integer logits are in hundredths of a nat.
import {refine} from './mandarin.mjs';
import {toneData} from './model/tone-v52.mjs';
export function contextual(text,raw) {
 const prior=refine(text,raw);
 for(let i=0;i+1<prior.length;i++){
  if(prior[i].endsWith('3')&&prior[i+1].endsWith('3'))prior[i]=prior[i].slice(0,-1)+'2';
 }
 const t=['^',...text,'$'],a=['_',...prior,'_'];
 return prior.map((word,i)=>{
  const j=i+1,x=t[j],prev=t[j-1],next=t[j+1];
  const u=a[j-1].at(-1),v=word.at(-1),w=a[j+1].at(-1);
  const keys=[x+v,prev+x+v,x+next+v,u+v+w,x+v+w,u+x+v,prev+'_'+v,v+'_'+next,(prev===x?'dup':'n')+v,word,raw[i].at(-1)+v,(w==='_'?'end':'mid')+v,(raw[i].endsWith('3')&&v==='2'?'3s':'same')+v];
  const scores=[0,0,0,0,0];scores[+v-1]=450;
  for(const key of keys){
   const row=toneData.weights[key];
   if(row)for(let k=0;k<5;k++) scores[k]+=row[k];
  }
  const max=Math.max(...scores);
  const confidence=1/scores.reduce((sum,value)=>sum+Math.exp((value-max)/100),0);
  return confidence>=toneData.threshold?word.slice(0,-1)+(scores.indexOf(max)+1):word;
 });
}
