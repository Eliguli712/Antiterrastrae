// Body coordinates follow Antiterrastrae applyWhaleTransform/bendY/bendZ.
// Depth is metres below the free surface. Vertical flow is positive downward.
import {trim} from './policy.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),tau=2*Math.PI;
const near=(x,y,k,h)=>x+(y-x)*(-Math.expm1(-k*h));
export function createSwimmer(){
 return {reserve:false,charge:0,burst:0,burstSpeed:0,roll:0,hit:0,skin:.12,sonar:99,deep:false,pod:false,kelp:0,crystals:0,view:0,orbit:[0,0],day:.32,sun:.91,envTemp:21,depth:6,heading:0,speed:2.9,oxygen:100,pressure:1.595,phase:0,auto:false,
   turn:0,pitch:0,accel:0,breathing:false,breathTimer:0,breaths:0,
   surface:false,seconds:0,decision:0,targetPitch:0,verticalFlow:0,verticalSpeed:0,
   flow:0,idle:0,blur:0,amplitude:0.05,stroke:0,effort:0,targetDepth:6}
}
export function spine(s,u){
 u=clamp(u,0,1);
 const g=Math.max(0,(u-.30)/.70),h=Math.max(0,(u-.12)/.88);
 return {y:s.amplitude*g*g*Math.sin(s.phase-6.9*u),
         z:.030*s.turn*h*h*(1+.35*Math.sin(s.phase-4.2*u))}
}
export function step(s,dt,input={},env={}){
 if(!(dt>0)||!Number.isFinite(dt))return s;
 const active=input.left||input.right||input.up||input.down||input.breath;
 s.idle=active?0:Math.max(0,input.idle??(s.idle+dt));
 const auto=s.idle>=45;
 if(auto!==s.auto){s.decision=0;s.surface=false;s.auto=auto}
 const bottom=Math.max(0,Number.isFinite(env.bottom)?env.bottom-1.0:4000);
 const flow=clamp(Number.isFinite(env.flow)?env.flow:0,-6,6);
 const n=Math.ceil(dt/.05),h=dt/n;
 for(let j=0;j<n;j++){
  s.seconds+=h;
  s.flow=near(s.flow,flow,2.5,h);
  const current=clamp(env.verticalFlow??(.13*s.flow*Math.sin(.17*s.seconds+s.heading)),-.33,.33);
  s.verticalFlow=current;
  // The ascent reserve survives leaving idle mode. Vertical travel is
  // accelerated below the surface, independently of the speed readout.
  if(s.oxygen < 18+.041*s.depth)s.reserve=true;
  if(s.oxygen>99.8&&s.breathTimer<=0)s.reserve=false;
  s.surface=s.reserve||!!input.breath;
  s.burst=Math.max(0,s.burst-h);
  if(input.charge&&!s.surface&&!s.burst&&!s.breathing)s.charge=Math.min(1,s.charge+h/1.8);
  else if(s.charge){
    if(!s.surface){s.burst=.85+.65*s.charge;s.burstSpeed=13.7+4.2*s.charge;s.oxygen=Math.max(0,s.oxygen-2.4*s.charge)}
    s.charge=0;
  }
  if(s.surface)s.burst=0;
  s.hit=s.burst?Math.min(1,s.burst*3):Math.max(0,s.hit-h*3);
  s.sonar+=h;
  s.roll=near(s.roll,(input.roll||0)*1.38+.34*s.turn+(s.burst?.22*Math.sin(6*s.seconds):0),4.6,h);
  s.day=(.32+s.seconds/360)%1;
  s.sun=.5-.5*Math.cos(tau*s.day);
  s.envTemp=3+18/(1+Math.exp((s.depth-165)/38))+2*s.sun*Math.exp(-s.depth/90);
  s.skin=near(s.skin,clamp(.08+.20*s.sun+.28*s.hit+.32*Math.exp(-s.sonar)+.18*Math.abs(s.roll),0,1),4,h);
  if(s.breathTimer<=0&&s.surface&&s.depth<=.48&&s.oxygen<99.8){
   s.breathTimer=2.4;s.breaths++;s.decision=0;
  }
  s.breathing=s.breathTimer>0;
  const turn=input.steer??(s.auto?clamp(.27*Math.sin(.13*s.seconds)+.18*Math.sin(.29*s.seconds)-.085*s.flow,-.65,.65):
    Number(!!input.right)-Number(!!input.left));
  s.turn=near(s.turn,turn,3.0,h);
  s.heading=(s.heading+h*s.turn*(.49+.085*s.speed)+tau)%tau;
  const surface=s.surface||s.breathing;
  s.targetDepth=surface?0:Math.max(0,Math.min(.69*bottom,14+8*Math.sin(s.seconds*.067)+4*Math.cos(s.seconds*.112)));
  s.decision-=h;
  if(!s.auto){
   s.targetPitch=surface?.81:.73*(Number(!!input.up)-Number(!!input.down));
  } else if(s.decision<=0||surface){
   s.targetPitch=surface?.81:trim(s.targetDepth-s.depth,s.pitch,current);
   s.decision=.6;
  }
  if(s.depth>=bottom-.35&&s.targetPitch<0)s.targetPitch=0;
  const effort=clamp(.42+.35*Math.abs(s.targetPitch)+.23*Math.abs(s.turn)+.055*Math.abs(s.flow),0,1);
  const targetSpeed=s.breathing?1.55:surface?4.6:1.75+2.62*effort;
  const prev=s.speed;
  s.speed=s.burst?s.burstSpeed:s.charge?4.5+3*s.charge:near(s.speed,targetSpeed,1.5,h);
  s.accel=near(s.accel,(s.speed-prev)/h,3.9,h);
  s.pitch=near(s.pitch,s.depth<.08&&s.targetPitch>0?0:s.targetPitch,2.7,h);
  const last=s.depth;
  s.depth=s.breathing?0:clamp(last+h*(current-s.speed*Math.sin(s.pitch)*(1+9*clamp(last/45,0,1))),0,bottom);
  s.deep=s.depth>=700;
  s.kelp=clamp((170-bottom)/105,0,1)*clamp((74-s.depth)/36,0,1);
  s.verticalSpeed=(s.depth-last)/h;
  s.pressure=1+1025*9.80665*s.depth/101325;
  if(s.breathing){s.breathTimer=Math.max(0,s.breathTimer-h);s.oxygen=Math.min(100,s.oxygen+h*42)}
  else s.oxygen=Math.max(0,s.oxygen-h*(.62+.35*Math.min(1,s.speed/6)+.12*Math.abs(s.turn)));
  s.blur=near(s.blur,clamp((s.idle-12)/33,0,1)*.42+clamp((30-s.oxygen)/30,0,1)*.58,.72,h);
  s.effort=effort;
  const accN=clamp(s.accel*.42,-.45,1.2);
  const omega=2.2+Math.min(6,s.speed)*.30+accN*1.55;
  s.phase=(s.phase+h*Math.max(.6,omega))%tau;
  s.stroke=Math.sin(s.phase);
  s.amplitude=.05*(1+accN*.62);
 }
 return s;
}
