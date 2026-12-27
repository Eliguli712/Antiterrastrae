// The centre stays on Earth. The player and school move in the local tangent
// plane. Angles are bearings (clockwise from north), lengths in metres.
import {direct,inverse} from './geodesy.mjs';
const tau=2*Math.PI,wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
export function fixTarget(s,p){
 const d=Math.hypot(p.x,p.z);
 if(!Number.isFinite(d)||d<.1)return;
 const {lon,lat}=direct(s.lon,s.lat,s.heading+Math.atan2(p.z,p.x),d);
 s.fix={lon,lat,time:s.time};
}
export function leaveOrbit(s){
 if(!s.circuit)return;
 s.travelScale=s.circuit.pace;
 s.circuit=null;
}
export function circle(s,sign=1,radius=16){
 if(s.crawling||s.beachRun||s.river||s.encounter||s.rewind)return false;
 const goal=s.fix&&s.time>=s.fix.time&&s.time-s.fix.time<15?s.fix:null;
 const d=goal?inverse(s.lon,s.lat,goal.lon,goal.lat).metres:Infinity;
 const locked=d<=360;
 const a=locked?goal:direct(s.lon,s.lat,s.heading+sign*Math.PI/2,radius);
 s.circuit={lon:a.lon,lat:a.lat,locked,radius,sign,started:s.time,pace:s.travelScale,travelled:0};
 Object.assign(s,{travelScale:1,pod:true,course:null,hunt:false,collect:false,follow:false,shelf:false,routeStatus:'',fix:null,
  view:0,cameraMode:'auto',relicFocus:false,jellyShow:false,visitStart:-100});
 pilot(s);return true
}
export function pilot(s){
 const a=s.circuit;
 if(!a)return {};
 const {metres:r,bearing:b}=inverse(s.lon,s.lat,a.lon,a.lat);
 const rel=wrap(b-s.heading),err=r-a.radius;
 const delta=wrap(b-(a.bearing??b));
 // Keep a stable tangent with radial feedback, correcting for current and rudder lag.
 const speed=limit(3.8+.1*Math.abs(err),3.8,7);
 const tangent=b-a.sign*(Math.PI/2-Math.atan(1.58*err/a.radius));
 const flow=s.oceanState,side=(flow?.east||0)*Math.cos(tangent)-(flow?.north||0)*Math.sin(tangent);
 const lead=Math.asin(limit(-side/speed,-.78,.78));
 const heading=tangent+lead+a.sign*Math.min(.16,1.4/Math.max(1,r));
 s.circuit={...a,bearing:b,distance:r,x:r*Math.cos(rel),z:r*Math.sin(rel),
   travelled:a.travelled+(Math.abs(err)<a.radius*.55?a.sign*delta:0)};
 return {heading,cruise:speed}
}
export function ringSlot(s,j,n){
 const q=s.circuit;
 // Fill the whole ring, leaving a gap for the pilot. Small radial
 // and phase offsets keep individuals from swimming as a rigid disc.
 const phase=q.sign*tau*(j+1)/(n+1)+.045*Math.sin(.42*s.time+j*2.4);
 const angle=q.bearing+Math.PI+phase-s.heading;
 const radius=q.radius+(j%2?1.28:-1.32)+.87*Math.sin(j+.31*s.time);
 return {x:q.x+radius*Math.cos(angle),z:q.z+radius*Math.sin(angle),
  y:1.16*Math.sin(.37*s.time+j*1.87)-.4,course:wrap(angle+q.sign*Math.PI/2)}
}

// Six half-planes instead of six discrete checkpoints. A segment that
// crosses two planes near a corner is scored at its first intersection.
export const apothem=96;
export const normals=Array.from({length:6},(_,j)=>[Math.sin(tau*j/6),Math.cos(tau*j/6)]);
export function boundaryStep(prev,x,y,heading){
 let margin=Infinity,along=Infinity,edge=-1,fraction=Infinity;
 for(let i=0;i<6;i++){
  const [u,v]=normals[i],before=apothem-u*prev.x-v*prev.y;
  const d=apothem-u*x-v*y,dp=u*Math.sin(heading)+v*Math.cos(heading);
  if(dp>1e-9)along=Math.min(along,d/dp);
  if(d<margin){margin=d;edge=i}
  if(d<=0&&before>d)fraction=Math.min(fraction,Math.max(0,before/(before-d)));
 }
 return {x,y,margin,along,edge,fraction}
}
export function advanceBoundary(s,b){
 const old=b.bounds;
 const {bearing,metres}=inverse(b.origin.lon,b.origin.lat,s.lon,s.lat);
 const p=boundaryStep(old,metres*Math.sin(bearing),metres*Math.cos(bearing),s.heading);
 // Oxygen at the intersection, including exhaustion during this substep.
 const atZero=old.air<=0?0:s.oxygen<=0?old.air/(old.air+Math.max(0,-(s.rawOxygen??s.oxygen))):Infinity;
 b.bounds={...p,air:s.oxygen};
 if(p.fraction<=1&&p.fraction<atZero)return 'won';
 if(s.oxygen<=0)return 'lost';
 return ''
}
