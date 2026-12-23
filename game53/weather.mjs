import {circulation} from './ocean-circulation.mjs';
// Simulated fronts moving over the game's spherical ocean. No live forecast or
// magnetic observations are implied. Inputs are in degrees and simulation seconds.
const unit=x=>Math.max(0,Math.min(1,x));
function smooth(a,b,x){
 const y=unit((x-a)/(b-a));return y*y*(3-2*y);
}
export function weatherAt(s){
 const t=s.time??s.seconds??0,lat=Math.max(-90,Math.min(90,s.lat||0)),lon=(s.lon||0)*Math.PI/180;
 const phi=lat*Math.PI/180,co=Math.cos(phi),y=Math.sin(phi),x=co*Math.cos(lon),z=co*Math.sin(lon);
 // Use Cartesian coordinates across the date line and poles. The slower
 // pressure pattern regulates coverage. Small cells produce intermittent showers.
 const front=.50+.27*Math.sin(6*x-3*y+.031*t)+.18*Math.cos(7*z+5*y-.049*t)+.11*Math.sin(13*z+9*x+.079*t);
 const c=s.oceanState||circulation(s);
 const wet=front+.09*Math.cos(15*y-11*x+.17*t)+.31*Math.max(0,c.monsoon);
 const squall=unit(c.wall+.91*c.bands),tropical=unit(.92*Math.abs(c.spin)+.25*c.bands);
 const clear=s.weatherMode==='clear',rainy=s.weatherMode==='rain';
 const rain=clear?0:rainy?.80+.17*Math.sin(t*.074+4*x):Math.max(smooth(.62,.94,wet),squall)*(1-c.eye);
 const cloud=clear?0:rainy?.92:Math.max(.84*rain,smooth(.26,.86,front+.22*Math.max(0,c.monsoon)),tropical)*(1-.79*c.eye);
 const direction=s.heading??0;
 const crossWind=c.we*Math.cos(direction)-c.wn*Math.sin(direction);
 const wind=.63*Math.tanh(crossWind/15)+.055*Math.cos(5*z+.115*t);
 // A migrating high-latitude oval, weaker towards the centre of each cap.
 // Activity shifts its equatorward boundary. Bright daylight masks the glow.
 const activity=.5+.31*Math.cos(.061*t)+.19*Math.sin(.132*t+.46);
 const a=Math.abs(lat),oval=smooth(61-8*activity,71-5*activity,a)*(1-.48*smooth(77,90,a));
 const night=1-smooth(.015,.42,unit(s.sun??.98));
 const aurora=s.auroraEnabled===false?0:oval*night*(.46+.66*activity);
 return {rain,cloud,wind,aurora:unit(aurora),ocean:c};
}

export function createWeather(front,sky){
 let previous,down=0,across=0;
 return (s,dt,reduced=false)=>{
  const target=weatherAt(s),h=Math.max(0,Math.min(.25,dt||0));
  if(!previous)previous={...target,rain:0,cloud:0};
  // Clouds build first, rain reaches the sea later and fades before the sky clears.
  for(const key of ['cloud','rain','wind']){
   const rising=target[key]>previous[key];
   const seconds=key==='wind'?4:key==='cloud'?(rising?1.75:6.8):(rising?4.1:1.9);
   previous[key]+=(target[key]-previous[key])*(-Math.expm1(-h/seconds));
  }
  previous.aurora=target.aurora;previous.ocean=target.ocean;
  const {rain,cloud,aurora,wind}=previous;
  const sign=s.rewind?-1:1;
  down+=sign*h*(reduced?.32:1);across+=sign*h*wind*(reduced?.32:1);
  // Integral displacement keeps streaks continuous when the wind changes.
  front.set(rain,cloud,aurora,wind);
  sky.set(down,across,reduced?.27:1,(s.lat||0)<0?-1:1);
  return previous;
 };
}

