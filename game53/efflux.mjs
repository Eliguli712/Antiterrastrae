import {sectionLight} from './illumination.mjs';
import * as T from '../design/megalodon/vendor/three.module.js';
import {sonar,bodySamples,createAnatomy} from './anatomy.mjs';
import {fronts} from './confrontation.mjs';
import {createChamber} from './duel-chamber.mjs';
import {fitSpine} from './motion.mjs';
import {gait} from './swimming.mjs';
const tau=2*Math.PI,limit=x=>Math.max(0,Math.min(1,x));
// Two sheared, counter-rotating vortex sheets shed by the animated trailing
// edges. Each seed is sampled on the actual pectoral loft, in the animal frame.
export function wakeAndEcho(U,animal,paddle,curve,dorsal){
 const group=new T.Group(),twin=new T.Group(),bloom=new T.Group();
 group.add(twin,bloom);
 const values=[],origins=[];
 for(const side of [-1,1])for(let i=0;i<66;i++){
  const u=.24+.74*((i*.6180339)%1);
  const [x,y,r]=curve(paddle,u);
  for(let j=0;j<65;j++)for(let k=0;k<2;k++){
   values.push((j+k)/65,side,i*.6180339%1);
   origins.push(x-r,y,side*(.455+1.513*u));
  }
 }
 for(let i=0;i<42;i++){
  const u=.10+.86*i/42,[x,r]=curve(dorsal,u);
  for(let j=0;j<65;j++)for(let k=0;k<2;k++){
   values.push((j+k)/65,0,i/42);
   origins.push(x-r,.595+1.47*u,0);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(origins,3));
 geometry.setAttribute('param',new T.Float32BufferAttribute(values,3));
 const v={...U,wakeOptions:{value:new T.Vector3()},dye:{value:new T.Vector4()},event:{value:new T.Vector4()},front:{value:new T.Vector4()}};
 const trace=new T.LineSegments(geometry,new T.ShaderMaterial({uniforms:v,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
 vertexShader:`attribute vec3 param;uniform vec3 wakeOptions;uniform vec4 dye;uniform float phase,turn,flipper,t,depth;uniform vec3 bones[44];varying vec4 tint;
 void main(){
  float u=param.x,b=param.y,k=param.z;
  vec3 p=position; if(b==0.)p.z+=.053*smoothstep(.68,2.1,p.y)*(sin(phase-.56)-turn*1.8);
  float tip=smoothstep(.71,1.97,abs(p.z));
  float lag=phase-u*3.;
  p.y+=tip*(.12*sin(lag-.64+p.z*.23)+flipper*b*.28+turn*.17*p.z);
  p.x+=tip*(.088*cos(lag-.62)-.22*abs(turn));
  float f=clamp((3.35-position.x)/7.8*43.,0.,42.99);
  p+=mix(bones[int(f)],bones[int(f)+1],fract(f));
  if((b==0.?wakeOptions.x:wakeOptions.y)<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  float x=u*(3.8+5.1*dye.x);
  float sense=b==0.?sign(k-.49):b;float theta=6.283185*k+sense*(x*1.77+sin(t*2.-x)+turn*1.1);
  float r=mix(.05,1.,wakeOptions.z)*u*(.31+.38*dye.z+.32*abs(turn));
  float a=theta+.55*sin(theta*2.+t-x)+turn*x*(.45+.24*sense);
  // Streaklines follow the past arc of the turn. Outside vortices stretch,
  // then diffuse as the shear layers shed alternating eddies.
  p.z+=turn*x*u*(.32+.07*sense)+u*u*.23*sin(2.5*t-.9*x);
  r*=1.+.38*turn*sense+.14*sin(x*2.3-t*4.);
  if(b==0.)r*=.54;
  p+=vec3(-x,r*cos(a)+u*(b==0.?.10:(.78+.32*sin(lag))),r*sin(a)+b*u*.29);
  float streak=pow(.5+.5*cos(6.*x-7.*t+5.*k),3.);
  float hot=mix(dye.x,dye.y,.55)*exp(-u*1.25)+.17*streak;
  float hue=(dye.w==1.?dye.x*(1.-u*.7):dye.w==2.?dye.y*(1.-u):dye.w==3.?dye.z*u:k*.47+u*.36+.19*sense*turn)+hot*.34;
  vec3 palette=.54+.46*cos(6.283*(vec3(.54,.29,.08)+hue*.89+.035*sin(lag)));
  tint=vec4(palette*(.86+hot),(.37+.62*streak)*(1.-u)*(.37+.74*dye.x)*smoothstep(.0,.048,u));
  vec4 w=modelMatrix*vec4(p,1.);
  tint.a*=smoothstep(0.,.15,depth-w.y);
  gl_Position=projectionMatrix*viewMatrix*w;
 }`,fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`}));
 trace.frustumCulled=false;animal.add(trace);
 let ready=false,orb,duelSkin,dist=0,chamber,activeActor;
 const actors=[],target=new T.Vector3();
 function points(g,mode,order=2,pose={},scale=1){
  const mat=new T.ShaderMaterial({uniforms:{...v,...pose,mode:{value:mode},sampleScale:{value:scale}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`uniform float pixel,t,mode,phase,turn,flipper,gape,depth,echoReveal,sampleScale;
   uniform vec4 event,front;uniform vec3 bones[44];varying vec4 tint;
   ${sectionLight}
   vec3 bend(float u){
    float f=clamp(u*43.,0.,42.9999);int i=int(f);
    return mix(bones[i],bones[i+1],fract(f));
   }
   // Match the rigid rostrum, pivot and pectoral motion of the anatomy rig.
   vec3 articulate(vec3 p){
    float a=-.435*gape*smoothstep(2.08,2.43,p.x)*(1.-smoothstep(-.2,-.06,p.y));
    vec2 pivot=vec2(2.14,.034);
    p.xy=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xy-pivot);
    float anchor=mix(p.x,2.14,smoothstep(1.63,1.88,position.x));
    float u=clamp((3.35-anchor)/7.8,0.,1.);
    vec3 forward=normalize(vec3(1.,0.,0.)-(bend(u+.012)-bend(u-.012))/.1872);
    vec3 up=normalize(cross(vec3(0.,0.,1.),forward));
    float tip=smoothstep(.71,1.97,abs(p.z))*step(-2.,p.x);
    p.xy+=tip*vec2(.088*cos(phase-.62)-.22*abs(turn),.12*sin(phase-.64+p.z*.23)+flipper*sign(p.z)*.28+turn*.17*p.z);
    return vec3(anchor,0.,0.)+bend(u)+mat3(forward,up,cross(forward,up))*vec3(p.x-anchor,p.yz);
   }
   void main(){
    vec3 p=position;
    float k=fract(sin(dot(p,vec3(81.3,17.08,59.71)))*351.5);
    float strike=event.y,stress=event.z;
    float arc=6.283*k+t*1.4;
    vec3 d=vec3(cos(arc),sin(arc*1.7),cos(arc*2.452));
    vec3 col=vec3(.14,.84,1.);
    float pulse=.43+.57*pow(.5+.5*cos(6.*p.x+t*5.+k),4.);
    float alpha=.35;
    float exposed=0.;
    if(mode<=2.){
     p=articulate(p);
     float field=section((modelMatrix*vec4(p,1.)).xyz);
     exposed=mode==1.?max(field,echoReveal*smoothstep(-1.4,1.76,p.x)):field*front.w;
    }
    if(mode==1.){
     p+=d*(.009+.087*strike)*(1.-exposed);
    }else if(mode==2.){
     float phi=6.283*k+t*.34;
     float theta=2.36*p.x+3.*phi+1.38*t;
     float ring=1.72+.53*cos(theta)+.18*sin(5.*phi+t);
     vec3 apparition=vec3(ring*cos(phi),ring*sin(phi),.71*sin(theta)+.29*p.z);
     apparition.xy+=vec2(.23*sin(5.*phi+t),.18*cos(4.*phi+2.*t));
     float skin=front.x;
     p=mix(p,apparition,event.w*(1.-exposed)*(1.-skin));
     p+=d*(.014+.15*stress*stress*k+.32*strike)*(1.-exposed)*(1.-.87*skin);
     vec3 coat=sampleScale<.8?vec3(.28,1.,.72):vec3(.18,.85,1.);
     col=mix(coat,vec3(1.,.26,.69),.19+.74*event.w);
     // Solid rivals carry a faint fringe at grazing angles. The two
     // incorporeal forms and the mirror retain their point-cloud coats.
     vec3 radial=normalize(mat3(modelMatrix)*vec3(.025*p.x,p.y-.03,p.z));
     vec3 sight=normalize(cameraPosition-(modelMatrix*vec4(p,1.)).xyz);
     float rim=pow(max(0.,1.-abs(dot(radial,sight))),2.);
     float flicker=pow(.5+.5*cos(113.*k+t*(1.7+2.*k)),8.);
     alpha=mix(.54,.014+(.12+.21*flicker)*rim+.042*flicker,skin);
    }else if(mode==3.){
     float r=length(p);
     p=normalize(p)*(.15+2.44*(1.-strike))*(.4+.62*k);
     p.x*=1.68;
     col=mix(vec3(.17,1.,.78),vec3(1.,.28,.76),k);
     alpha=strike*.87;
    }else{
     float player=step(4.5,mode);
     float q=mode>5.5?fract(t*.66):mix(event.x,front.y,player);
     float radius=(.31+2.32*q)*(.82+.18*k);
     p=vec3(mix(1.,-1.,player)*.27*k,radius*p.y,radius*p.z);
     col=mix(vec3(1.,.34,.52),vec3(.04,.94,1.),player);
     alpha=(1.-smoothstep(.86,1.,q))*.46;
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    tint=vec4(col*(pulse+.4*strike+.2),alpha*(1.-.982*exposed));
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((3.+k*3.5)*pixel*13.*sampleScale/max(2.,-mv.z),1.15,10.);
   }`,fragmentShader:`varying vec4 tint;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint.rgb,tint.a*(exp(-d*d*26.)+.11*(1.-smoothstep(.15,.5,d))));}`});
  const o=new T.Points(g,mat);o.frustumCulled=false;o.renderOrder=order;return o
 }
 let incoming,outgoing;const support=[];
 function opponent(id){
  if(actors[id])return actors[id];
  // Only the propagation field and the environment are global. Every
  // opponent's silhouette and skeleton share their own swimming pose.
  const joints=Array.from({length:44},()=>new T.Vector3());
  const rival={...U,part:{value:1},bones:{value:joints},phase:{value:0},turn:{value:0},flipper:{value:0},gape:{value:0},echoReveal:{value:0}};
  const inner=createAnatomy(rival);
  const hull=id?sonar(id):bodySamples(animal),scale=id?hull.userData.originalLength/7.8:1;
  let sampled=hull;
  if(id){
   // Sample the same hull and appendages that are rendered. The anatomy
   // cache keeps the surface when the pulse switches to the inner view.
   twin.add(inner.group);
   inner.update({species:id,layer:0,rival:true,rivalSurface:hull});
   sampled=bodySamples(inner.group.children[0]);
  }
  const actor=points(sampled,2,2,rival,id?Math.min(1,.72*scale):1);
  actor.scale.setScalar(scale);actor.visible=false;
  actor.name=gait({species:id}).name+' · '+(scale*7.8).toFixed(2)+' m';
  actor.add(inner.group);twin.add(actor);
  return actors[id]={actor,inner,rival,joints,hull};
 }
 function build(){
  duelSkin=points(bodySamples(animal),1);animal.add(duelSkin);
  const cloud=[],hoop=[];
  for(let j=0;j<3700;j++){
   const angle=tau*j*.61803399,h=2*j/3700-1;
   cloud.push(Math.sqrt(1-h*h)*Math.cos(angle),Math.sqrt(1-h*h)*Math.sin(angle),h);
   hoop.push(1+.09*Math.cos(angle*3),Math.cos(angle),Math.sin(angle))
  }
  const make=a=>new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3));
  orb=points(make(cloud),3,6);bloom.add(orb);
  const circle=make(hoop);
  incoming=points(circle,4);outgoing=points(circle,5);twin.add(incoming,outgoing);
  chamber=createChamber(group);
  for(let j=0;j<2;j++){const o=points(circle,6);twin.add(o);support.push(o)}
  ready=true
 }
 function update(s,head,dt){
  const b=s.encounter,active=!!b&&!b.result;
  trace.visible=s.finActive===true;
  v.wakeOptions.value.set(+(s.dorsalTrace!==false),+(s.pectoralTrace!==false),+(s.turbulent!==false));
  const a=s.oceanState||{},rel=Math.hypot(s.speed-(a.east||0)*Math.sin(s.heading)-(a.north||0)*Math.cos(s.heading),a.vertical||0);
  v.dye.value.set(Math.min(1,rel/8),Math.min(1,.5125*rel*rel/31),s.shearProxy||0,s.flowView||0);
  group.visible=active;
  if(duelSkin)duelSkin.visible=active;
  if(!active){dist=0;return}
  if(!ready)build();
  const {x,y,z,rigId:id}=b;
  const {actor,inner,rival,joints,hull}=opponent(id);
  if(activeActor!==actor){
   if(activeActor)activeActor.visible=false;
   activeActor=actor;actor.visible=true;dist=0;
  }
  const style=gait({species:id}),abstract=b.foe===1||b.foe===4;
  actor.rotation.set(.18*style.roll*Math.sin(b.time),Math.PI-Math.atan2(z,x),.19*style.pitch*Math.cos(b.time*.84));
  actor.position.set(x,y,z);
  dist+=((abstract?.97:.09*b.stage)-dist)*(1-Math.exp(-dt*3.8));
  const f=fronts(b),{q,reply:shot,impact}=f;
  const phase=rival.phase.value=(1.27+style.cadence*(3.18*b.time+.35*Math.sin(1.6*b.time)))%tau;
  const amplitude=style.stroke*(.057+.019*Math.sin(q*Math.PI)**2);
  const turn=rival.turn.value=b.turn*style.turn;
  rival.flipper.value=turn*.42;
  fitSpine({species:id,phase,amplitude,turn,rollRate:0},joints);
  const bite=limit((q-.47)/.31)*limit((.90-q)/.11);
  rival.gape.value=bite*(1-dist);
  const radius=U.scanRadius.value,age=radius-actor.position.distanceTo(U.sourceBuoy.value);
  const reach=5.1*actor.scale.x;
  // Cull only beyond the entire body and the finite section afterglow.
  const pulse=!abstract&&radius>=0&&age>=-reach-1.1&&age<=reach+12.8;
  const skin=!abstract&&id!==0;
  inner.group.visible=skin||pulse;
  if(inner.group.visible)inner.update({species:id,layer:pulse?2:0,beamOnly:pulse,rival:true,rivalSurface:hull,high:!!s.duelLens});
  v.event.value.set(q,impact,b.load,dist);
  v.front.value.set(+skin,shot,bite,+pulse);
  actor.updateMatrix();target.set(3.14,0,0).add(joints[1]).applyMatrix4(actor.matrix);
  for(let j=0;j<2;j++){
    const p=s.eco.pod[j],o=support[j];
    o.visible=!!p&&b.guard>.04&&(!b.answer||b.contact>0);
    if(o.visible){
     o.position.set(p.x+1.92,p.y,p.z).lerp(target,((b.time-b.rally)*.66+j*.19)%1);
     o.rotation.y=-Math.atan2(target.z-p.z,target.x-p.x);o.scale.setScalar(.36+.81*b.guard)
    }
  }
  incoming.position.copy(target).lerp(head,q);outgoing.position.copy(head).lerp(target,shot);
  incoming.visible=f.incoming;outgoing.visible=f.outgoing;
  if(impact>.022&&orb.userData.at!==b.impact){
   orb.userData.at=b.impact;orb.position.copy(head).lerp(target,b.impactAt)
  }
  orb.visible=impact>.022;
  chamber(s,b,f,head,target,orb.position);
  // Keep the particle fringes tangent to the rims of the bowed discs.
  const heading=-Math.atan2(target.z-head.z,target.x-head.x);
  incoming.rotation.y=outgoing.rotation.y=heading;
  incoming.rotation.z=outgoing.rotation.z=Math.atan2(target.y-head.y,Math.hypot(target.z-head.z,target.x-head.x))
 }
 return {group,update,opponentLength:id=>7.8*opponent(id).actor.scale.x}
}
