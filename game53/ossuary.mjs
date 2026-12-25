import * as T from '../design/megalodon/vendor/three.module.js';
import {fossil} from './ossuary-data.mjs';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
export const overTrench=s=>s.depth>2300&&Math.hypot((s.lon+109)*.89,s.lat+27)<1.8;
export function remember(s,role,notice){
 if(!overTrench(s)||role<0||role>10||!s.pod)return;
 const before=s.relicMask||0;s.relicMask=before|(1<<role);s.gates=Math.min(3,s.relicMask.toString(2).split("1").length-1);
 if(s.relicMask===before)return;
 s.lastGate=s.time;
 notice(s.gates===3?'海床掀起　·　Cynthiacetus peruvianus':'沉积物回声　'+s.gates+' / 3　·　寻找另一位同伴');
}
function points(xyz,uniforms,vertex,fragment,inside=false){
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:!inside,blending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:fragment});
 const p=new T.Points(geo,m);p.frustumCulled=false;return p;
}
const frag=`varying vec3 tint;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(tint,pow(max(0.,1.-d*2.),1.35));}`;
const pre=`uniform float t,v,energy,spectrum,pulse,amount;varying vec3 tint;
float hash(vec3 a){return fract(sin(dot(a,vec3(78.41,36.1,53.7)))*18371.403);}`;
export function echoWorld(scene,animal){
 const a={t:{value:0},v:{value:0},energy:{value:0},spectrum:{value:0},pulse:{value:0},amount:{value:0}};
 const raw=new Int16Array(Uint8Array.from(atob(fossil),c=>c.charCodeAt(0)).buffer);
 const dust=points(Float32Array.from(raw,x=>x/60000),a,pre+`
 void main(){
  float n=hash(position);float k=smoothstep(.61*n,.39+.61*n,amount);
  vec3 p=vec3(position.x,position.y,position.z)*8.9;
  // Reveal sampled points in place, including the thin pelvic elements.
  float f=pow(max(0.,cos(19.*position.x-2.7*t+n*4.)),13.);
  float edge=pow(max(0.,1.-abs(position.x*3.+.9-.74*mod(t,4.))),8.);
  tint=mix(vec3(.11,.51,1.),vec3(1.,.69,.25),step(.91,n))*k*(.40+1.2*f+edge);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=(1.45+1.7*f+2.5*edge)*k;
 }`,frag);scene.add(dust);
 // Oscillating upper/lower envelopes sampled directly from the same specimen.
 const hi=Array(180).fill(-Infinity),lo=Array(180).fill(Infinity);
 for(let i=0;i<raw.length;i+=3){const k=Math.min(179,Math.floor((raw[i]/60000+.5)*180)),y=raw[i+1]/60000;hi[k]=Math.max(hi[k],y);lo[k]=Math.min(lo[k],y)}
 const edge=[];
 for(let k=0;k<180;k++)if(isFinite(hi[k]))for(let j=1;j<=6;j++)edge.push(k/180-.5,hi[k],j,k/180-.5,lo[k],-j);
 const wave=points(edge,a,pre+`void main(){vec3 p=vec3(position.xy*8.9,0.);p.y+=position.z*(.055+.016*sin(t*3.+position.x*65.));tint=vec3(.14,.64,.9)*(.58-abs(position.z)*.067)*amount;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=2.25;}`,frag);scene.add(wave);
 // The same fossil is visible in the trench and in the isolated sonar view.
 // A separate camera layer avoids linking the return path to animal visibility.
 dust.layers.enable(1);wave.layers.enable(1);
 const dome=new T.Mesh(new T.SphereGeometry(62,26,14),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:a,
  vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:pre+`
  varying vec3 dir;
  void main(){
   vec3 d=normalize(dir);
   vec2 st=vec2(atan(d.x,d.z),asin(d.y))*169.;
   vec2 tile=floor(st);float id=hash(vec3(tile,7.));
   float k=length(fract(st)-vec2(.5));
   float star=step(.989,id)*(1.-smoothstep(.015,.33,k))*(.53+.29*sin(420.*id+t*.92));
   float band=exp(-11.*pow(abs(d.y+.12+.051*sin(6.*d.x+t*.08)),1.78));
   gl_FragColor=vec4(vec3(.009,.03,.069)+band*vec3(.019,.065,.116)+star*vec3(.46,.72,1.),1.);
  }`
 }));dome.layers.set(1);scene.add(dome);
 const cloud=[],grid=[];
 for(let i=0;i<3900;i++){const z=2*(i+.5)/3900-1,r=Math.sqrt(1-z*z),b=i*2.39996323;cloud.push(r*Math.cos(b),z,r*Math.sin(b))}
 for(let i=0;i<132;i++)for(let j=0;j<11;j++){
  const a=j*2.39996+i*.012,rad=Math.sqrt((j+.5)/11);
  grid.push(i/131,Math.cos(a)*rad,Math.sin(a)*rad)
 }
 const nova=points(cloud,a,pre+`
 void main(){float f=hash(position);float r=(.12+v*(2.2+f*4.2))*(1.+.22*sin(position.x*9.+position.z*5.+v*4.));
 vec3 p=position*r; p.x+=.75*v;p.y*=.68+.2*f;
 float q=spectrum+f*2.+v*1.4+position.z;
 tint=(.56+.42*cos(q+vec3(0.,2.09,4.19)))*energy*exp(-1.36*v);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.4+f*4.3;}`,frag);scene.add(nova);
 const nerves=points(grid,a,pre+`void main(){
 float u=position.x,r=.11+.24*sin(u*3.14),q=1.2*u+position.y*.05;
 float w=sin(42.*q-14.*t)*exp(-2.*pulse);
 vec3 p=vec3(2.61-u*2.8,.24-.38*u+r*position.y+.044*w,r*.9*position.z);
 float gate=pow(max(0.,1.-abs(u-pulse*1.58)*3.),3.);
 tint=mix(vec3(.14,.89,1.),vec3(1.,.5,.19),u)*(.049+.46*gate+.039*w)*sin(3.14159*u);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.65+1.3*gate;}`,frag,true);animal.add(nerves);
 return (s,head,camera)=>{
  a.t.value=s.time;a.pulse.value=Math.max(0,s.sonar||0);
  const on=overTrench(s);dust.visible=wave.visible=!!(on&&s.gates);
  if(dust.visible){
   dome.position.copy(camera.position);
   a.amount.value=s.relicFocus?1:(s.gates-1+Math.min(1,Math.max(0,(s.time-s.lastGate)/1.8)))/3;
   dust.position.set(3.5,-1.68,-3.95);dust.rotation.y=-.23;wave.position.copy(dust.position);wave.rotation.copy(dust.rotation);
  }
  nerves.visible=(s.layer===3||!!s.internalEcho&&s.sonar<.89)&&!s.rewind;
  const e=s.shock;a.v.value=e?s.time-e.time:8;
  nova.visible=!!e&&a.v.value>=0&&a.v.value<2.85&&!reduced;
  if(nova.visible){a.energy.value=e.energy*(e.burst?1.48:.38);a.spectrum.value=e.hue*.017453;const o=e.origin;nova.position.set(o.x,o.y,o.z)}
 };
}
