// All encounter state is copy-on-write so ten seconds of voyage history
// retain the opponent, moving fronts, and the precise timing of each input.
const clamp=x=>Math.max(0,Math.min(1,x));
export function startDuel(s){
 s.encounter={time:0,cycle:0,period:5.2,health:1,locks:0,stage:0,age:s.age,
  shot:-10,contact:-10,answer:false,impact:-10,load:.25,result:'',last:0};
 s.epochShift=0;s.orbit=[0,.12];s.view=3;s.pod=false;s.hunt=false;s.collect=false;s.follow=false;s.layer=0;s.species=0;
}
export function fire(s){
 const b=s.encounter;
 if(!b||b.result||s.rewind||b.time-b.shot<.78||b.answer)return false;
 // A returning pulse must meet the inward-moving front before it reaches
 // the rostrum. The moving target changes the interception point.
 const phase=b.cycle/b.period,contact=phase>=.49&&phase<=.87;
 s.encounter={...b,shot:b.time,answer:contact,contact:contact?b.time+(1-phase)*b.period*.5:-10,
  health:clamp(b.health-(contact?0:.045)),last:contact?1:-1};
 s.sonar=0;return true
}
export function encounterStep(s,h){
 const old=s.encounter;
 if(!old||old.result)return;
 const b={...old};s.encounter=b;
 b.time+=h;b.cycle+=h;
 b.load=clamp(.14+.32*Math.min(1,s.pressure/200)+.26*(s.oceanState?.rough||0)+.16*b.stage+.11*(1-b.health));
 if(b.answer&&b.contact>=0&&b.time>=b.contact){
  b.impact=b.time;b.contact=-10;b.locks++;b.health=clamp(b.health+.09);
  if(b.locks>=6){b.result='won';b.health=1}
 }
 if(b.cycle>=b.period&&!b.result){
  if(!b.answer){b.health=clamp(b.health-.23-.105*b.load);b.last=-2;b.impact=b.time}
  b.stage=Math.min(2,Math.floor(b.locks/2));b.cycle-=b.period;b.answer=false;b.last=0;
  b.period=5.2-.59*b.stage-.36*b.load;
  // Alternate large epoch excursions with short ones. The underlying
  // palaeogeographic raster is always the same 15 Ma reference.
  const span=b.stage===2?1000000:100000;
  const delta=(s.age>=16400000||s.age>13500000&&Math.sin(b.time*.49)<0?-1:1)*span;
  s.age+=delta;s.lastAge=s.age;s.epochShift=(s.age-b.age)/100000;
 }
 if(!b.health||s.depth<2||s.crawling)b.result='lost';
 if(b.result){s.nextJump=s.time+12;if(b.result==='won'){s.age=b.age;s.epochShift=0;s.crystals=Math.min(5,s.crystals+1)}}
}
