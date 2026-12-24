// Local metres, x north, z east, y above sea level. A controllable game
// trajectory, not a measured cetacean performance model. Shared by every
// swimmer, the instrument and the water-intersection calculation.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),tau=2*Math.PI;
export function launch(animal,power,heading,turn=0){
 const size=clamp(animal.length/7.8,.4,1.06);
 const lift=(6.18+3.52*power)*(.77+.23*size);
 return {x:0,z:0,y:0,vy:lift,lift,heading,turn,time:0,peak:0,range:0,
  speed:(13.7+4.2*power)*(.82+.18*size),agility:1.67+.57*(1-size)};
}
export function impact(f,trim){
 const g=9.81-2.35*Math.max(0,trim)-4.65*Math.min(0,trim);
 return {g,time:(f.vy+Math.sqrt(f.vy*f.vy+2*g*f.y))/g};
}
// Return a fresh state. Rewind snapshots and forecasts can safely share f.
export function fly(f,dt,trim,rudder){
 const {g,time}=impact(f,trim),h=Math.min(dt,time);
 const turn=rudder+(f.turn-rudder)*Math.exp(-11*h);
 const yaw=f.agility*(rudder*h+(f.turn-turn)/11),mid=f.heading+yaw*.5;
 const chord=f.speed*h*(Math.abs(yaw)<1e-6?1:2*Math.sin(yaw*.5)/yaw);
 const x=f.x+chord*Math.cos(mid),z=f.z+chord*Math.sin(mid);
 const apex=clamp(f.vy/g,0,h);
 return {...f,turn,x,z,range:Math.hypot(x,z),time:f.time+h,
  heading:(f.heading+yaw+tau)%tau,vy:f.vy-g*h,landed:dt>=time-1e-9,
  y:dt>=time?0:Math.max(0,f.y+h*(f.vy-.5*g*h)),
  peak:Math.max(f.peak,f.y+apex*(f.vy-.5*g*apex))};
}
export function forecast(f,trim=0,rudder=0){
 const time=impact(f,trim).time,points=[f];
 for(let i=1;i<=48;i++)points.push(fly(points[i-1],time/48,trim,rudder));
 const end=points.at(-1);
 return {time,range:end.range,peak:end.peak,points};
}
export function resetFlights(s){
 Object.assign(s,{flight:null,airStep:null,breachAge:-10,breach:0,lastLaunch:-99,flightPitch:0,entry:0,airTrim:0,splash:0,airHeight:0,breathRequest:false,dashing:false});
 const clear=p=>({...p,flight:null,jumpAt:null,leap:0,arc:0,seenLaunch:s.breachCount});
 s.eco={...s.eco,pod:s.eco.pod.map(clear),resting:Object.fromEntries(Object.entries(s.eco.resting||{}).map(([i,p])=>[i,clear(p)]))};
}

