// Local-space animals respond to the diver and acoustic pressure; all motion
// uses the reversible voyage clock. Individual fish retain their own body cues.
import * as T from '../design/megalodon/vendor/three.module.js';
import {clouds} from './ancestral.mjs';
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
 const count=124,g=fishGeometry(),coordinates=new Float32Array(count*4),movement=new Float32Array(count*4);
 const school=Array.from({length:count},(_,id)=>({group:id%4,a:random(),b:random(),c:random(),phase:random()*tau,size:.39+.52*random()}));
 const pose=new T.InstancedBufferAttribute(coordinates,4).setUsage(T.DynamicDrawUsage);
 const motion=new T.InstancedBufferAttribute(movement,4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('pose',pose);g.setAttribute('motion',motion);g.instanceCount=count;
 const m=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute vec4 pose,motion;varying vec3 P,N,W;
 void main(){
  vec3 p=position;P=p;
  p.z+=.18*sin(p.x*6.+motion.z)*smoothstep(.05,.73,-p.x);
  vec2 shift=vec2(motion.x,motion.y);
  mat2 turn=mat2(shift.x,shift.y,-shift.y,shift.x);
  p.y+=p.x*motion.w;
  p.xz=turn*p.xz;
  W=pose.xyz+p*pose.w;N=normal;N.xz=turn*N.xz;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`,fragmentShader:common+`
 varying vec3 P,N,W;
 void main(){
  vec3 n=normalize(N),v=normalize(cameraPosition-W);
  float spec=pow(max(0.,dot(n,normalize(v+vec3(.5,.7,.23)))),12.);
  vec3 c=mix(vec3(.38,.70,.70),vec3(.018,.095,.141),smoothstep(-.12,.11,P.y));
  c+=vec3(.51,.85,.86)*spec*.75;
  c+=vec3(.36,.58,.50)*(1.-smoothstep(.0,.014,abs(P.y-.015)))*smoothstep(-.44,-.28,P.x);
  c*=1.-.9*(1.-smoothstep(.012,.030,length(P.xy-vec2(.31,.04))));
  float d=length(cameraPosition-W);c*=shade;
  c+=vec3(.22,.83,.99)*exp(-abs(length(W)-ping*14.)*1.6);
  gl_FragColor=vec4(veil(c,d,W.y/max(d,1.)),1.);
 }`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;
 return {mesh,school,update(s){
  const t=U.t.value,travel=U.travel.value;
  const flee=Math.max(0,1-Math.abs(U.ping.value-.62)*1.16)+.84*U.hit.value;
  const groupCenters=[
   [9*Math.sin(.144*t)+3.2,1.6+.9*Math.sin(.33*t),-7.5,1],
   [4.6+5.1*Math.cos(.11*t),-1.35+.54*Math.sin(.21*t),-9.9,-1],
   [14+.5*Math.cos(.32*t),1.6*Math.sin(.12*t),2.5,1],
   [14+7*Math.sin(.21*t),.2+Math.cos(.22*t),-1.3,-1]
  ];
  const n=s.river?54:s.deep?70:count;g.instanceCount=n;
  if(s.eco?.fish){
   const dt=clamp(s.seconds-s.eco.clock,0,.1),fish=s.eco.fish;
   for(let i=0;i<n;i++){
    const j=6*i,f=school[i],vx=fish[j+3],vy=fish[j+4],vz=fish[j+5];
    f.x=fish[j]+vx*dt;f.y=Math.min(s.depth-.28,fish[j+1]+vy*dt);f.z=fish[j+2]+vz*dt;
    const a=Math.atan2(vz,.46+vx),power=Math.hypot(vx,vy,vz);
    coordinates.set([f.x,f.y,f.z,f.size],4*i);
    movement.set([Math.cos(a),Math.sin(a),f.phase+6.5*t+power*.72,clamp(vy*.3,-.55,.55)],4*i);
   }
   pose.needsUpdate=motion.needsUpdate=true;return;
  }
  for(let j=0;j<n;j++){
   const f=school[j],row=groupCenters[f.group],r=f.phase,dir=row[3];
   let x=row[0]+(f.a-.5)*8+.62*Math.sin(r+t*.57)+Math.cos(.02*travel+r)*.64,
       y=row[1]+(f.b-.5)*2.15+1.06*Math.sin(f.a*2+.55*t)+flee*(f.b-.5)*3.8,
       z=row[2]+(f.c-.5)*3.23+.72*Math.sin(.36*t+r*.18)+flee*2.5*(f.c-.52);
   if(f.group>=2){const tmp=x;x=10+(f.c-.5)*5+.72*Math.sin(.21*t+r)+6.*(f.group-2);z=row[2]+(tmp-row[0])*1.25+4.*Math.cos(.15*t+f.group)}
   y=Math.min(y,s.depth-.58-f.c*.93);
   const toward=Math.exp(-.17*(x*x+y*y+z*z));
   y+=toward*1.6*Math.sign(y||1);z+=toward*2.86*Math.sign(z||1);
   const angle=(f.group<2?0:Math.PI*.5)+(dir==-1?Math.PI:0)+.12*Math.cos(t*.65+r*.50)+.25*Math.sin(t*.38+f.group*1.4)+flee*(f.c-.42);
   f.x=x;f.y=y;f.z=z;
   coordinates.set([x,y,z,f.size],4*j);movement.set([Math.cos(angle),Math.sin(angle),r+6.5*t+flee*1.9,.075*Math.cos(t*.68+r)],4*j);
  }
  pose.needsUpdate=motion.needsUpdate=true;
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
 attribute vec4 seed;attribute vec2 leaf;uniform float floorGap,kelp;
 varying vec3 W;varying float lit;
 void main(){
  vec3 p=position;
  float height=min(depth+floorGap-.6,(4.+seed.w*14.)*kelp);
  float dx=mod(seed.x*45.-travel*.58,45.)-22.5;
  float dz=seed.y*26.-20.;
  if(abs(dz)<5.)dz=dz<0.?dz-4.9:dz+3.5;
  float a=seed.z*6.28;
  mat2 orient=mat2(cos(a),sin(a),-sin(a),cos(a));
  p.xz=orient*p.xz;
  p.y+=.016*leaf.x*sin(leaf.x*14.+seed.y*6.+t*1.55);
  p.x+=sin(t*.54+seed.x*8.+position.y*4.)*.55*position.y+position.y*position.y*(.45+drift*.36);
  p.z+=.33*cos(t*.42+position.y*3.2+seed.z*8.)*position.y;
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
    vec4 w=modelMatrix*vec4(p,1.);float pressure=exp(-abs(length(w.xyz)-ping*14.)*.49);
    opacity=(.52*echo+.85*pressure+.31*deep)*(.45+.55*sin(t*1.5+p.x*.61)*sin(t*1.5+p.x*.61));
    gl_Position=projectionMatrix*viewMatrix*w;
    gl_PointSize=pixel*clamp(45./gl_Position.w,1.6,4.9);
   }`,fragmentShader:`
   varying float opacity;void main(){float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(.48,.94,.99,opacity*(1.-smoothstep(.11,.5,d)));}`});
  const obj=new T.Points(g,mat);obj.name=id;obj.frustumCulled=false;group.add(obj);instances.push(obj);
 }
 return {group,update(s){
  group.visible=U.echo.value>.01||U.ping.value<3||s.deep;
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
