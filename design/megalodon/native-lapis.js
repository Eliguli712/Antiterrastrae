// Display-only optics. All positions and tangents are sampled from the same
// registered CT centrelines used by native-microtubes.js. No scan data is edited.
import * as THREE from 'three';

export const lapisShader = `
float lapisHash(vec3 p){
 p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
vec3 mineral(vec3 n,float edge){
 // A refracted ray through the registered 144 µm material-fraction volume.
 // The ten bounded samples make this a visual approximation, not optical CT.
 vec3 V=vec3(0.,0.,1.),L=normalize(vec3(-.56,.65,.78)),H=normalize(L+V);
 if(dot(n,V)<0.)n=-n;
 vec3 back=normalize(transpose(mat3(viewMatrix)*uR)*refract(-V,n,1./1.53));
 vec3 uv=(vSource-uVolumeOrigin)/uVolumeExtent;
 float transmission=1.,vein=0.,relief=0.;
 if(uVolumeReady==1&&inCT(uv)){
  float last=texture(uVolume,uv).a;
  for(int step=0;step<10;step++){
   uv+=back*(.085+.025*float(step))/uVolumeExtent;
   if(!inCT(uv))break;
   vec4 s=textureLod(uVolume,uv,0.);
   float change=abs(last-s.a);
   vein+=transmission*change;
   relief+=transmission*s.r*.125;
   transmission*=exp(-.26*s.a);
   last=s.a;
  }
 }
 float rim=pow(max(0.,1.-abs(n.z)),2.4);
 float stone=.5+.5*sin(dot(vSource,vec3(.38,.82,.46))+1.65*sin(vSource.z*1.1+vSource.x*.38)+.43*sin(vSource.y*3.6+vSource.x*2.8));
 float facet=pow(max(0.,dot(H,n)),36.);
 float dust=lapisHash(floor(vSource*8.));
 float pyrite=smoothstep(.968,.998,dust)*smoothstep(.36,.88,stone);
 float speck=clamp(.6*smoothstep(.43,1.45,vein)+pyrite+edge,0.,1.);
 vec3 blue=mix(vec3(.031,.075,.25),vec3(.12,.36,.82),.23*stone+.60*max(0.,dot(n,L))+.15*relief);
 blue+=vec3(.22,.48,.74)*(rim+.64*facet);
 return mix(blue,vec3(1.,.76,.31)+vec3(.25)*facet,speck);
}
`;

