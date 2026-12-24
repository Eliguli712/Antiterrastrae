// Local-space animals respond to the diver and acoustic pressure; all motion
// uses the reversible voyage clock. Individual fish retain their own body cues.
import * as T from '../design/megalodon/vendor/three.module.js';
import {clouds} from './ancestral.mjs';
import {maxFish,fishTraits} from './forage.mjs';
import {fishCount,fishPose,fishWater,nursery} from './ecology.mjs';
const tau=2*Math.PI,clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const attr=(a,n)=>new T.Float32BufferAttribute(a,n);
function fishGeometry(){
 const g=new T.InstancedBufferGeometry(),v=[],idx=[];
 for(let i=0;i<=12;i++){
  let u=i/12,shape=Math.sin(Math.PI*u)**.77*(.44+.72*u);
  for(let j=0;j<8;j++){
   const r=tau*j/8;
   v.push(.52-u*.98,Math.cos(r)*shape*.164,Math.sin(r)*shape*.094);
   if(i){let a=(i-1)*8+j,b=(i-1)*8+(j+1)%8;idx.push(a,b,a+8,b,b+8,a+8)}
  }
 }
 function tri(a,b,c){let n=v.length/3;v.push(...a,...b,...c);idx.push(n,n+1,n+2)}
 tri([-.35,.05,0],[-.70,.24,0],[-.58,0,0]);tri([-.35,.05,0],[-.58,0,0],[-.34,-.07,0]);tri([-.34,-.07,0],[-.58,0,0],[-.69,-.23,0]);
 tri([.01,.118,0],[-.19,.28,0],[-.30,.079,0]);
 for(const side of [-1,1])tri([.11,.01,.05*side],[-.08,-.14,.235*side],[-.03,-.07,.063*side]);
 g.setAttribute('position',attr(v,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function createShoal(U,random,common){
 const g=fishGeometry(),all=Array.from({length:maxFish},(_,id)=>({
  id,group:id%4,base:.245+.14*(id<fishCount?random():(id*419%967)/967),
  silver:.78+.42*(id<fishCount?random():(id*73%331)/331)
 })),school=[],fallback=nursery();
 const stream=(name,n)=>{
  const buffer=new T.InstancedBufferAttribute(new Float32Array(maxFish*n),n).setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,buffer);return buffer;
 };
 const pose=stream('pose',4),motion=stream('motion',4),state=stream('state',3);g.instanceCount=0;
 const m=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute vec4 pose,motion;attribute vec3 state;
 varying vec3 P,N,W;varying vec3 signal;
 void main(){
  vec3 p=position;P=p;signal=state;
  float flex=smoothstep(.01,.71,-p.x);
  float stroke=(.13+.084*state.x)*sin(6.*p.x+motion.z)*flex;
  float kind=state.z;
  // Body depth, caudal taper and fin proportions are independent of scale.
  if(kind==1.)p.y*=1.15;
  if(kind==2.)p.y*=1.26;
  if(kind==3.){p.y*=1.+1.12*smoothstep(-.33,.22,p.x);p.x*=.83;p.z*=.76;}
  if(kind==4.){p.y*=1.22;p.z*=1.19;}
  if(kind>=5.){
   p.yz*=mix(.17,1.36,smoothstep(-.54,.33,p.x));
   p.x*=kind==6.?1.65:1.33;
   if(kind==6.)p.yz*=.69;
  }
  p.z+=stroke;
  mat2 turn=mat2(motion.x,motion.y,-motion.y,motion.x);
  float angle=motion.w;
  mat2 tilt=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  p.xy=tilt*p.xy;p.xz=turn*p.xz;
  W=pose.xyz+p*pose.w;
  N=normal;N.x+=stroke*N.z;
  N.xy=tilt*N.xy;N.xz=turn*N.xz;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`,fragmentShader:common+`
 varying vec3 P,N,W;varying vec3 signal;
 void main(){
  if(W.y>depth-.08||crawl>.01)discard;
  vec3 n=normalize(N),v=normalize(cameraPosition-W);
  n=faceforward(n,-v,n);
  float spec=pow(max(0.,dot(n,normalize(v+vec3(.5,.7,.23)))),14.);
  float flash=pow(1.-abs(dot(n,v)),2.)*(.43+.48*signal.x);
  vec3 c=mix(vec3(.63,.82,.88),vec3(.014,.107,.145),smoothstep(-.11,.105,P.y));
  float stripe=1.-smoothstep(.004,.021+min(.03,fwidth(P.y)),abs(P.y-.009));
  c+=vec3(.39,.56,.52)*stripe*smoothstep(-.42,-.25,P.x);
  float kind=signal.z;
  if(kind==1.)c*=1.-.42*smoothstep(.02,.075,P.y)*smoothstep(.16,.72,sin(57.*P.x+2.*sin(38.*P.y)));
  if(kind>=2.){
   vec3 skin=kind==3.?vec3(.50,.78,.83):kind==4.?vec3(.69,.45,.36):
             kind==5.?vec3(.52,.42,.65):kind==6.?vec3(.24,.48,.38):vec3(.24,.37,.62);
   c=mix(c,skin*(.7-.86*P.y),.58);
  }
  c+=vec3(.73,.92,.99)*(spec+.56*flash)*signal.y;
  float eye=length(P.xy-vec2(.318,.032))*(kind>=2.?.72:1.);
  c=mix(c,vec3(.9,.94,.78),1.-smoothstep(.028,.038,eye));
  c*=1.-.97*(1.-smoothstep(.013,.023,eye));
  float d=length(cameraPosition-W);c*=shade*signal.y;
  if(kind==2.||kind==3.){
   vec2 uv=vec2(fract(12.*P.x)-.5,12.*(P.y+.059-.25*P.x*P.x));
   float bio=(1.-smoothstep(.075,.22+min(.32,fwidth(P.x)*7.),length(uv)))*step(-.29,P.x)*step(P.x,.28);
   c+=vec3(.18,.96,.83)*bio*(.83+.28*signal.x);
  }else if(kind>=4.)c+=vec3(.083,.16,.23)*(.7+flash);
  c+=vec3(.22,.83,.99)*exp(-abs(length(W-vec3(2.61,.24,0.))-ping*14.)*1.6);
  gl_FragColor=vec4(veil(c,d,W.y/max(d,1.)),1.);
 }`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.name='Sardines';
 return {mesh,school,update(s){
  const eco=s.eco??fallback,dt=clamp((s.seconds??0)-eco.clock,0,.1),w=fishWater(s);
  school.length=0;
  if(w.wet)for(let i=0;i<eco.absent.length;i++){
   const f=fishPose(eco,i,w,dt,all[i]);if(!f)continue;
   fishTraits(f,s,w);
   const j=school.length;school.push(f);
   const yaw=Math.atan2(f.vz,f.vx),pitch=clamp(Math.atan2(f.vy,Math.hypot(f.vx,f.vz)),-.79,.79);
   pose.setXYZW(j,f.x,f.y,f.z,f.size);
   motion.setXYZW(j,Math.cos(yaw),Math.sin(yaw),f.beat,pitch);
   state.setXYZ(j,f.alarm,f.silver,f.kind);
  }
  g.instanceCount=school.length;mesh.visible=school.length>0;
  pose.needsUpdate=motion.needsUpdate=state.needsUpdate=true;
 }};
}
// Ribbon stems, pneumatic floats and staggered blades are made from one indexed
// geometry. The vertex shader bends the stalk and the leaflet attachment together.
export function createGarden(U,random,common){
 const g=new T.InstancedBufferGeometry(),verts=[],idx=[],params=[],seed=[];
 function strip(x,y,z,w,blade,sign,rows){
  let start=verts.length/3;
  for(let j=0;j<=rows;j++)for(let k=0;k<2;k++){
   const f=j/rows,b=blade?Math.sin(Math.PI*f)**.6:1;
   verts.push(x+sign*f*blade*.76,y+f*(blade||1)*(blade?.052:1),z+(k-.5)*w*b+blade*.23*f);
   params.push(blade?f:0,sign);
   if(j&&k){const a=start+2*(j-1);idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  }
 }
 strip(0,0,0,.083,0,1,23);
 for(let j=1;j<26;j++){const y=j/27;strip(0,y,0,.21+random()*.29,.5+random()*.85,j%2?1:-1,7)}
 g.setAttribute('position',attr(verts,3));g.setAttribute('leaf',attr(params,2));g.setIndex(idx);
 for(let j=0;j<95;j++)seed.push(random(),random(),random(),random());
 g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4));g.instanceCount=95;
 const m=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute vec4 seed;attribute vec2 leaf;uniform float floorGap,kelp,turn,phase,wakePower;
 varying vec3 W;varying float lit;
 void main(){
  vec3 p=position;
  float height=min(depth+floorGap-.6,(4.+seed.w*14.)*kelp);
  float dx=mod(seed.x*45.-travel*.58,45.)-22.5;
  float dz=seed.y*26.-20.;
  if(dz>0.)height*=smoothstep(5.9,9.,abs(dx));if(abs(dz)<5.)dz=dz<0.?dz-4.9:dz+3.5;
  float a=seed.z*6.28;
  mat2 orient=mat2(cos(a),sin(a),-sin(a),cos(a));
  p.xz=orient*p.xz;
  p.y+=.016*leaf.x*sin(leaf.x*14.+seed.y*6.+t*1.55);
  float h=clamp(position.y,0.,1.),down=max(0.,depth+floorGap-height*h);
  vec2 root=vec2(dx,dz),dir=normalize(windSea.xy+vec2(.0001,0.));
  float dist=length(root),lag=.53*(1.-h)+dist*.14;
  float train=sin(dot(dir,root)*.29-swellPhases.x-lag);
  float crossSea=cos(dot(vec2(-dir.y,dir.x),root)*.67-swellPhases.y-1.4*lag);
  vec2 sea=(dir*train+.44*vec2(-dir.y,dir.x)*crossSea)*(.23+windSea.w*2.)*exp(-.115*down);
  float wake=exp(-.119*dist)*sin(phase-dist*1.75-2.*h)*wakePower;
  vec2 jet=vec2(-1.,turn*.94)*(.32+.8*drift+.8*windSea.z)+vec2(.16,.34)*sin(t*.73+dx*.48+dz*.29-3.*h);
  vec2 bend=h*h*(sea+jet+normalize(root+vec2(.02))*wake*2.4);
  bend*=min(1.,height*.28/max(.01,length(bend)));
  p.xz+=bend+.16*leaf.x*leaf.x*vec2(sin(t*3.+a),cos(a+h*4.));
  p.y-=.54*dot(bend,bend)/max(.01,height*height);
  W=vec3(dx+p.x,-floorGap-.29+height*p.y,dz+p.z);
  lit=seed.z*.3+.58*position.y+.21*leaf.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`,fragmentShader:common+`
 varying vec3 W;varying float lit;
 void main(){
  vec3 N=normalize(cross(dFdx(W),dFdy(W)));
  float sunlit=.45+.55*abs(dot(N,normalize(vec3(.59,.81,-.13))));
  vec3 c=mix(vec3(.025,.106,.086),vec3(.49,.59,.19),lit*lit)*sunlit*shade;
  c+=vec3(.07,.19,.09)*caustic(W.xy*.46)*shade;
  float d=length(W-cameraPosition);gl_FragColor=vec4(veil(c,d,W.y/max(d,1.)),1.);
 }`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;return mesh;
}
export function ancestralShoal(U,common){
 const group=new T.Group(),instances=[];
 for(const [j,{id,data}] of clouds.entries()){
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),points=new Int16Array(bytes.buffer),g=new T.BufferGeometry();
  g.setAttribute('position',attr(Array.from(points,x=>x*.01),3));
  const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:common+`
   uniform float pixel;varying float opacity;
   void main(){
    vec3 p=position;
    p.y+=.12*sin(p.x*1.04+t*3.)*smoothstep(0.,3.,-p.x);
    vec4 w=modelMatrix*vec4(p,1.);
    if(w.y>=depth-.12){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
    float pressure=exp(-abs(length(w.xyz)-ping*14.)*.49);
    opacity=(.52*echo+.85*pressure+.31*deep)*(.45+.55*sin(t*1.5+p.x*.61)*sin(t*1.5+p.x*.61));
    gl_Position=projectionMatrix*viewMatrix*w;
    gl_PointSize=pixel*clamp(45./gl_Position.w,1.6,4.9);
   }`,fragmentShader:`
   varying float opacity;void main(){float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(.48,.94,.99,opacity*(1.-smoothstep(.11,.5,d)));}`});
  const obj=new T.Points(g,mat);obj.name=id;obj.frustumCulled=false;group.add(obj);instances.push(obj);
 }
 return {group,update(s){
  group.visible=!s.crawling&&!s.river&&s.depth>5&&(U.echo.value>.01||U.ping.value<3||s.deep);
  if(!group.visible)return;
  const t=U.t.value;
  instances[0].position.set(1.7+4*Math.sin(.105*t),1.49+.5*Math.cos(.3*t),-14.6);
  instances[0].rotation.y=Math.sin(.09*t)*.36-.4;
  instances[1].position.set(11.2,.61+Math.sin(t*.16)*1.5,2.67*Math.cos(t*.116));
  instances[1].rotation.y=1.63+Math.sin(.09*t)*.26;
 }};
}
export function traces(U,common){
 const g=new T.BufferGeometry(),n=82,fibers=12,points=[],index=[];
 for(let k=0;k<fibers;k++)for(let j=0;j<n;j++){points.push(j/(n-1),k/fibers,k%2?1:-1);if(j)index.push(k*n+j-1,k*n+j)}
 g.setAttribute('position',attr(points,3));g.setIndex(index);
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:common+`
   uniform float phase,turn;uniform vec3 tail;varying float opacity;
   void main(){
    float u=position.x,k=position.y;vec3 p=tail;
    float wave=sin(t*2.2-u*13.5+k*1.5);
    p.x-=u*13.;
    p.y+=u*(wave*.67+sin(k*42.+t*.63)*.61)-u*u*1.13;
    p.z+=position.z*(.07+k*1.14)+u*1.22*cos(k*6.28-t*.34)+turn*u*u*4.;
    opacity=(.23*hit+.91*echo+.045*deep)*(1.-u)*(.22+.78*pow(.5+.5*wave,3.));
    p.y+=echo*sin(u*19.-t*3.3+k*4.)*u*.46;
    p.z+=echo*cos(u*19.-t*3.3+k*4.)*u*.79;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(.59,.96,1.,opacity);}`});
 const lines=new T.LineSegments(g,m);lines.frustumCulled=false;return lines;
}
