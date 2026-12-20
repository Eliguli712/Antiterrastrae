import * as T from '../design/megalodon/vendor/three.module.js';

// Draw the upper and lower envelopes from the actual animated GPU skin. The
// auxiliary pass is a small silhouette buffer, never a readback of a full frame.
export function outlineWaves(renderer,scene,camera,canvas,skin){
 const mask=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const plot=document.createElement('canvas');plot.id='cynthiaWaves';plot.setAttribute('aria-hidden','true');
 plot.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:screen';
 canvas.after(plot);const g=plot.getContext('2d'),clear=new T.Color();
 for(const m of skin)if(m.isMesh)m.layers.enable(2);
 let bytes,hi,lo,old=0;
 return {dispose(){mask.dispose();plot.remove()},draw(s,dt,reduced,inspecting){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const enabled=s.waveMode==='cynthia'&&!inspecting&&s.view!==2&&!s.species&&w>1&&h>1;
  plot.hidden=!enabled;if(!enabled){old=0;return}
  old+=dt;
  if(plot.width===w&&plot.height===h&&old<1/27&&plot.dataset.ready)return;
  old=0;
  const nx=Math.max(120,Math.min(360,Math.round(w/3))),ny=Math.round(nx*h/w);
  if(mask.width!==nx||mask.height!==ny){
   mask.setSize(nx,ny);bytes=new Uint8Array(nx*ny*4);hi=new Float32Array(nx);lo=new Float32Array(nx);
  }
  if(plot.width!==w||plot.height!==h){plot.width=w;plot.height=h}
  const original=camera.layers.mask,bg=renderer.getClearAlpha(),target=renderer.getRenderTarget();
  const states=skin.map(m=>m.visible);renderer.getClearColor(clear);
  try{
   skin.forEach(m=>m.visible=true);camera.layers.set(2);
   renderer.setRenderTarget(mask);renderer.setClearColor(0x000000,0);renderer.render(scene,camera);
   renderer.readRenderTargetPixels(mask,0,0,nx,ny,bytes);
  }finally{
   camera.layers.mask=original;renderer.setRenderTarget(target);renderer.setClearColor(clear,bg);
   skin.forEach((m,i)=>m.visible=states[i]);
  }
  hi.fill(Infinity);lo.fill(-Infinity);let hits=0;
  for(let i=0;i<ny;i++)for(let j=0;j<nx;j++)if(bytes[4*(i*nx+j)+3]>0){
   const y=(ny-i-.5)*h/ny;hi[j]=Math.min(hi[j],y);lo[j]=Math.max(lo[j],y);hits++;
  }
  plot.dataset.ready=String(hits);g.clearRect(0,0,w,h);
  g.lineJoin='round';g.lineCap='round';
  for(const sign of [-1,1]){
   const edge=sign<0?hi:lo;
   for(let j=0;j<7;j++){
    g.beginPath();let last=-20,v=0;
    for(let k=0;k<nx;k++){
     if(!Number.isFinite(edge[k]))continue;
     const x=(k+.5)*w/nx;
     const y=edge[k]+sign*(7+j*7.1+(.9+1.44*j)*Math.sin(k*.16+.38*j-(reduced?0:s.time*1.65)));
     v=k-last>4?y:.53*v+.47*y;g[k-last>4?'moveTo':'lineTo'](x,v);last=k;
    }
    g.strokeStyle='rgba('+(j%3?'90,222,228,':'149,193,255,')+(.56/(1+.4*j))+')';
    g.lineWidth=j?1:1.6;g.stroke();
   }
  }
 }};
}

// Stable fields of plankton, bacterial colonies and swimming comb jellies.
// Excitation is local to the flukes, the travelling click and the surfacing splash.
export function livingLight(U,random){
 const geo=new T.BufferGeometry(),pts=[];
 for(let i=0;i<2700;i++)pts.push(random(),random(),random(),random());
 geo.setAttribute('position',new T.Float32BufferAttribute(pts.filter((_,i)=>i%4!==3),3));
 geo.setAttribute('seed',new T.Float32BufferAttribute(pts.filter((_,i)=>i%4===3),1));
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float t,depth,travel,drift,ping,sun,splash,pixel,floorGap,deep,hit,stir;
 uniform vec3 tail;attribute float seed;varying vec3 tint;varying float type,phase;
 void main(){
  float pi=3.14159265;phase=seed*311.+t*1.4;
  type=seed>.995?2.:seed>.77?1.:0.;
  vec3 p=position;
  if(type==1.){
   float colony=floor(p.x*26.);
   p.x=fract(.37*colony+.019*cos(phase));p.z=fract(.57*colony+.018*sin(phase));
   p.y=.13+.03*sin(8.4*colony)+.03*p.y;
  }
  vec3 w=vec3(mod(p.x*35.-travel*.38+drift*sin(phase*.13),35.)-17.5,
    mix(-min(4.8,floorGap-1.),min(depth-.64,5.),p.y)+.17*sin(phase),
    p.z*18.-12.+.35*cos(phase*.43));
  vec4 c=modelViewMatrix*vec4(w,1.);
  if(w.y>depth-.24||c.z>-.48){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
  float pulse=exp(-1.85*abs(length(w-vec3(2.61,.24,0.))-14.*ping));
  vec3 q=w-tail;
  float wake=exp(-.27*abs(q.x)-.89*length(q.yz))*step(q.x,1.);
  float agitation=stir*wake+1.4*pulse+(splash+hit)*exp(-.26*length(w));
  float glint=pow(max(0.,cos(phase)),14.);
  float dark=.28+.72*max(deep,1.-sun);
  tint=(type==1.?vec3(.31,1.,.58):type==2.?vec3(.46,.58,1.):vec3(.04,.88,1.))*
     (.16+.56*glint+agitation*1.4+.24*type)*dark*exp(-.039*length(c.xyz));
  gl_Position=projectionMatrix*c;
  gl_PointSize=clamp(10.*pixel*(type==2.?27.:2.6+3.8*glint+8.*agitation)/(-c.z),1.1,type==2.?84.:20.);
 }`,fragmentShader:`varying vec3 tint;varying float type,phase;
 void main(){
  vec2 p=gl_PointCoord-.5;float r=length(p);if(r>.50)discard;
  float f=exp(-41.*r*r)+.19*exp(-11.*r*r);
  if(type==2.){
   float a=atan(p.y,p.x),b=.307+.024*cos(phase);
   float comb=pow(max(0.,cos(8.*a+1.6*r)),8.);
   f=.67*exp(-54.*abs(r-b))+(.065+.74*comb*pow(.5+.5*cos(42.*r-phase*3.),4.))*step(r,b);
  }
  gl_FragColor=vec4(tint,f);
 }`});
 const obj=new T.Points(geo,mat);obj.frustumCulled=false;obj.name='Bioluminescent wake';return obj;
}
