// Fictional call-and-response game, with session-local Q learning.
// No observations or labels from wild animals. All records are immutable so
// the voyage's existing rewind snapshots include the policy and its outcome.
export const calls=['左切','前压','右切'];
const tau=2*Math.PI;
const task=s=>s.hunt?1:s.collect?2:0;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const getRange=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export function bladderReturns(s,fish,source,speed,ray=null){
 if(!source||s.crawling||s.airHeight>.1||source.y>s.depth+.16)return [];
 const echoes=[];
 for(const f of fish){
  if(s.eco.absent[f.id]>0||f.y>=s.depth||!Number.isFinite(f.x+f.y+f.z))continue;
  // A gas pocket follows each fish. Incidence, distance and hydrostatic
  // compression modulate its return. The coefficients are game controls.
  const vx=f.vx||0,vy=f.vy||0,vz=f.vz||0;
  const size=f.size||.29,v=Math.max(.01,Math.hypot(vx,vy,vz));
  const x=f.x+.035*size*vx/v,y=f.y+.049*size,z=f.z+.035*size*vz/v;
  const a=x-source.x,b=y-source.y,c=z-source.z,r=Math.hypot(a,b,c);
  if(!r||r>34)continue;
  const cos=ray?(a*ray.dx+b*ray.dy+c*ray.dz)/r:1;
  if(ray&&(cos<Math.cos(10*Math.PI/180)||r>ray.range))continue;
  const aspect=clamp(Math.abs(a*vx+b*vy+c*vz)/(v*r),0,1);
  const pocket=size*.085/Math.cbrt(1+.099*Math.max(0,s.depth-y));
  const gain=(.16+.84*(1-aspect*aspect))*pocket*pocket*Math.exp(-.003*r)*cos**20/(1+r*r);
  const azimuth=Math.atan2(c,a),bearing=(360+(s.heading+azimuth)*360/tau)%360;
  echoes.push({id:f.id,group:f.id%4,x,y,z,range:r,delay:2*r/speed,azimuth,bearing,gain});
 }
 return echoes.sort((a,b)=>b.gain-a.gain||a.id-b.id);
}
function state(s,member,returns){
 const lead=returns[0];
 const side=lead?lead.azimuth<-.35?0:lead.azimuth>.35?2:1:3;
 return (task(s)*11+member)*4+side;
}
const row=(q,k)=>[0,1,2].map(a=>q?.[3*k+a]??0);
export function options(s,member,echoes){
 const {q,visits,rounds=0}=s.eco.speech||{},k=state(s,member,echoes);
 const values=row(q,k),tries=row(visits,k);
 // Explore unseen directions once; deterministic sparse exploration follows.
 const order=[1,0,2],unknown=order.find(i=>!tries[i]);
 const best=order.reduce((a,b)=>values[b]>values[a]?b:a);
 const choice=unknown??(rounds%9===8?order.reduce((a,b)=>tries[b]<tries[a]?b:a):best);
 return {choice,k,values,tries,rounds};
}
export function beginReply(s,member,echoes,manual=-1){
 const {choice,k}=options(s,member,echoes),action=manual>=0?manual:choice;
 const preferred=echoes.find(e=>action===0?e.azimuth<-.32:action===2?e.azimuth>.32:Math.abs(e.azimuth)<=.32);
 const prey=preferred||echoes[0],target=s.collect?s.eco.crystal:prey;
 const point=target?{x:target.x,y:target.y,z:target.z}:{x:0,y:0,z:0};
 const distance=getRange(s.eco.pod[member],point);
 const plan={k,action,member,task:task(s),group:prey?.group??0,prey:prey?.id??-1,
  point,distance,started:s.eco.clock,until:s.eco.clock+6,catches:s.catches,crystal:s.crystalCount,
  hasTarget:!!target||!s.hunt};
 s.eco={...s.eco,order:plan};
 return plan;
}
export function assessReply(s,echoes,finish=false){
 const e=s.eco,o=e.order;
 if(!o)return;
 const dt=e.clock-o.started;
 if(s.rewind)return;
 if(!e.pod[o.member]||dt<0||o.task!==task(s)||s.crawling||s.airHeight>.1||!o.hasTarget){
  s.eco={...e,order:null};return;
 }
 const hit=o.task===1&&s.catches>o.catches,found=o.task===2&&s.crystalCount>o.crystal;
 if(!hit&&!found&&!finish&&dt<6)return;
 if(dt<.6&&!hit&&!found){s.eco={...e,order:null};return}
 const pos=e.pod[o.member],target=o.task===2?e.crystal:echoes.find(p=>p.id===o.prey)||o.point;
 const reach=getRange(pos,target),progress=clamp((o.distance-reach)/5,-1,1);
 const onTarget=hit&&e.lastCaught?.id%4===o.group;
 const result=hit?(onTarget?'命中目标群':'捕获邻群'):found?'晶体入列':o.task===1?'鱼群脱围':o.task===2?'返回追踪':reach<5?'已靠拢':'调整航向';
 const reward=hit?(onTarget?1.6:.55):found?1.45:o.task===1?.18*progress+.1*Math.min(2,e.helpers||0)-.4:
  o.task===2?.32*progress-.18:Math.exp(-Math.abs(reach-3)/3)-.3;
 const prev=e.speech||{},q=prev.q?.slice()||new Float32Array(396),visits=prev.visits?.slice()||new Uint32Array(396);
 const idx=o.k*3+o.action,k=state(s,o.member,echoes),prior=q[idx];
 q[idx]+=.32*(reward+.78*Math.max(...row(q,k))-prior);visits[idx]++;
 const speech={q,visits,rounds:(prev.rounds||0)+1,last:{member:o.member,action:o.action,before:prior,after:q[idx],reward,result,clock:e.clock}};
 s.eco={...e,order:null,speech};return speech.last;
}
