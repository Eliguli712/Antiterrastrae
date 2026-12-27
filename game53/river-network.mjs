import {waterway} from './river-geometry.mjs';
import {addTravel,integrate,direct} from './geodesy.mjs';
// Fictional corridors inspired by modern hydraulic sections. Values represent
// playable thalwegs, never navigation soundings or an inferred Miocene DEM.
// Lower Amazon: doi 10.1002/2013WR014091. Yangtze: 10.1029/2019WR025945.
// Damietta: 10.1029/2022EF002987. See the field notes for scale choices.
// Width and thalweg depth in metres at the river-tracks station indices.
const sections=[
 [[7600,31],[5700,35],[2100,58],[3850,44],[3100,54],[2750,37],[2200,29]],
 [[14000,16],[4350,24],[2380,31],[1720,39],[1590,27],[1080,48],[810,56]],
 [[280,12],[630,14],[790,16],[515,19],[490,15],[420,23]]
];
const tau=Math.PI*2,clip=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const names=['Amazon','Yangtze','Nile'];
// Binary tree in heap order. Each daughter rejoins at both ends. Finer side
// arms rejoin twice as often, with smaller amplitude and a distinct phase.
export function channel(i,reach,u,path){
 const seed=i*2.34+reach*1.36;
 const meander=Math.sin(u*Math.PI)**2;
 let y=meander*(.13*Math.sin(u*9+seed)+.04*Math.sin(u*26+seed*1.4));
 let narrow=0;
 const level=Math.floor(Math.log2(path+1)),code=path+1;
 for(let k=0;k<level;k++){
  const side=((code>>(level-k-1))&1)?1:-1,v=u*(1<<k);
  const arm=Math.sin(Math.PI*v)**2;
  y+=side*(.61/(2.25**k))*arm*(.9+.1*Math.cos(13*v+seed+side));
  narrow+=arm*(.92+.17*Math.cos(6*v+seed+side))
 }
 return {y,narrow,level}
}
const smooth=x=>{x=clip(x,0,1);return x*x*(3-2*x)};
// Keep the longitudinal and cross-stream controls independent. The unscaled
// reach runs in metres. Only the local banks are brought closer to camera.
export function stepRiver(s,h,speed,down,lateral=0){
 const i=s.riverIndex,list=sections[i],prev=s.riverT;
 const way=waterway(i),pace=s.airStep?1:s.travelScale||1;
 const direction=down?-1:1;
 const goal=down?Math.PI:0;
 const yaw=h?(s.riverYaw??goal):goal;
 s.riverYaw=yaw+clip(goal-yaw,-2.9*h,2.9*h);
 const facing=Math.cos(s.riverYaw);
 const phase=s.time*tau/107-prev*.74,amp=[2.3,1.83,.56][i]*Math.exp(-prev*.86);
 const level=amp*(Math.sin(phase)+.11*Math.sin(2*phase+.7));
 const ebb=amp*(Math.cos(phase)+.22*Math.cos(2*phase+.7))-[1.19,.85,.47][i];
 const current=s.airStep?0:(s.riverFlow??ebb);
 const old=s.riverMetres??0;
 const side=s.riverBank||0,width=s.channelHalf||30;
 const edge=.73*width-2.4;
 const outward=lateral*facing*side>0;
 // At a wall redirect the remaining velocity into the open channel.
 const rudder=clip(lateral,-1,1)*(outward?1-smooth((Math.abs(side)-edge+5)/5):1);
 const cross=speed*.79*rudder*facing;
 // Retain steering authority during the strongest ebb by trimming the
 // swim effort. Bank coordinates stay geographic through a U-turn while
 // the rendered right side changes smoothly with the animal's heading.
 const thrust=Math.sqrt(Math.max(0,speed*speed-cross*cross));
 const along=thrust*facing+clip(current,-.9*thrust,.9*thrust);
 const advance=h*pace*along;
 s.riverMetres=clip(old+advance,0,way.length);
 if((s.riverMetres<=0&&direction<0)||(s.riverMetres>=way.length&&direction>0)){
  s.riverDirection=-direction;
  s.riverLimit=direction
 }
 const route=way.locate(s.riverMetres);
 s.riverT=Math.min(route.t,list.length-1-1e-9);
 const a=Math.floor(s.riverT),u=s.riverT-a,p=list[a],q=list[a+1],weight=smooth(u);
 const path=s.channelPath||0,active=channel(i,a,u,path);
 if(s.oldChannel!==path&&s.switchAt===undefined){s.fromChannel=s.oldChannel||0;s.switchAt=s.time}
 const j=clip((s.time-(s.switchAt??-1e3))/3,0,1),blend=smooth(j);
 const from=channel(i,a,u,s.fromChannel||0);
 const narrow=mix(from.narrow,active.narrow,blend);
 s.channelY=mix(from.y,active.y,blend);
 if(j>=1){s.oldChannel=path;s.switchAt=undefined}
 const metres=mix(p[0],q[0],weight)*(1+.083*Math.sin(17*u+i)*Math.sin(Math.PI*u));
 s.branchDepth=active.level;
 s.riverWidth=Math.max(48,metres*Math.exp(-1.12*narrow)*(1+level*.013));
 s.channelHalf=clip(20+5.7*Math.log(s.riverWidth/48),20,53);
 const room=.73*s.channelHalf-2.4;
 s.riverBank=clip(side+h*cross,-room,room);
 s.riverOffset=s.riverBank*facing;
 const d=s.riverMetres-old,lat=s.riverBank-side;
 integrate(s,'riverTravel',Math.abs(d)/pace);
 addTravel(s,Math.hypot(d,lat),Math.hypot(d/pace,lat));
 const flow=ebb*(.6+.4*Math.sqrt(Math.min(1.8,p[0]/metres)))*Math.exp(-.26*narrow);
 s.riverFlow=flow;s.tideMetres=level;
 s.scour=clip((s.scour||0)+h*(.024*flow*flow-.016-.042*(s.scour||0)),-.3,1.8);
 const pool=Math.sin(Math.PI*u)**2*(.086*Math.sin(16*u+i)+.043*Math.sin(37*u));
 const bank=Math.abs(s.riverOffset+1.9*Math.sin(s.riverTravel*.092))/s.channelHalf;
 const depth=mix(p[1],q[1],weight)*(1+pool)*Math.exp(-.54*narrow)+level+s.scour;
 // Switching side arms changes the depth continuously. The bed
 // rises at most 1.25 m/s, leaving room to pitch up before a collision.
 const target=Math.max(4.2,depth-2*smooth((bank-.17)/.59));
 s.bottom=h?Math.max(target,s.bottom-1.25*h):target;
 const point=direct(route.lon,route.lat,route.bearing+Math.PI*.5,s.riverBank);
 s.lon=point.lon;s.lat=point.lat;s.riverBearing=route.bearing;
 const course=route.bearing+s.riverYaw+Math.asin(rudder*.79);
 const error=course-s.heading;
 if(!s.flight)s.heading=((h?s.heading+Math.atan2(Math.sin(error),Math.cos(error))*(1-Math.exp(-h*5)):course)+tau)%tau;
 s.depth=Math.max(0,Math.min(s.depth,s.bottom-1.35));
}
export function installRiverChart(s){
 const button=document.createElement('button');button.id='armView';button.hidden=true;
 const c=document.createElement('canvas');c.width=500;c.height=192;button.append(c);const label=document.createElement('span');button.append(label);
 document.getElementById('telemetry').append(button);
 const g=c.getContext('2d');let stamp=-Infinity,paths=[];
 const choose=id=>{if(!s.river||s.rewind||s.channelPath===id)return;s.fromChannel=s.channelPath||0;s.switchAt=s.time;s.channelPath=id;stamp=-Infinity};
 button.onclick=e=>{
  if(!e.detail||e.target!==c){choose(((s.channelPath||0)+1)%15);return}
  const b=c.getBoundingClientRect(),x=(e.clientX-b.left)*c.width/b.width,y=(e.clientY-b.top)*c.height/b.height;
  let best=Infinity,which=0;
  for(const [idx,points] of paths.entries())for(const p of points){
    const d=Math.hypot(p[0]-x,p[1]-y);if(d<best){best=d;which=idx}
  }
  choose(which)
 };
 return now=>{
  button.hidden=!s.river;
  if(!s.river||now-stamp<150)return;stamp=now;
  const r=Math.floor(s.riverT),u=s.riverT-r,selected=s.channelPath||0;
  const zoom=70,at=(v,y)=>[14+472*v,96+zoom*y];
  const key=s.riverIndex+':'+r;
  if(c.dataset.reach!==key){
   c.dataset.reach=key;
   paths=Array.from({length:15},(_,id)=>Array.from({length:161},(_,n)=>at(n/160,channel(s.riverIndex,r,n/160,id).y)));
  }
  g.clearRect(0,0,500,192);g.lineJoin=g.lineCap='round';
  for(let n=14;n>=-1;n--){
   const idx=n<0?selected:n;
   g.beginPath();for(const pt of paths[idx])g.lineTo(...pt);
   g.strokeStyle=n===-1?'#9affea':idx===0?'#388aa5':'#357290';
   g.lineWidth=n===-1?5:idx===0?11:idx<3?5:idx<7?3:1.65;g.stroke()
  }
  g.beginPath();g.arc(...at(u,s.channelY),8,0,tau);g.fillStyle='#ffcf84';g.fill();g.lineWidth=3;g.strokeStyle='#143543';g.stroke();
  const zh=document.documentElement.lang.startsWith('zh'),h=s.eco.habitat;
  const tip=(s.riverDirection===-1?'←  ':'→  ')+(zh?'点选支汊':'Select channel')+'  ·  '+names[s.riverIndex]+'  '+(r+1)+' / '+(s.branchDepth||0);
  button.setAttribute('aria-label',tip);button.title=tip;
  label.textContent=tip+'\n'+(zh?'宽 ':'W ')+Math.round(s.riverWidth)+' m   '+(zh?'深 ':'D ')+s.bottom.toFixed(1)+' m'+(h?'\n'+(zh?'鱼群 ':'Fish ')+h.live+' / '+h.capacity+'    '+(zh?'饵料 ':'Food ')+Math.round(100*h.food)+'%':'');
 }
}
// Tributary openings use the same field in terrain, foothills and roots.
export const deltaField=`
 uniform float halfChannel,riverOffset;
 float creek(vec2 q){
  float d=abs(q.y+1.9*sin(q.x*.092))-halfChannel;
  float u=q.x+sign(q.y)*15.+d*.57+1.55*sin(.29*d);
  float s=abs(mod(u+32.,64.)-32.);
  float fork=clamp(d-4.,0.,14.)*.59;
  float twig=clamp(d-10.,0.,9.)*.41;
  float dist=abs(abs(s-fork)-twig);
  return smoothstep(-5.,1.,d)*(1.-smoothstep(1.2,4.1+2.2*(1.-smoothstep(0.,9.,d)),dist))*(1.-smoothstep(14.,26.,d));
 }
`
