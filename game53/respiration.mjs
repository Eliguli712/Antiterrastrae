// Small reproducible tabular Q policy. An episode covers an open-water
// breathing opportunity followed by another dive. State: remaining air
// (5% bins), surface/approach, heavy/light exertion. Actions: wait/vent.
const Q=new Float32Array(21*4*2);
const key=(air,near,effort)=>2*(Math.floor(Math.max(0,Math.min(100,air))/5)+21*(+near+2*(+effort)));
let seed=933;
const sample=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let episode=0;episode<60000;episode++){
 let air=sample()*100,near=sample()<.5,effort=sample()<.45;
 for(let move=0;move<6;move++){
  const i=key(air,near,effort);
  const vent=sample()<.24?sample()<.5:Q[i+1]>Q[i];
  const after=air-(effort?18:12)-sample()*20;
  const done=vent||after<=0||move===5;
  const reward=vent?(100-air)*.042-(near?1.84:.32)-(effort?0:.08):
    after<=0?-12:after<22?-3.5:.21;
  const nextNear=sample()<.58,nextEffort=sample()<.45;
  const j=key(after,nextNear,nextEffort),a=i+(+vent);
  Q[a]+=(episode<20000?.05:.009)*(reward+(done?0:.81*Math.max(Q[j],Q[j+1]))-Q[a]);
  if(done)break;
  air=after;near=nextNear;effort=nextEffort;
 }
}
export function surfaceDecision(s,input,blocked){
 if(s.smartBreath===false||s.crawling||s.flight||s.entry>0||s.airHeight>0||s.breathTimer>0||
    input.dash||input.down||input.breach||input.charge||s.depth>1.65||blocked||s.oxygen>=95)return false;
 const i=key(s.oxygen,s.depth>.48,s.speed>4.5||s.flow>1.45);
 return Q[i+1]>Q[i];
}
