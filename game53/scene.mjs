// Antiterrastrae • pelagic scene. Geometry and surface patterns are generated locally.
import * as T from '../design/megalodon/vendor/three.module.js';
import {atmosphere,refraction} from './ocean-light.mjs';
import {createGarden,createShoal,ancestralShoal,traces} from './life.mjs';
import {spine} from './motion.mjs';
import {elevation} from './map.mjs';
import {flow} from './flow.mjs';

const tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const common=`
uniform float t,travel,depth,echo,drift,shade,sun,deep,ping,hit,viewAngle,crystals;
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
 float edge=pow(max(0.,1.-abs(l-.64)*5.4),2.);
 float secondary=pow(max(0.,1.-abs(noise(a*1.43-q)-.53)*8.),3.);
 return min(1.25,edge+.33*secondary);
}
vec3 water(float y){
 return mix(vec3(.008,.061,.107),vec3(.059,.355,.412),smoothstep(-.42,.26,y))*shade;
}
vec3 veil(vec3 c,float d,float h){
 return mix(c,water(h),1.-exp(-.054*max(0.,d-7.)));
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
const dorsal=[[0,-.16,1.06,.18],[.09,-.173,.869,.137],[.17,-.207,.66,.115],[.28,-.291,.496,.098],[.48,-.406,.362,.080],[.72,-.542,.237,.054],[.9,-.658,.157,.035],[.975,-.717,.08,.021],[1,-.723,.003,.002]];
const paddle=[[0,1.62,-.32,.50,.091],[.16,1.461,-.467,.618,.119],[.43,1.09,-.796,.65,.129],[.67,.73,-1.039,.579,.097],[.85,.481,-1.161,.375,.061],[.97,.32,-1.181,.175,.036],[1,.245,-1.163,.002,.001]];
const fluke=[[0,-3.947,.31,.087,-.005],[.075,-4.025,.407,.097,-.018],[.225,-4.042,.425,.099,-.041],[.47,-4.104,.366,.071,-.062],[.73,-4.257,.251,.045,-.048],[.90,-4.42,.132,.028,.021],[1,-4.572,.002,.001,.115]];
const whaleVert=`
 // Like the LiveOrca GPU rig, only joint transforms change per frame.
 // Interpolate between adjacent transforms to preserve a continuous skin.
 uniform vec2 bones[44];uniform float t,phase,part,turn,skin,flipper;
 varying vec3 p,n,w;
 vec2 bend(float u){
  float x=clamp(u*43.,0.,42.9999);
  int j=int(floor(x));return mix(bones[j],bones[j+1],fract(x));
 }
 void main(){
  p=position;vec3 pos=p;
  float u=(3.35-p.x)/7.8;
  vec2 delta=(bend(u+.012)-bend(u-.012))/.1872;
  pos.yz+=bend(u);
  pos.x+=dot(p.yz,delta);
  float flank=smoothstep(.14,.44,u)*(1.-smoothstep(.60,.96,u));
  pos.yz+=p.yz*(.005*sin(1.8*t+u*5.)+.012*skin)*flank;
  if(part>.5&&part<1.5&&abs(p.z)<.30){
   pos.z+=.053*smoothstep(.68,2.10,p.y)*(sin(phase*.72)-turn*1.8);
  }
  if(part>1.5){
   float edge=abs(p.z)*.64;
   pos.y+=edge*edge*.17*cos(phase-6.35)+.15*(p.x+4.06)*sin(phase-5.9);
  }
  vec3 nn=vec3(normal.x+dot(normal.yz,delta),normal.yz-normal.x*delta);
  float tip=smoothstep(.72,2.,abs(p.z))*step(-2.,p.x);
  pos.y+=tip*(.157*sin(phase*.59+p.z*.48)+flipper*sign(p.z)*.28+turn*.27*p.z);
  pos.x+=tip*(.086*cos(phase*.59)-.22*abs(turn));
  n=normalize(mat3(modelMatrix)*nn);w=(modelMatrix*vec4(pos,1)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`;
const whaleFrag=common+`
 uniform float part,skin,crossing,podFade;varying vec3 p,n,w;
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
   saddle=ovoid(vec2(x+1.105,y-.438),vec2(.654,.229),-.41)
          *(1.-ovoid(vec2(x+.724,y-.291),vec2(.562,.207),-.28));
   // Dark jawline wraps around the rostrum, tapering under the eye.
   float mouth=-.15-.09*(3.35-x)+.064*sin((3.35-x)*3.);
   iris=(1.-smoothstep(.005,.018,abs(y-mouth)))*smoothstep(2.53,2.95,x);
   pale*=1.-iris;
  }else if(part>1.5&&part<2.5){pale=.72*smoothstep(.005,.046,-p.y)*(1.-smoothstep(1.08,1.69,z));}
  float top=clamp(.5+.5*N.y,0.,1.);
  float lit=max(0.,dot(N,L));
  float rim=pow(1.-max(0.,dot(N,V)),3.);
  float highlight=pow(max(0.,dot(N,normalize(V+L))),46.);
  float shafts=cloud(vec2(w.x*.72+w.y*.25+t*.26,w.z*.83+t*.06));
  vec3 dark=mix(vec3(.009,.023,.045),vec3(.066,.129,.169),top*top);
  vec3 c=mix(dark,vec3(.345,.512,.546),saddle*.76);
  c=mix(c,mix(vec3(.325,.574,.631),vec3(.965,.995,.963),.31*lit+.69*top),pale);
  c+=vec3(.16,.30,.34)*pow(top,6.)*(.35+.57*shafts);
  c+=vec3(.54,.8,.86)*(.34*highlight+.20*rim+.12*caustic(w.xz*.49+w.y*.23)*top*top);
  // Wavelength-dependent caustics in body space and in water space.
  vec2 proj=vec2(w.x+.58*w.y,w.z-.31*w.y)+vec2(travel*.135,t*.062);
  float web=caustic(proj*.73)*(.47+.53*shafts);
  float daylight=clamp(exp(-.013*depth)*(.2+.8*sun),0.,1.);
  float exposed=clamp(.19+.8*top+.24*rim,.04,1.);
  c+=vec3(.39,.77,.80)*web*exposed*exposed*daylight*.49;
  c+=vec3(.24,.57,.63)*pow(rim,2.)*(.5+.68*shafts);
  float wet=1.-smoothstep(.028,.45,abs(w.y-.24-depth));
  c+=vec3(.75,.94,.98)*wet*crossing*(.16+.36*web);
  float speck=noise(vec2(x*68.,(p.y+z*.8)*121.));
  c*=.98+.04*speck;
  c*=.49+.51*shade;
  c+=vec3(.19,.51,.64)*deep*(rim*.58+.16*lit);
  vec2 neural=vec2(x*3.4,(p.y+z*.36)*6.3);
  float axon=1.-smoothstep(.01,.055,abs(sin(neural.y+.52*sin(x*2.8+t*.57)))*.83);
  float node=pow(abs(cos(neural.x*2.)),21.)*axon;
  c+=vec3(.23,.82,.83)*(.38*skin+.28*echo+.09*crystals)*(axon*.83+node*1.6);
  c+=vec3(.39,.86,.93)*exp(-abs(length(w)-ping*14.)*2.)*.62;
  c=mix(c,water(w.y*.16),podFade);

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
function makeReef(U){
 const g=new T.PlaneGeometry(172,176,132,116);g.rotateX(-Math.PI/2);
 const bathy=new T.BufferAttribute(new Float32Array(g.attributes.position.count),1);g.setAttribute('bathy',bathy);
 const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute float bathy;uniform float floorGap,river;varying vec3 w;
 void main(){
  w=position;vec2 q=vec2(w.x+travel,w.z);
  float ridges=cloud(q*.072+31.);float rocks=cloud(q*.41);
  float far=smoothstep(4.,32.,length(w.xz));
  w.y=-floorGap+(ridges-.53)*(5.6+far*10.)+far*2.+(rocks-.5)*1.45+far*clamp(bathy,-4.,5.);
  w.y=min(w.y,-2.1+far*6.);
  float bank=smoothstep(5.,13.,abs(w.z+1.9*sin(q.x*.092)));
  w.y=mix(w.y,mix(-4.6+1.53*rocks,1.+depth+.68*rocks,bank),river);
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
  float marks=1.-smoothstep(.0,.11,abs(fract(w.y*.82)-.5));
  float scan=exp(-abs(length(w)-ping*14.)*.52);
  c+=vec3(.09,.72,.78)*(.38*marks*deep+scan*.8+marks*scan);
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
 const count=2300,geo=new T.BufferGeometry(),a=[];
 for(let i=0;i<count;i++)a.push(random(),random(),random());
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
 // Hardware bilinear filtering is linear in the two bytes of each component.
 // Clamp sampling to texel centres so adjacent time slices never bleed together.
 const atlas=new T.DataTexture(Uint8Array.from(atob(flow.data),c=>c.charCodeAt(0)),flow.width,flow.height*flow.frames);
 atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;
 U.wakeField={value:atlas};U.wakeSize={value:v3(flow.width,flow.height,flow.frames)};
 U.wakeScale={value:flow.scale};U.flukeBasis={value:new T.Matrix3()};U.wakePower={value:0};
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:common+`
 uniform float pixel,breath,crossing;varying float alpha,glow;
 uniform vec3 tail,wakeSize;uniform mat3 flukeBasis;
 uniform float wakeScale,wakePower;uniform sampler2D wakeField;
 vec2 readWake(vec2 pos,float layer){
  vec2 uv=(.5+clamp(pos,0.,1.)*(wakeSize.xy-1.))/wakeSize.xy;
  uv.y=(uv.y+layer)/wakeSize.z;
  vec4 t4=texture2D(wakeField,uv);
  vec2 encoded=t4.rb*(256.*255./32767.)+t4.ga*(255./32767.);
  return (encoded-32768./32767.)*wakeScale;
 }
 vec2 advect(float age,float height){
  vec2 delta=vec2(0.);
  for(int j=0;j<5;j++){
   float a=(float(j)+.5)*age*.2;
   float f=a*(wakeSize.z-1.);
   vec2 q=vec2(a+delta.x/13.,.5+(height+delta.y)/4.8);
   delta+=mix(readWake(q,floor(f)),readWake(q,ceil(f)),fract(f))*(2.415*.2*age);
  }
  return delta;
 }
 void main(){
  vec3 seed=position;float r=hash(seed.xy);
  vec3 p=vec3(fract(seed.x-travel*.026+drift*.002)*38.-19.,fract(seed.y+(.018+.015*r)*t+depth*.042)*19.-9.5,seed.z*31.-24.);
  p.y+=.32*sin(t*.48+seed.z*34.);p.z+=.45*cos(t*.39+seed.x*32.);
  glow=step(.88,r);
  if(seed.y>.92){
   float u=fract(seed.x+t*(.44+.34*r));
   p=vec3(1.81-u*.58+(r-.5)*u*1.35,.58+2.83*(u*1.69-.80*u*u),1.73*(seed.z-.5)*u);
   alpha=breath*(1.-u)*.86;glow=1.;
  }else if(seed.y>.76){
   float age=fract(seed.x+travel*.077+t*.017);
   float h=(seed.z-.5)*(1.15+1.05*age);
   vec2 d=advect(age,h);
   vec3 local=vec3(-13.*age-d.x,h+d.y,(r-.5)*(2.1+1.05*age));
   p=tail+flukeBasis*local;
   glow=.38+min(.57,length(d));
   alpha=(.15+.13*r+.27*hit+.19*echo)*wakePower*(1.-age)*smoothstep(0.,.065,age);
   alpha*=1.-smoothstep(depth-.36,depth+.4,p.y);
  }else{
    alpha=(.075+.36*r*r)*(.66+.34*sin(t*.91+r*20.))*(1.-.62*crossing);
    alpha+=glow*(.22+.58*crystals)*pow(.5+.5*sin(t*.88+seed.y*64.),6.);
    alpha*=1.-smoothstep(depth-.36,depth+.4,p.y);
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=pixel*clamp((1.+r*2.7+glow*2.8)*11./max(.3,-view.z),.85,10.5);
 }`,fragmentShader:`
 varying float alpha,glow;
 void main(){vec2 v=gl_PointCoord-.5;float f=length(v);float kernel=(1.-smoothstep(.015,.29,f))+.22*(1.-smoothstep(.1,.5,f));
  kernel+=glow*.23*exp(-abs(v.x*v.y)*95.)*(1.-smoothstep(.18,.5,f));
  gl_FragColor=vec4(mix(vec3(.42,.86,1.),vec3(.81,1.,.89),glow),alpha*kernel);}
 `});
 const obj=new T.Points(geo,m);obj.frustumCulled=false;return obj;
}
function poseUniforms(base,fade=0){
 return {...base,bones:{value:Array.from({length:44},()=>new T.Vector2())},phase:{value:0},skin:{value:0},podFade:{value:fade}};
}
const neutral=v3(0,1,0);
export function createScene(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.05,180);
 const U={basis:{value:new T.Matrix3()},tail:{value:v3()}};
 for(const k of ['t','travel','depth','echo','drift','shade','aspect','angle','pixel','breath','floorGap','sun','ping','hit','deep','kelp','turn','flipper','river','crystals','crossing','viewAngle','waterline'])U[k]={value:0};
 Object.assign(U,poseUniforms(U));
 let seed=3441;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const animal=makeOrca(U),reef=makeReef(U),shoal=createShoal(U,random,common),forest=createGarden(U,random,common),past=ancestralShoal(U,common),wake=traces(U,common);
 const lens=refraction(U,renderer,common);
 scene.add(atmosphere(U,common),reef.mesh,shoal.mesh,animal,particles(U,random),forest,past.group,wake);
 // Geometry is shared across the pod, with independent skinning transforms for each whale.
 const school=Array.from({length:3},(_,j)=>{
  const local=poseUniforms(U,.38+j*.115),obj=animal.clone();
  obj.traverse(o=>{if(o.material?.isShaderMaterial){const src=o.material;o.material=new T.ShaderMaterial({
   uniforms:{...local,part:src.uniforms.part},side:T.DoubleSide,vertexShader:src.vertexShader,fragmentShader:src.fragmentShader})}});
  const scale=[.74,.93,.55][j];obj.scale.setScalar(scale);scene.add(obj);return {obj,local};
 });
 let width=0,height=0,mode=0;
 const focus=v3(),forward=v3(),offset=v3(),ahead=v3(),eye=v3(),water=v3(),lateral=v3(0,0,1);
 function render(s,dt=0){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  if(w!==width||h!==height){
   width=w;height=h;
   const budget=w<630?1120000:2310000;
   const pixel=Math.min(window.devicePixelRatio||1,1.76,Math.sqrt(budget/(w*h)));
   renderer.setPixelRatio(pixel);renderer.setSize(w,h,false);lens.resize(canvas.width,canvas.height);
   camera.aspect=w/h;camera.updateProjectionMatrix();U.aspect.value=camera.aspect;U.pixel.value=pixel;
  }
  const time=s.time??s.seconds,turn=s.turn||0,roll=Number.isFinite(s.roll)?s.roll:0;
  const sun=clamp(s.sun??.98,0,1),cross=1-clamp((s.depth-.055)/1.71,0,1);
  U.t.value=time;U.phase.value=s.phase;U.depth.value=s.depth;
  U.travel.value=(s.distance??time*s.speed)/(s.travelScale||1);
  U.sun.value=sun;U.crossing.value=cross*cross*(3.-2.*cross);
  U.shade.value=(.092+.908*Math.exp(-s.depth*.0068))*(.36+.64*sun);U.angle.value=s.heading;
  U.drift.value=s.flow||0;U.breath.value=s.breathing?1:0;
  U.ping.value=(s.sonar>=0&&s.sonar<3.1)?s.sonar:99;
  U.hit.value=clamp(s.hit||0,0,1);U.deep.value=s.deep||s.depth>=700?1:0;
  U.turn.value=turn;U.flipper.value=Math.sin(roll)*.56-.48*s.pitch;
  U.skin.value=clamp(s.skin??.08,0,1);U.kelp.value=clamp(s.kelp||0,0,1);
  U.crystals.value=clamp(s.crystals||0,0,1);U.river.value=s.river?1:0;
  mode+=(+!!s.rewind-mode)*(1-Math.exp(-dt*6));U.echo.value=mode;
  U.floorGap.value=clamp(3.7+1.12*Math.log1p(Math.max(0,(s.bottom??80)-s.depth)),3.8,12.9);
  if(s.river)U.floorGap.value=4.4;
  for(let i=0;i<44;i++){
   const d=spine(s,i/43);U.bones.value[i].set(d.y*7.8,d.z*7.8);
  }
  reef.update(s);shoal.update(s);past.update(s);forest.visible=U.kelp.value>.045&&!s.deep;
  const view=Number(s.view)||0;
  animal.visible=view!==2;
  animal.rotation.order='YZX';
  const breath=s.breathing?Math.sin(Math.PI*clamp((s.breathTimer??0)/2.4,0,1)):0;
  animal.rotation.set(roll+turn*.25+.033*Math.sin(time*.93),-.37*turn+.051*Math.cos(time*.4),.86*s.pitch+.024*Math.cos(s.phase-.28)+breath*.068);
  animal.position.set(0,-.17+.061*Math.sin(s.phase-.52)+cross*(.125+.12*breath),0);
  const bend=U.bones.value[42];
  U.tail.value.set(-4.07,bend.x,bend.y).applyQuaternion(animal.quaternion).add(animal.position);
  animal.updateMatrix();U.flukeBasis.value.setFromMatrix4(animal.matrix);
  U.wakePower.value=clamp(((s.speed||0)-.4)/3.8,0,1);
  for(let j=0;j<school.length;j++){
   const {obj,local}=school[j];obj.visible=!!s.pod&&!(j===2&&w<690);
   if(!obj.visible)continue;
   const phase=s.phase*.87+j*1.538+Math.sin(time*.43+j)*1.1;
   local.phase.value=phase;local.skin.value=U.skin.value*.6;
   const pose={...s,phase,amplitude:s.amplitude*(.87+.08*j),turn:.36*Math.sin(.4*time+j)};
   for(let i=0;i<44;i++){let d=spine(pose,i/43);local.bones.value[i].set(d.y*7.8,d.z*7.8)}
   const a=.14*time+j*2.05;
   obj.position.set([5.65,12.8,-6.3][j]+Math.cos(a)*2.3,Math.min(s.depth-.84,[1.24,-.69,-1.48][j]+1.29*Math.cos(a+.43)),[-8.7,3.4,-11.9][j]+Math.sin(a)*1.55);
   obj.rotation.order='YZX';obj.rotation.set(.12*Math.sin(a*1.3),.17*Math.cos(.5*a)+.22*j,.17*Math.cos(a+1.1)+s.pitch*.35);
  }
  const scale=Math.max(1,1.29/camera.aspect),sway=.37*Math.sin(.193*time);
  ahead.set(1,0,0).applyQuaternion(animal.quaternion);
  camera.up.copy(neutral);
  if(view===1){
   offset.set(-9.0,2.01,1.04).multiplyScalar(Math.max(1,.70/camera.aspect)).applyAxisAngle(lateral,.70*s.pitch);
   eye.copy(offset).add(animal.position);focus.copy(ahead).multiplyScalar(2.25).add(animal.position);
   camera.up.applyAxisAngle(ahead,roll*.22);
  }else if(view===2){
   eye.copy(ahead).multiplyScalar(2.66).add(animal.position);
   focus.copy(eye).addScaledVector(ahead,10.);camera.up.applyQuaternion(animal.quaternion);
  }else if(view===3){
   const yaw=s.orbit?.[0]??.41,pitch=clamp(s.orbit?.[1]??.21,-1.35,1.35),distance=10.48*scale;
   eye.set(distance*Math.sin(yaw)*Math.cos(pitch),distance*Math.sin(pitch),distance*Math.cos(yaw));focus.set(-.31,.07,0);
  }else{
   eye.set((-3.54+sway-1.18*turn)*scale,(1.22+.165*Math.sin(time*.21)-.61*s.pitch)*scale,(9.87+.18*Math.sin(time*.3))*scale);
   focus.set(.17,.14+.61*s.pitch,0);
  }
  eye.y=Math.max(eye.y,-U.floorGap.value+1.7);
  if(view!==2)eye.y+=cross*.54;
  camera.position.copy(eye);camera.lookAt(focus);camera.updateMatrixWorld();
  U.basis.value.setFromMatrix4(camera.matrixWorld);
  water.set(0,.21+s.depth,0).project(camera);
  U.waterline.value=view===2?.46:clamp(.5+.5*water.y,.16,.83);
  forward.subVectors(focus,eye).normalize();U.viewAngle.value=s.heading+Math.atan2(forward.x,-forward.z);
  lens.draw(scene,camera);
 }
 return {render,fish:shoal.school,dispose(){scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});U.wakeField.value.dispose();lens.dispose();renderer.dispose()}};
}
