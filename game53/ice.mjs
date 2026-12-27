// Compressed, fictional glacial cycles over the 15 Ma DEM, not historical ice limits.
// Pure functions of voyage time, so rewind, charts and collisions share one front.
const rad=Math.PI/180;
export const ICE_PERIOD=420;
export function icePhase(time=0){
 const angle=time*2*Math.PI/ICE_PERIOD-.6;
 return {extent:(1+Math.sin(angle))/2,advancing:Math.cos(angle)>=0};
}
export function iceEdge(lon,side,time=0){
 const x=lon*rad,hem=side<0?-1:1,{extent}=icePhase(time);
 // Southern continental ice has an outer shelf. North is navigable farther poleward.
 return (hem>0?79:71.5)-7.5*extent+1.54*Math.sin(3*x+.7*hem)
   +1.16*Math.cos(6*x-.41*hem)+.54*Math.sin(13*x+hem)+.26*Math.sin(22*x+2*hem)
   +hem*.36*Math.sin(time*Math.PI*8/ICE_PERIOD+2*x);
}
export function iceGap(lon,lat,time=0){
 return iceEdge(lon,lat,time)-Math.abs(lat);
}
export function iceAt(lon,lat,time=0){
 const {extent,advancing}=icePhase(time);
 const gap=iceGap(lon,lat,time),blocked=gap<=0,km=gap*111.195;
 const label=(advancing?'冰进':'冰退')+' '+Math.round(extent*100)+'%'+
    (blocked?' · 冰盖封航':Math.abs(lat)>55?' · 沿经线距冰缘 '+Math.round(km)+' km':'');
 return {gap,km,blocked,extent,advancing,label};
}

// A metre-scale patch of the chart margin. The ice lives in a polar tangent
// plane (+x towards the pole, +z to starboard), independent of the camera.
import {inverse,direct,addTravel} from './geodesy.mjs';
import {describe} from './pod.mjs';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const fade=t=>t*t*t*(t*(t*6-15)+10);
const mix=(a,b,t)=>a+(b-a)*t;
const gradients=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
export function icePerlin(x,y,seed){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
 function dot(dx,dy){
  let h=Math.imul(i+dx,374761393)^Math.imul(j+dy,668265263)^Math.imul(seed,1597334677);
  h=Math.imul(h^(h>>>13),1274126177);
  const g=gradients[(h^(h>>>16))&15];
  return (u-dx)*g[0]+(v-dy)*g[1];
 }
 return mix(mix(dot(0,0),dot(1,0),fade(u)),mix(dot(0,1),dot(1,1),fade(u)),fade(v));
}

export function polarPack(seed){
 const pieces=[];
 const noise=(x,z)=>icePerlin(.091*x+.73,.091*z+.21,seed)+.43*icePerlin(.27*x,.27*z,seed+1);
 function add(kind,x,z,rx,rz,h,depth,weak=false){
  // Resistance is the minimum normal component of a ram in game m/s.
  // The glassy brine seams conduct fractures into adjacent thin sheets.
  const strength=kind==='浮冰'?(weak?5.6:10.6)+depth*1.2:0;
  pieces.push({id:pieces.length,kind,x,z,rx,rz,h,depth,weak,strength});
 }
 // A broken lead and an isolated pan ahead. Each piece has a separate keel.
 for(let j=-6;j<=6;j++){
  const z=j*4.86,t=noise(27,z),d=.86+.61*t;
  if(j===0)add('浮冰',30.7+.65*t,0,6.1,2.54,.27,2.28+.29*t,true);
  else add('浮冰',30.7+1.25*t,z,3.8,2.35,.13+.08*d,d,Math.abs(j)===1||t<-.12);
 }
 for(let j=-3;j<=3;j++){
  const z=j*8.5,t=noise(39,z);
  add('浮冰',j?40+4*t:40,z,j?2.7+t:3.04,2.35+t,.15+.07*t,1.22+.73*t,t<.05);
 }
 // Tabular glacier with an irregular overhanging calving face and a second
 // row of high seracs. Detached bergs flank the approach to the terminus.
 for(let j=-14;j<=14;j++){
  const z=j*7.8,t=noise(69,z),w=noise(90,z);
  add('冰川',69+9*t,z,11+3*w,6.6,10+9*w,28+15*t);
  add('冰川',92+6*w,z,19,10,19+16*t,34+10*w);
 }
 for(const side of [-1,1])for(let j=0;j<2;j++){
  const z=side*(17+12*j),t=noise(49,z);
  add('冰山',50+6*t,z,6.6+t,5.9+1.9*t,7.2+7*t,17+12*t);
  const z2=side*(23+6*j),w=noise(13,z2);
  add('冰山',10+15*w,z2,6+3*w,6+1.6*w,6+6*w,15+9*w);
 }
 return pieces;
}

