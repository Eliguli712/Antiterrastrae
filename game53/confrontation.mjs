import {advanceBoundary,apothem} from './patrol.mjs';
// Echo timing is stretched into playable phrases. Positions are in metres,
// relative to the player's local forward, up and starboard axes.
const clamp=x=>Math.max(0,Math.min(1,x));
export function startDuel(s,override='auto'){
 const rank=s.rank||0, trial=s.trial||0;
 const campaign=rank<3?0:(rank-3)%4+1,style=s.spirit||0;
 const foe=+override===1?0:+override===2?5:campaign;
 const rigId=foe===5?2:foe===2?0:1;
 const opponent=['Zygophyseter','Schwarzschielde','Orcinus · Echo','Zygophyseter','Styx','Pseudomacrosqualodelphis · proxy'][foe];
 s.circuit=null;s.fix=null;s.rawOxygen=s.oxygen;
 s.encounter={origin:{lon:s.lon,lat:s.lat},bounds:{x:0,y:0,air:s.oxygen,edge:0,margin:apothem,along:apothem},rank,trial,foe,rigId,style,opponent,goal:rank<3?3+rank:6,time:0,cycle:0,period:5.2-.2*Math.min(rank,6),health:1,locks:0,stage:0,age:s.age,
  shot:-10,contact:-10,answer:false,impact:-10,load:.25,result:'',last:0,
  adaptation:0,impactAt:0,blocked:false,
  rally:-10,chain:0,evaded:0,heading:s.heading,x:13,y:1,z:-3,order:0,guard:0,flank:0,turn:0,hit:null};
 Object.assign(s,{epochShift:0,orbit:[0,.12],view:3,pod:true,hunt:false,collect:false,
  follow:false,layer:0,species:s.spiritRig||0,travelScale:1,jellyShow:false,solo:false,surface:false,
  breathRequest:false,auto:false,targetDepth:s.depth,routeStatus:'',lensDistance:11});
}
export function flank(s){
 const b=s.encounter;
 if(!b||b.result||s.rewind||b.answer||b.time-b.rally<(b.style===2?4:5.6)||b.cycle>.69*b.period||s.eco.pod.length<2)return false;
 s.encounter={...b,rally:b.time,order:1,flank:Math.sign(b.z)||1};s.sonar=0;return true
}
export function windowAt(b){
 const assist=b.guard>.28;
 const learned=.022*Math.min(4,b.rank)+(b.style===1?.026:0),delta=.045*Math.sin(b.trial*3.1+b.locks*2.1);
 const open=assist?.32-learned:.49+.045*b.stage+delta-learned;
 const close=Math.min(.96,assist?.925:.87-.04*b.stage+delta+learned);
 // Antifragility opens the next counter earlier without moving its deadline.
 return [open-(close-open)*(b.adaptation||0)/100,close]
}
// Distance along the line between the two mouths. The timing strip and
// the chamber use the same coordinates, with the player at zero.
export function fronts(b){
 const q=clamp(b.cycle/b.period),age=b.time-b.shot;
 const [open,close]=windowAt(b);
 const met=b.answer&&b.contact<0;
 const reply=!met&&age>=0&&age<=b.cycle+.0001&&(b.answer||age<.52);
 return {q,shock:1-q,reply:clamp(age/b.period),incoming:!met,outgoing:reply,
  left:1-close,right:1-open,live:!b.result&&!b.answer&&q>=open&&q<=close&&age>=.52,
  impact:Math.exp(-Math.max(0,b.time-b.impact)*2.66)}
}
export function fire(s){
 const b=s.encounter;
 if(!b||b.result||s.rewind||b.time-b.shot<.52||b.answer)return false;
 const phase=b.cycle/b.period,[a,z]=windowAt(b),contact=phase>=a&&phase<=z;
 s.encounter={...b,shot:b.time,answer:contact,contact:contact?b.time+(1-phase)*b.period*.5:-10,
  health:clamp(b.health-(contact?0:.035)),last:contact?1:-1};
 s.sonar=0;return true
}
export function encounterStep(s,h){
 const old=s.encounter;
 if(!old||old.result)return;
 const b={...old};s.encounter=b;
 b.time+=h;b.cycle+=h;
 const t=b.time,q=b.cycle/b.period;
 b.load=clamp((b.foe===1?.32:.14)+.32*Math.min(1,s.pressure/415)+.26*(s.oceanState?.rough||0)+.16*b.stage+.11*(1-b.health));
 b.guard=b.order?clamp((t-b.rally)*(b.style===2?3.6:2.2)):0;
 b.turn=.78*Math.sin(.84*t)+.22*Math.sin(1.31*t)+.23*Math.sin(b.heading-s.heading);
 b.x=12.8+1.57*Math.cos(t*1.34)-1.65*Math.sin(q*Math.PI)**4-1.2*Number(!!s.dashing)+.9*b.guard;
 b.y=1.6*Math.sin(.92*t)-1.5*s.pitch+.48;
 b.z=(b.foe===2?-3.2*s.turn:b.foe===4?2*Math.sin(t*2.1):-2.1)+4.5*b.turn-1.3*b.flank*b.guard;
 if(q>.65&&q<1&&!b.answer){
  const flee=s.dashing&&(Math.abs(s.turn)>.34||Math.abs(s.pitch)>.23||Math.abs(s.rollRate)>1.55);
  if(flee)b.evaded=clamp(b.evaded+h*(b.style===3?4.6:3.4));
 }
 if(b.answer&&b.contact>=0&&b.time>=b.contact){
  b.impactAt=(b.contact-b.shot)/b.period;
  b.impact=b.time;b.contact=-10;b.chain++;b.locks++;b.health=clamp(b.health+.058+.06*b.guard);
  b.hit=[2.61+(b.x-5.8)*b.impactAt,b.y*b.impactAt,b.z*b.impactAt];
  b.blocked=true;
  if(b.locks>=b.goal){b.result='won';b.health=1}
 }
 if(b.cycle>=b.period&&!b.result){
  if(!b.answer){
   b.chain=0;b.last=b.evaded>=.86?2:-2;b.impact=b.time;b.hit=[2.61,0,0];
   b.impactAt=0;b.blocked=false;
   const shock=(1-b.evaded)*(1-(b.style===4?.75:.52)*b.guard);
   b.health=clamp(b.health-(.23+.105*b.load)*shock);
   if(b.health)b.adaptation=Math.min(30,(b.adaptation||0)+Math.round(10*shock))
  }else b.last=0;
  b.stage=Math.min(2,Math.floor(b.locks/2)+Math.floor(b.rank/3));b.cycle-=b.period;b.answer=false;
  if(b.rank>2&&!b.order)b.health=clamp(b.health-(b.foe===1?.055:.018));
  b.guard=0;b.order=0;b.evaded=0;b.period=5.2-.59*b.stage-.36*b.load-.14*Math.min(b.rank,7)+.19*Math.sin(b.locks*2.2+b.trial);

  const span=b.stage===2?1000000:100000;
  const delta=(s.age>=16400000||s.age>13500000&&Math.sin(b.time*.49)<0?-1:1)*span;
  s.age+=delta;s.lastAge=s.age;s.epochShift=(s.age-b.age)/100000;
 }
 // A broken guard costs breath. Any direction remains a viable exit.
 const loss=Math.min(19,Math.max(0,old.health-b.health)*48);
 s.rawOxygen=Math.min(s.rawOxygen??s.oxygen,s.oxygen)-loss;s.oxygen-=loss;
 if(!b.health)b.health=.22;
 if(s.crawling||b.result&&s.oxygen<=0)b.result='lost';
 s.oxygen=Math.max(0,s.oxygen);s.airSeconds=s.oxygen*s.breathMinutes*.6;
 if(b.result){s.nextJump=s.time+12;if(b.result==='won'){s.age=b.age;s.epochShift=0;s.crystals=Math.min(5,s.crystals+1)}}
}
export function finishCrossing(s){
 const b=s.encounter;
 if(!b||b.result||!b.origin)return;
 const result=advanceBoundary(s,b);
 if(!result)return;
 b.result=result;b.escaped=result==='won';s.nextJump=s.time+12;
 if(b.escaped){
  s.age=b.age;s.epochShift=0;s.crystals=Math.min(5,s.crystals+1)
 }
}
