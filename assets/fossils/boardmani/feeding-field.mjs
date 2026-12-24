// Millimetres, seconds. A longitudinal proxy field driven by the ten moving
// rakes, not CFD. Resolve an analytically divergence-free vortex pair behind
// each moving fan. Plankton and field tracers sample the same velocity grid.
import * as T from 'three';
const width=124,height=76,dx=.82,x0=-19,y0=-44,N=width*height;
const clamp=(v,max=1)=>Math.min(max,Math.max(0,v));
export function feedingField(parent,blades){
 const ux=new Float32Array(N),uy=new Float32Array(N);
 const meanX=new Float32Array(N),meanY=new Float32Array(N),variance=new Float32Array(N);
 const texels=new Uint8Array(N*4),texture=new T.DataTexture(texels,width,height);
 texture.minFilter=texture.magFilter=T.LinearFilter;
 const mode={value:0};
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{field:{value:texture},mode},
  vertexShader:'varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D field;uniform float mode;varying vec2 q;
   void main(){
    vec3 values=texture2D(field,q).rgb;
    float f=mode<1.5?values.r:mode<2.5?values.g:values.b;
    vec3 ink=mix(vec3(.029,.018,.20),vec3(.045,.18,.98),smoothstep(0.,.21,f));
    ink=mix(ink,vec3(.0,.92,.95),smoothstep(.21,.39,f));
    ink=mix(ink,vec3(.4,1.,.31),smoothstep(.39,.59,f));
    ink=mix(ink,vec3(1.,.62,.02),smoothstep(.59,.77,f));
    ink=mix(ink,vec3(1.,.042,.18),smoothstep(.77,1.,f));
    float v=f*14.,df=fwidth(v),dist=abs(fract(v+.5)-.5);
    float line=(1.-smoothstep(.0,.032+df,dist))*smoothstep(.002,.026,df);
    float edge=1.-smoothstep(.48,.97,length((q-.5)*2.));
    gl_FragColor=vec4(pow(ink,vec3(1.72))+line*.19,.83*edge);
    #include <colorspace_fragment>
   }`});
 const sheet=new T.Mesh(new T.PlaneGeometry(width*dx,height*dx),mat);
 sheet.position.set(x0+dx*(width-1)/2,y0+dx*(height-1)/2,0);
 sheet.renderOrder=1;parent.add(sheet);
 const trails=220,verts=new T.BufferAttribute(new Float32Array(trails*6),3).setUsage(T.DynamicDrawUsage);
 const geo=new T.BufferGeometry();geo.setAttribute('position',verts);
 const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xf2ffff,depthWrite:false,transparent:true,opacity:.57}));
 lines.renderOrder=2;lines.frustumCulled=false;parent.add(lines);
 for(let i=0;i<trails;i++)verts.setXYZ(i*2,x0+dx*width*Math.random(),y0+dx*height*Math.random(),-.05);
 function at(arr,x,y){
  const a=clamp((x-x0)/dx,width-1.001),b=clamp((y-y0)/dx,height-1.001);
  const u=a%1,v=b%1,j=Math.floor(a)+width*Math.floor(b);
  return (arr[j]*(1-u)+arr[j+1]*u)*(1-v)+(arr[j+width]*(1-u)+arr[j+width+1]*u)*v;
 }
 const last=blades.map(()=>({x:NaN,y:NaN,vx:0,vy:0}));
 let ready=false,time=0;
 function sample(dt,t,flow,m){
  mode.value=m;sheet.visible=lines.visible=m>0;
  const speed=flow*10.1;
  // Ambient drift and a smooth stagnation region in front of the mouth.
  for(let j=0;j<height;j++){
   const y=j*dx+y0;
   for(let i=0;i<width;i++){
    const x=i*dx+x0,k=i+j*width,X=(x-29)/17,Y=(y+5)/8;
    const atten=Math.exp(-X*X-Y*Y);
    ux[k]=-speed*(1-.9*atten*(1-2*Y*Y))+.65*Math.cos(y*.29+t);
    uy[k]=speed*.85*X*Y*atten+.53*Math.sin(x*.25+t);
   }
  }
  for(let n=0;n<blades.length;n++){
   const b=blades[n],p=last[n],x=b.ridge.x,y=b.ridge.y;
   if(dt>0&&Number.isFinite(p.x)){
    const h=1-Math.exp(-dt/.09);
    p.vx+=h*((x-p.x)/dt-p.vx);p.vy+=h*((y-p.y)/dt-p.vy);
   }
   p.x=x;p.y=y;
   const swirl=flow*(1.45+.44*Math.sin(b.phase+1.7*n))+.11*p.vy;
   for(let j=Math.max(0,Math.floor((y-y0-16)/dx));j<height&&j*dx+y0<y+16;j++){
    const Y=(j*dx+y0-y)/3.6;
    for(let i=Math.max(0,Math.floor((x-x0-36)/dx));i<width&&i*dx+x0<x+14;i++){
     const k=i+j*width,d=i*dx+x0-x;
     const fall=Math.exp(-d*d/31-Y*Y*.65);
     ux[k]+=(speed*.076+.083*p.vx)*fall;
     uy[k]+=.13*p.vy*fall;
     const X=(d+9+3*Math.cos(b.phase))/8.8;
     for(let side=-1;side<=1;side+=2){
      const dy=Y-side*(1.11+.17*Math.sin(b.phase));
      const weight=side*swirl*Math.exp(-X*X-dy*dy);
      ux[k]-=dy*weight;uy[k]+=X*weight*3.6/8.8;
     }
    }
   }
  }
  const h=1-Math.exp(-dt/.58);
  for(let k=0;k<N;k++){
   const u=ux[k],v=uy[k],a=u-meanX[k],b=v-meanY[k];
   if(!ready){meanX[k]=u;meanY[k]=v}
   else {
    meanX[k]+=a*h;meanY[k]+=b*h;
    variance[k]=(1-h)*(variance[k]+h*(a*a+b*b));
   }
   if(!m)continue;
   const s2=u*u+v*v;
   texels[k*4]=Math.round(255*clamp(Math.sqrt(s2)/18));
   texels[k*4+1]=Math.round(255*clamp(.5+.5125*(speed*speed-s2)/120));
   texels[k*4+2]=Math.round(255*clamp(Math.sqrt(variance[k])/speed/.35));
   texels[k*4+3]=255;
  }
  ready=true;if(!m)return;
  texture.needsUpdate=true;time+=dt;
  for(let i=0;i<trails;i++){
   const idx=2*i;
   let x=verts.getX(idx),y=verts.getY(idx);
   const u=at(ux,x,y),v=at(uy,x,y);
   x+=u*dt;y+=v*dt;
   if(x<x0+5||y<y0+6||y>y0+55){x=x0+dx*width-4;y=y0+7+Math.random()*46}
   const d=Math.hypot((x-32)/43,(y+13)/26);
   const l=Math.max(0,1-d*d)*.16*(1+.5*Math.cos(i+time*2));
   verts.setXYZ(idx,x,y,-.05);verts.setXYZ(idx+1,x-u*l,y-v*l,-.05);
  }
  verts.needsUpdate=true;
 }
 return {sample,vx:(x,y)=>at(ux,x,y),vy:(x,y)=>at(uy,x,y)};
}