// Radial intersection of the waterline ellipse. Use the same axes for
// proximity, the sonar sample and crack propagation.
function radius(p,x,z){
 return 1/Math.hypot(x/p.rx,z/p.rz);
}
function impact(f,p,normalSpeed,time,partners=0){
 const broken={...f.broken},queue=[p];
 broken[p.id]=time;
 // Strong hits can carry across touching seams. Open water stops the crack.
 for(let i=0;i<queue.length;i++){
  const a=queue[i];
  for(const b of f.pieces){
   if(!b.strength||b.id in broken||!(a.weak||b.weak))continue;
   const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
   if(d-radius(a,dx/d,dz/d)-radius(b,dx/d,dz/d)>.6)continue;
   if(normalSpeed<Math.max(12.5,b.strength)+.95*queue.length)continue;
   queue.push(b);broken[b.id]=time;
  }
 }
 f.broken=broken;
 f.lastBreak={time,count:queue.length,partners};
}
function returns(f,s,x,z,angle){
 const hits={near:null,far:null},score={near:Infinity,far:Infinity},echoes={};
 for(const p of f.pieces){
  if(p.id in f.broken)continue;
  const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
  if(d<.01)continue;
  const horizontal=Math.max(0,d-radius(p,dx/d,dz/d));
  const range=Math.hypot(horizontal,Math.max(0,s.depth-p.depth));
  const band=range>=20&&range<=25?'near':range>=45&&range<=90?'far':null;
  if(!band)continue;
  echoes[p.id]=band;
  const direction=Math.atan2(dz,dx);
  const rank=range+75*(1-Math.cos(angle-direction));
  if(rank>=score[band])continue;
  score[band]=rank;
  hits[band]={id:p.id,band,kind:p.kind,range,depth:p.depth,thickness:p.depth+p.h,
   ...(p.strength?iceLoad(p,describe(s,-1).length):{}),strength:p.strength,weak:p.weak,bearing:((f.axis+direction)/rad+360)%360};
 }
 return {...hits,echoes,time:s.time};
}

