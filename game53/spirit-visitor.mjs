// Fictional encounter weights, not population estimates. One draw per quiet
// crossing, weighted towards cooler continental shelves. Repeat rendering
// of the same simulation frame does not roll a new encounter.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
const rad=Math.PI/180;
function draw(value){
 let h=Math.imul(value^(value>>>16),0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967296
}
export function visitorOdds(s){
 const polar=smooth((Math.abs(s.lat)-16)/44);
 const shelf=1-smooth((s.bottom-160)/840);
 return (.014+.032*polar+.028*shelf)*(1-.52*smooth((s.depth-70)/135))
}
function distant(s,v){
 const dy=(s.lat-v.lat)*rad,dx=(s.lon-v.lon)*rad;
 // Keep a sighting during ordinary movement, even across ±180° or a
 // habitat boundary. A long map jump leaves the visitor behind.
 return Math.sin(dy*.5)**2+Math.cos(s.lat*rad)*Math.cos(v.lat*rad)*Math.sin(dx*.5)**2>.0000762
}
export function spiritVisitor(s,age,cycle){
 const now=s.seconds;
 let v=s.paleVisitor;
 if(v&&v.start<=now&&now<v.start+28&&!distant(s,v)){
  const t=now-v.start,u=(t-14)/14;
  const a=t*.41+v.phase;
  // Arrive from the wake, bank in towards the pod and disappear forward.
  const x=2.04*(t-14)+.74*Math.sin(a);
  const z=-8.2-21*u*u+.81*Math.cos(a);
  const vx=2.04+.74*.41*Math.cos(a),vz=-3*u-.81*.41*Math.sin(a);
  const free=.48+1.06*Math.sin(.31*t+v.phase)-2.63*u*u;
  const y=Math.min(s.depth-2.25,free);
  const vy=y<free?0:.3286*Math.cos(.31*t+v.phase)-5.26*u/14;
  const ageOfEcho=(s.sonar??99)-Math.hypot(x,y,z)/14;
  const alarm=ageOfEcho>0&&ageOfEcho<2.8?Math.sin(Math.PI*ageOfEcho/2.8)**2:0;
  const spirit=smooth(Math.min(t,28-t)/4)*(.68+.1*Math.sin(a)+.22*alarm);
  return {type:'Spirit',typeId:3,course:'passage',bulk:1.04,speed:3.8,list:[
   {x,y,z,vx,vy,vz,spirit,turn:-.32+.13*Math.sin(a),alarm,phase:2.83*t+v.phase,
    length:7.68,male:true,calf:false,fin:1.69,oxygen:92,energy:87,prey:-1,activity:alarm>.4?'应答':'随行'}
  ]}
 }
 if(s.rewind)return null;
 if(v&&now<v.start+28&&distant(s,v))s.paleVisitor=v={...v,start:-100};
 if(age<=46||age>=52||v?.cycle===cycle||!Number.isFinite(s.lon+s.lat))return null;
 // Seed is copied by the existing rewind snapshots. Each immutable event
 // records its birthplace, so habitats cannot reroll the same crossing.
 const seed=s.paleSeed??=(Math.random()*4294967296)>>>0;
 const key=seed^Math.imul(cycle+1,0x9e3779b1)^Math.imul(Math.floor(s.lon/4),0x15e5)^Math.floor(s.lat/4);
 const start=draw(key)<visitorOdds(s)?now:-100;
 s.paleVisitor={cycle,start,lat:s.lat,lon:s.lon,phase:draw(key^0x525abb)*2*Math.PI};
 return start===now?spiritVisitor(s,age,cycle):null
}
