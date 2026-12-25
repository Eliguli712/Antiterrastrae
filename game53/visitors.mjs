// Fictional neighbouring groups. Each crossing belongs to the voyage
// clock, with group-specific formation, spacing and independent reactions.
const TAU=2*Math.PI;
export const groups=[
 {type:'Shelf',course:'encircle',speed:2.45,bulk:1.03,roster:[6.8,5.7,4.1,7.9,6.6,6.3,5.4,7.3]},
 {type:'Offshore',course:'transit',speed:3.62,bulk:.89,roster:[6.1,7.5,4.2,5.8,6.6,5.4,7.8,6.1,5.6,4.8]},
 {type:'Ice edge',course:'escort',speed:1.94,bulk:1.11,roster:[6.3,3.8,5.8,4.3,7.5,6.6]}
];
export function otherPods(s){
 if(s.filmtime!=null||s.river||s.beachRun||s.encounter||s.crawling||s.jellyShow||s.depth>205||s.bottom-s.depth<10||s.depth<.1||s.airHeight>0)return null;
 const type=Math.abs(s.lat)>=56?2:s.bottom<260?0:1,group=groups[type];
 const timed=s.seconds-(s.visitStart??-100);
 const age=timed>=0&&timed<40?timed+6:(s.seconds+(type===1?41:19*type))%94;
 if(age>46)return null;
 const approach=28*Math.exp(-.46*Math.min(age,46-age));
 const list=group.roster.map((length,i)=>{
  const calf=length<4.5,male=length>=7,phase=i*TAU/group.roster.length,lag=s.sonar-(.34+.094*i);
  const alarm=lag>0&&lag<3.6?Math.sin(Math.PI*lag/3.6)**2:0;
  const active=age*(.65+group.speed/10)+phase;
  const back=-12-approach-2.4*alarm;
  let x,z,yaw,turn,vy;
  if(type===0){ // A tightening hunting ring on the shelf
   const a=phase+age*.29,r=6.74+.92*Math.sin(.57*age);
   x=r*Math.sin(a);z=back-2.4+r*Math.cos(a);
   yaw=a;turn=.61;vy=.47*Math.sin(a*2);
  }else if(type===1){ // Two staggered lines cross a pelagic channel
   x=(i%5-2)*6.4+12-.55*age+(i>=5?2.1:0);z=back-6*Math.floor(i/5)+.78*Math.cos(active*.56);
   yaw=Math.PI+.13*Math.sin(active*.56);turn=.16*Math.cos(active*.56);vy=.47*Math.cos(active);
  }else{ // Pairs on the ice margin, the smaller members tucked inside
   x=(Math.floor(i/2)-1)*7.2+(i%2?1.32:0)+1.23*Math.sin(age*.26);
   z=back+(i%2?1.86:-1.86)+.43*Math.cos(active);
   yaw=.24*Math.cos(age*.28+phase*.31);turn=.22*Math.sin(age*.28+phase*.31);vy=.34*Math.cos(age*.65+Math.floor(i/2));
  }
  const y=Math.min(s.depth-2.27,1.62+vy*1.8+.78*Math.sin(phase)+alarm*.65);
  const speed=group.speed+.38*Math.sin(active)+alarm*(calf?.79:1.51);
  return {length,fin:male?1.53+.12*Math.cos(phase):calf?.36:.76+.12*Math.sin(phase),male,calf,x,y,z,yaw:yaw+.43*alarm,turn:turn+.45*alarm,vy,
   speed,phase:phase*3.2+age*(2.12+group.speed*.29+3/length)+alarm,oxygen:80+16*Math.cos(age*.048+i),energy:83+11*Math.sin(active*.12),
   activity:alarm>.45?'应答':group.course,prey:type===0&&Math.cos(active)>.66?0:-1,alarm};
 });
 return {...group,typeId:type,list};
}
