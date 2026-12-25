import {driftStep} from './medusae.mjs';
import {stepRiver} from './river-network.mjs';
// Navigation uses the 15 Ma surface. Currents and the century jumps are
// simulated for play, not reconstructions of individual historical events.
import {encounterStep} from './confrontation.mjs';
import {advanceOcean} from './ocean-circulation.mjs';
import {elevation,wrapLon} from './ocean.mjs';
import {iceGap,iceEdge} from './ice.mjs';
import {resetFlights} from './flight.mjs';
import {createSwimmer,step} from './motion.mjs';

const R=6371008.8, rad=Math.PI/180, tau=2*Math.PI;
const wrapAngle=a=>a-tau*Math.floor((a+Math.PI)/tau);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const pressure=d=>1+1025*9.80665*d/101325;
const water=(lon,lat)=>-elevation(lon,lat);
const snapshot=s=>{const {trail,...state}=s;return state};
const angles=new Set(['heading','phase']);
const discrete=new Set(['age','breaths','nextJump','seed','view','riverIndex','branchDepth','channelPath','oldChannel','fromChannel','rank','spirit','spiritRig','crystals','qEpisodes',
 'pilotLaunches','controlled','relicMask','gates','breachCount','catches','crystalCount','targetMember','breathMinutes','species','layer','launchSpeed']);
// Locate a wet/dry boundary on the 15 Ma grid, without altering the DEM.
function boundary(x,y){
 let a=[x,y],b=null;
 for(let i=0;i<7600&&!b;i++){
  const r=.59*Math.sqrt(i),angle=i*2.3999632297;
  const q=[wrapLon(x+r*Math.sin(angle)),clamp(y+r*Math.cos(angle),-84,84)];
  if(water(...q)<0)b=q;
 }
 if(!b)return null;
 for(let i=0;i<32;i++){
  const q=[wrapLon(a[0]+.5*wrapLon(b[0]-a[0])),(a[1]+b[1])/2];
  if(water(...q)>0)a=q;else b=q;
 }
 return {lon:b[0],lat:b[1],heading:Math.atan2(wrapLon(b[0]-a[0])*Math.cos(b[1]*rad),b[1]-a[1])};
}

function iceWarning(s){
  s.routeStatus='冰盖封航 · 沿冰缘绕行或等待冰退';
  s.iceBlockedUntil=s.time+4;
}
// The slow ice drift can overtake an animal between two physics steps.
// Push the animal into the open lead before the breathing check. Constrain
// the displacement to valid DEM cells, including near the continental margin.
function driftOffIce(s,t){
 if(Math.abs(s.lat)<58||s.river||s.crawling)return;
 const gap=iceGap(s.lon,s.lat,t);
 if(gap>0)return;
 iceWarning(s);s.course=null;s.shelf=false;
 const side=Math.sign(s.lat),c=Math.max(.08,Math.cos(s.lat*rad));
 for(let r=Math.max(.0001,.0001-gap);r<2;r*=2){
  for(const a of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.1,-2.1]){
   const lon=wrapLon(s.lon+r*Math.sin(a)/c),lat=s.lat-side*r*Math.cos(a);
   if(iceGap(lon,lat,t)<=0)continue;
   const bottom=water(lon,lat);
   if(bottom<Math.max(2,s.depth+1))continue;
   s.lon=lon;s.lat=lat;s.bottom=bottom;
   if(Math.cos(s.heading)*side>0)s.heading=(Math.PI-s.heading+tau)%tau;
   return;
  }
 }
}
function advance(s,bearing,metres){

  const lat=s.lat*rad,d=metres/R;
  const sinLat=Math.sin(lat),cosLat=Math.cos(lat);
  const y=Math.asin(clamp(sinLat*Math.cos(d)+cosLat*Math.sin(d)*Math.cos(bearing),-1,1));
  const x=Math.atan2(Math.sin(bearing)*Math.sin(d)*cosLat,Math.cos(d)-sinLat*Math.sin(y));
  const lon=wrapLon(s.lon+x/rad),latitude=y/rad;
  if(Math.abs(latitude)>58){
    const gap=iceGap(lon,latitude,s.time);
    // An advancing front may overtake a stationary animal. Only allow a retreat.
    if(gap<=0&&gap<=iceGap(s.lon,s.lat,s.time)){
      iceWarning(s);return false;
    }
  }
  const bottom=water(lon,latitude);
  if(bottom<Math.max(2,s.depth+1))return false;
  s.lon=lon;s.lat=latitude;s.bottom=bottom;s.distance+=metres;
  return true;
}

