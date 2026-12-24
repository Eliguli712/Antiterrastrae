import {deltaField} from './river-network.mjs';
import * as T from '../design/megalodon/vendor/three.module.js';

// Local landscape. Each tree is anchored as a unit, including when crossing
// the periodic boundary. The shoreline references the same channel as makeReef.
const fields = deltaField+`
 uniform float t,depth,travel,river,crawl,sun,shore;
 uniform vec4 windSea,bankZone;
 float hash(vec2 q){
  vec3 p=fract(q.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
 }
 float noise(vec2 p){
  vec2 k=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(k),hash(k+vec2(1,0)),u.x),mix(hash(k+vec2(0,1)),hash(k+1.),u.x),u.y);
 }
 float cloud(vec2 p){
  mat2 m=mat2(1.66,1.31,-1.31,1.66);float a=noise(p)*.55;p=m*p;
  a+=.27*noise(p);p=m*p;a+=.13*noise(p);p=m*p;return a+.05*noise(p);
 }
`;
const canopyV = fields + `
 attribute vec4 root;
 varying vec3 tint,texturePos;
 varying float vignette;
 void main(){
  float x=mod(root.x-travel+66.,132.)-66.;
  float z=mix(-24.45-(abs(root.y)-19.6)*.38,root.y+sign(root.y)*(halfChannel-17.)-1.9*sin((x+travel)*.092),river);
  if(river<.5 && root.y>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  vec3 scale2=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
  vec3 n=normalize(mat3(instanceMatrix)*(normal/scale2));
  float dry=1.-step(.1,abs(bankZone.x-2.));
  float reach=1.-smoothstep(54.,66.,abs(x));
  float shoreFade=max(crawl,smoothstep(.60,.97,shore));
  float size=reach*mix(shoreFade,1.,river);
  if(river>.5)size*=1.-smoothstep(.02,.35,creek(vec2(x+travel,z)));
  vec2 gust=windSea.xy*(.28+.68*windSea.z);
  float sway=sin(t*1.78+x*.18+z*.21+p.y*.43)+.44*sin(t*2.87+p.y*.63+root.x*.46);
  #ifdef LEAF
   float rough=hash(position.xy+root.ww);
   p+=position*(rough-.5)*min(root.z*.088,.54);
   p.xz+=gust*.048*sin(position.y*8.+t*2.64+root.x*.52);
   p.y-=dry*.12*position.y;
  #endif
  p.xz+=gust*sway*pow(max(p.y,0.),2.)*.0049;
  p.y*=1.-dry*.32;
  texturePos=p+vec3(root.x,0.,root.y);
  // Ground heights follow the same wave, drift and tide as the channel
  // grid. Roots extend under the triangulated terrain for bank tolerance.
  float rock=cloud(vec2(x+travel,z)*.41);
  float base=depth+.67+.65*rock-.43*bankZone.y;
  if(river<.5)base=mix(depth+.19+2.21*rock,-.84-.066*z+1.4*rock,crawl);
  p*=size;
  p+=vec3(x,base-.34-(1.-river)*.48-4.*(1.-size),z);
  float light=max(0.,dot(n,normalize(vec3(.43,.8,-.37))));
  float shelter=.34+.66*smoothstep(-.07,1.27,texturePos.y/root.z);
  #ifdef LEAF
   vec3 shade=mix(vec3(.019,.108,.085),vec3(.089,.24,.106),root.w);
   vec3 lit=mix(vec3(.126,.41,.213),vec3(.48,.59,.18),root.w);
   lit=mix(lit,vec3(.64,.58,.24),dry*.68);
   tint=mix(shade,lit,.19+.77*light)*shelter;
   vignette=length(position)*(.95-.38*abs(dot(n,normalize(cameraPosition-p))));
  #else
   tint=mix(vec3(.106,.073,.051),vec3(.40,.30,.18),light+.14*root.w);
   vignette=0.;
  #endif
  tint*=.68+.47*sun;
  float fog=smoothstep(18.,75.,length(cameraPosition-p));
  tint=mix(tint,vec3(.28,.391,.415)*(.55+.45*sun),fog*.8);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
const canopyF = `
 varying vec3 tint,texturePos;
 varying float vignette;
 void main(){
  vec2 q=texturePos.xy+texturePos.zy*vec2(.58,.46);
  vec3 r=fract(floor(q*vec2(11.,18.)).xyx*.1031);
  r+=dot(r,r.yzx+33.33);
  float grain=fract((r.x+r.y)*r.z);
  #ifdef LEAF
   if(grain<smoothstep(.60,1.,vignette)*.73)discard;
  #endif
  gl_FragColor=vec4(tint*(.81+.48*grain),1.);
 }`;

// Layered ridgelines. The outer ranges converge on bluish haze. Both edges
// of every patch sink below the existing banks so that no cut faces show.
function relief(U,coarse){
 const w=coarse?88:156,h=coarse?18:30;
 const strip=new T.PlaneGeometry(162,52,w,h);
 strip.rotateX(-Math.PI/2);
 const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:fields+`
  varying vec3 wp;
  varying float dry;
  void main(){
   float side=instanceMatrix[3].z;
   if(river<.5&&side>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec2 q=vec2(position.x+travel,side*(position.z+55.));
   float edge=(1.-smoothstep(70.,81.,abs(position.x)))*smoothstep(29.,42.,abs(q.y))*(1.-smoothstep(72.,81.,abs(q.y)));
   float rough=cloud(q*.135);
   vec2 fold=vec2(q.x+.5*q.y+rough*2.63,1.53*q.y-.24*q.x);
   float peak=1.-abs(2.*cloud(fold*.037)-1.);
   float crest=pow(peak,3.)*(.37+.76*cloud(q*.025+18.))+.16*rough;
   float coastal=max(crawl,smoothstep(.6,.98,shore));
   dry=1.-step(.1,abs(bankZone.x-2.));
   float upland=bankZone.w*(1.-dry*.90);
   float relief=mix(2.15,26.,upland);
   if(river>.5)edge*=smoothstep(halfChannel+7.,halfChannel+19.,abs(q.y))*(1.-creek(q));
   float y=depth-2.+edge*(4.3+relief*crest)*coastal;
   if(river>.5&&edge<.01)y-=min(depth+66.,100.)*(1.-smoothstep(0.,.01,edge));
   wp=vec3(position.x,y,q.y);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,fragmentShader:fields+`
  varying vec3 wp;
  varying float dry;
  void main(){
   vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));N*=sign(N.y);
   vec2 q=wp.xz+vec2(travel,0.);
   float lit=clamp(dot(N,normalize(vec3(.52,1.,-.18))),0.,1.);
   float strata=noise(vec2(q.x*.32,wp.y*1.26+.16*q.x));
   float rock=smoothstep(.35,.90,1.-N.y+.47*strata);
   vec3 woodland=mix(vec3(.073,.214,.139),vec3(.38,.32,.18),dry);
   vec3 c=mix(woodland,vec3(.39,.355,.318),rock)*(.41+.61*lit)*(.76+.45*strata);
   float fog=smoothstep(26.,90.,distance(cameraPosition,wp));
   c=mix(c,vec3(.37,.47,.53),fog*.79);
   gl_FragColor=vec4(c*(.54+.46*sun),1.);
  }`});
 const mesh=new T.InstancedMesh(strip,material,2);
 mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-1));
 mesh.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,1));
 mesh.frustumCulled=false;
 return mesh;
}

