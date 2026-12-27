import * as T from '../design/megalodon/vendor/three.module.js';
// The field is sampled in the body frame. A short exponential response keeps
// whitewater from flickering on individual simulation steps. No frame queue.
export function relax(value,target,dt,seconds){
 return value+(target-value)*(-Math.expm1(-Math.max(0,dt)/seconds))
}
export function fluidTunnel(U){
 U.flowEnvelope={value:0};
 const group=new T.Group(),field=new T.Vector4(),blend=new T.Vector4(),drift=new T.Vector4();
 const uniforms={field:{value:field},blend:{value:blend},drift:{value:drift},depth:U.depth,floorGap:U.floorGap};
 // A prolate envelope displaces the incoming stream. The divergent paths at
 // the flippers shed a counter-rotating pair of turbulent trailing vortices.
 const model=`
 uniform vec4 field,blend,drift;
 uniform float depth,floorGap;
 varying vec4 ink;
 vec3 tint(float k){
  vec3 c=mix(vec3(.069,.18,.59),vec3(.025,.71,.89),smoothstep(.08,.44,k));
  c=mix(c,vec3(.12,.92,.58),smoothstep(.42,.60,k));
  c=mix(c,vec3(.98,.82,.27),smoothstep(.58,.79,k));
  return mix(c,vec3(1.,.19,.075),smoothstep(.77,.99,k));
 }
 vec3 stream(vec3 p,out float heat){
  float x=p.x,w=smoothstep(1.,6.5,-x),r=length(p.yz),u=field.x;
  float core=exp(-.225*(x-.2)*(x-.2)),head=exp(-1.45*(x-3.08)*(x-3.08)-.78*r*r);
  float sheer=exp(-.23*r*r),a=drift.x+1.45*x;
  float eddy=w*sheer*(.46+.48*field.z+.39*abs(field.y));
  float spiral=.64*eddy*sin(a+sign(p.z)*2.3*p.y);
  p.yz=mat2(cos(spiral),sin(spiral),-sin(spiral),cos(spiral))*p.yz;
  p.yz*=sqrt(1.+core*1.74/(.17+r*r));
  p.z+=w*(field.y*1.26+sin(a)*.31+drift.z*1.2)+field.w*x*.048;
  p.y+=drift.y*core*.41+w*(.39*cos(a*.86)+drift.w);
  float run=clamp(.21+.34*u+.57*core*sheer-.45*head-.23*w*sheer+.16*spiral,0.,1.);
  float q=clamp(.43+.71*head-.29*core*sheer+.1*u+.13*spiral,0.,1.);
  float curl=clamp(.1+eddy*(.91+.4*sin(a+r*2.))+.35*sheer*core+.16*field.z,0.,1.);
  heat=dot(blend.xyz,vec3(run,q,curl));
  return p;
 }
 float edge(vec3 p){
  return (1.-smoothstep(6.,10.,abs(p.x)))*(1.-smoothstep(3.12,5.3,length(p.yz)))*
   smoothstep(.04,.7,depth-p.y)*smoothstep(.0,.89,floorGap+p.y);
 }`;
 const material=vertexShader=>new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  side:T.DoubleSide,vertexShader:model+vertexShader,fragmentShader:`varying vec4 ink;void main(){gl_FragColor=ink;}`});
 // Transverse dye sheets sampled on a shared indexed grid. Keep the animal
 // clear by depth-testing every slice and grading just the surrounding water.
 const sheet=new T.PlaneGeometry(22,11,92,48),g=new T.InstancedBufferGeometry();
 g.index=sheet.index;g.setAttribute('position',sheet.attributes.position);g.instanceCount=15;
 g.setAttribute('level',new T.InstancedBufferAttribute(Float32Array.from({length:15},(_,i)=>(i-7)*.65),1));
 const volume=new T.Mesh(g,material(`
 attribute float level;
 void main(){
  float c;vec3 p=stream(vec3(position.xy,level*sign(cameraPosition.z+.0001)),c);
  float rim=.5+.5*cos(57.*c);
  ink=vec4(tint(c),blend.w*edge(p)*(.038+.047*pow(rim,6.)+.043*abs(c-.4)));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`));
 volume.material.forceSinglePass=true;volume.frustumCulled=false;volume.renderOrder=3;group.add(volume);
 const samples=[];
 for(let i=0;i<216;i++)for(let j=0;j<94;j++)for(let k=0;k<2;k++)
  samples.push(i,(j+k)/94,Math.sqrt((i+.5)/216)*4.75);
 const wires=new T.BufferGeometry();
 wires.setAttribute('position',new T.Float32BufferAttribute(samples,3));
 const lines=new T.LineSegments(wires,material(`
 void main(){
  float a=position.x*2.399963,c;
  vec3 p=stream(vec3(10.-20.*position.y,cos(a)*position.z,sin(a)*position.z),c);
  float particle=fract(position.y*2.4+position.x*.618-drift.x*.136);
  ink=vec4(.34+.76*tint(c),blend.w*edge(p)*(.09+.65*pow(particle,8.)));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`));
 lines.material.blending=T.AdditiveBlending;
 lines.frustumCulled=false;lines.renderOrder=4;group.add(lines);
 group.visible=false;
 const weights=new T.Vector3();
 return {group,update(s,dt){
  const mode=s.flowView||0,on=mode>0&&!s.crawling&&!s.airHeight&&s.depth>.22;
  blend.w=relax(blend.w,+on,dt,on?.115:.20);
  U.flowEnvelope.value=blend.w;group.visible=blend.w>.003;
  if(!group.visible)return;
  if(on){
   const k=blend.x+blend.y+blend.z===0?1:-Math.expm1(-dt/.12);
   weights.set(+(mode===1),+(mode===2),+(mode===3));
   for(const key of ['x','y','z'])blend[key]+=k*(weights[key]-blend[key]);
  }
  const o=s.oceanState,e=o?.east||0,n=o?.north||0;
  const u=Math.hypot(s.speed-e*Math.sin(s.heading)-n*Math.cos(s.heading),e*Math.cos(s.heading)-n*Math.sin(s.heading));
  s.relativeSpeed=u;
  field.x=relax(field.x,Math.min(1,u/11),dt,.052);
  field.y=relax(field.y,s.turn||0,dt,.068);
  field.z=relax(field.z,s.shearProxy||0,dt,.071);
  field.w=relax(field.w,e*Math.cos(s.heading)-n*Math.sin(s.heading),dt,.053);
  drift.x+=dt*(1.56+.49*u);
  drift.y=relax(drift.y,s.pitch||0,dt,.06);
  drift.z=relax(drift.z,Math.sin(s.roll||0)*.43,dt,.054);
  drift.w=relax(drift.w,s.verticalFlow||0,dt,.064);
 }}
}