function jump(s){
  // Store the generator in each frame so replaying a branch reproduces its dates.
  const random=()=>((s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0)/4294967296);
  const offset=Math.floor(random()*2801)-1400;
  s.age=15000000+offset*100;
  if(s.age===s.lastAge)s.age+=100;
  s.lastAge=s.age;
  s.nextJump=s.time+5+7*random();
}

export function createVoyage(){
  const s=Object.assign(createSwimmer(),{
    oceanState:null,stormAnchor:null,swellPhase0:0,swellPhase1:0,swellPhase2:0,driftAlong:0,driftAcross:0,
    relicMask:0,gates:0,lastGate:-10,relicFocus:false,lon:-145,lat:-6,bottom:water(-145,-6),time:0,age:15000000,
    river:false,riverIndex:0,riverT:0,shelf:false,distance:0,travelScale:3600,rewind:false,trail:[[-145,-6]],
    seed:0x15a3,drifters:null,visitStart:-100,cameraMode:"auto",jellyShow:false,jellyStart:0,lastAge:15000000,nextJump:6.4,course:null,routeStatus:'',iceBlockedUntil:-1,polarNightStart:-999,crawling:false,terrainHeight:0,landTravelM:0,
  });
  s.pressure=pressure(s.depth);
  const frames=[snapshot(s)],trailTimes=[0];
  let reverse=null;
  function navigate(lon,lat){
    if(s.rewind||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>=90)return false;
    if(iceGap(lon,lat,s.time)<=0){iceWarning(s);return false}
    const bottom=water(lon,lat);
    if(bottom<2)return false;
    s.encounter=null;s.visitStart=-100;s.drifters=null;s.jellyShow=false;s.epochShift=0;s.beachRun=null;s.river=false;s.shelf=false;s.crawling=false;s.course=null;s.routeStatus='';s.terrainHeight=0;s.oceanState=null;s.stormAnchor=null;
    s.relicFocus=false;s.iceBlockedUntil=-1;s.polarNightStart=-999;s.travelScale=3600;s.lon=wrapLon(lon);s.lat=lat;s.bottom=bottom;
    resetFlights(s);
    s.depth=Math.min(s.depth,bottom-1);s.pressure=pressure(s.depth);
    s.trail.length=trailTimes.length=frames.length=0;
    s.trail.push([s.lon,s.lat]);trailTimes.push(s.time);frames.push(snapshot(s));
    return true;
  }
  function rewind(){
    if(s.rewind||s.time-frames[0].time<.4)return false;
    if(s.time>frames.at(-1).time)frames.push(snapshot(s));
    reverse={elapsed:0,from:s.time,to:Math.max(frames[0].time,s.time-10),i:frames.length-1};
    s.rewind=true;
    return true;
  }
  function playback(dt){
    const r=reverse;
    r.elapsed+=dt;
    const u=r.elapsed>=2.5-1e-9?1:r.elapsed/2.5;
    const target=r.from+(r.to-r.from)*(.5-.5*Math.cos(Math.PI*u));
    while(r.i>0&&frames[r.i].time>target)r.i--;
    const a=frames[r.i],b=frames[r.i+1]||a;
    const f=clamp((target-a.time)/(b.time-a.time||1),0,1);
    for(const key in a){
      if(['cameraMode','rewind','rank','trial','spirit','spiritRig','ancientSkin','pectoralTrace','dorsalTrace','turbulent','guidance'].includes(key))continue;
      const v=a[key],w=b[key];
      if(typeof v!=='number'||typeof w!=='number'||discrete.has(key)||key==='lastAge')s[key]=v;
      else if(angles.has(key))s[key]=(v+f*wrapAngle(w-v)+tau)%tau;
      else if(key==='lon')s[key]=wrapLon(v+f*wrapLon(w-v));
      else s[key]=v+f*(w-v);
    }
    // A corner close to a headland may not admit linear interpolation.
    if(!s.river&&!s.crawling)s.bottom=water(s.lon,s.lat);
    if((s.bottom<2||iceGap(s.lon,s.lat,s.time)<=0)&&!s.crawling){s.lon=a.lon;s.lat=a.lat;s.bottom=a.bottom}
    driftOffIce(s,s.time);
    s.depth=s.crawling?0:Math.min(s.depth,s.bottom-1);s.pressure=pressure(s.depth);
    while(trailTimes.length>1&&trailTimes.at(-1)>target){trailTimes.pop();s.trail.pop()}
    if(u===1){
      s.rewind=false;frames.length=r.i+1;
      if(s.time>frames.at(-1).time)frames.push(snapshot(s));
      reverse=null;
    }
  }
  function tick(dt,input={}){
    if(!(dt>0)||!Number.isFinite(dt))return s;
    if(s.rewind){playback(dt);return s}
    const n=Math.ceil(dt/.05),h=dt/n;
    for(let j=0;j<n;j++){
      driftOffIce(s,s.seconds+h);
      const [east,north,verticalFlow]=advanceOcean(s,h);
      let steer;
      if(input.left||input.right){s.shelf=false;s.course=null;s.routeStatus=''}
      if(s.shelf){
        // Local tangent to a depth isoline, biased back toward a 70 m shelf.
        const dx=water(s.lon+.08,s.lat)-water(s.lon-.08,s.lat),dy=water(s.lon,s.lat+.08)-water(s.lon,s.lat-.08);
        const a=Math.atan2(dx,dy)+Math.PI/2+clamp((s.bottom-70)*.008,-1,1);
        steer=clamp(wrapAngle(a-s.heading)*1.7,-1,1);
      }
      if(s.course&&!s.crawling&& !s.river){
        const a=s.lat*rad,b=s.course.lat*rad,d=wrapLon(s.course.lon-s.lon)*rad;
        const x=Math.sin(d)*Math.cos(b),y=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d);
        const distance=R*Math.atan2(Math.hypot(x,y),Math.sin(a)*Math.sin(b)+Math.cos(a)*Math.cos(b)*Math.cos(d));
        if(distance<Math.max(4500,1.5*h*s.speed*s.travelScale)){
          s.course=null;s.routeStatus='抵达目标附近';
        }else steer=clamp(2.2*wrapAngle(Math.atan2(x,y)-s.heading),-1,1);
      }
      const followBed=s.bedPilot&&!(s.smartBreath!==false&&s.oxygen<45&&s.depth<=1.65)&&s.river&&!input.up&&!input.down&&!input.breath&&!input.breatheOnce&&!s.breathing&&!s.breathRequest&&!s.reserve;
      const clearance=s.bottom-s.depth;
      const cmd=followBed?{...input,down:clearance>4.5,up:clearance<3.1,idle:0}:input;
      step(s,h,s.crawling?{left:input.left,right:input.right,idle:0}:{...cmd,steer,breach:s.beachRun?false:cmd.breach},
       {flow:Math.hypot(east,north),verticalFlow,bottom:s.bottom,iceBlocked:Math.abs(s.lat)>58&&iceGap(s.lon,s.lat,s.seconds+h)<.01});
      s.time=s.seconds;
      if(s.encounter&&!s.encounter.result){s.travelScale=1;s.depth=clamp(s.depth,4050,Math.min(4350,s.bottom-2));s.pressure=pressure(s.depth)}
      if(s.travelScale===72&&(s.depth<800||s.depth>1000||s.course)){if(s.routeStatus==='黑域 · 温跃层')s.routeStatus='';s.travelScale=3600}
      // Polar waypoints open at local midnight with a continuous local solar cycle.
      if(s.polarNightStart>=0){
        s.day=((s.time-s.polarNightStart)/360)%1;
        s.sun=.5-.5*Math.cos(tau*s.day);
      }
      if(s.iceBlockedUntil>0&&s.time>=s.iceBlockedUntil){
        if(s.routeStatus.startsWith('冰盖'))s.routeStatus='';
        s.iceBlockedUntil=-1;
      }
      if(s.encounter&&!s.encounter.result)encounterStep(s,h);
      else if(s.time>=s.nextJump){s.epochShift=0;jump(s)}
      const v=s.speed*Math.cos(s.pitch);
      // Aerial movement is in metres, without compressed chart time or currents.
      const vx=s.airStep?s.airStep.east/h:v*Math.sin(s.heading)+east,vy=s.airStep?s.airStep.north/h:v*Math.cos(s.heading)+north;
      const bearing=Math.atan2(vx,vy),metres=h*(s.airStep?1:s.travelScale)*Math.hypot(vx,vy);
      const ocean=s.oceanState;
      s.shearProxy=clamp(.12*Math.abs(verticalFlow)+.54*Math.abs(s.turn)+.27*ocean.rough*Math.exp(-s.depth/35)+.03*s.speed,0,1);
      if(s.beachRun&&!s.crawling){
        const run=s.beachRun,advanceRate=Math.cos(s.heading-run.heading);
        const remaining=clamp(run.left-h*s.speed*advanceRate,0,26);
        s.beachRun={...run,left:remaining};
        s.distance+=h*s.speed;s.depth=Math.min(s.depth,.14+.052*remaining);s.bottom=2+.22*remaining;
        s.lat=run.lat-remaining*Math.cos(run.heading)/(R*rad);
        s.lon=wrapLon(run.lon-remaining*Math.sin(run.heading)/(R*rad*Math.cos(run.lat*rad)));
        s.shore=1-remaining/30;s.pressure=pressure(s.depth);
        if(remaining<=.08){
         if(s.speed>5.6&&advanceRate>.72&&s.dashing&&!s.flight){
          Object.assign(s,{crawling:true,heading:run.heading,depth:0,bottom:0,speed:0,pressure:1,terrainHeight:0,landTravelM:0,playa:0});
         }else{s.beachRun={...run,left:22,miss:true}}
        }
      }else if(s.crawling&&s.beachRun){
        // The training beach is a metre-scale ramp tied to a DEM shoreline.
        const run=s.beachRun;
        const slide=(Number(!!input.up)-Number(!!input.down))*.85*h;
        s.playa=clamp(s.playa+slide,-2,4);
        s.speed=Math.abs(slide)/h;s.depth=0;s.oxygen=100;s.pressure=1;s.shore=1;s.breathing=false;s.breathTimer=0;
        s.distance+=Math.abs(slide);s.landTravelM+=Math.abs(slide);
        if(s.playa<=-1.99){
         const saved=run.origin;
         if(!navigate(...saved))navigate(-145,-6);
         s.depth=.32;s.pressure=pressure(s.depth);s.shore=0;s.returned=true;
        }
      }else if(s.crawling){
        // A separate intertidal movement state. Use the grid's real slope
        // and a low surface speed. The ordinary swimming collision rule stays intact.
        const direction=Number(!!input.up)-Number(!!input.down);
        const stride=.61+.15*Math.sin(2*s.phase),metres=direction*h*stride;
        const nx=wrapLon(s.lon+metres*Math.sin(s.heading)/(R*rad*Math.max(.01,Math.cos(s.lat*rad))));
        const ny=clamp(s.lat+metres*Math.cos(s.heading)/(R*rad),-89,89);
        const height=elevation(nx,ny);
        if(iceGap(nx,ny,s.time)<=0&&iceGap(nx,ny,s.time)<=iceGap(s.lon,s.lat,s.time))iceWarning(s);
        else if(height<12||height<s.terrainHeight){
          s.lon=nx;s.lat=ny;s.terrainHeight=height;s.distance+=Math.abs(metres);s.landTravelM+=Math.abs(metres);
        }
        s.speed=direction?stride:0;s.depth=0;s.bottom=0;s.shore=1;s.oxygen=100;s.airSeconds=s.breathMinutes*60;
        s.diveSeconds=0;s.pressure=1;s.pitch=0;s.blur=0;s.breathing=false;s.breathTimer=0;s.reserve=false;s.kelp=0;
        if(s.terrainHeight<=-2){s.crawling=false;s.travelScale=3600;s.bottom=-s.terrainHeight;s.terrainHeight=0}
      }else if(s.river){
        const speed=s.airStep?metres/h:Math.max(0,v)*s.travelScale;
        stepRiver(s,h,speed,input.left);s.pressure=pressure(s.depth);
      }else if(!advance(s,bearing,metres)){
        // Try the less disruptive tangent first. Turn offshore if boxed in.
        if(s.course){s.course=null;if(s.iceBlockedUntil<=s.time)s.routeStatus='航向遇浅水，已返回手动'}
        const side=s.turn<0?-1:1;
        for(const a of [1,-1,1.85,-1.85,Math.PI]){
          if(advance(s,bearing+a*side,metres*.65)){
            s.heading=(bearing+a*side+tau)%tau;
            break;
          }
        }
      }
      driftStep(s,h);
      if(s.time-trailTimes.at(-1)>=.5-1e-8){
        s.trail.push([s.lon,s.lat]);trailTimes.push(s.time);
        if(s.trail.length>720){s.trail.shift();trailTimes.shift()}
      }
      if(s.time-frames.at(-1).time>=.05-1e-8)frames.push(snapshot(s));
      while(frames.length>2&&frames[1].time<s.time-10.1)frames.shift();
    }
    return s;
  }
  // Fictional travel corridors referenced to modern rivers. Never modify
  // bathymetry, which remains the original Miocene reconstruction.
  function travel(zone){
    if(s.rewind)return false;
    if(zone==='antarctic'||zone==='arctic'){
      const side=zone==='arctic'?1:-1;
      // Find usable open water just off the current terminus. Check the
      // approach corridor against the DEM, not just a hard-coded waypoint.
      for(const gap of [.16,.4,1,2,3.5,5]){
        for(let k=0;k<120;k++){
          const x=wrapLon((side>0?12:-115)+k*137.508);
          const edge=iceEdge(x,side,s.time),y=side*(edge-gap);
          if(Math.abs(y)<61||water(x,y)<120||water(x,y+.13*side)<50||water(x,y-.18*side)<50)continue;
          if(!navigate(x,y))continue;
          Object.assign(s,{heading:side>0?0:Math.PI,day:0,sun:0,polarNightStart:s.time,
            depth:.09,deep:false,pressure:pressure(.09),breathing:false,breathTimer:0,
            pitch:0,roll:0,turn:0,shore:0,vent:0,singularity:0,kelp:0,travelScale:1450});
          frames[0]=snapshot(s);return true;
        }
      }
      return false;
    }
    if(zone==='shore'||zone==='strand'){
      s.encounter=null;s.epochShift=0;
      const origin=water(s.lon,s.lat)>3?[s.lon,s.lat]:[-145,-6];
      const where=boundary(s.lon,s.lat)||boundary(-145,-6);
      if(!where)return false;
      if(iceGap(where.lon,where.lat,s.time)<=0){iceWarning(s);return false}
      resetFlights(s);
      Object.assign(s,where,{crawling:true,course:null,river:false,shelf:false,depth:0,bottom:0,shore:1,
       travelScale:1,landTravelM:0,pressure:1,breachAge:-10,airHeight:0,deep:false,
       burst:0,charge:0,kelp:0,turn:0,pitch:0,speed:0,roll:0,rollRate:0,breathing:false,breathTimer:0});
      s.beachRun=null;
      if(zone==='strand'){
       Object.assign(s,{beachRun:{...where,origin,left:22},returned:false,crawling:false,depth:.9,speed:3,bottom:7,oxygen:100,airSeconds:s.breathMinutes*60,reserve:false,breathRequest:false,flight:null});
      }
      s.terrainHeight=elevation(s.lon,s.lat);s.trail.length=0;s.trail.push([s.lon,s.lat]);
      frames.length=trailTimes.length=0;frames.push(snapshot(s));trailTimes.push(s.time);return true;
    }
    if(zone==='nursery'||zone==='crossota'){
      const deep=zone==='crossota';
      if(deep?!navigate(-145,-6):!travel('shelf'))return false;
      const depth=deep?s.bottom-7:9;
      if(deep&&(depth<4004||depth>5596))return false;
      Object.assign(s,{depth,pressure:pressure(depth),deep,travelScale:1,kelp:0,turn:0,pitch:0,
       breathing:false,surface:false,breathRequest:false,breathTimer:0,oxygen:100,reserve:false,
       verticalSpeed:0,airHeight:0,flight:null,auto:false,idle:0,shore:0});
      frames[0]=snapshot(s);return true
    }
    if(zone==='shelf'){
      for(let i=0;i<=7200;i++){
        // Use a checked shallow-water waypoint if the surrounding basin is too deep.
        const a=i*2.3999632,r=.55*Math.sqrt(i);
        const x=i===7200?30.342450431758312:wrapLon(s.lon+r*Math.sin(a));
        const y=i===7200?31.04529814577806:clamp(s.lat+r*Math.cos(a),-84,84);
        const z=water(x,y);
        if(z>30&&z<75&&navigate(x,y)){s.shelf=true;s.depth=8;s.pod=true;s.deep=false;s.travelScale=220;
          s.kelp=1;s.pressure=pressure(s.depth);frames[0]=snapshot(s);return true}
      }
      return false;
    }
    if(!navigate(-145,-6))return false;
    s.travelScale=3600;
    if(zone==='deep'||zone==='vent'){
      if(zone==='vent'&&!navigate(-109,-27))return false;
      if(zone==='vent')s.travelScale=1;
      s.depth=Math.min(s.bottom-2,zone==='vent'?s.bottom-18:728);s.deep=s.depth>=700;s.sonar=0;
      s.vent=clamp((s.depth-2300)/180,0,1);s.singularity=s.vent*.62;s.breathing=false;s.breathTimer=0;
    }
    else s.depth=6;
    if(['amazon','yangtze','nile'].includes(zone)){
      s.riverIndex=['amazon','yangtze','nile'].indexOf(zone);s.river=true;s.riverT=0;
      Object.assign(s,{channelPath:0,fromChannel:0,oldChannel:0,switchAt:undefined,scour:0});
      stepRiver(s,0,0,false);
    }
    s.deep=s.depth>=700;s.pressure=pressure(s.depth);s.trail[0]=[s.lon,s.lat];frames[0]=snapshot(s);return true;
  }
  function relay(lon,lat,depth,arena=false){
    if(!Number.isFinite(depth)||depth<800||(arena?depth!==4200:depth>1000)||!Number.isFinite(lon)||!Number.isFinite(lat)||water(lon,lat)<=depth+2||!navigate(lon,lat))return false;
    Object.assign(s,{depth,deep:true,pressure:pressure(depth),flight:null,breathRequest:false,breathing:false,breathTimer:0,verticalSpeed:0,
      pitch:0,turn:0,roll:0,surface:false,auto:false,idle:0,shore:0,vent:0,singularity:0,travelScale:72,kelp:0,routeStatus:'黑域 · 温跃层'});
    s.eco={...s.eco,pod:s.eco.pod.map(p=>({...p,flight:null,leap:0}))};
    if(arena){s.travelScale=1;s.routeStatus='';s.oxygen=100;s.reserve=false;s.airHeight=0}
    frames[0]=snapshot(s);return true;
  }
  function route(lon,lat){
    if(s.rewind||s.river||s.crawling||!Number.isFinite(lon+lat)||Math.abs(lat)>=89.99||water(lon,lat)<2)return false;
    if(iceGap(lon,lat,s.time)<=0){iceWarning(s);return false}
    s.course={lon:wrapLon(lon),lat};s.routeStatus='循航向游动';s.shelf=false;return true;
  }
  return {s,tick,rewind,navigate,travel,route,relay};
}