// Buoyant reserve is additional displaced seawater at full immersion.
// A tapered elliptical slab fills ~78% of its bounding cylinder. The mass
// curve and bulk densities are gameplay estimates, not load safety ratings.
export function iceLoad(p,length){
 const volume=Math.PI*p.rx*p.rz*(p.depth+p.h)*.78;
 const capacity=volume*(1025-917),kg=5200*(length/7.8)**3;
 return {id:p.id,volume,kg,capacity,height:p.h+.14-kg/(1025*Math.PI*p.rx*p.rz)};
}
function dismount(s){
 s.iceCrawl=null;s.crawling=false;s.depth=.36;s.speed=1.8;s.splash=1;
 s.pressure=1+1025*9.80665*s.depth/101325;s.travelScale=s.pace||1;
}
function board(s,f,p,haul=0){
 const load=iceLoad(p,describe(s,-1).length);
 if(load.kg>load.capacity){
  impact(f,p,0,s.time);f.lastBreak={...f.lastBreak,...load};
  dismount(s);return;
 }
 if(haul>0){
  // Raise the torso continuously while the tail still trails in the water.
  load.haul=haul;
  load.height-=Math.min(1,haul/3.5)*(.71+load.height);
 }
 Object.assign(s,{iceCrawl:load,crawling:true,depth:0,pressure:1,travelScale:1,oxygen:100,
  airSeconds:s.breathMinutes*60,breathing:false,breathTimer:0,breathRequest:false,
  diveSeconds:0,roll:0,pitch:0,course:null,shelf:false,burst:0,charge:0});
}
function crawl(s,f,h,input,dx,dz){
 const direction=Number(!!input.up)-Number(!!input.down);
 const haul=s.iceCrawl.haul||0;
 const distance=haul?Math.min(haul,h*4.7):h*(input.dash?2.8:1.45)*direction*(1+.14*Math.sin(s.phase*2));
 if(input.releaseShore){
  // Slip under the free edge without a discontinuous chart displacement.
  const p=f.pieces[s.iceCrawl.id];
  dismount(s);
  s.depth=p.depth+.8;
  s.pressure=1+1025*9.80665*s.depth/101325;
  return;
 }
 const nx=f.x+distance*dx,nz=f.z+distance*dz;
 const pan=haul?f.pieces[s.iceCrawl.id]:f.pieces.find(p=>p.strength&&!(p.id in f.broken)&&
  ((nx-p.x)/(p.rx+.28))**2+((nz-p.z)/(p.rz+.28))**2<=1);
 const point=direct(s.lon,s.lat,s.heading,distance);
 s.lon=point.lon;s.lat=point.lat;
 f.lon=s.lon;f.lat=s.lat;f.x=nx;f.z=nz;
 addTravel(s,Math.abs(distance));s.landTravelM=(s.landTravelM||0)+Math.abs(distance);
 if(!pan){dismount(s);return}
 board(s,f,pan,haul-Math.abs(distance));
 if(s.iceCrawl)s.speed=Math.abs(distance)/(h||1);
}
export function stepIce(s,h,input={}){
 if(Math.abs(s.lat)<58||s.river||s.crawling&&!s.iceCrawl||s.depth>120||(!s.iceCrawl&&iceGap(s.lon,s.lat,s.time)>2.95)){
  s.iceField=s.iceProbe=null;return;
 }
 const axis=s.lat<0?Math.PI:0;
 let f=s.iceField;
 if(!f||f.axis!==axis){
  const seed=Math.round((s.lon+180)*8)+(axis?7207:1);
  f={axis,seed,pieces:polarPack(seed),lon:s.lon,lat:s.lat,x:0,z:0,broken:{},lastBreak:null,scan:null};
 }
 // Replace state on write. The voyage's rewind frames hold shallow snapshots.
 const {bearing,metres}=inverse(f.lon,f.lat,s.lon,s.lat);
 const travel=metres/(s.airStep?1:s.travelScale||1);
 const angle=s.heading-axis,dx=Math.cos(angle),dz=Math.sin(angle);
 f={...f,lon:s.lon,lat:s.lat,x:f.x+travel*Math.cos(bearing-axis),z:f.z+travel*Math.sin(bearing-axis)};
 if(Math.abs(f.z)>145||Math.abs(f.x)>160){
  // Move into the next local patch after leaving this one.
  f={...f,x:0,z:0,broken:{},lastBreak:null,scan:null,seed:f.seed+1,pieces:polarPack(f.seed+1)};
 }
 if(s.iceCrawl)crawl(s,f,h,input,dx,dz);
 else if(h>0&&!s.airHeight&&!s.flight&&s.depth<46){
  for(const p of f.pieces){
   if(p.id in f.broken||s.depth>p.depth+.35)continue;
   const x=p.x-f.x-2.65*dx,z=p.z-f.z-2.65*dz,d=Math.max(.001,Math.hypot(x,z));
   if(d>Math.max(p.rx,p.rz)+.72)continue;
   const ux=x/d,uz=z/d,overlap=radius(p,ux,uz)+.72-d;
   if(overlap<=0)continue;
   const approach=dx*ux+dz*uz,normalSpeed=s.speed*approach;
   // Only nearby companions bearing down on this pan contribute normal
   // energy. The echo must be recent. Solo rams retain the same threshold.
   let added=0,partners=0;
   if(p.strength&&s.pod&&s.sonar<4&&approach>.3&&(s.dashing||s.burst)){
    const mass=describe(s,-1).length**3;
    for(const [j,m] of (s.eco?.pod||[]).entries()){
     if(m.flight||Math.abs(m.y)>p.depth+1.3)continue;
     const forward=dx*ux+dz*uz,lateral=dx*uz-dz*ux;
     const dist=Math.hypot(x-dx*m.x+dz*m.z,z-dz*m.x-dx*m.z);
     const v=(s.speed+m.vx)*forward+m.vz*lateral;
     if(dist>radius(p,ux,uz)+3.5||v<2.6)continue;
     added+=.42*v*v*describe(s,j).length**3/mass;partners++;
    }
   }
   const impactSpeed=normalSpeed>0?Math.sqrt(normalSpeed*normalSpeed+added):0;
   if(p.strength&&impactSpeed>=p.strength&&(s.dashing||s.burst>0||s.speed>=6)){
    impact(f,p,impactSpeed,s.time,partners);
    s.speed*=.78;s.splash=1;s.hit=1;
   }else if(p.strength&&approach>.16&&s.depth<.7&&input.up&&!s.dashing&&!s.burst){
    // Haul the centre of mass over the rim before testing full body load.
    s.speed=0;board(s,f,p,3.5);break;
   }else if(approach>0){
    // Glance off a sound wall, leaving the chart-level ice cap intact.
    f.x-=ux*overlap;f.z-=uz*overlap;
    s.heading=(axis+Math.atan2(dz-1.75*approach*uz,dx-1.75*approach*ux)+2*Math.PI)%(2*Math.PI);
    s.speed*=.53;
    break;
   }
  }
 }
 // Freeze both ranges at emission, so swimming through a band does not
 // move the echo target or repeatedly measure the same ping.
 const age=s.sonar??99;
 if(age>=0&&age<4&&!s.airHeight){
  if(!f.scan||Math.abs(f.scan.time-(s.time-age))>.001){
   f.scan=returns(f,s,f.x+2.61*dx,f.z+2.61*dz,angle);
   f.scan.time=s.time-age;
  }
 }else f.scan=null;
 const {near,far}=f.scan||{},chosen=near||far;
 s.iceField=f;
 s.iceProbe=chosen?{...chosen,near,far,phase:age<.8?'points':'surface',broken:Object.keys(f.broken).length}:null;
}

