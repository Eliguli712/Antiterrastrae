// The aperture is a fictional sensory event anchored in the geothermal plume.
// A random choice is held over a full plume cycle, never resampled each frame.
import * as T from '../design/megalodon/vendor/three.module.js';
const sat=x=>Math.min(1,Math.max(0,x)),fract=x=>x-Math.floor(x);
const smooth=x=>{const v=sat(x);return v*v*(3-2*v)};
const tau=Math.PI*2;
export function waterProfile(s){
 const z=Math.max(0,s.depth||0),lat=Math.abs(s.lat||0),sun=s.sun??.8;
 const temperature=z2=>(2.1+1.3*Math.cos(lat*.019))+(18.4-7*sat(lat/74))/(1+Math.exp((z2-154)/37))+2*sun*Math.exp(-z2/106);
 const T=s.envTemp??temperature(z),salt=s.river?13:34.6+.78*Math.cos(lat*.058)*Math.exp(-z/780);
 const speed=(h,t)=>1449+4.6*t-.055*t*t+.00029*t*t*t+(1.34-.01*t)*(salt-35)+.016*h;
 const dz=2,gradient=(speed(z+dz,temperature(z+dz))-speed(Math.max(0,z-dz),temperature(Math.max(0,z-dz))))/(Math.min(z,dz)+dz);
 const density=998.2+.77*salt-.18*(T-10)+.00436*z;
 return {temperature:T,speed:speed(z,T),gradient,density,
  silt:sat(.08+.48*+!!s.river+.25*(s.shore||0)+.28*Math.exp(-Math.max(0,(s.bottom??4000)-z)/32)+.13*Math.abs(s.flow||0))};
}
function random(seed){let a=(seed>>>0)||998337;return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}}
export function plumeCycle(seed,period,d,heat,flow){
 const next=random((seed^Math.imul(period+1,0x9e3779b1))>>>0);
 const resonance=Math.sin(1.3*heat+2.2*Math.cos(3*d-.8*flow))**2;
 const probability=.43+.45*sat(.22+d*resonance+.23*Math.abs(Math.tanh(flow)));
 const present=next()<probability;
 return {present,probability,phase:next()*tau,scatter:next(),size:next(),elevation:next(),axis:next()-.5,selector:next(),spin:next()<.5?-1:1};
}
export function createVentField(U){
 const world=new T.Matrix4(),point=new T.Vector3(),lip=new T.Vector3(),screen=new T.Vector3(),axis=new T.Vector3(),top=new T.Vector3();
 let episode=null,event=null,slot=-1,ventId=-1;
 const lens=U.aperture.value,disk=U.disk.value;
 function off(s){
  lens.set(-3,-3,.08,0);disk.set(0,0,0,1);
  s.lensField={active:false,strength:0,absorb:0,shift:0,x:0,y:0,z:0,radius:0,screenX:-3,screenY:-3,seed:episode?.seed??0};
 }
 function anchor(vents,i){
  vents.getMatrixAt(i,world);world.premultiply(vents.matrixWorld);
  lip.set(0,.5,0).applyMatrix4(world);axis.set(0,1,0).transformDirection(world);
 }
 return function update(s,vents,camera,head,water){
  const time=s.time??s.seconds??0,depth=s.depth,flow=s.flow||0,pressure=s.pressure??(1+depth*.099);
  s.ventProximity=0;
  if(!(depth>2300)||!vents||!vents.parent.visible||!vents.count){episode=null;slot=ventId=-1;off(s);return}
  for(let i=0;i<vents.count;i++){
   anchor(vents,i);
   s.ventProximity=Math.max(s.ventProximity,Math.exp(-.065*lip.distanceTo(head)));
  }
  if(!episode){
   const seed=s.ventSeed==null?((Math.random()*4294967296)>>>0):s.ventSeed>>>0;
   episode={seed,start:time,period:19+10*fract(seed*.003531),longitude:s.lon,latitude:s.lat};
  }
  const d=sat((depth-2300)/560),heat=Math.tanh((water.speed-1470)/48)+.32*Math.sin(.27*water.temperature);
  const cycles=(time-episode.start)/episode.period,k=Math.floor(cycles),age=fract(cycles);
  vents.updateWorldMatrix(true,false);
  if(k!==slot){
   slot=k;event=plumeCycle(episode.seed,k,d,heat,flow);ventId=-1;
   // Rank only real chimneys ahead. The angular window is evaluated once,
   // so changing the camera cannot make an existing plume jump across vents.
   let best=-Infinity;
   for(let i=0;i<vents.count;i++){
    anchor(vents,i);if(lip.x<=head.x+.4)continue;
    point.copy(lip).addScaledVector(axis,6.65);screen.copy(point).project(camera);
    const az=Math.atan2(lip.z,lip.x),alignment=Math.exp(-Math.pow((az+.81)*1.94,2));
    const centre=Math.exp(-Math.pow(screen.x*.66,4)-Math.pow(screen.y*.86,4));
    const score=alignment*centre*(.85+.25*Math.cos(i*2.31+event.selector*tau))*(screen.z>1||screen.z<0?.05:1);
    if(score>best){best=score;ventId=i}
   }
  }
  if(!event?.present||ventId<0){off(s);return}
  anchor(vents,ventId);
  const phi=event.phase+time*(.27+.15*event.scatter);
  const vortex=Math.sin(3.11*d+1.23*Math.sin(phi)+.94*Math.cos(3*heat-1.7*flow));
  const shear=Math.tanh(1.32*flow+.57*Math.sin(1.49*phi-.008*pressure));
  const height=4.51+1.23*event.elevation+.62*vortex+.82*Math.tanh(.011*pressure)+.48*shear*shear;
  const r=.46+.39*event.size+.36*Math.pow(.5+.5*vortex,1.6)+.35*sat(Math.abs(shear)*d);
  point.copy(lip).addScaledVector(axis,height);
  point.x+=.43*shear+.26*Math.sin(phi*1.16)*event.scatter;point.z+=.37*Math.sin(phi+1.8*shear);
  screen.copy(point).project(camera);
  const dist=point.distanceTo(head),viewDepth=-top.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
  const projection=camera.projectionMatrix.elements[5]*.5/Math.max(.5,viewDepth);
  top.copy(point).addScaledVector(axis,1.15).project(camera);
  const tilt=Math.atan2(-(top.x-screen.x)*camera.aspect,top.y-screen.y)+event.axis*.59+.095*shear;
  const fade=smooth((depth-2300)/108)*smooth((age+.009)/.071)*(1-smooth((age-.705)/.195));
  const radius=Math.min(.185,Math.max(.012,r*projection));
  const strength=fade*sat(.72+.22*Math.cos(vortex*1.78+phi*.4)+.24*Math.abs(shear));
  const absorb=Math.min(.88,strength*(1-Math.exp(-Math.pow(10.9*r/Math.max(1.2,dist),2.6))));
  const shift=.23*strength*Math.tanh(1.35*Math.sin(phi+shear)+.36*flow)*event.spin;
  const visible=viewDepth>.5&&Math.abs(screen.x)<1+radius*8/camera.aspect&&Math.abs(screen.y)<1+radius*8;
  lens.set(.5+.5*screen.x,.5+.5*screen.y,radius,visible?strength:0);
  disk.set(tilt,event.spin,shift,viewDepth);
  s.lensField={active:strength>.035,strength,absorb,shift,x:point.x,y:point.y,z:point.z,radius:r,
   screenX:lens.x,screenY:1-lens.y,screenRadius:radius,visible,seed:episode.seed,episode:k,ventId,axis:tilt};
 };
}
