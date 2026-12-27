// Animals inhabit a small player-centred volume, in metres. The voyage stores
// immutable versions at 10 Hz. Restoring a snapshot also restores the policy
// and random stream, so predictions from the abandoned future cannot leak in.
import {ringSlot} from './patrol.mjs';
import {prepareForage,fishKind,riverHabitat} from './forage.mjs';
export const fishCount=124;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),roles=['scout','flank','herd'];
const origins=[[7,1.3,-7],[2,-.9,-10],[12,1.3,4],[15,.4,-4]];
import {companionFlight} from './flight.mjs';
import {member,formation,sizes,regroup,profiles,describe} from './pod.mjs';
const dot=(x,y,z)=>Math.sqrt(x*x+y*y+z*z);
function random(e){e.seed=(Math.imul(e.seed,1664525)+1013904223)>>>0;return e.seed/4294967296}
export function nursery(){
 const e={clock:0,order:null,speech:null,seed:0x86aa,fish:new Float32Array(fishCount*6),pod:[],agents:[],nextChoice:0,
  absent:new Float32Array(fishCount),alarm:new Float32Array(fishCount),beat:new Float32Array(fishCount),
  crystal:{x:12,y:.3,z:1.1},retrieved:0,contact:0,foodDelay:0,training:0};
 for(let i=0;i<15;i++){
  e.agents.push({q:new Float32Array(18),choice:i%3,state:-1,reward:0});
  if(i<8)e.pod.push(member(i))
 }
 for(let i=0;i<fishCount;i++){
  const o=origins[i%4];e.beat[i]=(2.39996*i)%(2*Math.PI);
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
function centres({fish,absent}){
 const totals=[0,0,0,0];
 const list=origins.map(()=>[0,0,0,0,0,0]);
 for(let i=0;i<absent.length;i++){
  if(absent[i]>0)continue;
  const a=list[i%4];totals[i%4]++;for(let j=0;j<6;j++)a[j]+=fish[6*i+j];
 }
 return list.map((a,i)=>a.map(x=>x/Math.max(1,totals[i])));
}
// Keep the full fish (including a rotating forked tail) in the wet volume.
// Local coordinates are referenced to the sea, never to the airborne animal.
// Stay inside the central river channel before its shallows start. The bed
// follows true depth, with room for relief and for a turning tail.
export function fishWater(s){
 const travel=(s.river?s.riverTravel:s.localTravel)??(s.distance??(s.time??s.seconds??0)*(s.speed||0))/(s.travelScale||1);
 const bottom=s.bottom??4000,depth=s.depth??0;
 const high=Math.min(7,depth-.75),low=s.river?Math.max(-8,depth-bottom+1.1):Math.max(-1.67,depth-bottom+.52);
 const margin=Math.min(16.5,.62*(s.channelHalf??28));
 return {travel,bank:s.riverOffset||0,low,high,margin,wet:!s.crawling&&high>low+.08,river:s.river,shore:!s.river&&s.shore>0};
}
function confine(f,w){
 const r=Math.hypot(f.x,f.z);
 if(r>16.5){
  const nx=f.x/r,nz=f.z/r,d=Math.max(0,nx*f.vx+nz*f.vz);
  f.x=16.5*nx;f.z=16.5*nz;f.vx-=1.3*d*nx;f.vz-=1.3*d*nz;
 }
 let zMin=w.shore?-10.2:-16.5,zMax=16.5;
 if(w.river){
  const centre=-1.9*Math.sin((f.x+w.travel)*.092)-w.bank;
  zMin=centre-w.margin;zMax=centre+w.margin;
 }
 if(f.z<zMin){f.z=zMin;f.vz=.33*Math.abs(f.vz)}
 if(f.z>zMax){f.z=zMax;f.vz=-.33*Math.abs(f.vz)}
 if(f.y>w.high){f.y=w.high;f.vy=-.34*Math.abs(f.vy)}
 if(f.y<w.low){f.y=w.low;f.vy=.34*Math.abs(f.vy)}
 return f;
}
// Shared by capture testing, sonar and rendering, including the interval
// between fixed simulation ticks. A consumed fish has no spatial proxy.
export function fishPose(e,id,w,dt=0,f={}){
 if(!w.wet||id<0||id>=e.absent.length||e.absent[id]>0)return null;
 const a=e.fish,i=id*6;
 f.id=id;f.vx=a[i+3];f.vy=a[i+4];f.vz=a[i+5];f.alarm=e.alarm[id];
 f.x=a[i]+dt*f.vx;f.y=a[i+1]+dt*f.vy;f.z=a[i+2]+dt*f.vz;
 f.beat=e.beat[id]+dt*(7.4+Math.hypot(f.vx,f.vy,f.vz)*4.5);
 return confine(f,w);
}
export const podScale=sizes;
function mouths(s,e){
 const yaw=-.31*(s.turn||0)+.041*Math.cos(.4*(s.time??s.seconds));
 const tilt=.67*(s.pitch||0)+.016*Math.cos(s.phase-.28);
 const front=2.59*Math.cos(tilt);
 const jaws=[{x:front*Math.cos(yaw),y:-.27+2.59*Math.sin(tilt),z:-front*Math.sin(yaw),id:-1}];
 if(s.pod)for(const [j,p] of e.pod.entries()){
  if(p.leap>0)continue;
  const angle=Math.atan2(p.vz,Math.max(1.4,s.speed+p.vx)),pitch=clamp(p.vy*.19,-.39,.39);
  const d=2.59*podScale[j]*Math.cos(pitch);
  jaws.push({x:p.x+d*Math.cos(angle),y:p.y+2.59*podScale[j]*Math.sin(pitch)-.13*podScale[j],
             z:p.z+d*Math.sin(angle),id:j});
 }
 return jaws;
}
// Short-range repulsion in all directions. For social stimuli we attend to
// up to seven closest neighbours ahead or beside the fish within 2.35 m.
// Read only the preceding tick, so a startle cannot cross a school instantly.
function schoolStep(s,old,e,hunt,helpers){
 const w=fishWater(s),dt=substep,t=e.clock;
 const active=e.habitat?Math.round(e.habitat.resident):old.absent.length;
 const response=hunt?[.53,.84,1.16][s.huntTier]??1:1;
 const jaws=mouths(s,e),near=new Int16Array(7),dist=new Float32Array(7);
 const live=Array.from({length:active},(_,i)=>fishPose(old,i,w));
 const canTake=w.wet&&hunt&&t>=(s.encircleUntil||0)&&helpers>=2&&e.foodDelay<=0&&!(s.airHeight>0);
 let prey=-1,assailant=-1,closest=Infinity;
 for(let i=0;i<old.absent.length;i++){
  const a=i*6,k=i%4,f=live[i];
  if(i>=active){
   // Retain the catch timer as the school migrates. Stagger the return
   // when a side channel reconnects or the player re-enters open water.
   e.absent[i]=Math.max(old.absent[i],.4+(i*23%61)*.086);continue;
  }
  if(!f){
   if(w.wet&&old.absent[i]>0){
    e.absent[i]=Math.max(0,old.absent[i]-dt);
    if(!e.absent[i]){
     const [x,y,z]=origins[k];
     const spawn=confine({x:12+random(e)*3,y:y+random(e)-.5,z:z+2*random(e)-1,vx:-1.1,vy:0,vz:0},w);
     e.fish.set([spawn.x,spawn.y,spawn.z,spawn.vx,0,0],a);e.alarm[i]=0;
    }
   }
   continue;
  }
  let {x,y,z,vx,vy,vz}=f;
  const speed=Math.hypot(vx,vy,vz);
  let ax=0,ay=0,az=0,n=0;
  for(let j=0;j<active;j++){
   const b=live[j];if(i===j||!b)continue;
   const dx=b.x-x,dy=b.y-y,dz=b.z-z,d2=dx*dx+dy*dy+dz*dz;
   if(d2>5.5225)continue;
   if(d2<.30){
    const repulse=11*(.30-d2)/Math.sqrt(.001+d2);
    ax-=dx*repulse;ay-=dy*repulse;az-=dz*repulse;
   }
   if(dx*vx+dy*vy+dz*vz<-.74*speed*Math.sqrt(d2))continue;
   let at=n;
   while(at>0&&d2<dist[at-1]){
    if(at<7){near[at]=near[at-1];dist[at]=dist[at-1]}
    --at;
   }
   if(at<7){near[at]=j;dist[at]=d2;n=Math.min(7,n+1)}
  }
  let signal=old.alarm[i]*.75;
  const action=e.agents[11+k].choice;
  for(let j=0;j<n;j++){
   const b=live[near[j]],cohere=action===1?1.75:1.18;
   signal=Math.max(signal,b.alarm*(.88-.038*dist[j]));
   const align=1.37+.65*b.alarm;
   ax+=(cohere*(b.x-x)+align*(b.vx-vx))/n;
   ay+=(cohere*(b.y-y)+align*(b.vy-vy))/n;
   az+=(cohere*(b.z-z)+align*(b.vz-vz))/n;
  }
  for(const jaw of jaws){
   if(jaw.id===-1&&s.airHeight>.12)continue;
   const dx=x-jaw.x,dy=y-jaw.y,dz=z-jaw.z,d=Math.hypot(dx,dy,dz);
   const intensity=clamp(1-d/3.2,0,1);
   signal=Math.max(signal,intensity);
   const flee=(hunt?5.4*response:3.7)*intensity*intensity/(d+.12);
   ax+=dx*flee;ay+=dy*flee;az+=dz*flee;
  }
  const radius=dot(x-2.61,y-.24,z);
  if(s.sonar>=0&&s.sonar<1.7)signal=Math.max(signal,1-Math.abs(radius-14*s.sonar)/1.3);
  signal=Math.max(signal,Math.max(s.splash||0,s.hit||0)*Math.max(0,1-radius/10));
  e.alarm[i]=signal=clamp(signal,0,1);
  // A weak food/current field prevents isolated fish drifting out of view.
  // Predators cannot attract fish by enabling the hunting control.
  const [sx,sy,sz]=origins[k],seek=n?.18:.44;
  const tx=sx+3.3*Math.sin(t*.19+k*1.7);
  // Surface feeders, mid-water shoals and a bottom-following group
  // redistribute with depth. Strong flow favours sheltered outer lanes.
  const current=w.river?clamp(s.riverFlow||0,-3,3):s.flow||0;
  const lane=w.river?(k-1.5)*(.15+.021*Math.abs(current))*w.margin:0;
  const ty=clamp((w.river?w.low+(w.high-w.low)*[.77,.18,.54,.36][k]:sy)+.77*Math.cos(t*.41+k),w.low+.05,w.high-.05);
  const tz=w.river?-1.9*Math.sin((w.travel+x)*.092)-w.bank+lane:sz+1.9*Math.cos(.23*t+k);
  ax+=seek*(tx-x)+.13*current+.16*Math.sin(i*2.3+t);
  az+=seek*(tz-z)-.18*(s.turn||0)*x+.16*Math.cos(i*3.1+t*.81);
  ay+=.42*(ty-y)-.16*(s.verticalFlow||0)-signal*(action===2?1.3:.4);
  ay+=2.8*Math.max(0,.38+w.low-y)-3.8*Math.max(0,y-w.high+.45);
  const cruise=.74+signal*1.83*response;
  const thrust=1.52*(cruise-speed)/Math.max(speed,.15);
  vx+=dt*(ax+vx*thrust);vy+=dt*(ay+vy*(thrust-.53));vz+=dt*(az+vz*thrust);
  const cap=Math.min(1,(1.61+1.66*signal*response)/Math.max(.01,Math.hypot(vx,vy,vz)));
  vx*=cap;vy*=cap;vz*=cap;
  const moved=confine({x:x+vx*dt,y:y+vy*dt,z:z+vz*dt,vx,vy,vz},w);
  e.fish.set([moved.x,moved.y,moved.z,moved.vx,moved.vy,moved.vz],a);
  e.beat[i]=(old.beat[i]+dt*(7.4+4.5*speed))%(2*Math.PI);
  if(canTake&&(s.preyKind==null||s.preyKind<0||fishKind(i,s)===s.preyKind))for(const jaw of jaws){
   const d=dot(moved.x-jaw.x,moved.y-jaw.y,moved.z-jaw.z);
   if(d<closest&&d<.86*(jaw.id<0?1:podScale[jaw.id])+.15){
    closest=d;prey=i;assailant=jaw.id;
   }
  }
 }
 if(prey>=0){
  if(e.habitat)e.habitat.pressure=Math.min(1,e.habitat.pressure+.1);
  e.absent[prey]=7+3*random(e)+(e.habitat?12*(1-e.habitat.food)+10*e.habitat.pressure:0);
  e.contact=.95;e.foodDelay=1.65;s.catches++;
  e.lastCaught={id:prey,by:assailant,distance:closest,clock:t,helpers,kind:fishKind(prey,s)};
 }
 if(e.habitat)e.habitat.live=w.wet?e.absent.reduce((n,a)=>n+(a<=0),0):0;
 return prey;
}
const substep=.1;
// The pilot alone hauls out. Five swimmers wait on the wet side of the
// beach or below the open lead. Keep their loops in the terrain frame so a
// change of heading, roll or a crawl backwards cannot tow the whole group.
const beachPools=[[-12,-10],[-12,10],[-25,-15],[-25,15],[-35,0]];
const leadPools=[[14,-6],[14,6],[2,-12],[2,12],[2,0]];
function awaitSwimmer(s,e){
 const pack=s.iceCrawl&&s.iceField,t=e.clock;
 const yaw=s.heading-(pack?pack.axis:s.coast?.heading??s.beachRun?.heading??s.heading);
 const c=Math.cos(yaw),b=Math.sin(yaw);
 e.waiting={heading:s.heading,playa:s.playa,along:s.shoreAlong};
 e.helpers=0;e.lead=-1;e.intercept=null;e.order=null;
 for(const [j,p] of e.pod.entries()){
  const [x,z]=(pack?leadPools:beachPools)[j];
  const rate=(j%2?-1:1)*(.36+j*.061),a=rate*t+2.4*j;
  const dx=x+1.54*Math.cos(a)-(pack?pack.x:s.playa||0);
  const dz=z+1.21*Math.sin(a)-(pack?pack.z:s.shoreAlong||0);
  const vx=-1.54*rate*Math.sin(a),vz=1.21*rate*Math.cos(a);
  const wave=a*.71+j,vy=.131*.71*rate*Math.cos(wave);
  Object.assign(p,{x:c*dx+b*dz,z:c*dz-b*dx,y:s.depth+(pack?-4.8:-.66)+.131*Math.sin(wave),
   vx:c*vx+b*vz,vz:c*vz-b*vx,vy,speed:Math.hypot(vx,vz,vy),course:null,
   flight:null,jumpAt:null,leap:0,arc:0,prey:-1,seenLaunch:s.breachCount,
   activity:'巡游',oxygen:clamp(p.oxygen+(pack?-.04:3.2),0,100)});
 }
 return e;
}
// Resting members can rejoin at a point now occupied by a waiting animal.
// Resolve those contacts for the first few seconds in water. Keep the
// player fixed; cancel only closing velocity so crossing paths can slide.
function separateReturn(s,e,river){
 const pod=e.pod,origin={x:0,z:0,vx:0,vz:0};
 const radii=pod.map((_,j)=>.51*describe(s,j).length);
 const leader=.51*describe(s,-1).length;
 for(let pass=0;pass<8;pass++){
  let changed=false;
  for(const [j,p] of pod.entries()){
   if(p.flight)continue;
   for(let k=-1;k<j;k++){
    const q=k<0?origin:pod[k];
    if(q.flight)continue;
    const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz);
    const gap=radii[j]+(k<0?leader:radii[k])-d;
    if(gap<=.001)continue;
    const a=2.4*j+k,nx=d?dx/d:Math.cos(a),nz=d?dz/d:Math.sin(a);
    const share=k<0?1:.5;
    const impulse=Math.max(0,(q.vx-p.vx)*nx+(q.vz-p.vz)*nz)*share;
    p.x+=gap*share*nx;p.z+=gap*share*nz;p.vx+=nx*impulse;p.vz+=nz*impulse;
    if(k>=0){
     q.x-=gap*share*nx;q.z-=gap*share*nz;q.vx-=nx*impulse;q.vz-=nz*impulse
    }
    changed=true;
   }
  }
  for(const p of pod){
   if(river){
    const mid=-1.9*Math.sin((river.travel+p.x)*.092)-river.bank;
    p.z=clamp(p.z,mid-river.margin,mid+river.margin)
   }
   if(s.coast){
    const angle=s.coast.heading-s.heading,x=Math.cos(angle),z=Math.sin(angle);
    const inland=x*p.x+z*p.z+s.playa+4;
    if(inland>0){p.x-=x*inland;p.z-=z*inland;changed=true}
   }
  }
  if(!changed)break;
 }
}
function advance(s,old){
 const habitat=s.river?riverHabitat(s,old,substep):null;
 old=prepareForage(s,old);
 const e={...old,habitat,clock:old.clock+substep,agents:old.agents.slice(),...regroup(s,old),
   crystal:{...old.crystal},fish:old.fish.slice(),alarm:old.alarm.slice(),absent:old.absent.slice(),beat:old.beat.slice()};
 if(s.crawling||s.beachRun)return awaitSwimmer(s,e);
 if(old.waiting){
  e.returnUntil=e.clock+7;
  // Re-entry can reverse the pilot's heading in one step. Transform the
  // five waiting animals before blending back to the swimming formation.
  const yaw=s.heading-old.waiting.heading,c=Math.cos(yaw),b=Math.sin(yaw);
  const coast=s.coast?.heading-s.heading;
  const cross=s.coast?old.waiting.playa-s.playa:0,along=s.coast?old.waiting.along-s.shoreAlong:0;
  for(const p of e.pod.slice(0,old.pod.length)){
   const {x,z,vx,vz}=p;
   p.x=c*x+b*z;p.z=c*z-b*x;
   p.vx=c*vx+b*vz;p.vz=c*vz-b*vx;
   if(s.coast){
    p.x+=cross*Math.cos(coast)-along*Math.sin(coast);
    p.z+=cross*Math.sin(coast)+along*Math.cos(coast)
   }
  }
  e.waiting=null;
 }
 const t=e.clock,dt=substep,c=centres(old),pack=s.pod||s.hunt||s.collect;
 const low=s.river?Math.max(-10,s.depth-s.bottom+1): -Math.max(1.1,Math.min(10,(s.bottom??50)-s.depth-1.1)),high=Math.min(8,s.depth-.74);
 const river=s.river?fishWater(s):null;
 // A short, acknowledged coda can override the autonomous hunting order.
 // Follow the live subgroup, never the frozen detection coordinates.
 const order=e.order&&e.pod[e.order.member]&&e.order.until>t&&e.order.task===(s.hunt?1:s.collect?2:0)?e.order:null;
 let focus=order&&s.hunt?order.group:0,selected=null;
 if(s.hunt&&s.fishScan){
  const wet=fishWater(s),groups=[[],[],[],[]];
  for(const hit of s.fishScan.hits){
   if(s.preyKind>=0&&fishKind(hit.id,s)!==s.preyKind)continue;
   const f=fishPose(old,hit.id,wet);if(!f)continue;
   groups[hit.group].push(f)
  }
  if(!order||!groups[focus].length){
   let best=-Infinity;
   for(let k=0;k<4;k++)if(groups[k].length){
    const mass=groups[k].length,reach=dot(c[k][0]-2.6,c[k][1],c[k][2]);
    const score=mass/(2+reach)*(k===old.focus?1.14:1);
    if(score>best){best=score;focus=k}
   }
  }
  e.focus=focus;selected=groups[focus];
  if(selected.length){for(const [i,axis] of ['x','y','z'].entries())c[focus][i]=selected.reduce((v,f)=>v+f[axis],0)/selected.length}
 }
 const highPod=Math.max(low,high-.18),target=s.collect?e.crystal:{x:c[focus][0],y:c[focus][1],z:c[focus][2]};
 const hunt=s.hunt&&!s.collect,bearing=s.turn||0;
 const range=dot(target.x-2.7,target.y,target.z);
 // A first hunt gets a patient lead whale and flanking adults. Intercept the
 // moving subgroup, keep the lead while in pursuit, rotate when it tires.
 const ease=hunt&&s.huntTier===0,expert=hunt&&s.huntTier===2;
 const locked=old.lead,retained=old.pod[locked]?.prey;
 let lead=order?.member??Math.floor(t/6)%3;
 if(hunt&&!order){
  let best=Infinity;
  for(let j=0;j<Math.min(5,e.pod.length);j++){
   const p=e.pod[j];if(profiles[j].age<8||p.leap>0||p.oxygen<8)continue;
   const dx=target.x-p.x-2.59*podScale[j],dy=target.y-p.y,dz=target.z-p.z;
   const d=dot(dx,dy,dz);
   const projected=(dx*p.vx+dy*p.vy+dz*p.vz)/Math.max(.1,d);
   const fatigue=Math.max(0,40-p.energy)/7;
   const score=d-.48*projected+fatigue-(j===locked&&retained>=0?2.6:0);
   if(score<best){best=score;lead=j}
  }
 }
 e.lead=hunt?lead:-1;
 e.intercept=hunt?{x:target.x,y:target.y,z:target.z,group:focus}:null;
 const choice=t>=e.nextChoice;
 const pulse=s.sonar>=0&&s.sonar<1.4?1-s.sonar/1.4:0;
 const elapsed=t-(s.signalAt??-999),signal=elapsed>=0&&elapsed<2;
 e.retrieved=Math.max(0,e.retrieved-dt);e.contact=Math.max(0,e.contact-dt);e.foodDelay=Math.max(0,e.foodDelay-dt);
 let helpers=0;
 for(let j=0;j<e.pod.length;j++){
  const p=e.pod[j],r=dot(p.x-target.x,p.y-target.y,p.z-target.z);
  if(pack&&r<5.5)helpers++;
  if(pack&&choice){
   const previous=old.pod[j]?.range??r;
   const reward=(hunt||s.collect)?clamp((previous-r)*.20,-.7,.7)+.13*(r<5)+(old.contact>0||old.retrieved>0?.85:0):
    .24*Math.exp(-Math.abs(r-5)*.25)-.06*Math.abs(p.vz);
   policy(e,j,(hunt?2:s.collect?4:0)+Number(r<6),reward);
  }
  const role=e.agents[j].choice;p.role=roles[role];p.range=r;
  const side=j%2?1:-1,offset=(j-1)*2.09+role*.44;
  let [x,y,z]=formation[j];
  x+=1.25*Math.cos(t*.19+j);y+=.97*Math.sin(.41*t+j);z+=1.16*Math.sin(t*.21+j);
  if(hunt||s.collect){
   const radius=s.collect?1.12+role*.52:2.7+role*.52+.77*Math.sin(t*.52+j*1.37);
   x=target.x+radius*Math.cos(offset)+(role===0?.83:-.48);
   z=target.z+radius*Math.sin(offset)+.48*side;y=target.y+1.27*Math.sin(offset+.82);
  }else if(signal&&j===s.targetMember){
   x=4.6;z=3.6*side;y=.1;
  }
  // One hunter runs an intercept while the others contain the shoal.
  // Lock a real target for a short chase rather than aiming at empty water.
  if(order){
   const wedge=order.action-1,lead=order.member;
   if(hunt||s.collect){
    // Split the two supporting whales on the chosen bearing before closing.
    const wing=(j-lead+3)%3,theta=wedge*1.24+[0,1.82,-1.82][wing];
    const radius=s.collect?1.35:Math.max(2.1,4.5-(t-order.started)*.5);
    x=target.x+radius*Math.cos(theta);z=target.z+radius*Math.sin(theta);
    y=target.y+.56*(wing===1?1:-1);
   }else if(j===lead){x=4.8+1.55*(1-Math.abs(wedge));z=wedge*4.5;y=-.27}
  }
  if(j>=(ease?5:3)&&j!==(hunt?lead:order?.member)&&(s.collect||hunt)){
   const radius=profiles[j].age<8?13:6.5+2.6*(j%2),a=(j-3)*2.39996+.21*t+(order?order.action-1:0);
   x=target.x+radius*Math.cos(a);z=target.z+radius*Math.sin(a);y=target.y+.72*Math.sin(2*a);
  }
  const chase=hunt&&j===lead&&e.foodDelay<=0;
  if(hunt&&!chase&&profiles[j].age>=8&&(j<3||ease&&j<5)){
   // Predict the shoal drift. Leave the lead a lane through the centre.
   const horizon=ease?.78:.45;
   x+=horizon*c[focus][3];z+=horizon*c[focus][5];y+=.3*c[focus][4];
  }
  if(chase){
   const w=fishWater(s);
   let best=Infinity,prey;
   for(let i=focus;i<old.absent.length;i+=4){
    if(selected&&!selected.some(f=>f.id===i)||s.preyKind>=0&&fishKind(i,s)!==s.preyKind)continue;
    const f=fishPose(old,i,w);if(!f)continue;
    const d=dot(f.x-p.x-2.59*podScale[j],f.y-p.y,f.z-p.z);
    const bias=order?.prey===i?-2.2:p.prey===i?-.85:0;
    if(d+bias<best){best=d+bias;prey=f}
   }
   if(prey){
    p.prey=prey.id;
    x=prey.x+(ease?.33:.51)*prey.vx-2.5*podScale[j];
    y=prey.y+.4*prey.vy+.11;
    z=prey.z+.32*prey.vz;
   }
  }else p.prey=-1;
  for(let k=0;k<e.pod.length;k++)if(k!==j){
   const b=old.pod[k]||e.pod[k],dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz);
   const gap=chase?2.2:4.7;
   if(d<gap){x+=(gap-d)*dx/(.1+d);z+=(gap-d)*dz/(.1+d)}
  }
  if(s.iceField&&s.sonar<4&&j<2&&s.pod){
   x=.34;z=j?-2.45:2.45;y=Math.min(-.35,s.depth-.9)
  }
  if(s.circuit){
   const slot=ringSlot(s,j,e.pod.length);
   x=slot.x;y=slot.y;z=slot.z;
   p.course=slot.course;
  }else p.course=null;
  const duel=s.encounter;
  if(duel&&!duel.result){
   const wing=j%2===0?-1:1,flank=duel.guard*(j<2?1:.23);
   x=(j<2?1.7:-3.8-j*.42)+1.6*Math.sin(t*.89+j)+flank*(duel.x*.67);
   y=wing*(2.72+.45*j)+.65*Math.sin(t*1.22+j);
   z=-5.4-j*1.76+wing*(1.5+4*flank)+duel.z*.38;
  }
  if(river)z=clamp(z,-river.margin+2,river.margin-2)-1.9*Math.sin((river.travel+x)*.092)-river.bank;
  const cap=ease?10:expert?6.9:7.3;
  const steer=(v,delta)=>v+dt*(chase?clamp((ease?7:5.2)*delta-(ease?3.9:3.2)*v,-cap,cap):clamp(1.5*delta-1.87*v,-5.2,5.2));
  p.vx=steer(p.vx,x-p.x);p.vz=steer(p.vz,z-p.z-.19*bearing*p.x);p.vy=steer(p.vy,y-p.y);
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.y=clamp(p.y+p.vy*dt,low,highPod);
  if((p.y===highPod&&p.vy>0)||(p.y===low&&p.vy<0))p.vy=0;
  companionFlight(s,p,describe(s,j),j,t,dt,x,z);
  if(river){
   const centre=-1.9*Math.sin((river.travel+p.x)*.092)-river.bank;
   p.z=clamp(p.z,centre-river.margin,centre+river.margin);
  }
  p.speed=p.flight?Math.hypot(p.flight.speed,p.flight.vy):dot(s.speed+p.vx,p.vy,p.vz);
  p.oxygen=clamp(p.oxygen+dt*(s.depth-p.y-p.leap<1.25?32:-(.33+.019*p.speed)*(profiles[j].age<8?1.4:1)),0,100);
  p.energy=clamp(p.energy+dt*(p.speed>6||chase?-1.4:.38),0,100);
  p.activity=p.leap?'跃出':p.oxygen<12?'待换气':s.depth-p.y<1.25?'换气':chase?'追击':hunt?'包围':s.collect?'采集':signal&&s.targetMember===j?'应答':profiles[j].age<8?'随群':'巡游';
 }
 if((s.coast||t<e.returnUntil)&&!s.circuit&&!s.encounter&&!(s.iceField&&s.sonar<4))separateReturn(s,e,river);
 const captured=schoolStep(s,old,e,hunt,helpers);
 e.helpers=helpers;
 for(let group=0;group<4;group++){
  const [x,y,z]=c[group],danger=dot(x-2.5,y,z);
  if(choice){
   const last=old.agents[11+group].danger??danger;
   const reward=clamp(.1*(danger-last),-.7,.7)-.8*Number(captured>=0&&group===captured%4)-.08*Number(danger<4);
   policy(e,group+11,(pulse>.18?4:hunt?2:0)+Number(danger<6),reward);
   e.agents[group+11].danger=danger;
  }
 }
 if(choice)e.nextChoice=t+1.18;
 s.qEpisodes=e.training;
 s.podRole=e.pod[s.targetMember>=0&&s.targetMember<e.pod.length?s.targetMember:0].role;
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
