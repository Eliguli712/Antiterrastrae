import * as T from '../design/megalodon/vendor/three.module.js';
// Volumetric ocular marker. Match the original Biosonar attack, side
// occlusion and independent slow / fast pulse rather than painting on the HUD.
export function oculus(animal,eyes,U){
 const mesh=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({
 uniforms:{t:U.t,ping:U.ping,tone:{value:new T.Vector3(1,.1,.08)},rose:{value:0},blink:{value:1},pixels:{value:1}},
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float t,ping,pixels,blink;varying float f;
 void main(){
  vec3 eye=(modelMatrix*vec4(position,1.)).xyz;
  vec3 v=normalize(cameraPosition-eye);float s=sign(position.z);
  float facing=dot(normalize(mat3(modelMatrix)*vec3(0,0,s)),v);
  float a=.62+.38*sin(t*2.3+s*.85)+.1*sin(t*7.1+s);
  f=smoothstep(-.14,.38,facing)*(.48+.43*a)*(1.+1.5*max(0.,1.-1.4*ping))*blink;
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;gl_PointSize=pixels*clamp((.85+.3*a)*285./max(1.,-p.z),12.,62.);
 }`,fragmentShader:`varying float f;uniform vec3 tone;uniform float rose;
 void main(){float r=length(gl_PointCoord-.5)*2.;
 vec3 c=mix(tone,vec3(1.,.16,.52),rose);
 c=mix(c,vec3(1.,.87,.79),1.-smoothstep(.04,.18,r));
 gl_FragColor=vec4(c,f*(exp(-r*r*7.5)+.68*exp(-r*r*110.)+.18*exp(-abs(r-.56)*72.)));}`}));
 mesh.geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6),3));
 mesh.name='Oculus';mesh.frustumCulled=false;mesh.renderOrder=32;animal.add(mesh);
 return (s,blink,h,rgb)=>{
  mesh.visible=s.emotion!=='off'&&!s.species&&(!s.layer||s.layer===1);
  const u=mesh.material.uniforms;
  if(rgb)u.tone.value.fromArray(rgb);u.rose.value=+(s.emotion==='rose');u.blink.value=blink;u.pixels.value=h/820;
  const p=mesh.geometry.attributes.position;eyes.forEach((e,i)=>p.setXYZ(i,e.position.x,e.position.y,e.position.z*1.055));p.needsUpdate=true;
 };
}
// Branching, phase-locked neural arbors in world space. Coherent travelling
// pulses meet at a caustic then recede along the same three-dimensional paths.
export function arbors(){
 const root=new T.Group(),lines=[],dust=[];
 for(let a=0;a<147;a++){
  for(let k=0;k<115;k++)for(let e=0;e<2;e++)lines.push(a,(k+e)/115,0);
  for(let k=0;k<95;k++)dust.push(a,(k+.37)/95,1);
 }
 const uniforms={life:{value:0},clock:{value:0},pixel:{value:1}};
 for(const [arr,dots] of [[lines,0],[dust,1]]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,defines:{DOTS:dots},
  vertexShader:`uniform float clock,life,pixel;varying vec4 tint;
  void main(){
   float j=position.x,u=position.y,group=floor(j/7.),branch=mod(j,7.)-3.;
   float hash=fract(sin(j*14.5+u*.005)*583.1),v=clock;
   float alpha=group*2.39996+v*.13;
   float off=branch*smoothstep(.14+.22*fract(j*.38),.92,u);
   float ang=alpha+1.65*u+.38*sin(9.*u+v*.58+alpha)+off*.22;
   float radius=(.06+u*u*17.)*(.55+.45*fract(group*.227));
   float pulse=pow(.5+.5*cos(u*18.-6.5*v+group*.58),12.);
   vec3 p=vec3(radius*cos(ang),.72*radius*sin(ang),u*7.*sin(group*71.)-2.);
   p.xy+=vec2(cos(ang*3.+u*29.),sin(u*33.))*u*(.08+.1*abs(off));p.z+=off*.47;
   #if DOTS
    p+=vec3(sin(283.*hash),cos(322.*hash),sin(121.*hash))*hash*.24*u;
   #endif
   vec4 pt=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*pt;
   gl_PointSize=clamp(pixel*(.48+2.5*pulse+1.6*hash),1.,16.);
   vec3 c=.53+.47*cos(vec3(.2,2.8,4.25)+2.8+u*3.3+v*.68+group*.14);
   tint=vec4(c+vec3(.21,.73,.98)*pulse,life*(.18+.72*pulse)*smoothstep(.04,.23,u)*(1.-smoothstep(.79,1.,u)));
  }`,fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;
   #if DOTS
    gl_FragColor.a*=1.-smoothstep(.09,.48,length(gl_PointCoord-.5));
   #endif
  }`});
  const o=dots?new T.Points(g,m):new T.LineSegments(g,m);o.frustumCulled=false;root.add(o);
 }
 root.visible=false;
 return {root,run(amount,t,x,y,h){root.visible=amount>.006;uniforms.clock.value=t;uniforms.life.value=amount;uniforms.pixel.value=h/830;root.position.set(x,y,0);root.rotation.y=.36*Math.sin(t*.52)}};
}
export function shoalDream(){
 const g=new T.Group(),U={clock:{value:0},ratio:{value:1},px:{value:1},flare:{value:0}};
 const back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:U,depthWrite:false,depthTest:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}`,
 fragmentShader:`varying vec2 st;uniform float clock,ratio,flare;
 float h(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.zyx+31.32);return fract((v.x+v.z)*v.y);}
 float n(vec2 x){vec2 f=fract(x),i=floor(x);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
  vec2 q=st;float t=clock;
  float s=q.x*33.+q.y*8.;
  vec3 c=vec3(.028,.05,.09)+vec3(.071,.086,.117)*smoothstep(.23,.97,q.y);
  c+=vec3(.035,.16,.19)*pow(.5+.5*sin(s+t*.35+n(q*2.4)*8.),5.)*.21*q.y;
  float x=q.x+t*.009;
  float rise=.486+.068*n(vec2(13.*x,1.))+.017*n(vec2(x*79.,0.))+.009*n(vec2(x*273.,0.));
  float z=rise-q.y;
  float bed=z*13.+n(vec2(x*6.,z*11.)+t*.023)*1.4+n(vec2(x*19.,z*22.))*.65;
  c=mix(c,vec3(.003,.012,.019)+vec3(.04,.16,.18)*pow(.5+.5*sin(bed*6.28),14.)*(.26+.1*sin(t+bed)),smoothstep(-.002,.001,z));
  c+=vec3(.12,.37,.43)*exp(-abs(z)*400.)*.66;
  vec2 a=(q-vec2(.726-.016*t,.757+.009*sin(t*1.4)))*vec2(ratio,1.);
  float r=length(a),phi=atan(a.y,a.x);
  float size=.052+.004*sin(t*2.)+.04*flare;
  float d=r-size;
  float radial=max(.0,1.+.29*sin(4.*phi+380.*d-t*8.)+.28*sin(11.*phi-8.*t+72.*r));
  float disc=length(vec2(a.x,a.y*5.3-a.x*.49));
  c+=vec3(.23,.4,.8)*exp(-abs(d)*33.)*radial;
  c+=vec3(.53,.42,1.)*exp(-abs(disc-size*1.46)*70.);
  c=mix(c,vec3(.003,.01,.022),1.-smoothstep(-.006,.001,d));
  c+=vec3(.49,1.,1.)*(1.8*exp(-abs(d)*810.)+.43*exp(-abs(d-.004)*255.)*radial);
  float wave=length((q-vec2(.682,.45))*vec2(ratio,1.))-.075-mod(t*.61,1.36);
  c+=vec3(.11,.86,.95)*(.58*exp(-abs(wave)*297.)+.084*exp(-abs(wave)*43.))*(.57+.43*sin(phi*5.+t));
  gl_FragColor=vec4(c,1.);
 }`}));
 back.frustumCulled=false;back.renderOrder=-100;g.add(back);
 let seed=339;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const pts=[];
 for(let i=0;i<6500;i++)pts.push(rnd(),rnd(),rnd());
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 const scatter=new T.Points(pg,new T.ShaderMaterial({uniforms:U,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
 vertexShader:`uniform float clock,px;varying vec4 dye;void main(){
 float t=clock,k=position.x,j=position.y,z=position.z;
 float x=fract(k+t*.008*z),y=fract(j+.009*t+.011*sin(61.*k+t));
 float hot=pow(z,7.)*(.47+.53*pow(.5+.5*cos(54.*k+t*3.),4.));
 if(k<.40){
  x=.18+k*.94+t*.038+.029*sin(6.28*z+t*1.9);
  y=.53+.19*sin(6.2*k+.27+t*.68)+.12*(j-.5)+.019*sin(6.28*z+t*2.+k*23.);
  hot=.29+.68*hot;
 }else{x=fract((k-.4)/.6-t*z*.012);hot*=smoothstep(.37,.68,y);}
 vec4 eye=vec4((vec2(x,y)-.5)*vec2(1.401,.788)*(14.+z*12.),-14.-z*12.,1.);
 gl_Position=projectionMatrix*eye;gl_PointSize=px*(1.+hot*5.+z);
 dye=vec4(.52,1.,1.,hot);
 }`,fragmentShader:`varying vec4 dye;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(dye.rgb,dye.a*(.52*exp(-r*7.)+1.1*exp(-r*r*48.)));}`}));
 scatter.frustumCulled=false;g.add(scatter);
 // Individually phased spindle bodies, fins and oscillating forked tails.
 const fish=new T.InstancedBufferGeometry(),verts=[],ind=[],ids=[];
 for(let i=0;i<=16;i++)for(let j=0;j<=8;j++){
  const u=i/16,a=j*Math.PI/4,k=verts.length/3;
  let r=Math.sin(Math.PI*u)**.69*(.8+.28*Math.sin(4*u));
  if(i>12)r=.29+(i-13)*.29;
  verts.push(.5-u,.186*r*Math.cos(a)+((i===6&&j===0)?.12:0),.091*r*Math.sin(a));
  if(i*j)ind.push(k-10,k-9,k,k-10,k,k-1);
 }
 for(let i=0;i<52;i++)ids.push(rnd(),rnd(),rnd());
 fish.setAttribute('position',new T.Float32BufferAttribute(verts,3));fish.setIndex(ind);
 fish.setAttribute('start',new T.InstancedBufferAttribute(new Float32Array(ids),3));fish.instanceCount=52;
 const swimmers=new T.Mesh(fish,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
 vertexShader:`uniform float clock;attribute vec3 start;varying vec3 vv;varying float fog;
 void main(){float t=clock,scale=.34+.53*start.z;
 vec3 p=position*scale;float wag=sin(t*8.+start.y*6.+position.x*6.);
 p.z+=wag*.42*pow(.5-position.x,2.)*scale;
 float yaw=cos(t*.7+start.x*22.)*.46;
 p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
 float x=fract(start.x+.068*t)*.64+.475,y=.56+.36*start.y+.038*sin(t*2.+x*10.);
 float z=11.+6.*start.z;
 vv=vec3((x-.5)*1.401*z,(y-.5)*.788*z,-z)+p;fog=start.y;
 gl_Position=projectionMatrix*vec4(vv,1.);}
 `,fragmentShader:`varying vec3 vv;varying float fog;void main(){vec3 N=normalize(cross(dFdx(vv),dFdy(vv)));
 float f=1.-abs(dot(N,normalize(vv)));gl_FragColor=vec4(vec3(.005,.035,.052)+vec3(.15,.71,.8)*(pow(f,2.)+.11*max(N.y,0.))*(.25+.75*fog),1.);}`}));
 swimmers.frustumCulled=false;g.add(swimmers);
 return {g,U};
}
