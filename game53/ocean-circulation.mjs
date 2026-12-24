// A compressed-time ocean for play. The 15 Ma land mask and depths are from
// PALEOMAP (see ocean-data/source.json). Winds, water velocities, wave heights
// and cyclone tracks are synthetic. No 15 Ma weather observations are implied.
// Seasonal reversal: Shankar, Vinayachandran & Unnikrishnan (2002), Prog. Oceanogr.
// Structure: https://www.weather.gov/media/ohx/PDF/Weather101Tropics.pdf
import {elevation,wrapLon,oceanReady} from './ocean.mjs';
const rad=Math.PI/180, pi=Math.PI, tau=2*pi;
const unit=x=>Math.min(1,Math.max(0,x));
const fade=x=>{const y=unit(x);return y*y*(3-2*y)};
const gauss=x=>Math.exp(-x*x);
const tracks=[
 // centroid, hemisphere, phase. Each track drifts west then recurves poleward.
 [-147,-1,0.78],[148,1,.14],[78,1,.42],[-52,1,.27],[85,-1,.95],[168,-1,.61]
];
export function cyclones(time,mode,anchor){
 if(mode==='clear'||mode==='rain'||mode==='monsoon')return [];
 if(mode==='cyclone'&&anchor){
  // A moving training cyclone. Tied to a fixed ocean position once per
  // selection, so the whale may leave the eyewall, circle it or enter the eye.
  const h=anchor.lat<0?-1:1,ang=(time-anchor.time)*.035;
  return [{lon:wrapLon(anchor.lon+.49*Math.cos(ang)/Math.max(.25,Math.cos(rad*anchor.lat))),
   lat:Math.max(-87,Math.min(87,anchor.lat+h*.88*Math.sin(ang))),h,radius:.49,peak:43,exercise:true}];
 }
 const a=[];
 for(const [base,h,start] of tracks){
  const f=((time/360+start)%1+1)%1;
  const lon=wrapLon(base+10-36*f+32*f**3),lat=h*(8.4+20*f*f+2*Math.sin(rad*base+4*f));
  const season=.70+.30*h*Math.sin(tau*time/720+.2);
  const deep=oceanReady()?fade(-elevation(lon,lat)/240):1;
  const peak=53*deep*season*fade(f/.21)*fade((1-f)/.26);
  if(peak>1)a.push({lon,lat,h,peak,radius:.48+.13*Math.cos(4*f)});
 }
 return a;
}
function vortex(x,y,t,storms){
 let east=0,north=0,wall=0,bands=0,eye=0,spin=0,dirE=0,dirN=0;
 for(const c of storms){
  const v=y-c.lat,u=wrapLon(x-c.lon)*Math.cos((y+c.lat)*.5*rad),d=Math.hypot(u,v);
  if(d>c.radius*11)continue;
  const r=d/c.radius,n=1/Math.max(d,.001),h=c.h;
  const taper=fade((11-r)/5),strength=unit(c.peak/42),flow=c.peak*taper*2*r/(1+r*r);
  // Tangent reverses across the equator. Inflow is directed towards low pressure.
  east+=(-h*v-.17*u)*n*flow;north+=(h*u-.17*v)*n*flow;
  const winding=2*Math.atan2(v,u)+h*(3.54*Math.log1p(r)-.13*t);
  const ribbon=(.5+.5*Math.cos(winding))**3;
  wall=Math.max(wall,strength*gauss((r-1)/.63));
  bands=Math.max(bands,strength*taper*fade(r/.72)*(.24+.76*ribbon)/(1+.09*r));
  eye=Math.max(eye,strength*(1-fade(r/.68)));
  if(Math.abs(spin)<strength*taper){spin=h*strength*taper;dirE=-u*n;dirN=-v*n}
 }
 return {east,north,wall,bands,eye,spin,dirE,dirN};
}
// Rough coast normal from the same spherical DEM as navigation. The continental
// contrast stencil is regional, deliberately larger than the bathymetric stencil.
function margin(x,y,co){
 const l=.105/co,b=.105;
 const gx=elevation(x+l,y)-elevation(x-l,y),gy=elevation(x,y+b)-elevation(x,y-b);
 const m=Math.max(.001,Math.hypot(gx,gy));
 let land=0,ex=0,ny=0;
 for(let j=0;j<8;j++){
  const a=j*pi/4,ca=Math.cos(a),sa=Math.sin(a);
  const f=.55*fade((elevation(x+ca*5/co,y+sa*5)+80)/140)
         +.45*fade((elevation(x+ca*14/co,y+sa*14)+100)/180);
  land+=f;ex+=f*ca;ny+=f*sa;
 }
 return {x:gx/m,y:gy/m,slope:fade(m/300),land:land/8,ex:ex*.36,ny:ny*.36};
}
export function circulation(s,storms){
 const lon=s.lon||0,lat=s.lat||0,t=s.time??s.seconds??0,d=Math.max(0,s.depth||0),x=lon*rad,y=lat*rad;
 const mode=s.weatherMode,co=Math.max(.12,Math.cos(y)),h=lat<0?-1:1;
 const z=Math.max(0,s.bottom??(oceanReady()?-elevation(lon,lat):4000));
 const g=oceanReady()?margin(lon,lat,co):{x:0,y:0,slope:0,land:0,ex:0,ny:0};
 const m=mode==='monsoon',season=Math.sin(t*tau/720+.2),tropics=gauss((Math.abs(lat)-13)/20);
 const indian=gauss(wrapLon(lon-78)/37)*gauss((lat-10)/18);
 const strength=unit((.09+1.3*g.land)*tropics+.88*indian);
 const monsoon=m?(.93+.07*Math.sin(t*.073)):season*strength;
 const v=vortex(lon,lat,t,storms??cyclones(t,mode,s.stormAnchor));
 const belt=Math.cos(4*y);
 const cross=monsoon*(5.6+3.5*indian);
 let we=-4.6*belt+1.36*Math.cos(2*x-3*y+.03*t)+cross*(1+g.ex*h)+v.east;
 let wn=-2.9*Math.sin(4*y)+1.12*Math.sin(x*5+t*.019)+cross*(.71+g.ny*h)+v.north;
 if(mode==='clear'){we*=.53;wn*=.53}
 const wind=Math.hypot(we,wn),shelf=1/(1+(z/285)**1.46);
 const coast=1-fade(z/160),arc=.36+h*.065;
 // Wind drift turns to the right in the north, left in the south.
 const skin=.024*Math.exp(-d/68),decay=Math.exp(-d/490);
 let east=(-.39*belt+.17*Math.cos(8*y-t*.018)+.17*Math.sin(4*x-.01*t)+.34*monsoon)*co*decay+skin*(we+h*arc*wn);
 let north=(.21*Math.sin(3*x-2*y+.017*t)+.09*Math.cos(7*x+y+.03*t)+.10*monsoon)*co*decay+skin*(wn-h*arc*we);
 // Game-time regime change. The coastline remains the reference DEM.
 if(s.epochShift){
  const phi=.61*s.epochShift+3*x-4*y,amp=.33+.17*Math.cos(.7*s.epochShift);
  east+=amp*co*Math.cos(phi);north+=amp*Math.sin(phi+y);
 }
 // Project the shoreward component onto the isobath, retain the shelf jet.
 const normal=east*g.x+north*g.y,along=.34*(.36+.64*g.slope)*shelf*h*decay;
 const diverted=normal*Math.max(g.slope*shelf,.97*coast)*(.4+.6*Number(normal>0));
 east+=along*g.y-diverted*g.x;north-=along*g.x+diverted*g.y;
 const vertical=.069*Math.sin(7*x+4*y+t*.21)*decay-.096*g.slope*shelf*normal-.070*v.wall*Math.exp(-d/110);
 const rough=unit(.11+wind*.036+.18*v.wall+.12*g.slope*shelf);
 const shelter=s.river?.16:s.crawling?.25:1;
 const height=Math.min(.38*z,.18+.029*wind**1.56)*shelter*(1-.29*g.land);
 if(s.river){east=(s.riverFlow||0)*Math.sin(s.riverBearing||0);north=(s.riverFlow||0)*Math.cos(s.riverBearing||0)}
 if(s.crawling){east=0;north=0}
 return {east,north,vertical,we,wn,wind,monsoon,wall:v.wall,bands:v.bands,eye:v.eye,spin:v.spin,
  dirE:v.dirE,dirN:v.dirN,rough:rough*shelter,height,shelf,slope:g.slope,land:g.land};
}
// Dispersive components, in game metres. Keep phase continuous when depth changes.
// https://web.mit.edu/fluids-modules/waves/www/material/chap-3.pdf
const k=[tau/23,tau/11.7,tau/4.1];
export function advanceOcean(s,dt){
 if(s.weatherMode==='cyclone'){
  if(!s.stormAnchor)s.stormAnchor={lon:s.lon,lat:s.lat,time:s.time};
 }else s.stormAnchor=null;
 const c=circulation(s);
 s.oceanState=c;
 const a=Math.sin(s.heading),b=Math.cos(s.heading);
 const along=c.east*a+c.north*b,across=c.east*b-c.north*a;
 s.driftAlong=(s.driftAlong||0)+along*dt;
 s.driftAcross=(s.driftAcross||0)+across*dt;
 for(let i=0;i<3;i++){
  const key='swellPhase'+i;
  s[key]=(s[key]||0)+dt*Math.sqrt(9.81*k[i]*Math.tanh(Math.max(1,s.bottom)*k[i]));
 }
 return [c.east,c.north,c.vertical];
}