// A launch is a cue, not a shared pose clock. A follower can finish its
// current flight before reacting to the next call. Snapshots include the
// pending cue, local pose, absolute bearing and each animal's landing.
export function companionFlight(s,p,animal,j,t,dt,slotX,slotZ){
 if(s.crawling||s.iceBlocked||s.reserve||s.depth>4||p.oxygen<7){
  p.seenLaunch=s.breachCount;p.jumpAt=null;
 }else if(s.breachCount&&(p.seenLaunch??0)<s.breachCount&&s.seconds-s.lastLaunch<1.8){
  p.seenLaunch=s.breachCount;
  const range=Math.hypot(p.x,p.z),tick=Math.sin((j+7)*12.13+s.breachCount*5.01);
  const readiness=.42*p.oxygen/100+.37*p.energy/100+.27*Math.exp(-range/12)
    +.16*tick-.18*(animal.age<8)-.18*(p.prey>=0)+.12*(s.targetMember===j);
  const ready=readiness>.65&&s.depth-p.y<3.6&&!p.flight&&t>=(p.restUntil||0)&&!s.encounter;
  p.leapChoice=ready?(readiness>.88?'sync':'follow'):'hold';
  p.jumpAt=ready?s.lastLaunch+(readiness>.88?0:.16+.036*range+.04*(j%3)):null;
  p.power=clamp(s.launchPower*(.74+.26*readiness),0,1);
 }
 if(!p.flight&&p.jumpAt!=null&&t>=p.jumpAt&&t>=(p.restUntil||0)){
  const bearing=s.heading+Math.atan2(p.vz,Math.max(6,s.speed+p.vx));
  p.flight=launch(animal,p.power,bearing,s.turn);
  // Set take-off pace once using the preferred longitudinal spacing.
  // This prevents small animals falling permanently behind in a long run.
  p.flight.speed=clamp(p.flight.speed+.50*(slotX-p.x),10,18.6);
  p.launches=(p.launches||0)+1;p.jumpAt=null;p.airBase=s.depth-p.y;
 }
 if(!p.flight){p.leap=0;p.arc=0;return}
 // Steering in the player-centred local frame. Correct for the animal's own
 // offset and velocity while leaving the pilot's input in control.
 const f=p.flight,correction=clamp(.028*(slotZ-p.z)-.075*p.vz,-.28,.28);
 const u=clamp(s.rudder+correction,-1,1);
 const next=fly(f,dt,s.elevator,u),yaw=next.heading-s.heading;
 const approach=Math.min(1,5*next.time);
 const vx=next.speed*Math.cos(yaw)-s.speed,vz=next.speed*Math.sin(yaw);
 p.x+=dt*(vx-p.vx);p.z+=dt*(vz-p.vz);
 p.vx=vx;p.vz=vz;p.vy=0;
 // Work in absolute height until splashdown. A diving leader must not drag
 // a second animal below the surface in the middle of its arc.
 p.y=s.depth-(1-approach)*p.airBase;
 p.flight=next;p.leap=next.y;
 p.arc=Math.atan2(next.vy,next.speed*.65)+.57*s.elevator;
 p.airYaw=yaw;p.airRoll=clamp(u*.35,-.52,.52)+s.roll;
 if(next.landed){
  p.lastArc=next;p.flight=null;p.arc=0;p.restUntil=t+.26;
  p.vy=-2.65;p.vx=clamp(p.vx,-4,4);p.vz=clamp(p.vz,-4,4);
 }
}

// Transfer the active body's real trajectory, rather than assigning its skin
// to the old pilot's arc. The chart translation is handled by the caller.
export function transferFlight(s,m,pod,ack){
 const outgoing=pod[ack],incoming=m.flight;
 Object.assign(outgoing,{flight:s.flight,leap:s.airHeight,arc:s.flightPitch,airBase:s.depth,
  airYaw:s.heading-(incoming?.heading??s.heading),airRoll:s.roll,oxygen:s.oxygen,
  launches:s.pilotLaunches,lastArc:s.lastArc,jumpAt:null,seenLaunch:s.breachCount,
  vx:0,vy:0,vz:0,speed:s.speed});
 if(s.controlled>=0&&s.controlled!==ack&&pod[s.controlled]){
  [pod[s.controlled],pod[ack]]=[pod[ack],pod[s.controlled]];
 }
 Object.assign(s,{flight:incoming||null,airStep:null,airHeight:m.leap||0,
  breachAge:incoming?.time??-10,takeoff:0,launchSpeed:incoming?.lift??0,
  pilotLaunches:m.launches||0,lastArc:m.lastArc,flightPitch:m.arc||0,
  heading:incoming?.heading??s.heading,turn:incoming?.turn??0,roll:incoming?m.airRoll:0,
  oxygen:m.oxygen,entry:0,breathTimer:0,breathing:false,breathRequest:false,
  speed:incoming?.speed??m.speed,burst:0,rollRate:0});
}
