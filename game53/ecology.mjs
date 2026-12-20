// Animals inhabit a small player-centred volume, in metres. The voyage stores
// immutable versions at 10 Hz. Restoring a snapshot also restores the policy
// and random stream, so predictions from the abandoned future cannot leak in.
export const fishCount=124;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),roles=['scout','flank','herd'];
const origins=[[7,1.3,-7],[2,-.9,-10],[12,1.3,4],[15,.4,-4]];
const formation=[[5,1.2,-7],[11,-.8,4],[-5,-1.1,-9]];
const dot=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
function random(e){e.seed=(Math.imul(e.seed,1664525)+1013904223)>>>0;return e.seed/4294967296}
export function nursery(){
 const e={clock:0,seed:0x86aa,fish:new Float32Array(fishCount*6),pod:[],agents:[],nextChoice:0,
  crystal:{x:12,y:.3,z:1.1},retrieved:0,contact:0,foodDelay:0,training:0};
 for(let i=0;i<7;i++){
  e.agents.push({q:new Float32Array(18),choice:i%3,state:-1,reward:0});
  if(i<3){
   const [x,y,z]=formation[i];e.pod.push({x,y,z,vx:0,vy:0,vz:0,role:roles[i],leap:0});
  }
 }
 for(let i=0;i<fishCount;i++){
  const o=origins[i%4];
  e.fish.set([o[0]+(random(e)-.5)*7,o[1]+(random(e)-.5)*2.5,o[2]+(random(e)-.5)*3,
   .42*(random(e)-.5),0,.45*(random(e)-.5)],6*i);
 }
 return e;
}
function policy(e,j,state,reward){
 const a=e.agents[j],q=a.q.slice(),b=3*state;
 const max=Math.max(q[b],q[b+1],q[b+2]);
 if(a.state>=0){
  const at=a.state*3+a.choice;
  q[at]+=.21*(reward+.83*max-q[at]);e.training++;
 }
 let choice=a.choice;
 if(random(e)<.16)choice=Math.floor(3*random(e));
 else for(let k=0;k<3;k++)if(q[b+k]>q[b+choice])choice=k;
 e.agents[j]={q,choice,state,reward};
}
function centres(fish){
 const list=origins.map(()=>[0,0,0,0,0,0]);
 for(let i=0;i<fishCount;i++){
  const a=list[i%4];for(let j=0;j<6;j++)a[j]+=fish[6*i+j]*4/fishCount;
 }
 return list;
}
const substep=.1;
function advance(s,old){
 const e={...old,clock:old.clock+substep,agents:old.agents.slice(),pod:old.pod.map(p=>({...p})),
   crystal:{...old.crystal},fish:new Float32Array(old.fish.length)};
 const t=e.clock,dt=substep,c=centres(old.fish),pack=s.pod||s.hunt||s.collect;
 const low=-Math.max(1.1,Math.min(10,(s.bottom??50)-s.depth-1.1)),high=Math.min(8,s.depth-.74);
 const highPod=Math.max(low,high-.18),target=s.collect?e.crystal:{x:c[0][0],y:c[0][1],z:c[0][2]};
 const hunt=s.hunt&&!s.collect,bearing=s.turn||0;
 const range=dot(target.x-2.7,target.y,target.z);
 const choice=t>=e.nextChoice;
 const pulse=s.sonar>=0&&s.sonar<1.4?1-s.sonar/1.4:0;
 const elapsed=t-(s.signalAt??-999),signal=elapsed>=0&&elapsed<2;
 e.retrieved=Math.max(0,e.retrieved-dt);e.contact=Math.max(0,e.contact-dt);e.foodDelay=Math.max(0,e.foodDelay-dt);
 let helpers=0;
 for(let j=0;j<3;j++){
  const p=e.pod[j],r=dot(p.x-target.x,p.y-target.y,p.z-target.z);
  if(pack&&r<5.5)helpers++;
  if(pack&&choice){
   const previous=old.pod[j].range??r;
   const reward=(hunt||s.collect)?clamp((previous-r)*.20,-.7,.7)+.13*(r<5)+(old.contact>0||old.retrieved>0?.85:0):
    .24*Math.exp(-Math.abs(r-5)*.25)-.06*Math.abs(p.vz);
   policy(e,j,(hunt?2:s.collect?4:0)+Number(r<6),reward);
  }
  const role=e.agents[j].choice;p.role=roles[role];p.range=r;
  const side=j===1?1:-1,offset=(j-1)*2.09+role*.44;
  let [x,y,z]=formation[j];
  x+=1.25*Math.cos(t*.19+j);y+=.97*Math.sin(.41*t+j);z+=1.16*Math.sin(t*.21+j);
  if(hunt||s.collect){
   const radius=s.collect?1.12+role*.52:2.7+role*.52;
   x=target.x+radius*Math.cos(offset)+(role===0?.83:-.48);
   z=target.z+radius*Math.sin(offset)+.48*side;y=target.y+1.27*Math.sin(offset+.82);
  }else if(signal&&j===s.targetMember){
   x=4.6;z=3.6*side;y=.1;
  }
  for(let k=0;k<3;k++)if(k!==j){
   const b=old.pod[k],dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz);
   if(d<4.7){x+=(4.7-d)*dx/(.1+d);z+=(4.7-d)*dz/(.1+d)}
  }
  if(s.river)z=clamp(z,-4.9,4.9);
  const steer=(v,delta)=>v+clamp(1.5*delta-1.87*v,-5.2,5.2)*dt;
  p.vx=steer(p.vx,x-p.x);p.vz=steer(p.vz,z-p.z-.19*bearing*p.x);p.vy=steer(p.vy,y-p.y);
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.y=clamp(p.y+p.vy*dt,low,highPod);
  if((p.y===highPod&&p.vy>0)||(p.y===low&&p.vy<0))p.vy=0;
  // Staggered launches are relative to the same rewindable launch clock.
  const elapsed=s.breachAge-.42*(j+1);
  p.leap=elapsed>0&&s.depth<1.9?Math.max(0,(s.launchSpeed*.87-j*.24)*elapsed-4.905*elapsed*elapsed):0;
 }
 const captured=hunt&&helpers>=2&&range<2.85&&e.foodDelay<=0;
 if(captured){s.catches++;e.contact=.95;e.foodDelay=4.2}
 e.helpers=helpers;
 for(let group=0;group<4;group++){
  const [x,y,z]=c[group],danger=dot(x-2.5,y,z);
  if(choice){
   const last=old.agents[3+group].danger??danger;
   const reward=clamp(.1*(danger-last),-.7,.7)-.8*Number(captured&&group===0)-.08*Number(danger<4);
   policy(e,group+3,(pulse>.18?4:hunt?2:0)+Number(danger<6),reward);
   e.agents[group+3].danger=danger;
  }
 }
 if(choice)e.nextChoice=t+1.18;
 s.qEpisodes=e.training;
 s.podRole=e.pod[s.targetMember>=0&&s.targetMember<3?s.targetMember:0].role;
 // Reynolds-style alignment/cohesion and short-range separation. Four evenly
 // spaced neighbours per fish bound complexity on mobile.
 for(let i=0;i<fishCount;i++){
  const at=6*i,k=i%4,f=old.fish,swarm=c[k],action=e.agents[3+k].choice;
  let x=f[at],y=f[at+1],z=f[at+2],vx=f[at+3],vy=f[at+4],vz=f[at+5];
  const packHunt=hunt&&k===0,focus=packHunt&&e.foodDelay<=0;
  const [sx,sy,sz]=origins[k];
  const tx=focus?2.58:sx+4.8*Math.sin(t*.19+k*1.7);
  const ty=focus?-.26:sy+.97*Math.cos(t*.41+k);
  const tz=focus?0:sz+2.2*Math.cos(t*.23+k);
  const loose=action===1?.49:.28;
  let ax=(tx-x)*(focus?1.24:.20)+loose*(swarm[0]-x)+.28*(swarm[3]-vx);
  let ay=(ty-y)*(focus?1.5:.52)+.44*(swarm[1]-y)+.32*(swarm[4]-vy);
  let az=(tz-z)*(focus?1.24:.29)+loose*(swarm[2]-z)+.28*(swarm[5]-vz);
  for(let j=1;j<=4;j++){
   const b=((i+4*j)%fishCount)*6,dx=x-f[b],dy=y-f[b+1],dz=z-f[b+2];
   const weight=Math.max(0,1.25-dx*dx-dy*dy-dz*dz)*1.6;
   ax+=weight*dx;ay+=weight*dy;az+=weight*dz;
  }
  const dist=dot(x-2.34,y,z),flight=(pulse+s.hit+.36)*(action===0?2.7:1.9)*Math.max(0,1-dist/8);
  ax+=flight*(x-2.34)/(dist+.1)+.41*Math.sin(t+i*.98);
  az+=flight*z/(dist+.1)+.52*Math.cos(.77*t+i*.41);
  ay+=(action===2?-.54:0)*flight+.36*Math.sin(.93*t+i*.78);
  if(pack){
   for(const b of e.pod){
    const dx=x-b.x,dy=y-b.y,dz=z-b.z,d=dx*dx+dy*dy+dz*dz;
    const w=Math.max(0,1-d*.079)*.85;ax+=w*dx;ay+=w*dy;az+=w*dz;
   }
  }
  vx=clamp(.91*vx+ax*dt,-4.6,4.6);vy=clamp(.88*vy+ay*dt,-2.8,2.8);vz=clamp(.91*vz+az*dt,-4.6,4.6);
  x+=vx*dt;y=clamp(y+vy*dt,low,high);z+=vz*dt;
  if(s.river)z=clamp(z,-5.9,5.9);
  if(captured&&k===0){x=10+5*random(e);z=-9+5*random(e);vx=-1;}
  e.fish[at]=x;e.fish[at+1]=y;e.fish[at+2]=z;e.fish[at+3]=vx;e.fish[at+4]=vy;e.fish[at+5]=vz;
 }
 const orb=e.crystal;
 if(s.collect){
  orb.x-=dt*(.58+.39*s.speed);orb.y=clamp(orb.y-dt*.39*orb.y,low,high);
  orb.z+=dt*(.18*Math.sin(.8*t)-.31*orb.z-.51*bearing);
  if(range<2.45&&helpers>=1&&e.retrieved===0){
   s.crystalCount++;s.crystals=Math.min(5,s.crystals+1);e.retrieved=1.5;
   orb.x=11+random(e)*6;orb.z=(random(e)-.5)*4;orb.y=clamp(.9*random(e),low,high);
  }else if(orb.x<-3)orb.x=13;
 }
 return e;
}
export function updateEcology(s){
 const elapsed=s.seconds-s.eco.clock;
 if(elapsed>=substep-1e-6)s.eco=advance(s,s.eco);
}
