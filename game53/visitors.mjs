import {spiritVisitor} from './spirit-visitor.mjs';
// Fictional neighbouring groups. Each crossing belongs to the voyage
// clock, with group-specific formation, spacing and independent reactions.
const TAU=2*Math.PI;
export const groups=[
 {type:'Shelf',course:'encircle',speed:2.45,bulk:1.03,roster:[6.8,5.7,4.1,7.9,6.6,6.3,5.4,7.3]},
 {type:'Offshore',course:'transit',speed:3.62,bulk:.89,roster:[6.1,7.5,4.2,5.8,6.6,5.4,7.8,6.1,5.6,4.8]},
 {type:'Ice edge',course:'escort',speed:1.94,bulk:1.11,roster:[6.3,3.8,5.8,4.3,7.5,6.6]}
];
// Positions are relative to the swimmer, like the home pod. Recover the
// through-water tangent before heading the +X nose towards positive Z.
function face(s,p){
 p.vx+=(s.speed||0)*Math.cos(s.pitch||0);
 p.yaw=Math.atan2(p.vz,p.vx);
 p.speed=Math.min(10,Math.hypot(p.vx,p.vy,p.vz));
 return p
}
export function otherPods(s){
 if(s.filmtime!=null||s.river||s.beachRun||s.encounter||s.crawling||s.jellyShow||s.depth>205||s.bottom-s.depth<10||s.depth<.1||s.airHeight>0)return null;
 const type=Math.abs(s.lat)>=56?2:s.bottom<260?0:1,group=groups[type];
 const timed=s.seconds-(s.visitStart??-100);
 const clock=s.seconds+(type===1?41:19*type),demo=timed>=0&&timed<40;
 const age=demo?timed+6:clock%94;
 if(!demo){
  const guest=spiritVisitor(s,age,Math.floor(clock/94));
  if(guest){face(s,guest.list[0]);return guest}
 }
 if(age>46)return null;
 // C1 arrival and departure prevent oversized velocities on entry.
 const edge=Math.max(0,1-Math.min(age,46-age)/10);
 const approach=28*edge**2*(3-2*edge);
 const approachRate=16.8*edge*(1-edge)*(age<23?-1:1);
 const list=group.roster.map((length,i)=>{
  const calf=length<4.5,male=length>=7,phase=i*TAU/group.roster.length,lag=s.sonar-(.34+.094*i);
  const signal=lag>0&&lag<3.6?Math.PI*lag/3.6:0;
  const alarm=Math.sin(signal)**2,answer=Math.sin(2*signal)*Math.PI/3.6;
  const cadence=.65+group.speed/10,active=age*cadence+phase;
  const back=-12-approach-2.4*alarm,drift=-approachRate-2.4*answer;
  let x,z,vx,vz,turn,heave,vy;
  if(type===0){
   const a=phase+age*.29,r=6.74+.92*Math.sin(.57*age),dr=.92*.57*Math.cos(.57*age);
   x=r*Math.sin(a);z=back-2.4+r*Math.cos(a);
   vx=dr*Math.sin(a)+.29*r*Math.cos(a);
   vz=dr*Math.cos(a)-.29*r*Math.sin(a)+drift;
   turn=-.61;heave=.47*Math.sin(a*2);vy=.47*.58*Math.cos(a*2);
  }else if(type===1){
   x=(i%5-2)*6.4+12-.55*age+(i>=5?2.1:0);z=back-6*Math.floor(i/5)+.78*Math.cos(active*.56);
   vx=-.55;vz=drift-.78*.56*cadence*Math.sin(active*.56);
   turn=.16*Math.cos(active*.56);heave=.47*Math.cos(active);vy=-.47*cadence*Math.sin(active);
  }else{
   x=(Math.floor(i/2)-1)*7.2+(i%2?1.32:0)+1.23*Math.sin(age*.26);
   z=back+(i%2?1.86:-1.86)+.43*Math.cos(active);
   vx=1.23*.26*Math.cos(age*.26);vz=drift-.43*cadence*Math.sin(active);
   const dive=age*.65+Math.floor(i/2);
   turn=.22*Math.sin(age*.28+phase*.31);heave=.34*Math.cos(dive);vy=-.34*.65*Math.sin(dive);
  }
  const free=1.62+heave*1.8+.78*Math.sin(phase)+alarm*.65,y=Math.min(s.depth-2.27,free);
  vy=y<free?0:vy*1.8+answer*.65;
  return face(s,{length,fin:male?1.53+.12*Math.cos(phase):calf?.36:.76+.12*Math.sin(phase),male,calf,x,y,z,vx,vy,vz,turn:turn+.45*alarm,
   phase:phase*3.2+age*(2.12+group.speed*.29+3/length)+alarm,oxygen:80+16*Math.cos(age*.048+i),energy:83+11*Math.sin(active*.12),
   activity:alarm>.45?'应答':group.course,prey:type===0&&Math.cos(active)>.66?0:-1,alarm});
 });
 return {...group,typeId:type,list};
}