// Use a small independent transparent drawing layer. The memory-intensive
// native tooth can remain still while glints are accumulated in two FBOs.
export function makeStarlight(view,record,forward,translation){
 const el=view.element, canvas=document.createElement('canvas');
 canvas.className='native-starlight';canvas.setAttribute('aria-hidden','true');
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});
 if(!gl)throw Error('An additional WebGL 2 context is unavailable.');
 const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:false});
 renderer.autoClear=false;renderer.setClearColor(0,0);
 const xyz=[],axis=[],bend=[],distance=[],phase=[];
 const s=new THREE.Vector3(),t=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
 for(const [id,path] of record.traces.entries()){
  const pts=path.points_registered_native_xyz_mm;
  let arc=0;
  for(let i=0;i<pts.length;i++){
   s.fromArray(pts[i]);
   a.subVectors(s,t.fromArray(pts[Math.max(i-1,0)]));
   b.subVectors(t.fromArray(pts[Math.min(i+1,pts.length-1)]),s);
   const da=a.length(),db=b.length();arc+=da;
   if(!da)a.copy(b);if(!db)b.copy(a);
   a.normalize();b.normalize();
   const curvature=Math.acos(THREE.MathUtils.clamp(a.dot(b),-1,1))/Math.max(.018,.5*(da+db));
   t.addVectors(a,b);if(t.lengthSq()<1e-9)t.copy(a);
   t.applyMatrix3(forward).normalize();
   xyz.push(s.x,s.y,s.z);axis.push(t.x,t.y,t.z);
   bend.push(curvature);distance.push(arc);phase.push((id*.61803398875)%1);
  }
 }
 const geometry=new THREE.BufferGeometry();
 for(const [name,arr,dim] of [['position',xyz,3],['axis',axis,3],['bend',bend,1],['arc',distance,1],['phase',phase,1]])
  geometry.setAttribute(name,new THREE.Float32BufferAttribute(arr,dim));
 const U={time:{value:0},scale:{value:1},R:{value:forward},T:{value:translation},xyz0:{value:new THREE.Vector3()},direction:{value:new THREE.Vector3()},clip:{value:0},slab:{value:0},clipFrame:{value:0},all:{value:0},pixels:{value:1},hold:{value:0}};
 const material=new THREE.ShaderMaterial({transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,uniforms:U,
 vertexShader:`
 attribute vec3 axis;attribute float bend,arc,phase;
 uniform mat3 R;uniform vec3 T,xyz0,direction;uniform float time,scale,clip,slab,pixels,hold;
 uniform int clipFrame,all;varying float intensity;
 void main(){
  vec3 p=R*position+T-vec3(0.,0.,136.73910524340096);
  float d=clipFrame==1?position.z:clipFrame==2?dot(position-xyz0,direction):dot(p,direction);
  if(all==0&&abs(d-clip)>slab){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;intensity=0.;return;}
  vec3 t1=normalize(mat3(viewMatrix)*axis);
  vec3 H=normalize(vec3(-.51+.28*cos(time*.36),.63+.23*sin(time*.48),1.76));
  float alignment=dot(t1,H);
  float glint=pow(max(0.,1.-alignment*alignment),3.5)*smoothstep(.025,.98,bend);
  float beam=.5+.5*cos(arc*4.4+phase*6.2831853-time*1.65);
  float glimmer=pow(beam,18.);
  intensity=(.009+.017*beam+glint*(.039+.78*glimmer))*(all==1?.43:1.)*mix(1.,.26,hold);
  gl_PointSize=pixels*(1.42+9.*glint*glimmer);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p*scale,1.);
 }`,
 fragmentShader:`varying float intensity;void main(){
  vec2 q=2.*gl_PointCoord-1.;float r=dot(q,q);
  float star=exp(-r*9.)+.48*exp(-min(q.x*q.x,q.y*q.y)*130.-r*3.);
  gl_FragColor=vec4(vec3(1.,.67,.22)+vec3(.18,.33,.43)*exp(-r*32.),clamp(star*intensity,0.,1.));
 }`});
 const stars=new THREE.Scene(),cloud=new THREE.Points(geometry,material);cloud.frustumCulled=false;stars.add(cloud);
 const quad=new THREE.Scene(),lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const blend=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{previous:{value:null},decay:{value:0},present:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D previous;uniform float decay,present;varying vec2 vUv;
   void main(){vec4 c=texture2D(previous,vUv)*decay;
   if(present>.5){c.g*=.88;c.b*=.75;c.a=max(c.r,max(c.g,c.b));}gl_FragColor=c;}`});
 quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),blend));
 const allocate=()=>new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
 let read=allocate(),write=allocate(),timer=0,last=0,signature='',enabled=false,persistent=false,previousSize='';
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const blit=(texture,decay,present)=>{blend.uniforms.previous.value=texture;blend.uniforms.decay.value=decay;blend.uniforms.present.value=+present;renderer.render(quad,lens)};
 function frame(now){
  timer=0;if(!enabled||canvas.hidden||document.hidden)return;
  const r=el.getBoundingClientRect();
  if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||el.closest('details:not([open])'))return;
  if(!motion.matches)timer=requestAnimationFrame(frame);
  if(now-last<42&&!motion.matches)return;
  const dt=Math.max(.003,(now-last)/1000);last=now;
  const dpr=Math.min(devicePixelRatio||1,1.5,1330/r.width),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
  const size=w+'x'+h;
  if(size!==previousSize){
   renderer.setSize(w,h,false);read.setSize(w,h);write.setSize(w,h);previousSize=size;signature='';
  }
  const cam=view.camera;cam.updateMatrixWorld();
  const id=cam.projectionMatrix.elements.concat(cam.matrixWorld.elements,U.clip.value,U.direction.value.toArray(),U.scale.value,U.all.value,U.slab.value,U.clipFrame.value).map(v=>v.toFixed(5)).join('/');
  U.time.value=motion.matches?0:now*.001;U.pixels.value=dpr;U.hold.value=+(persistent&&!motion.matches);
  const decay=signature===id&&persistent&&!motion.matches?Math.exp(-dt*3.1):0;
  signature=id;
  renderer.setRenderTarget(write);renderer.clear();
  if(decay>.005)blit(read.texture,decay,false);
  renderer.render(stars,cam);renderer.setRenderTarget(null);renderer.clear();blit(write.texture,1,true);
  [read,write]=[write,read];
  canvas.dataset.accumulation=decay>0?'history':'single';canvas.dataset.frames=String((+canvas.dataset.frames||0)+1);
 }
 function refresh(){
  if(!enabled||document.hidden||view.posterVisible||view.static){canvas.hidden=true;signature='';return}
  canvas.hidden=false;if(!timer)timer=requestAnimationFrame(frame);
 }
 canvas.dataset.points=String(bend.length);canvas.hidden=true;el.appendChild(canvas);
 document.addEventListener('visibilitychange',refresh);
 motion.addEventListener?.('change',refresh);
 new IntersectionObserver(refresh).observe(el);
 return function update(on,u,all){
  enabled=on;persistent=!!view.glintTrail;
  U.scale.value=u.uSize.value;U.clip.value=u.uClip.value;U.slab.value=u.uTubeSlab.value;
  U.direction.value.copy(u.uAxis.value);U.xyz0.value.copy(u.uPCACenter.value);U.clipFrame.value=u.uNativeClip.value;U.all.value=+all;
  refresh();
 };
}

// Micrometre-scale tubes can be much narrower than a screen pixel. Keep the
// original octagonal shells and add a one-pixel centreline and exact plane hits.
// There is no segment between the end of one path and the start of another.
export function makePathGuide(record,u){
 const vertices=[],ends=[];
 for(const {points_registered_native_xyz_mm:p} of record.traces){
  for(let i=1;i<p.length;i++){
   vertices.push(...p[i-1],...p[i]);ends.push(...p[i]);
  }
 }
 const uniforms={};
 for(const name of ['uSize','uR','uT','uNativeClip','uPCACenter','uAxis','uClip','uTubeSlab'])uniforms[name]=u[name];
 const common=`
 uniform mat3 uR;
 uniform vec3 uT,uPCACenter,uAxis;
 uniform float uSize,uClip,uTubeSlab;
 uniform int uNativeClip;
 vec3 displayPoint(vec3 p){return uR*p+uT-vec3(0.,0.,136.73910524340096);}
 float distanceToCut(vec3 p){
  return (uNativeClip==1?p.z:uNativeClip==2?dot(p-uPCACenter,uAxis):dot(displayPoint(p),uAxis))-uClip;
 }`;
 const attr=new THREE.Float32BufferAttribute(vertices,3);
 const greyGeometry=new THREE.BufferGeometry().setAttribute('position',attr);
 const greyMaterial=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,transparent:true,
  vertexShader:common+'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(displayPoint(position)*uSize,1.);}',
  fragmentShader:'void main(){gl_FragColor=vec4(.69,.73,.77,.46);}'});
 const grey=new THREE.LineSegments(greyGeometry,greyMaterial);grey.frustumCulled=false;
 const hitsGeometry=new THREE.BufferGeometry();
 hitsGeometry.setAttribute('position',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(attr.array,6),3,0));
 hitsGeometry.setAttribute('other',new THREE.Float32BufferAttribute(ends,3));
 const hitsMaterial=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,transparent:true,
  vertexShader:common+`
  attribute vec3 other;
  void main(){
   float a=distanceToCut(position),b=distanceToCut(other);
   gl_PointSize=3.65;
   if(min(a,b)>uTubeSlab||max(a,b)<-uTubeSlab){gl_Position=vec4(3.,3.,3.,1.);return;}
   float t=abs(a-b)<1e-8?.5:clamp(a/(a-b),0.,1.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(displayPoint(mix(position,other,t))*uSize,1.);
  }`,
  fragmentShader:'void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.8,.35,1.-smoothstep(.18,.5,r));}'});
 const hits=new THREE.Points(hitsGeometry,hitsMaterial);hits.frustumCulled=false;
 const layer=new THREE.Scene();grey.renderOrder=1;hits.renderOrder=2;layer.add(grey,hits);
 return (renderer,camera,whole,slice)=>{
  grey.visible=!!whole;hits.visible=!!slice;
  renderer.render(layer,camera);
 };
}
