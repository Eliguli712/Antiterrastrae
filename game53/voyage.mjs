import {driftStep} from './medusae.mjs';
import {direct,inverse,addTravel} from './geodesy.mjs';
import {riverKeys,waterway} from './river-geometry.mjs';
import {reefFloor,reefSites} from './reef-sites.mjs';
import {walkBeach,shorePoint,swimLine,beachWater} from './intertidal.mjs';
import {stepRiver} from './river-network.mjs';
// Navigation uses the 15 Ma surface. Currents and the century jumps are
// simulated for play, not reconstructions of individual historical events.
import {encounterStep,finishCrossing} from './confrontation.mjs';
import {advanceOcean} from './ocean-circulation.mjs';
import {elevation,wrapLon} from './ocean.mjs';
import {iceGap,iceEdge,stepIce,iceSteer} from './ice.mjs';
import {resetFlights} from './flight.mjs';
import {createSwimmer,step} from './motion.mjs';

const rad=Math.PI/180, tau=2*Math.PI;
const wrapAngle=a=>a-tau*Math.floor((a+Math.PI)/tau);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const pressure=d=>1+1025*9.80665*d/101325;
const water=(lon,lat)=>reefFloor(lon,lat,-elevation(lon,lat));
const snapshot=s=>{const {trail,...state}=s;return state};
const angles=new Set(['heading','phase']);
const discrete=new Set(['age','breaths','nextJump','seed','view','riverIndex','riverDirection','riverLimit','travelScale','pace','branchDepth','channelPath','oldChannel','fromChannel','rank','spirit','spiritRig','crystals','qEpisodes',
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
 return {lon:b[0],lat:b[1],heading:inverse(...a,...b).bearing};
}

function iceWarning(s){
  s.routeStatus='冰盖封航 · 沿冰缘绕行或等待冰退';
  s.iceBlockedUntil=s.time+4;
}
// The atlas front migrates thousands of times faster than a swimming
// animal. Route toward an open lead without teleporting it between DEM cells.
function driftOffIce(s,t){
 if(Math.abs(s.lat)<58||s.river||s.crawling)return;
 const gap=iceGap(s.lon,s.lat,t);
 if(gap>.06)return;
 iceWarning(s);s.course=null;s.shelf=false;
}
function leadRudder(s){
 if(Math.abs(s.lat)<58||s.river||s.crawling)return;
 const gap=iceGap(s.lon,s.lat,s.time);
 if(gap>.15)return;
 const d=.002,gradient=(iceGap(s.lon+d,s.lat,s.time)-iceGap(s.lon-d,s.lat,s.time))/(2*d*Math.max(.05,Math.cos(s.lat*rad)));
 const outward=Math.atan2(gradient,-Math.sign(s.lat)),rel=wrapAngle(outward-s.heading);
 const exit=.28+.72*clamp((.12-gap)/.12,0,1);
 if(Math.cos(rel)>=exit)return;
 const tangent=outward-Math.sign(rel)*Math.acos(exit);
 return clamp(wrapAngle(tangent-s.heading)*2.5,-1,1);
}
function advance(s,bearing,metres){
  const {lon,lat:latitude}=direct(s.lon,s.lat,bearing,metres);
  if(Math.abs(latitude)>58){
    const gap=iceGap(lon,latitude,s.time);
    // An advancing front may overtake a stationary animal. Only allow a retreat.
    if(gap<=0&&gap<=iceGap(s.lon,s.lat,s.time)){
      iceWarning(s);return false;
    }
  }
  const chart=water(lon,latitude);
  const beach=s.coast&&beachWater(s.coast,lon,latitude,chart);
  const bottom=beach?beach.bottom:chart;
  if(bottom<Math.max(2,s.depth+1))return false;
  if(beach){
    s.playa=beach.playa;s.shoreAlong=beach.shoreAlong;
    if(beach.clear)s.coast=null;
  }
  s.lon=lon;s.lat=latitude;s.bottom=bottom;addTravel(s,metres,metres/(s.airStep?1:s.travelScale));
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
    river:false,riverIndex:0,riverT:0,riverOffset:0,riverBank:0,riverYaw:0,riverLimit:0,riverTravel:0,riverDirection:1,riverMetres:0,
    circuit:null,fix:null,shelf:false,distance:0,distanceCarry:0,localTravel:0,localTravelCarry:0,
    pace:1,travelScale:1,rewind:false,trail:[[-145,-6]],
    seed:0x15a3,drifters:null,visitStart:-100,cameraMode:"auto",jellyShow:false,jellyStart:0,lastAge:15000000,nextJump:6.4,course:null,routeStatus:'',iceBlockedUntil:-1,iceField:null,iceCrawl:null,iceProbe:null,polarNightStart:-999,crawling:false,terrainHeight:0,landTravelM:0,coast:null,playa:0,shoreAlong:0,beachRun:null,
  });
  s.pressure=pressure(s.depth);
  const frames=[snapshot(s)],trailTimes=[0];
  let reverse=null;
  function setPace(value){
    if(s.rewind||s.encounter||s.beachRun||s.crawling||s.circuit||![1,3600].includes(value))return false;
    s.pace=s.travelScale=value;
    return true
  }
  function navigate(lon,lat){
    if(s.rewind||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>=90)return false;
    if(iceGap(lon,lat,s.time)<=0){iceWarning(s);return false}
    const bottom=water(lon,lat);
    if(bottom<2)return false;
    s.encounter=null;s.visitStart=-100;s.drifters=null;s.jellyShow=false;s.epochShift=0;s.beachRun=null;s.coast=null;s.playa=s.shoreAlong=0;s.river=false;s.shelf=false;s.crawling=false;s.course=null;s.routeStatus='';s.terrainHeight=0;s.oceanState=null;s.stormAnchor=null;
    s.relicFocus=false;s.iceField=s.iceCrawl=s.iceProbe=null;s.iceBlockedUntil=-1;s.polarNightStart=-999;s.travelScale=s.pace;s.circuit=s.fix=null;s.riverOffset=0;s.lon=wrapLon(lon);s.lat=lat;s.bottom=bottom;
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
    if(!s.river&&!s.crawling&&!s.coast)s.bottom=water(s.lon,s.lat);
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
      let steer=input.steer;
      if(s.river){
        const dir=typeof input.downstream==='boolean'?(input.downstream?-1:1):0;
        if(s.riverLimit!==dir){s.riverLimit=0;if(dir)s.riverDirection=dir}
      }
      if(input.left||input.right){s.shelf=false;s.course=null;s.routeStatus=''}
      if(s.shelf&&!Number.isFinite(steer)&&!Number.isFinite(input.heading)){
        // Estimate a tangent on the same surface used by the swimmer.
        // Reef gradients need a local baseline within the 2 km habitat.
        const reef=reefFloor(s.lon,s.lat)!=null,dy=reef?.00014:.08;
        const dx=dy/Math.max(.05,Math.cos(s.lat*rad));
        const eastSlope=water(s.lon+dx,s.lat)-water(s.lon-dx,s.lat);
        const northSlope=water(s.lon,s.lat+dy)-water(s.lon,s.lat-dy);
        const a=Math.atan2(eastSlope,northSlope)+Math.PI/2+clamp(reef?(s.bottom-15)*.1:(s.bottom-70)*.008,-1,1);
        steer=clamp(wrapAngle(a-s.heading)*1.7,-1,1);
      }
      if(s.course&&!s.crawling&& !s.river){
        const {bearing,metres:distance}=inverse(s.lon,s.lat,s.course.lon,s.course.lat);
        if(distance<Math.max(1.2,1.5*h*s.speed*s.travelScale)){
          s.course=null;s.routeStatus='抵达目标附近';
        }else steer=clamp(2.2*wrapAngle(bearing-s.heading),-1,1);
      }
      if(s.beachRun&&!s.crawling&&!input.left&&!input.right){
        steer=clamp(2.6*wrapAngle(s.beachRun.heading-s.heading),-1,1);
      }
      const followBed=s.bedPilot&&!(s.smartBreath!==false&&s.oxygen<45&&s.depth<=1.65)&&s.river&&!input.up&&!input.down&&!input.breath&&!input.breatheOnce&&!s.breathing&&!s.breathRequest&&!s.reserve;
      const clearance=s.bottom-s.depth;
      const cmd=followBed?{...input,down:clearance>4.5,up:clearance<3.1,idle:0}:input;
      const avoid=leadRudder(s)??iceSteer(s,input);
      steer=avoid??steer;
      step(s,h,s.crawling?{left:input.left,right:input.right,idle:0}:{...cmd,steer,heading:avoid==null?cmd.heading:undefined,breach:s.beachRun?false:cmd.breach},
       {flow:Math.hypot(east,north),verticalFlow,bottom:s.bottom,iceBlocked:Math.abs(s.lat)>58&&iceGap(s.lon,s.lat,s.seconds+h)<.01});
      s.time=s.seconds;
      if(s.encounter&&!s.encounter.result){s.travelScale=1;s.depth=clamp(s.depth,4050,Math.min(4350,s.bottom-2));s.pressure=pressure(s.depth)}
      if(s.travelScale===72&&(s.depth<800||s.depth>1000||s.course)){if(s.routeStatus==='黑域 · 温跃层')s.routeStatus='';s.travelScale=s.pace}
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
      if(s.iceCrawl){
        // The moving support solves the crawl and flotation load together below.
      }else if(input.releaseShore&&(s.crawling||s.beachRun)){
        returnToWater();
      }else if(s.beachRun&&!s.crawling){
        const run=s.beachRun,advanceRate=Math.cos(s.heading-run.heading);
        const charging=s.dashing&&advanceRate>.48&&!s.flight;
        const remaining=clamp(run.left-h*(run.miss&&!charging?-2.6:s.speed*advanceRate),0,26);
        s.beachRun={...run,left:remaining,miss:!!(run.miss&&!charging&&remaining<12)};
        addTravel(s,Math.abs(run.left-remaining));
        s.depth=Math.min(s.depth,.14+.052*remaining);s.bottom=2+.22*remaining;
        const landing=direct(run.lon,run.lat,run.heading,-remaining);
        s.lon=landing.lon;s.lat=landing.lat;
        s.playa=-remaining;s.shore=1-remaining/30;s.pressure=pressure(s.depth);
        if(remaining<=.08){
         if(s.speed>5.6&&charging){
          Object.assign(s,{crawling:true,heading:run.heading,depth:0,bottom:0,speed:0,pressure:1,terrainHeight:0,landTravelM:0,playa:0});
         }else s.beachRun.miss=true
        }
      }else if(s.crawling){
        if(walkBeach(s,h,input))returnToWater();
      }else if(s.river){
        const speed=s.airStep?metres/h:Math.max(0,v);
        const lateral=Number(!!input.right)-Number(!!input.left);
        stepRiver(s,h,speed,s.riverDirection===-1,lateral);
        s.pressure=pressure(s.depth);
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
      if(s.encounter&&!s.encounter.result)finishCrossing(s,h);
      stepIce(s,h,input);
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
  function returnToWater(){
    if(s.rewind||(!s.crawling&&!s.beachRun))return false;
    if(s.iceCrawl){stepIce(s,0,{releaseShore:true});return !s.crawling}
    const coast=s.coast;
    if(!coast)return false;
    if(coast.river){
      const {zone,d,state,side}=coast.river;
      // Stay at the same bank and account for crawling parallel to the channel.
      travel(zone,d-side*s.shoreAlong);
      Object.assign(s,state);
      s.riverBank=side*(.73*s.channelHalf-2.4);
      stepRiver(s,0,0,s.riverDirection===-1);
      s.trail[0]=[s.lon,s.lat];
    }else{
      const wet=Math.min(swimLine,s.playa);
      const {lon,lat}=shorePoint(coast,wet,s.shoreAlong);
      const sample=beachWater(coast,lon,lat,water(lon,lat));
      if(iceGap(lon,lat,s.time)<=0){iceWarning(s);return false}
      if(!sample.bottom)return false;
      addTravel(s,Math.abs(s.playa-wet));
      s.playa=wet;s.lon=lon;s.lat=lat;s.bottom=sample.bottom;
      s.heading=(coast.heading+Math.PI+tau)%tau;
      s.crawling=false;s.beachRun=null;s.travelScale=s.pace;
    }
    Object.assign(s,{depth:.32,pressure:pressure(.32),shore:1,returned:true,terrainHeight:0,
      pitch:0,turn:0,roll:0,verticalSpeed:0,breathRequest:false,breathing:false,speed:2.4});
    if(s.river)frames[0]=snapshot(s);
    return true
  }
  // Modern analogues share the chart frame, never overwrite the 15 Ma DEM.
  function travel(zone,chainage=0){
    if(s.rewind)return false;
    if(Object.hasOwn(reefSites,zone)){
      const p=reefSites[zone];
      if(!navigate(p.lon,p.lat))return false;
      Object.assign(s,{travelScale:1,shelf:true,depth:p.depth,pressure:pressure(p.depth),localTravel:0,localTravelCarry:0,
        kelp:0,shore:0,deep:false,turn:0,pitch:0,airHeight:0,breathing:false,breathRequest:false,reserve:false,
        breathTimer:0,oxygen:100,airSeconds:s.breathMinutes*60,vent:0,singularity:0});
      frames[0]=snapshot(s);
      return true
    }
    if(zone==='antarctic'||zone==='arctic'){
      const side=zone==='arctic'?1:-1;
      // Find usable open water just off the current terminus. Check the
      // approach corridor against the DEM, not just a hard-coded waypoint.
      for(const gap of [1.5,1,2,.4,.16,3.5,5]){
        for(let k=0;k<120;k++){
          const x=wrapLon((side>0?12:-115)+k*137.508);
          const edge=iceEdge(x,side,s.time),y=side*(edge-gap);
          if(Math.abs(y)<61||water(x,y)<120||water(x,y+.13*side)<50||water(x,y-.18*side)<50)continue;
          if(!navigate(x,y))continue;
          Object.assign(s,{heading:side>0?0:Math.PI,day:0,sun:0,polarNightStart:s.time,
            depth:.09,deep:false,pressure:pressure(.09),breathing:false,breathTimer:0,
            pitch:0,roll:0,turn:0,shore:0,vent:0,singularity:0,kelp:0,travelScale:1,view:0});
          stepIce(s,0);frames[0]=snapshot(s);return true;
        }
      }
      return false;
    }
    if(zone==='shore'||zone==='strand'){
      s.encounter=null;s.epochShift=0;
      let river=null,where;
      if(s.river){
       const side=Math.sign(s.riverBank)||s.riverDirection;
       const heading=s.riverBearing+side*Math.PI*.5;
       const bank=direct(s.lon,s.lat,heading,s.channelHalf-Math.abs(s.riverBank));
       where={lon:bank.lon,lat:bank.lat,heading};
       const {riverDirection,channelPath,riverOffset,riverBank,riverTravel}=s;
       river={zone:riverKeys[s.riverIndex],d:s.riverMetres,side,state:{riverDirection,channelPath,riverOffset,riverBank,riverTravel,
       riverTravelCarry:s.riverTravelCarry,riverYaw:s.riverYaw,scour:s.scour}};
      }else if(s.coast){
       const {lon,lat}=shorePoint(s.coast,0,s.shoreAlong);
       where={lon,lat,heading:s.coast.heading};
      }else where=boundary(s.lon,s.lat)||boundary(-145,-6);
      if(!where)return false;
      if(iceGap(where.lon,where.lat,s.time)<=0){iceWarning(s);return false}
      resetFlights(s);
      Object.assign(s,where,{crawling:true,course:null,circuit:null,fix:null,river:false,riverOffset:0,shelf:false,depth:0,bottom:0,shore:1,
       travelScale:1,landTravelM:0,pressure:1,breachAge:-10,airHeight:0,deep:false,
       burst:0,charge:0,kelp:0,turn:0,pitch:0,speed:0,roll:0,rollRate:0,breathing:false,breathTimer:0});
      s.coast={...where,river};s.shoreAlong=0;s.playa=0;s.beachRun=null;s.returned=false;s.auto=false;
      if(zone==='strand'){
       const start=direct(where.lon,where.lat,where.heading,-22);
       Object.assign(s,{lon:start.lon,lat:start.lat,travelScale:1,playa:-22,beachRun:{...where,river,left:22},returned:false,crawling:false,depth:.9,speed:3,bottom:7,oxygen:100,airSeconds:s.breathMinutes*60,reserve:false,breathRequest:false,flight:null});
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
        if(z>30&&z<75&&navigate(x,y)){s.shelf=true;s.depth=8;s.pod=true;s.deep=false;s.travelScale=s.pace;
          s.kelp=1;s.pressure=pressure(s.depth);frames[0]=snapshot(s);return true}
      }
      return false;
    }
    if(!navigate(-145,-6))return false;
    s.travelScale=s.pace;
    if(zone==='deep'||zone==='vent'){
      if(zone==='vent'&&!navigate(-109,-27))return false;
      if(zone==='vent')s.travelScale=1;
      s.depth=Math.min(s.bottom-2,zone==='vent'?s.bottom-18:728);s.deep=s.depth>=700;s.sonar=0;
      s.vent=clamp((s.depth-2300)/180,0,1);s.singularity=s.vent*.62;s.breathing=false;s.breathTimer=0;
    }
    else s.depth=6;
    if(riverKeys.includes(zone)){
      s.riverIndex=riverKeys.indexOf(zone);
      const way=waterway(s.riverIndex);
      const d=clamp(Number.isFinite(chainage)?chainage:0,0,way.length);
      Object.assign(s,{river:true,riverMetres:d,riverDirection:d>=way.length?-1:1,
        riverT:way.locate(d).t,riverOffset:0,riverBank:0,riverYaw:0,riverLimit:0,riverTravel:0,riverTravelCarry:0,riverFlow:undefined,shore:1,
        channelPath:0,fromChannel:0,oldChannel:0,switchAt:undefined,scour:0,pitch:0,turn:0,speed:3,
        breathTimer:0,breathing:false,breathRequest:false});
      stepRiver(s,0,0,s.riverDirection===-1);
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
    if(s.circuit)s.travelScale=s.circuit.pace;
    s.fix=s.circuit=null;
    s.course={lon:wrapLon(lon),lat};s.routeStatus='循航向游动';s.shelf=false;return true;
  }
  return {s,tick,rewind,navigate,travel,route,relay,setPace,returnToWater};
}
