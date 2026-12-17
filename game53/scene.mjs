// Antiterrastrae • pelagic scene. Geometry and surface patterns are generated locally.
import * as T from '../design/megalodon/vendor/three.module.js';
import {spine} from './motion.mjs';
import {elevation} from './map.mjs';

const tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const common=`
uniform float t,travel,depth,echo,drift,shade;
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
float caustic(vec2 p){
 p+=vec2(t*.12,drift*.1);vec2 q=vec2(noise(p+t*.23),noise(p.yx-t*.14));
 vec2 a=p*2.1+q*2.3;
 float l=noise(a)+.36*noise(a*1.7-t*.2);
 return pow(max(0.,1.-abs(l-.64)*6.),3.);
}
vec3 water(float y){
 return mix(vec3(.008,.061,.107),vec3(.059,.355,.412),smoothstep(-.42,.26,y))*shade;
}
vec3 veil(vec3 c,float d,float h){
 return mix(c,water(h),1.-exp(-.041*max(0.,d-9.)));
}
`;
// Closed, smoothly interpolated cross sections. Profile rows are
// [station, leading/trailing X, section height, section width, vertical camber].
function curve(rows,u){
 let i=0;while(i<rows.length-2&&rows[i+1][0]<u)i++;
 const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
 const h=c[0]-b[0],v=(u-b[0])/h,w=1-v;
 return b.slice(1).map((_,j)=>{j++;return b[j]*w*w*(1+2*v)+c[j]*v*v*(3-2*v)
   +h*(w*w*v*(c[j]-a[j])/(c[0]-a[0])-w*v*v*(d[j]-b[j])/(d[0]-b[0]))});
}
function loft(n,m,f){
 const vertices=[],indices=[];
 for(let i=0;i<=n;i++)for(let j=0;j<m;j++){
  vertices.push(...f(i/n,j*tau/m));
  if(i){const a=(i-1)*m+j,b=(i-1)*m+(j+1)%m;indices.push(a,b,a+m,b,b+m,a+m)}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
const whaleShape=[
 [0,.001,.001,-.136],[.004,.112,.123,-.13],[.013,.197,.225,-.114],[.025,.26,.314,-.10],
 [.049,.378,.43,-.049],[.088,.532,.563,.012],[.15,.668,.677,.033],[.24,.774,.757,.03],
 [.33,.812,.778,.028],[.415,.792,.715,.038],[.518,.712,.597,.042],[.64,.555,.415,.023],
 [.74,.383,.253,.01],[.836,.246,.138,.006],[.907,.139,.128,0],[.953,.078,.16,0],[.989,.001,.001,0],[1,0,0,0]
];
const dorsal=[[0,-.16,.93,.122],[.16,-.189,.695,.109],[.44,-.38,.45,.078],[.78,-.59,.237,.05],[.96,-.705,.096,.023],[1,-.756,.003,.002]];
const paddle=[[0,1.62,-.32,.50,.091],[.16,1.461,-.467,.618,.119],[.43,1.09,-.796,.65,.129],[.67,.73,-1.039,.579,.097],[.85,.481,-1.161,.375,.061],[.97,.32,-1.181,.175,.036],[1,.245,-1.163,.002,.001]];
const fluke=[[0,-3.947,.31,.087,-.005],[.075,-4.025,.407,.097,-.018],[.225,-4.042,.425,.099,-.041],[.47,-4.104,.366,.071,-.062],[.73,-4.257,.251,.045,-.048],[.90,-4.42,.132,.028,.021],[1,-4.572,.002,.001,.115]];
const whaleVert=`
 uniform vec2 bones[33];uniform float t,phase;
 varying vec3 p,n,w;
 vec2 bend(float u){
  float x=clamp(u*32.,0.,31.9999);
  int j=int(floor(x));return mix(bones[j],bones[j+1],fract(x));
 }
 void main(){
  p=position;vec3 pos=p;
  float u=(3.35-p.x)/7.8;
  vec2 delta=(bend(u+.012)-bend(u-.012))/.1872;
  pos.yz+=bend(u);pos.x+=dot(p.yz,delta);
  vec3 nn=vec3(normal.x+dot(normal.yz,delta),normal.yz-normal.x*delta);
  float tip=smoothstep(.72,2.,abs(p.z))*step(-2.,p.x);
  pos.y+=tip*.142*sin(phase*.59+p.z*.48);pos.x+=tip*.086*cos(phase*.59);
  n=normalize(mat3(modelMatrix)*nn);w=(modelMatrix*vec4(pos,1)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`;
const whaleFrag=common+`
 uniform float part;varying vec3 p,n,w;
 float ovoid(vec2 q,vec2 radius,float angle){
  float c=cos(angle),s=sin(angle);
  vec2 a=mat2(c,-s,s,c)*q/radius;
  return 1.-smoothstep(.96,1.04,dot(a,a));
 }
 void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-w),L=normalize(vec3(.51,.92,-.27));
  float x=p.x,y=p.y,z=abs(p.z);
  float pale=0.,saddle=0.,iris=0.;
  if(part<.5){
   // Postocular marking, countershading, thoracic inset and upswept flank.
   float ey=ovoid(vec2(x-2.075,y-.194),vec2(.448,.151),-.28);
   float chin=-.161-.033*(3.35-x)-.41*smoothstep(.86,1.79,3.35-x);
   chin+=.19*smoothstep(1.61,2.32,3.35-x)+.28*smoothstep(1.,3.6,-x);
   float rump=ovoid(vec2(x+1.245,y+.30),vec2(.825,.172),-.39);
   pale=max(ey,max((1.-smoothstep(chin-.009,chin+.009,y))*smoothstep(-3.36,-2.89,x),rump));
   saddle=ovoid(vec2(x+1.035,y-.456),vec2(.614,.248),-.45)
          *(1.-ovoid(vec2(x+.724,y-.291),vec2(.562,.207),-.28));
   // Dark jawline wraps around the rostrum, tapering under the eye.
   float mouth=-.15-.09*(3.35-x)+.064*sin((3.35-x)*3.);
   iris=(1.-smoothstep(.005,.018,abs(y-mouth)))*smoothstep(2.53,2.95,x);
   pale*=1.-iris;
  }else if(part>1.5&&part<2.5){pale=.72*smoothstep(.005,.046,-p.y)*smoothstep(1.69,1.08,z);}
  float top=clamp(.5+.5*N.y,0.,1.);
  float lit=max(0.,dot(N,L));
  float rim=pow(1.-max(0.,dot(N,V)),3.);
  float highlight=pow(max(0.,dot(N,normalize(V+L))),46.);
  float shafts=cloud(vec2(w.x*.72+w.y*.25+t*.26,w.z*.83+t*.06));
  vec3 dark=mix(vec3(.009,.023,.045),vec3(.066,.129,.169),top*top);
  vec3 c=mix(dark,vec3(.345,.512,.546),saddle*.66);
  c=mix(c,mix(vec3(.325,.574,.631),vec3(.965,.995,.963),.31*lit+.69*top),pale);
  c+=vec3(.16,.30,.34)*pow(top,6.)*(.35+.57*shafts);
  c+=vec3(.54,.8,.86)*(.34*highlight+.20*rim+.12*caustic(w.xz*.49+w.y*.23)*top*top);
  c*=.73+.27*shade;
  c+=echo*vec3(.67,.39,.16)*(.12+rim);
  gl_FragColor=vec4(c,1.);
 }`;
function makeOrca(uniforms){
 const animal=new T.Group();
 function surface(g,id,flip=false){
  if(flip){const a=g.index.array;for(let i=0;i<a.length;i+=3)[a[i+1],a[i+2]]=[a[i+2],a[i+1]];g.computeVertexNormals()}
  const mat=new T.ShaderMaterial({uniforms:{...uniforms,part:{value:id}},side:T.DoubleSide,vertexShader:whaleVert,fragmentShader:whaleFrag});
  const obj=new T.Mesh(g,mat);obj.frustumCulled=false;animal.add(obj);
 }
 surface(loft(136,64,(u,a)=>{const [h,b,y]=curve(whaleShape,u);
   return [3.35-7.8*u,y+Math.cos(a)*h,b*Math.sin(a)]}),0,true);
 surface(loft(38,30,(u,a)=>{const [x,r,b]=curve(dorsal,u);return [x+r*Math.cos(a),.595+1.47*u,b*Math.sin(a)]}),1,true);
 for(const side of [-1,1]){
  surface(loft(42,28,(u,a)=>{const [x,y,r,b]=curve(paddle,u);return [x+r*Math.cos(a),y+b*Math.sin(a),side*(.455+1.513*u)]}),1,side<0);
  surface(loft(46,28,(u,a)=>{const [x,r,b,y]=curve(fluke,u);return [x+r*Math.cos(a),y+b*Math.sin(a),side*(.002+1.56*u)]}),2,side<0);
  // Set the eyeball into the head surface.
  const ex=2.592,ey=.014,[hh,ww,off]=curve(whaleShape,(3.35-ex)/7.8);
  const ez=side*ww*Math.sqrt(1-Math.pow((ey-off)/hh,2));
  const eye=new T.Mesh(new T.SphereGeometry(.046,16,10),new T.MeshBasicMaterial({color:0x010b11}));
  eye.position.set(ex,ey,ez);eye.scale.set(1,.8,.51);animal.add(eye);
  const glint=new T.Mesh(new T.SphereGeometry(.011,8,6),new T.MeshBasicMaterial({color:0xd8f7ff}));
  glint.position.set(ex+.011,ey+.012,ez+.022*side);animal.add(glint);
 }
 return animal;
}
function sky(U){
 const g=new T.PlaneGeometry(2,2);
 const m=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:U,vertexShader:`
 varying vec2 q;
 void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}`,
 fragmentShader:common+`
 varying vec2 q;uniform float aspect,angle;
 void main(){
  vec2 uv=q;
  float y=uv.y;
  vec2 light=vec2(.678+.12*sin(angle)+.025*sin(t*.083),1.19);
  vec2 ray=(uv-light)*vec2(aspect,1.);
  float d=length(ray),x=ray.x/max(.055,-ray.y);
  float n=cloud(vec2(x*5.5+.18*t,t*.1));
  float thin=cloud(vec2(x*25.+.25*t,t*.048));
  float beams=pow(n*.73+.27*thin,2.)+.11*noise(vec2(x*146.,.17*t));
  float glow=exp(-3.*d);
  float mist=cloud(uv*vec2(4.,3.)+vec2(t*.022,0.));
  vec3 c=mix(vec3(.009,.044,.095),vec3(.026,.294,.37),smoothstep(.06,.69,y));
  c+=vec3(.04,.27,.29)*(1.1+.54*mist)*pow(y,2.);
  c+=vec3(.87,.97,.89)*glow*.85;
  c+=vec3(.35,.749,.715)*beams*pow(y,.92)*(.45+glow);
  // Intersect the light-facing sea surface and stretch its ripples in perspective.
  float h=max(.005,y-.623);
  vec2 sea=vec2((uv.x-.50)*aspect/h,1./h);
  sea=sea*vec2(2.4,2.2)+vec2(travel*.20,t*.081);
  float r=noise(sea*.7+vec2(t*.2,0.));
  float tex=cloud(sea*1.45+r*1.7+vec2(.11*t,.014*t));
  float reflection=smoothstep(.53,.81,tex)*.87+.23*smoothstep(.66,.84,r);
  float surface=smoothstep(.695,.953,y)*exp(-depth*.018);
  c=mix(c,c*(.46+tex*.82)+vec3(.56,.82,.81)*reflection*(.62+glow),surface);
  c*=shade;
  c+=vec3(.07,.29,.29)*glow*shade;
  float vign=1.-.64*pow(length((uv-.5)*vec2(1.1,.97)),2.);
  c*=vign;c+=vec3(.005)*(hash(gl_FragCoord.xy)-.5);
  c=mix(c,c.bgr*vec3(.88,.84,1.21)+vec3(.06,.1,.24),echo*.58);
  gl_FragColor=vec4(c,1.);
 }`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=-1000;return mesh;
}
function makeReef(U){
 const g=new T.PlaneGeometry(155,101,145,105);g.rotateX(-Math.PI/2);g.translate(0,0,-37);
 const bathy=new T.BufferAttribute(new Float32Array(g.attributes.position.count),1);g.setAttribute('bathy',bathy);
 const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute float bathy;uniform float floorGap;varying vec3 w;
 void main(){
  w=position;vec2 q=vec2(w.x+travel,w.z);
  float ridges=cloud(q*.072+31.);float rocks=cloud(q*.41);
  float far=smoothstep(4.,32.,length(w.xz));
  w.y=-floorGap+(ridges-.53)*(5.6+far*10.)+far*2.+(rocks-.5)*1.45+far*clamp(bathy,-4.,5.);
  w.y=min(w.y,-2.+far*6.);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,fragmentShader:common+`
 varying vec3 w;
 void main(){
  vec3 N=normalize(cross(dFdx(w),dFdy(w)));N*=sign(N.y);
  vec3 view=w-cameraPosition;float d=length(view);vec2 q=vec2(w.x+travel,w.z);
  float fleck=cloud(q*1.4),pock=noise(q*16.);
  float lit=max(.04,dot(N,normalize(vec3(.52,1.,-.18))));
  float sand=smoothstep(.46,.81,N.y*.54+.51*fleck);
  vec3 stone=mix(vec3(.013,.054,.082),vec3(.074,.169,.176),fleck);
  vec3 c=mix(stone,vec3(.17,.302,.291),.69*sand)*(.44+.56*lit)*(.64+pock*.39);
  c+=vec3(.12,.237,.226)*caustic(q*.28)*lit*.45;
  c*=shade;
  c=veil(c,d,view.y/d);c*=1.-.44*max(0.,-view.y/d-.1);
  c=mix(c,c.bgr,echo*.37);
  gl_FragColor=vec4(c,1.);
 }`});
 const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;
 let loc=[1e4,1e4],yaw=-1;
 return {mesh,update(s){
  if(Math.abs(s.lon-loc[0])+Math.abs(s.lat-loc[1])<.06&&Math.abs(s.heading-yaw)<.13)return;
  loc=[s.lon,s.lat];yaw=s.heading;
  const c=Math.cos(yaw),si=Math.sin(yaw),z0=elevation(...loc),k=.017/Math.max(.28,Math.cos(s.lat*Math.PI/180));
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),z=a.getZ(i);
   bathy.array[i]=(elevation(s.lon+k*(x*si+z*c),s.lat+.017*(x*c-z*si))-z0)*.0023;
  }
  bathy.needsUpdate=true;
 }};
}
function particles(U,random){
 const count=1720,geo=new T.BufferGeometry(),a=[];
 for(let i=0;i<count;i++)a.push(random(),random(),random());
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:common+`
 uniform float pixel,breath;varying float alpha;
 void main(){
  vec3 seed=position;float r=hash(seed.xy);
  vec3 p=vec3(fract(seed.x-travel*.026+drift*.002)*38.-19.,fract(seed.y+(.018+.015*r)*t+depth*.042)*19.-9.5,seed.z*31.-24.);
  p.y+=.32*sin(t*.48+seed.z*34.);p.z+=.45*cos(t*.39+seed.x*32.);
  if(seed.y>.95){
   float u=fract(seed.x+t*(.44+.34*r));
   p=vec3(1.74-u*2.41+(r-.5)*u,.63+3.9*u*u,2.4*(seed.z-.5)*u);
   alpha=breath*(1.-u)*.65;
  }else alpha=(.065+.32*r*r)*(.7+.3*sin(t+r*20.));
  vec4 view=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=pixel*clamp((1.+r*2.6)*10./-view.z,.75,6.5);
 }`,fragmentShader:`
 varying float alpha;
 void main(){float f=length(gl_PointCoord-.5);gl_FragColor=vec4(.65,.931,1.,alpha*(1.-smoothstep(.06,.5,f)));}
 `});
 const obj=new T.Points(geo,m);obj.frustumCulled=false;return obj;
}
function shoal(U,random){
 const count=110,seed=[];
 const g=new T.InstancedBufferGeometry();
 const shape=[[-.77,.28],[-.48,0],[-.77,-.28],[-.36,-.072],[-.025,-.146],[.31,-.085],[.49,0],[.23,.11],[-.19,.143],[-.26,.246],[-.42,.03]];
 const v=[],idx=[];
 for(let j=0;j<shape.length;j++){
  const [x,y]=shape[j];v.push(x,y,0);idx.push(j,(j+1)%shape.length,shape.length);
 }
 v.push(-.14,0,.078);g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
 for(let i=0;i<count;i++)seed.push(random(),random(),random(),i%3);
 g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4));g.instanceCount=count;
 const m=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute vec4 seed;varying float f,light,dist;
 void main(){
  float group=seed.w;float dir=group==1.?-1.:1.;
  float k=seed.x*6.283;float wave=t*(4.+seed.z)+k;
  vec3 p=position;p.z+=.29*sin(wave+p.x*5.)*max(0.,-p.x);
  p.x*=dir;p*=.41+.63*seed.z;
  float dx=mod(12.+group*17.+dir*t*1.1-travel*.41,53.)-26.5;
  p+=vec3(dx+8.*(seed.x-.5),group==0.?2.5:group==1.?-1.6:1.1,-6.-group*4.8);
  p.y+=1.3*sin(t*.32+group*2.+seed.x*.99)+2.99*(seed.y-.5)+.71*(seed.x-.5);
  p.z+=(seed.z-.50)*6.+1.7*sin(.44*t+seed.x*.99+group);
  f=position.y;light=seed.z+.31*sin(wave);dist=length(p-cameraPosition);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,fragmentShader:common+`
 varying float f,light,dist;
 void main(){vec3 col=mix(vec3(.012,.083,.109),vec3(.41,.68,.65),(.33+.65*light)*smoothstep(.109,-.148,f));
 gl_FragColor=vec4(mix(col,vec3(.065,.324,.381),clamp((dist-8.)*.018,.06,.72))*shade,1.);}
 `});
 const fish=new T.Mesh(g,m);fish.frustumCulled=false;return fish;
}
export function createScene(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.05,160);
 const U={bones:{value:Array.from({length:33},()=>new T.Vector2())}};
 for(const k of ['t','travel','depth','echo','drift','shade','phase','aspect','angle','pixel','breath','floorGap'])U[k]={value:0};
 let seed=3441;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const animal=makeOrca(U),reef=makeReef(U);
 scene.add(sky(U),reef.mesh,shoal(U,random),animal,particles(U,random));
 let width=0,height=0,mode=0;const focus=v3();
 function render(s,dt=0,trail=[]){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  if(w!==width||h!==height){
   width=w;height=h;const pixel=Math.min(window.devicePixelRatio||1,1.7,Math.sqrt(2600000/(w*h)));
   renderer.setPixelRatio(pixel);renderer.setSize(w,h,false);
   camera.aspect=w/h;camera.updateProjectionMatrix();U.aspect.value=camera.aspect;U.pixel.value=pixel;
  }
  const time=s.time??s.seconds,turn=s.turn||0;
  U.t.value=time;U.phase.value=s.phase;U.depth.value=s.depth;
  U.travel.value=(s.distance??time*s.speed)/(s.travelScale||1);
  U.shade.value=.28+.72*Math.exp(-s.depth*.0071);U.angle.value=s.heading;
  U.drift.value=time*(s.flow||0);U.breath.value=s.breathing?1:0;
  mode+=(+!!s.rewind-mode)*(1-Math.exp(-dt*6));U.echo.value=mode;
  U.floorGap.value=clamp(3.7+1.12*Math.log1p(Math.max(0,(s.bottom??80)-s.depth)),3.8,12.9);
  for(let i=0;i<33;i++){
   const d=spine(s,i/32);U.bones.value[i].set(d.y*7.8,d.z*7.8);
  }
  reef.update(s);
  animal.rotation.order='YZX';
  animal.rotation.set(turn*.30+.037*Math.sin(time*.93),-.37*turn+.051*Math.cos(time*.4),.84*s.pitch+.024*Math.cos(s.phase-.28));
  animal.position.set(0,-.17+.062*Math.sin(s.phase-.52),0);
  const scale=Math.max(1,1.30/camera.aspect),sway=.38*Math.sin(.193*time);
  camera.position.set((-3.94+sway-1.12*turn)*scale,(1.15+.17*Math.sin(time*.21)-.67*s.pitch)*scale,(10.13+.18*Math.sin(time*.3))*scale);
  focus.set(.15,.19+.61*s.pitch,0);
  camera.lookAt(focus);
  renderer.render(scene,camera);
 }
 return {render,dispose(){scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});renderer.dispose()}};
}
