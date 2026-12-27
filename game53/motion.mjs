// Body coordinates follow Antiterrastrae applyWhaleTransform/bendY/bendZ.
// Depth is metres below the free surface. Vertical flow is positive downward.
import {gait} from './swimming.mjs';
import {launch,fly} from './flight.mjs';
import {describe} from './pod.mjs';
import {trim} from './policy.mjs';
import {surfaceDecision} from './respiration.mjs';
import {nursery,updateEcology} from './ecology.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),tau=2*Math.PI;
const near=(x,y,k,h)=>x+(y-x)*(-Math.expm1(-k*h));
export function createSwimmer(){
 return {flowCloak:0,liftTime:0,liftRest:0,steadyTime:0,flowArmed:false,flowAllowed:false,huntTier:1,fishScan:null,preyKind:-1,reserve:false,charge:0,burst:0,burstSpeed:0,roll:0,rollRate:0,hit:0,skin:.12,sonar:99,deep:false,pod:true,kelp:0,crystals:0,view:0,orbit:[0,0],day:.32,sun:.91,envTemp:21,depth:6,heading:0,speed:2.9,oxygen:100,pressure:1.595,phase:0,auto:false,
   turn:0,pitch:0,accel:0,breathing:false,breathTimer:0,breaths:0,
   evolved:false,breathMinutes:4,diveSeconds:0,airSeconds:240,inverted:false,
   flight:null,airStep:null,lastArc:null,launchPower:0,elevator:0,rudder:0,dashing:false,breathRequest:false,iceBlocked:false,lastLaunch:-99,entry:0,airTrim:0,takeoff:0,flightPitch:0,breachReady:false,pilotLaunches:0,breachCount:0,breach:0,breachAge:-10,launchSpeed:0,airHeight:0,splash:0,breachHeld:false,
   eco:nursery(),hunt:false,collect:false,follow:false,controlled:-1,targetMember:-1,podRole:'scout',
   catches:0,crystalCount:0,qEpisodes:0,vent:0,singularity:0,shore:0,
   surface:false,seconds:0,decision:0,targetPitch:0,verticalFlow:0,verticalSpeed:0,
   flow:0,idle:0,blur:0,amplitude:0.05,stroke:0,effort:0,targetDepth:6}
}
export function spine(s,u){
 u=clamp(u,0,1);
 // The torso initiates the stroke, followed by the narrower caudal stock.
 // Whole harmonics keep both curvature and velocity continuous at 2π.
 const style=gait(s);
 const g=Math.max(0,(u-.198)/.802),h=Math.max(0,(u-.14)/.86);
 const a=s.phase-u*(5.15+(1.28+style.delay)*u),v=g*g*(2.-g);
 const lag=clamp((s.rollRate||0)*.25,-1,1);
 // Small cervical deflection at the head/shoulder junction, shared by
 // skin, axial skeleton and pectoral girdle via the arclength solve.
 const neck=Math.sin(Math.PI*clamp(u/.285,0,1))**2;
 return {y:neck*.0024*Math.sin(s.phase-.43)+s.amplitude*v*(.934*Math.sin(a)-.066*Math.sin(2*a)),
         z:.0048*neck*(s.turn||0)+h*h*style.bend*((.032+.0035*Math.sin(a))*(s.turn||0)+.005*lag*Math.cos(a))};
}
// Solve for the remaining longitudinal component, preserving each segment's
// arclength. The first channel stores shortening relative to the bind pose.
export function fitSpine(s,joints){
 const length=7.8,ds=length/(joints.length-1);
 let lastY=0,lastZ=0,shortening=0;
 for(let i=0;i<joints.length;i++){
  const p=spine(s,i/(joints.length-1)),y=length*p.y,z=length*p.z;
  const d2=(y-lastY)**2+(z-lastZ)**2;
  shortening+=ds-Math.sqrt(Math.max(0,ds*ds-d2));
  joints[i].set(shortening,y,z);lastY=y;lastZ=z;
 }
}
export function step(s,dt,input={},env={}){
 if(!(dt>0)||!Number.isFinite(dt))return s;
 const style=gait(s);
 const active=input.left||input.right||input.up||input.down||input.breath||input.charge||input.dash||input.breatheOnce||input.roll||input.breach||s.flowArmed;
 const evolved=!!(input.evolved??s.evolved);
 s.breathMinutes=evolved?clamp(Number(input.breathMinutes??(s.evolved?s.breathMinutes:19))||19,2,30):4;
 s.evolved=evolved;s.inverted=input.invert??s.inverted;
 for(const name of ['hunt','collect','targetMember','follow'])if(input[name]!==undefined)s[name]=input[name];
 if(s.hunt||s.collect)s.pod=true;
 const budget=s.breathMinutes*60;
 s.idle=active?0:Math.max(0,input.idle??(s.idle+dt));
 const auto=s.idle>=45;
 if(auto!==s.auto){s.decision=0;s.surface=false;s.auto=auto}
 const bottom=Math.max(0,Number.isFinite(env.bottom)?env.bottom-(s.river?1.35:1):4000);
 const duel=s.encounter&&!s.encounter.result;
 const flow=clamp(Number.isFinite(env.flow)?env.flow:0,-6,6);
 const n=Math.ceil(dt/.05),h=dt/n;
 for(let j=0;j<n;j++){
  s.seconds+=h;
  s.flow=near(s.flow,flow,2.5,h);
  const current=clamp(env.verticalFlow??(.13*s.flow*Math.sin(.17*s.seconds+s.heading)),-.33,.33);
  s.verticalFlow=current;
  // Time to surface integrates the same depth-dependent vertical scale as
  // movement. Leave an explicit steering and current reserve before ascent.
  const path=5*Math.log1p(Math.min(s.depth,45)/5)+Math.max(0,s.depth-45)*.1;
  const reserve=6.2+path/(4.6*Math.sin(.67)-.33);
  if(s.oxygen*budget*.01<=reserve)s.reserve=true;
  if(s.oxygen>99.8&&s.breathTimer<=0)s.reserve=false;
  if(input.breatheOnce&&j===0)s.breathRequest=true;
  if(input.down||input.dash||s.breathTimer>0||(s.oxygen>=99.8&&s.depth<=.48))s.breathRequest=false;
  s.smartVent=surfaceDecision(s,input,env.iceBlocked);
  if(s.smartVent)s.breathRequest=true;
  s.surface=s.reserve||!!input.breath||s.breathRequest;
  if(duel){
   s.reserve=s.breathRequest=s.surface=s.smartVent=s.breathing=false;
   s.breathTimer=0;
  }
  const elevator=Number(!!input.up)-Number(!!input.down);
  const manual=Number(!!input.right)-Number(!!input.left);
  s.iceBlocked=!!env.iceBlocked;
  s.dashing=!!input.dash&&!s.surface&&!s.crawling&&!s.breathing;
  s.entry=Math.max(0,s.entry-h);
  s.breachReady=s.depth<=2.4&&!s.flight&&!s.reserve&&s.oxygen>7&&s.entry<.23&&!s.crawling&&!s.iceBlocked&&!s.beachRun;
  const repeat=s.dashing&&elevator>0;
  if(((input.breach&&!s.breachHeld)||repeat)&&s.breachReady){
   const power=repeat?1:Math.max(s.charge,s.burst>0?clamp((s.burstSpeed-13.7)/4.2,0,1):0);
   s.flight=launch(describe(s,-1),power,s.heading,s.turn);
   s.launchPower=power;s.launchSpeed=s.flight.lift;s.airTrim=0;s.entry=0;
   s.takeoff=s.depth/s.launchSpeed;s.breachAge=0;s.lastLaunch=s.seconds-h+s.takeoff;
   s.breachCount++;s.pilotLaunches++;s.breachReady=false;s.breathTimer=0;s.breathing=false;s.breathRequest=false;
   s.burst=.84+.42*power;s.burstSpeed=s.flight.speed;s.charge=0;
  }
  s.breachHeld=!!input.breach;s.splash=Math.max(0,s.splash-1.6*h);
  s.airStep=null;s.elevator=elevator;s.rudder=manual;
  if(s.flight){
   s.breachAge+=h;
   const a=Math.min(h,s.breachAge-s.takeoff);
   if(a>0){
    const prev=s.flight,f=fly(prev,a,elevator,manual);
    s.airStep={north:f.x-prev.x,east:f.z-prev.z};
    s.flight=f;s.heading=f.heading;s.turn=f.turn;
    s.airHeight=f.y;s.breach=clamp(f.y/(f.lift*f.lift/19.62),0,1);
    if(f.landed){
     s.lastArc=f;s.flight=null;s.splash=1;s.breachAge=-10;s.entry=.52;
     s.pitch=clamp(-.46+.53*s.airTrim,-.86,-.09);s.airHeight=0;s.breach=0;
    }
   }
  }
  const flying=!!s.flight;
  s.airTrim=near(s.airTrim,flying?.57*elevator:0,9.3,h);
  const pathPitch=flying?Math.atan2(s.flight.vy,s.flight.speed*.65):0;
  s.flightPitch=near(s.flightPitch,flying?clamp(pathPitch+s.airTrim,-1.49,1.49):0,flying?12:7.4,h);
  s.burst=Math.max(0,s.burst-h);
  if(s.dashing&&!flying){s.burst=.16;s.burstSpeed=17.9*style.thrust;s.charge=0}
  if(input.charge&&!flying&&!s.surface&&!s.burst&&!s.breathing)s.charge=Math.min(1,s.charge+h/1.8);
  else if(s.charge){
    if(!s.surface){s.burst=.85+.65*s.charge;s.burstSpeed=13.7+4.2*s.charge;s.oxygen=Math.max(0,s.oxygen-2.4*s.charge)}
    s.charge=0;
  }
  if(s.surface)s.burst=0;
  s.hit=s.burst?Math.min(1,s.burst*3):Math.max(0,s.hit-h*3);
  s.sonar+=h;
  s.day=(.32+s.seconds/360)%1;
  s.sun=.5-.5*Math.cos(tau*s.day);
  s.envTemp=3+18/(1+Math.exp((s.depth-165)/38))+2*s.sun*Math.exp(-s.depth/90);
  s.skin=near(s.skin,clamp(.08+.20*s.sun+.28*s.hit+.32*Math.exp(-s.sonar)+.18*Math.abs(Math.sin(s.roll)),0,1),4,h);
  if(!flying&&s.breathTimer<=0&&!s.iceBlocked&&s.surface&&s.depth<=.48&&s.airHeight===0&&s.oxygen<99.8){
   s.breathTimer=2.4;s.breaths++;s.decision=0;
  }
  s.breathing=s.breathTimer>0;
  const companion=!s.crawling&&s.follow&&s.pod?s.eco.pod[s.targetMember]:null;
  const delta=input.heading-s.heading;
  const demand=Number.isFinite(input.heading)?
   clamp(3.4*Math.atan2(Math.sin(delta),Math.cos(delta))/(.59+.092*s.speed),-1,1):input.steer;
  const turn=manual||(demand??(companion?clamp(.12*companion.z,-.7,.7):s.auto?
   clamp(.27*Math.sin(.13*s.seconds)+.18*Math.sin(.29*s.seconds)-.085*s.flow,-.65,.65):0));
  if(!flying&&!s.airStep)s.turn=near(s.turn,turn,(manual?6.6:4.3)*style.steer,h);
  const yawRate=s.turn*(flying?s.flight.agility:(.59+.092*s.speed)*style.turn);
  if(!flying&&!s.airStep)s.heading=(s.heading+h*yawRate+tau)%tau;
  // Lean into lateral acceleration, then damp rotation with the flippers.
  // Exact critically-damped update for a piecewise constant target bank.
  const bank=clamp(Math.atan(.76*s.speed*yawRate/9.81),-.42,.42)+.136*s.turn;
  const target=(s.inverted?Math.PI:0)+clamp(1.38*(input.roll||0)+bank+(s.burst?.145*Math.sin(2*s.phase):0),-1.64,1.64);
  if(flying||input.continuous){
   const desired=(input.roll||0)*(flying?5.3:3.25)*style.roll+.68*s.turn;
   const prev=s.rollRate;s.rollRate=near(prev,desired,10,h);
   s.roll+=(prev+s.rollRate)*.5*h;
  }else{
  // Return to the nearest level attitude, never unwind a completed barrel roll.
  const level=target+tau*Math.round((s.roll-target)/tau);
  const k=9.2,err=s.roll-level,w=(s.rollRate||0)+k*err,damp=Math.exp(-k*h);
  s.roll=level+(err+w*h)*damp;
  s.rollRate=(w-k*(err+w*h))*damp;
  }
  const surface=s.surface||s.breathing;
  s.targetDepth=surface?0:Math.max(0,Math.min(.69*bottom,14+8*Math.sin(s.seconds*.067)+4*Math.cos(s.seconds*.112)));
  s.decision-=h;
  if(!s.auto){
   s.targetPitch=surface?.67:.57*(Number(!!input.up)-Number(!!input.down));
   if(!surface&&!input.up&&!input.down&&companion)s.targetPitch=clamp(companion.y*.11,-.3,.3);
  } else if(s.decision<=0||surface){
   s.targetPitch=surface?.67:clamp(trim(s.targetDepth-s.depth,s.pitch,current),-.45,.45);
   s.decision=.6;
  }
  const clearance=bottom-s.depth;
  if(s.river&&!flying&&!surface){
   // Begin trim before the flukes hit the bed. Keep horizontal thrust and
   // allow an immediate climb even with the downward control still held.
   const brake=1.15+.27*s.speed;
   const room=clamp((clearance-.36)/brake,0,1);
   if(s.targetPitch<0)s.targetPitch*=room*room;
   if(clearance<.64)s.targetPitch=Math.max(s.targetPitch,.30*clamp((.64-clearance)/.64,0,1));
  }else if(clearance<=.35&&s.targetPitch<0)s.targetPitch=0;
  const effort=clamp(.42+.35*Math.abs(s.targetPitch)+.23*Math.abs(s.turn)+.055*Math.abs(s.flow),0,1);
  const commanded=Number.isFinite(input.cruise)?clamp(input.cruise,0,17.9):1.75+2.62*effort;
  const targetSpeed=s.breathing?1.55:surface?4.6:commanded;
  const prev=s.speed;
  s.speed=flying?s.flight.speed:s.burst?(s.species?near(s.speed,s.burstSpeed,8*style.accelerate,h):s.burstSpeed):s.charge?4.5+3*s.charge:near(s.speed,targetSpeed,1.5*style.accelerate,h);
  s.accel=near(s.accel,(s.speed-prev)/h,3.9,h);
  s.pitch=near(s.pitch,flying?0:s.depth<.08&&s.targetPitch>0?0:s.targetPitch,flying?7:(elevator?5.8:3.4)*style.pitch,h);
  // A learned, fictional hydrodynamic move. Wind up in level trim, then
  // sustain a finite up-current. It cannot launch, bypass ice or refill O2.
  s.liftRest=Math.max(0,s.liftRest-h);
  const immersed=!s.crawling&&!flying&&!surface&&!s.airStep&&!s.iceBlocked&&s.depth>1.1;
  const balanced=immersed&&!s.burst&&s.speed>=2.35&&s.speed<5&&Math.abs(s.pitch)<.15&&
   Math.abs(s.turn)<.22&&Math.abs(Math.sin(s.roll*.5))<.17&&!input.roll&&!elevator&&!manual;
  if(!s.flowAllowed||!immersed||s.liftRest>0||input.down||input.dash)s.flowArmed=false;
  if(s.flowArmed&&s.liftTime<=0){
   s.steadyTime=clamp(s.steadyTime+h*(balanced?1:-2),0,2.4);
   if(s.steadyTime>=2.4)s.liftTime=6;
  }
  if(s.liftTime>0){
   s.liftTime=s.flowArmed?Math.max(0,s.liftTime-h):0;
   if(!s.liftTime){s.flowArmed=false;s.liftRest=9}
  }
  if(!s.flowArmed)s.steadyTime=0;
  const envelope=s.liftTime?Math.min(1,s.liftTime/.55):.35*s.steadyTime/2.4;
  s.flowCloak=immersed?near(s.flowCloak,envelope,5,h):0;
  if(s.flowCloak<.001&&!s.flowArmed)s.flowCloak=0;
  const lift=s.liftTime>0?s.flowCloak*(1.14+.12*Math.min(3,Math.abs(s.flow))):0;
  const last=s.depth;
  let descent=current-lift-s.speed*Math.sin(s.pitch)*(s.river?1:1+9*clamp(last/45,0,1));
  if(s.river&&!flying)descent=Math.min(descent,1.9*(clearance-.37));
  s.depth=flying?Math.max(0,(s.takeoff-s.breachAge)*s.launchSpeed):s.breathing?0:clamp(last+h*descent,0,bottom);
  s.deep=s.depth>=700;
  s.vent=clamp((s.depth-2300)/180,0,1);
  s.singularity=s.vent*clamp(.56+.31*Math.sin(.34*s.seconds)+.23*s.hit,0,1);
  s.shore=s.river?1:clamp((72-bottom)/55,0,1);
  s.kelp=clamp((170-bottom)/105,0,1)*clamp((74-s.depth)/36,0,1);
  s.verticalSpeed=(s.depth-last)/h;
  s.pressure=1+1025*9.80665*s.depth/101325;
  if(s.breathing){
   s.breathTimer=Math.max(0,s.breathTimer-h);s.oxygen=Math.min(100,s.oxygen+h*42);s.diveSeconds=0;
  }else{
   const load=.926+.026*Math.min(8,s.speed)+.058*Math.abs(s.turn)+.11*s.hit;
   s.rawOxygen=s.oxygen-100*h*load/budget;s.oxygen=Math.max(0,s.rawOxygen);s.diveSeconds+=h;
  }
  s.airSeconds=s.oxygen*.01*budget;
  s.blur=near(s.blur,clamp((s.idle-12)/33,0,1)*.42+clamp((30-s.oxygen)/30,0,1)*.58,.72,h);
  s.effort=effort;
  const accN=clamp(s.accel*.42,-.45,1.2);
  const omega=2.2+Math.min(6,s.speed)*.30+accN*1.55;
  s.phase=(s.phase+h*style.cadence*Math.max(.6,omega))%tau;
  s.stroke=Math.sin(s.phase);
  const drive=.049+.016*effort+.017*accN+.008*s.hit;
  s.amplitude=near(s.amplitude,flying?.027:s.breathing?.018:clamp(drive*style.stroke,.032,.093),5.1,h);
  updateEcology(s);
 }
 return s;
}