export function grove(U){
 const group=new T.Group(),dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 const coarse=!!globalThis.matchMedia?.('(pointer: coarse)').matches;
 let seed=1013;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const trees=coarse?168:264;
 const branches=coarse?4:6,roots=coarse?2:4;
 const parts=[new T.CylinderGeometry(.39,1,1,coarse?4:5,1,true),new T.IcosahedronGeometry(1,0)].map((geo,leaf)=>{
  const capacity=trees*(leaf?branches*2+3:roots+branches+1);
  geo.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(capacity*4),4));
  const obj=new T.InstancedMesh(geo,new T.ShaderMaterial({uniforms:U,defines:leaf?{LEAF:1}:{},vertexShader:canopyV,fragmentShader:canopyF}),capacity);
  obj.count=0;obj.frustumCulled=false;group.add(obj);return obj;
 });
 group.add(relief(U,coarse));
 const sizes=[];
 for(let i=0;i<trees;i++){
  // Interleaved sides preserve the same vegetation distribution at each LOD.
  const x=random()*132-66,offset=random(),z=(i%2?-1:1)*(19.6+offset*6.3);
  const height=(.62+.52*offset)*(2.9+random()**1.38*8.6),colour=random();
  const add=(k)=>{
   const obj=parts[k];dummy.updateMatrix();
   obj.geometry.attributes.root.setXYZW(obj.count,x,z,height,colour);
   obj.setMatrixAt(obj.count++,dummy.matrix);
  };
  const limb=(a,b,r)=>{
   const axis=b.clone().sub(a);
   dummy.position.addVectors(a,b).multiplyScalar(.5);
   dummy.scale.set(r,axis.length(),r);dummy.quaternion.setFromUnitVectors(up,axis.normalize());
   add(0);
  };
  const leaves=(center,r)=>{
   dummy.position.copy(center);dummy.scale.set(r,r*(.52+random()*.42),r*(.77+random()*.44));
   dummy.rotation.set(random()*.74,random()*6.28,random()*.43);add(1);
  };
  const tip=new T.Vector3((random()-.5)*.22*height,height*.89,(random()-.5)*.23*height);
  const foot=new T.Vector3(0,-2.5,0);
  limb(foot,tip,.047*height);
  for(let j=0;j<roots;j++){
   const a=j*6.283/roots+x;
   limb(new T.Vector3(.19*height*Math.cos(a),-1.34,.19*height*Math.sin(a)),tip.clone().multiplyScalar(.28+random()*.20),.028*height);
  }
  for(let j=0;j<branches;j++){
   const a=2.4*j+x,u=(j+random()*.45)/branches,r=.25*height*(1.-.37*u);
   const crown=tip.clone().multiplyScalar(.78+.49*u);
   crown.x+=r*Math.cos(a);crown.z+=r*Math.sin(a);
   limb(foot.clone().lerp(tip,.49+.44*u),crown,.027*height);
   leaves(crown,.208*height);
   crown.y+=r*.55;crown.x+=r*.36*Math.sin(a);
   leaves(crown,.159*height);
  }
  leaves(tip,.23*height);
  // Low shrub belt covers exposed soil between the elevated crowns.
  for(let j=0;j<2;j++)leaves(new T.Vector3((random()-.5)*3,.52+random()*.49,(random()-.5)*2.2),.9+random()*1.62);
  sizes.push(parts.map(o=>o.count));
 }
 return {group,update(s){
  group.visible=!!(s.river||s.crawling||s.shore>.58)&&s.depth<18;
  const density=s.river?([1,.72,.28][s.riverIndex]??.7):.74;
  const count=Math.floor(density*trees);
  for(let i=0;i<2;i++)parts[i].count=Math.abs(s.lat)>=60?0:sizes[count-1][i];
  U.bankZone.value.set(s.river?s.riverIndex:3,s.tideMetres||0,s.scour||0,s.river?Math.min(1,(s.riverT||0)*.66):1);
 }};
}