// Celestial coordinates are projected from world rays so dragging the camera
// does not drag the sky. Each ribbon folds in azimuth and fans towards zenith.
export const skyShader=`
 uniform vec4 weatherFront,weatherSky;
 vec2 celestial(vec3 D){
  float a=angle+.0006*t;
  return mat2(cos(a),-sin(a),sin(a),cos(a))*D.xz;
 }
 float starField(vec2 p,float scale,float freq,float size){
  vec2 cell=floor(p*scale);
  float seed=hash(cell+scale);
  vec2 v=fract(p*scale)-.19-.62*vec2(hash(cell+62.4),hash(cell-62.3));
  float magnitude=smoothstep(freq,1.,seed);
  float pulse=1.+.17*weatherSky.z*sin(seed*529.+t*(.54+.98*hash(cell+85.)));
  float width=size*(.60+.40*magnitude);
  float r=dot(v,v)/(width*width);
  float core=exp(-r*1.4)+.115*exp(-r*.18);
  return magnitude*core*pulse;
 }
 vec3 starLight(vec3 D){
  vec2 az=celestial(D);
  vec2 p=az/(1.+abs(D.y));
  float haze=exp(-abs(.27*az.x+.56*az.y-D.y+.14)*8.);
  float dust=noise(p*52.+7.)*noise(p*18.+8.);
  float bright=starField(p,64.,.959,.071);
  float fine=starField(p+3.,138.,.93,.102);
  return (vec3(.69,.84,1.)*bright*1.72+vec3(1.,.90,.72)*fine*(.47+.76*haze)
      +vec3(.09,.13,.20)*haze*(.1+dust))*smoothstep(.004,.107,D.y);
 }
 vec3 polarCurtain(vec3 D){
  vec2 az=celestial(D)*weatherSky.w;
  float h=clamp(D.y,0.,1.),time=t*.077;
  vec2 longitude=az/max(.01,length(az));
  vec2 s=longitude*3.14;
  float fold=noise(s+vec2(time*.47,-time*.16));
  float kink=noise(s*3.19+vec2(-time*.27,fold));
  float base=.034+.097*fold+.041*kink+.026*sin(az.x*9.+az.y*6.+time);
  float y=h-base;
  float roll=.46*az.x-.62*az.y;
  vec2 threads=longitude*49.+vec2(y*3.8+time*.4,roll*7.+fold*4.);
  float strand=.21+.56*noise(threads)+.29*noise(threads*2.27-time*.38)+.18*noise(threads*4.1+time*.19);
  float sheet=smoothstep(-.014,.012,y)*exp(-max(0.,y)*(8.6+5.*kink));
  float rim=exp(-abs(y)*105.)*.35;
  float second=h-(.017+.54*base+.015*sin(15.*az.x-7.*az.y+time));
  float ribbon=smoothstep(-.012,.006,second)*exp(-max(0.,second)*24.);
  float tip=smoothstep(.014,.139,y);
  vec3 glow=mix(vec3(.078,.96,.58),vec3(.48,.30,.94),tip);
  glow=(glow*(sheet+.64*rim)+vec3(.09,.52,.49)*ribbon)*strand;
  glow+=vec3(.39,.085,.52)*exp(-abs(y-.136)*15.)*strand;
  return glow*(.53+.32*fold+.23*kink)*smoothstep(.005,.057,h)*(1.-smoothstep(.54,.94,h));
 }
`;

// Two depth layers of wind-sheared rain. Drop paths terminate at the first
// opaque object or the ray's intersection with the water. Rings use world metres.
export const rainShader=`
 uniform vec4 weatherFront,weatherSky;
 float drops(vec2 d,float layer,float stopAt,float rate){
  float speed=layer<1.5?1.18:2.15;
  vec2 grid=layer<1.5?vec2(101.,27.):vec2(57.,14.);
  // Rotate gravity with the camera, including dorsal rolls.
  vec2 up=vec2(basis[0].y,basis[1].y);
  up=length(up)>.05?normalize(up):vec2(0.,1.);
  vec2 v=vec2(dot(d,vec2(up.y,-up.x)),dot(d,up));
  v+=speed*vec2(-weatherSky.y,weatherSky.x);
  vec2 g=v*grid;
  g.y+=hash(vec2(floor(g.x),43.*layer))*8.;
  vec2 cell=floor(g);
  float seed=hash(cell+layer*18.);
  vec2 pt=(fract(g)-vec2(.26+.48*hash(cell+141.),.25+.50*hash(cell-17.)))/grid;
  float tail=(.13+.16*seed)/grid.y;
  float width=max(.60*stepXY.y,.00051*layer);
  float len=pt.y/tail;
  float shape=1.-smoothstep(.0,width*1.47,abs(pt.x+weatherFront.w*pt.y));
  shape*=1.-smoothstep(.2,1.,abs(len));
  float dist=mix(4.7,14.,hash(cell-8.))/pow(layer,2.);
  float alpha=smoothstep(.80-.54*rate,1.,seed)*smoothstep(dist-.45,dist+.30,stopAt);
  return shape*alpha*(1.-.48*len);
 }
 float rainRings(vec2 pos,float dist){
  vec2 g=pos*2.67;
  vec2 id=floor(g);
  float phase=weatherSky.x*1.95+hash(id)*5.;
  float age=fract(phase);
  vec2 seed=id+floor(phase)*2.12;
  vec2 offset=fract(g)-.30-.4*vec2(hash(seed+16.),hash(seed+26.));
  float r=length(offset),rad=.014+.23*sqrt(age);
  float thickness=clamp(.016+.002*dist,.018,.057);
  float edge=1.-smoothstep(.0,thickness,abs(r-rad));
  float centre=exp(-r*33.)*(1.-smoothstep(.065,.33,age));
  return (edge+centre)*smoothstep(0.,.05,age)*(1.-age)*(1.-smoothstep(6.,22.,dist))
      *smoothstep(.74-.59*weatherFront.x,1.,hash(seed+3.));
 }
`;
