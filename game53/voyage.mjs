// Navigation uses the 15 Ma surface. Currents and the century jumps are
// simulated for play, not reconstructions of individual historical events.
import {elevation,wrapLon} from './ocean.mjs';
import {createSwimmer,step} from './motion.mjs';

const R=6371008.8, rad=Math.PI/180, tau=2*Math.PI;
const wrapAngle=a=>a-tau*Math.floor((a+Math.PI)/tau);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const pressure=d=>1+1025*9.80665*d/101325;
const water=(lon,lat)=>-elevation(lon,lat);
const snapshot=s=>{const {trail,...state}=s;return state};
const angles=new Set(['heading','phase']);
const discrete=new Set(['age','breaths','nextJump','seed','view','riverIndex','crystals']);

function advance(s,bearing,metres){
  const lat=s.lat*rad,d=metres/R;
  const sinLat=Math.sin(lat),cosLat=Math.cos(lat);
  const y=Math.asin(clamp(sinLat*Math.cos(d)+cosLat*Math.sin(d)*Math.cos(bearing),-1,1));
  const x=Math.atan2(Math.sin(bearing)*Math.sin(d)*cosLat,Math.cos(d)-sinLat*Math.sin(y));
  const lon=wrapLon(s.lon+x/rad),latitude=y/rad;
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
    lon:-145,lat:-6,bottom:water(-145,-6),time:0,age:15000000,
    river:false,riverIndex:0,riverT:0,shelf:false,distance:0,travelScale:3600,rewind:false,trail:[[-145,-6]],
    seed:0x15a3,lastAge:15000000,nextJump:6.4
  });
  s.pressure=pressure(s.depth);
  const frames=[snapshot(s)],trailTimes=[0];
  let reverse=null;
  function navigate(lon,lat){
    if(s.rewind||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>=90)return false;
    const bottom=water(lon,lat);
    if(bottom<2)return false;
    s.river=false;s.shelf=false;s.travelScale=3600;s.lon=wrapLon(lon);s.lat=lat;s.bottom=bottom;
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
    if(!s.river)s.bottom=water(s.lon,s.lat);
    if(s.bottom<2){s.lon=a.lon;s.lat=a.lat;s.bottom=a.bottom}
    s.depth=Math.min(s.depth,s.bottom-1);s.pressure=pressure(s.depth);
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
      const [east,north,verticalFlow]=currents(s);
      let steer;
      if(input.left||input.right)s.shelf=false;
      if(s.shelf){
        // Local tangent to a depth isoline, biased back toward a 70 m shelf.
        const dx=water(s.lon+.08,s.lat)-water(s.lon-.08,s.lat),dy=water(s.lon,s.lat+.08)-water(s.lon,s.lat-.08);
        const a=Math.atan2(dx,dy)+Math.PI/2+clamp((s.bottom-70)*.008,-1,1);
        steer=clamp(wrapAngle(a-s.heading)*1.7,-1,1);
      }
      step(s,h,{...input,steer},{flow:Math.hypot(east,north),verticalFlow,bottom:s.bottom});
      s.time=s.seconds;
      if(s.time>=s.nextJump)jump(s);
      const v=s.speed*Math.cos(s.pitch);
      const vx=v*Math.sin(s.heading)+east,vy=v*Math.cos(s.heading)+north;
      const bearing=Math.atan2(vx,vy),metres=h*s.travelScale*Math.hypot(vx,vy);
      if(s.river){
        const points=rivers[s.riverIndex];
        s.riverT=clamp(s.riverT+metres/160000*(input.left?-1:1),0,points.length-1.0001);
        const a=Math.floor(s.riverT),u=s.riverT-a,p=points[a],q=points[a+1];
        s.lon=p[0]+(q[0]-p[0])*u;s.lat=p[1]+(q[1]-p[1])*u;
        s.heading=(Math.atan2(q[0]-p[0],q[1]-p[1])+(input.left?Math.PI:0)+tau)%tau;
        s.distance+=metres;s.bottom=28+7*Math.cos(s.riverT*4);
      }else if(!advance(s,bearing,metres)){
        // Try the less disruptive tangent first. Turn offshore if boxed in.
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
    if(zone==='deep'){s.depth=Math.min(s.bottom-2,728);s.deep=s.depth>=700;s.sonar=0}
    else s.depth=6;
    if(['amazon','yangtze','nile'].includes(zone)){
      s.riverIndex=['amazon','yangtze','nile'].indexOf(zone);s.river=true;s.riverT=0;
      [s.lon,s.lat]=rivers[s.riverIndex][0];s.bottom=35;
    }
    s.deep=s.depth>=700;s.pressure=pressure(s.depth);s.trail[0]=[s.lon,s.lat];frames[0]=snapshot(s);return true;
  }
  return {s,tick,rewind,navigate,travel};
}
