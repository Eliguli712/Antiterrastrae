// Navigation uses the 15 Ma surface. Currents and the century jumps are
// simulated for play, not reconstructions of individual historical events.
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
const discrete=new Set(['age','breaths','nextJump','seed','view','riverIndex','crystals','qEpisodes',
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

function currents(s){
  const x=s.lon*rad,y=s.lat*rad,t=s.time;
  const shelf=1/(1+s.bottom/500);
  const east=(.75*Math.cos(5*y)-.32*Math.sin(4*x+.017*t)+.21*Math.cos(8*y-.09*t))*Math.cos(y);
  const north=.34*Math.sin(3*x-2*y+.027*t)+.18*Math.sin(t*.113+y*9);
  const scale=(1+.7*shelf)*Math.exp(-s.depth/450);
  return [east*scale,north*scale,.11*Math.sin(x*7+y*4+t*.21)*scale];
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
    relicMask:0,gates:0,lastGate:-10,relicFocus:false,lon:-145,lat:-6,bottom:water(-145,-6),time:0,age:15000000,
    river:false,riverIndex:0,riverT:0,shelf:false,distance:0,travelScale:3600,rewind:false,trail:[[-145,-6]],
    seed:0x15a3,lastAge:15000000,nextJump:6.4,course:null,routeStatus:'',iceBlockedUntil:-1,polarNightStart:-999,crawling:false,terrainHeight:0,landTravelM:0,
  });
  s.pressure=pressure(s.depth);
  const frames=[snapshot(s)],trailTimes=[0];
  let reverse=null;
  function navigate(lon,lat){
    if(s.rewind||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>=90)return false;
    if(iceGap(lon,lat,s.time)<=0){iceWarning(s);return false}
    const bottom=water(lon,lat);
    if(bottom<2)return false;
    s.river=false;s.shelf=false;s.crawling=false;s.course=null;s.routeStatus='';s.terrainHeight=0;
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
      if(key==='rewind')continue;
      const v=a[key],w=b[key];
      if(typeof v!=='number'||discrete.has(key)||key==='lastAge')s[key]=v;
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
      const [east,north,verticalFlow]=currents(s);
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
      step(s,h,s.crawling?{left:input.left,right:input.right,idle:0}:{...input,steer},
       {flow:Math.hypot(east,north),verticalFlow,bottom:s.bottom,iceBlocked:Math.abs(s.lat)>58&&iceGap(s.lon,s.lat,s.seconds+h)<.01});
      s.time=s.seconds;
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
      if(s.time>=s.nextJump)jump(s);
      const v=s.speed*Math.cos(s.pitch);
      // Aerial movement is in metres, without compressed chart time or currents.
      const vx=s.airStep?s.airStep.east/h:v*Math.sin(s.heading)+east,vy=s.airStep?s.airStep.north/h:v*Math.cos(s.heading)+north;
      const bearing=Math.atan2(vx,vy),metres=h*(s.airStep?1:s.travelScale)*Math.hypot(vx,vy);
      if(s.crawling){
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
        const points=rivers[s.riverIndex];
        s.riverT=clamp(s.riverT+metres/160000*(input.left?-1:1),0,points.length-1.0001);
        const a=Math.floor(s.riverT),u=s.riverT-a,p=points[a],q=points[a+1];
        s.lon=p[0]+(q[0]-p[0])*u;s.lat=p[1]+(q[1]-p[1])*u;
        s.heading=(Math.atan2(q[0]-p[0],q[1]-p[1])+(input.left?Math.PI:0)+tau)%tau;
        s.distance+=metres;s.bottom=28+7*Math.cos(s.riverT*4);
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
  const rivers=[[[-49,0],[-52,-1.5],[-55,-2],[-58,-3],[-60,-3.1],[-64,-3.8],[-68,-3.3]],[[122,31.4],[120,32],[118.6,32],[117,30.8],[114.3,30.6],[111.3,30.7],[108,30]],[[31.5,31.5],[31,30],[30.7,28],[31.8,26.6],[32.8,25.6],[32.9,24]]];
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
    if(zone==='shore'){
      const where=boundary(s.lon,s.lat)||boundary(-145,-6);
      if(!where)return false;
      if(iceGap(where.lon,where.lat,s.time)<=0){iceWarning(s);return false}
      resetFlights(s);
      Object.assign(s,where,{crawling:true,course:null,river:false,shelf:false,depth:0,bottom:0,shore:1,
       travelScale:1,landTravelM:0,pressure:1,breachAge:-10,airHeight:0,deep:false,
       burst:0,charge:0,kelp:0,turn:0,pitch:0,speed:0,roll:0,rollRate:0,breathing:false,breathTimer:0});
      s.terrainHeight=elevation(s.lon,s.lat);s.trail.length=0;s.trail.push([s.lon,s.lat]);
      frames.length=trailTimes.length=0;frames.push(snapshot(s));trailTimes.push(s.time);return true;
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
      if(zone==='vent')s.travelScale=80;
      s.depth=Math.min(s.bottom-2,zone==='vent'?2530:728);s.deep=s.depth>=700;s.sonar=0;
      s.vent=clamp((s.depth-2300)/180,0,1);s.singularity=s.vent*.62;s.breathing=false;s.breathTimer=0;
    }
    else s.depth=6;
    if(['amazon','yangtze','nile'].includes(zone)){
      s.riverIndex=['amazon','yangtze','nile'].indexOf(zone);s.river=true;s.riverT=0;
      [s.lon,s.lat]=rivers[s.riverIndex][0];s.bottom=35;
    }
    s.deep=s.depth>=700;s.pressure=pressure(s.depth);s.trail[0]=[s.lon,s.lat];frames[0]=snapshot(s);return true;
  }
  function relay(lon,lat,depth){
    if(!Number.isFinite(depth)||depth<800||depth>1000||!Number.isFinite(lon)||!Number.isFinite(lat)||water(lon,lat)<=depth+2||!navigate(lon,lat))return false;
    Object.assign(s,{depth,deep:true,pressure:pressure(depth),flight:null,breathRequest:false,breathing:false,breathTimer:0,verticalSpeed:0,
      pitch:0,turn:0,roll:0,surface:false,auto:false,idle:0,shore:0,vent:0,singularity:0,travelScale:72,kelp:0,routeStatus:'黑域 · 温跃层'});
    s.eco={...s.eco,pod:s.eco.pod.map(p=>({...p,flight:null,leap:0}))};
    frames[0]=snapshot(s);return true;
  }
  function route(lon,lat){
    if(s.rewind||s.river||s.crawling||!Number.isFinite(lon+lat)||Math.abs(lat)>=89.99||water(lon,lat)<2)return false;
    if(iceGap(lon,lat,s.time)<=0){iceWarning(s);return false}
    s.course={lon:wrapLon(lon),lat};s.routeStatus='循航向游动';s.shelf=false;return true;
  }
  return {s,tick,rewind,navigate,travel,route,relay};
}
