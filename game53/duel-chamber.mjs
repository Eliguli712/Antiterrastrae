import * as T from '../design/megalodon/vendor/three.module.js';

// The rear hemisphere encloses the pod. Keeping the camera-facing half
// clear makes both mouths visible even looking along the chamber's axis.
const wallVertex=`
 varying vec3 field,eye,n;
 uniform vec4 pulse;
 void main(){
  field=position;
  float angle=atan(position.z,position.x);
  float nearPole=1.-position.y*position.y;
  float mode=sin(angle*8.)*sin(position.y*11.)*nearPole;
  vec3 pos=position*(1.+mode*(.009+.018*pulse.y)*cos(pulse.x*2.6));
  vec4 mv=modelViewMatrix*vec4(pos,1.);
  n=normalMatrix*normal;
  eye=-mv.xyz;
  gl_Position=projectionMatrix*mv;
 }`;
const wallFragment=`
 varying vec3 field,eye,n;
 uniform vec4 pulse,fronts;
 uniform float fade;
 float filament(float x,float w){
  return 1.-smoothstep(0.,w+fwidth(x)*1.15,abs(x));
 }
 float bell(float x){return exp(-x*x);}
 void main(){
  vec3 p=normalize(field);
  float a=atan(p.z,p.x),t=pulse.x;
  float facing=abs(dot(normalize(n),normalize(eye)));
  float rim=exp(-facing*6.);
  float edge=1.-smoothstep(.0,.23,facing);
  float r=length(p.xz);
  float y=p.y+.035*r*sin(8.*a+3.*p.y)*cos(1.4*t);
  float dome=pow(abs(y),1.45);
  float bands=filament(sin(18.*y+1.55*sin(a*4.)*r),.012);
  float lines=filament(sin(a*12.+y*.62),.009)*r;
  float lip=filament(y+.75,.007)+filament(y-.75,.007);
  float node=pow(.5+.5*cos(48.*a+2.4*y),5.);
  float crest=cos(13.*a+5.*y-1.25*t);
  float fold=filament(sin(8.*a)*r*cos(11.*y)+.22*crest,.017);
  float interference=(.5+.5*crest)*(.5+.5*sin(y*33.+2.*t));
  float left=bell((p.x-fronts.x)*5.)*fronts.z;
  float right=bell((p.x-fronts.y)*5.)*fronts.w;
  float reflection=bell((abs(p.x-pulse.z)-pulse.w)*13.)*pulse.y;
  vec3 cyan=vec3(.12,.9,1.),pink=vec3(1.,.29,.61);
  vec3 hue=mix(cyan,pink,smoothstep(-1.,1.,p.x));
  vec3 porcelain=mix(vec3(.15,.42,.9),hue,.66);
  vec3 lum=porcelain*(.052+.5*rim+.34*edge+.2*dome+.13*interference);
  lum+=porcelain*(.13*bands+.13*lines+.48*lip+.085*fold+.5*node*lip);
  lum+=hue*(.2+node*.45)*filament(facing-.255,.01);
  lum+=(pink*left+cyan*right)*(.085+.25*bands+.51*lines+.22*interference);
  lum+=vec3(.56,1.,.91)*reflection*(.24+.66*bands+.33*crest*crest);
  gl_FragColor=vec4(lum,fade*(.48+.42*rim+.29*dome));
 }`;

// Concentric, bowed compression fronts. Local +Z points along travel.
const discVertex=`
 varying vec2 disk;
 uniform vec4 wave;
 void main(){
  disk=position.xy;
  float r2=dot(disk,disk);
  float bend=.32+.026*cos(wave.x*4.-r2*11.);
  vec3 p=vec3(disk,-r2*bend);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
const discFragment=`
 varying vec2 disk;
 uniform vec4 wave;
 void main(){
  float r=length(disk),a=atan(disk.y,disk.x);
  float d=r+.021*sin(a*8.)*cos(wave.x*3.)*r;
  float z=6.283*(3.4*d-.32*wave.x);
  float rib=pow(.5+.5*cos(z),10.);
  float fringe=exp(-abs(r-.942)*42.);
  float mode=.56+.44*cos(a*8.-wave.x*2.1+d*4.);
  vec3 ink=mix(vec3(1.,.2,.51),vec3(.02,.96,.88),wave.y);
  float strength=(.078+.24*rib+.59*fringe+.098*mode+.14*rib*mode)*(1.-smoothstep(.97,1.,r));
  gl_FragColor=vec4(ink+vec3(.15*fringe),strength*wave.z);
 }`;
export function createChamber(parent){
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const rig=new T.Group();
 rig.name='Territoriumsentfaltung';parent.add(rig);
 function surface(geometry,uniforms,vertexShader,fragmentShader,side){
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  mesh.frustumCulled=false;rig.add(mesh);return mesh
 }
 const pulse={value:new T.Vector4()},fronts={value:new T.Vector4()},fade={value:1};
 const shell=surface(new T.SphereGeometry(1,112,64),{pulse,fronts,fade},wallVertex,wallFragment,T.BackSide);
 shell.renderOrder=1;shell.scale.set(13.5,6.65,12.9);
 // A radial grid gives the wave real curvature, also visible in profile.
 const disk=new T.RingGeometry(.0001,1,80,14);
 const discs=[0,1].map(()=>surface(disk,{wave:{value:new T.Vector4()}},discVertex,discFragment,T.DoubleSide));
 const axis=new T.Vector3(0,0,1),direction=new T.Vector3();
 return (s,b,f,head,source,impact)=>{
  const slow=reduced?.matches,t=slow?0:b.time;
  const damage=slow?0:f.impact;
  shell.position.set(.5*b.x,.24*b.y,.5*b.z-1.3);
  const squash=1-.026*Math.cos(2.4*t)*b.load-.045*damage;
  shell.scale.y=6.65*squash;
  fade.value=Math.min(1,.25+b.time*1.5)*(s.encounterBlend??1);
  const at=x=>(head.x+(source.x-head.x)*x-shell.position.x)/shell.scale.x;
  pulse.value.set(t,damage,(impact.x-shell.position.x)/shell.scale.x,Math.min(1.7,(b.time-b.impact)*1.18));
  fronts.value.set(at(f.shock),at(f.reply),+f.incoming,+f.outgoing);
  for(let i=0;i<2;i++){
   const o=discs[i];o.visible=i?f.outgoing:f.incoming;
   if(!o.visible)continue;
   const u=i?f.reply:f.shock;
   o.position.copy(head).lerp(source,u);
   direction.subVectors(source,head).normalize().multiplyScalar(i?1:-1);
   o.quaternion.setFromUnitVectors(axis,direction);
   const radius=i?.59+4.3*u+.009*(b.adaptation||0):.71+2.38*f.q+.34*b.load;
   o.scale.setScalar(radius);
   const intensity=!i?.88:b.answer?1.08:Math.max(0,1-(b.time-b.shot)/.52);
   o.material.uniforms.wave.value.set(t,i,intensity,0);
  }
 }
}