// Trace the leading body envelope down candidate headings. Prefer the
// shallowest deflection with a clear lead. At a solid terminus, follow
// the longer tangent. Manual helm, surfacing onto a pan and rams win.
export function iceSteer(s,input={}){
 const f=s.iceField;
 if(!f||s.iceCrawl||s.crawling||s.flight||s.airHeight||input.left||input.right||s.depth>46)return;
 const angle=s.heading-f.axis,look=8+1.36*s.speed;
 const hazards=f.pieces.filter(p=>!(p.id in f.broken)&&s.depth<=p.depth+.4&&
  !(p.strength&&(input.up||input.dash||s.burst>0||s.speed>=p.strength))&&
  Math.abs(f.x-p.x)<look+p.rx+2&&Math.abs(f.z-p.z)<look+p.rz+2);
 if(!hazards.length)return;
 function clearance(delta){
  const dx=Math.cos(angle+delta),dz=Math.sin(angle+delta);
  let best=look;
  for(const p of hazards){
   const a=p.rx+1.28,b=p.rz+1.28,x=(p.x-f.x)/a,z=(p.z-f.z)/b;
   const u=dx/a,v=dz/b,t=x*u+z*v;
   if(t<=0)continue;
   const q=u*u+v*v,disc=t*t-q*(x*x+z*z-1);
   if(disc>=0)best=Math.min(best,(t-Math.sqrt(disc))/q);
  }
  return best;
 }
 const ahead=clearance(0);
 if(ahead>=look)return;
 let turn=0,best=ahead;
 const sign=s.turn<0?-1:1;
 for(const offset of [.31,.56,.87,1.17,1.47,1.86,2.25]){
  for(const side of [sign,-sign]){
   const gap=clearance(offset*side);
   // A small hysteresis avoids alternating left/right at symmetric leads.
   const score=gap-offset*.8+(side===sign?.45:0);
   if(score>best){best=score;turn=offset*side}
  }
 }
 return turn?clamp(turn*1.8,-1,1):undefined;
}
