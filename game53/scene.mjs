import {trimFlukes,swimYaw} from './swim-pose.mjs';
import {coralShelf} from './coral-shelf.mjs';
import {fluidTunnel} from './current-tunnel.mjs';
import {createPlates} from './echo-plates.mjs';
import {director} from './director.mjs';
import {otherPods} from './visitors.mjs';
import {sectionLight} from './illumination.mjs';
import {riverbed} from './sediments.mjs';
import {arbors,oculus,shoalDream} from './memory-sea.mjs';
import {finDecision} from './fin-policy.mjs';
import {wakeAndEcho} from './efflux.mjs';
import {createBiome} from './biome.mjs';
import {createIce} from './ice-mesh.mjs';
import {profiles,captain} from './pod.mjs';
import {outlineWaves,livingLight} from './ocean-life.mjs';
// Antiterrastrae • pelagic scene. Geometry and surface patterns are generated locally.
import {echoWorld,overTrench} from './ossuary.mjs';
import * as T from '../design/megalodon/vendor/three.module.js';
import {grove} from './banks.mjs';
import {gait} from './swimming.mjs';
import {grade,eyesAt} from './echo-body.mjs';
import {createVentField,waterProfile} from './vent-field.mjs';
import {atmosphere,refraction} from './ocean-light.mjs';
import {createGarden,createShoal,ancestralShoal,traces} from './life.mjs';
import {fitSpine} from './motion.mjs';
import {elevation} from './map.mjs';
import {flow} from './flow.mjs';
import {pelagic,nerveRibbon} from './pelagic.mjs';

const tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const common=`
uniform float t,travel,depth,echo,drift,shade,sun,deep,ping,hit,viewAngle,crystals;
uniform float rift,gravity,shore,splash,crawl;
uniform vec4 strandFrame;
uniform float melt,emerge,airHeight;
uniform vec2 optic;
uniform vec4 oceanProfile,aperture,disk;
uniform vec3 currentLocal;
uniform vec4 windSea,waterDrift,stormBand;
uniform vec3 swellPhases;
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
// Instantaneous analytic environment map. Reflection coordinates are world
// directions. Sky and sea share the same horizon, with an underwater window.
vec3 environment(vec3 R,float mist){
 float rotation=viewAngle*.27;
 vec3 S=normalize(vec3(.67*cos(rotation),.35+.53*sun,-.68+.23*sin(rotation)));
 float glint=clamp(dot(S,R),0.,1.);
 float h=clamp(R.y,0.,1.);
 vec3 cloudbank=mix(vec3(.81,.52,.32),vec3(.055,.33,.57),smoothstep(.0,.56,h));
 float vapour=cloud(R.xz*vec2(4.,9.)/(.37+h)+vec2(t*.034,0.));
 cloudbank=mix(cloudbank,vec3(.90,.86,.73),.48*smoothstep(.47,.71,vapour));
 vec3 skylight=cloudbank*(.22+.78*sun)+vec3(1.,.72,.39)*(pow(glint,58.)+1.2*pow(glint,490.));
 vec3 wave=mix(vec3(.006,.056,.09),vec3(.095,.38,.42),.38+.62*vapour)*(.18+.82*sun);
 vec3 air=mix(wave,skylight,smoothstep(-.014,.019,R.y));
 vec3 transmitted=mix(vec3(.008,.028,.048),vec3(.14,.42,.51),h*h)+vec3(.32,.68,.75)*smoothstep(.55,.76,h)*mist;
 return mix(transmitted*(.33+.67*shade),air,emerge);
}
vec3 water(float y){
 return mix(vec3(.007,.054,.115),vec3(.085,.458,.505),smoothstep(-.55,.20,y))*shade;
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
 [.74,.399,.260,.022],[.819,.288,.154,.018],[.865,.218,.126,.011],[.902,.158,.124,.004],
 [.931,.111,.160,0],[.951,.085,.207,0],[.962,.054,.167,0],[.975,.001,.001,0],[1,.001,.001,0]
];
const dorsal=[[0,-.16,1.06,.18],[.09,-.173,.869,.137],[.17,-.207,.66,.115],[.28,-.291,.496,.098],[.48,-.406,.362,.080],[.72,-.542,.237,.054],[.9,-.658,.157,.035],[.975,-.717,.08,.021],[1,-.723,.003,.002]];
const paddle=[[0,1.62,-.32,.50,.091],[.16,1.461,-.467,.618,.119],[.43,1.09,-.796,.65,.129],[.67,.73,-1.039,.579,.097],[.85,.481,-1.161,.375,.061],[.97,.32,-1.181,.175,.036],[1,.245,-1.163,.002,.001]];
const fluke=[[0,-3.916,.276,.080,0],[.045,-4.028,.406,.093,-.001],[.13,-4.035,.471,.112,-.012],
 [.25,-4.041,.482,.110,-.022],[.48,-4.133,.408,.094,-.052],[.69,-4.31,.284,.064,-.061],
 [.84,-4.487,.176,.045,-.044],[.94,-4.636,.086,.024,.003],[.989,-4.71,.024,.009,.062],[1,-4.704,.001,.001,.076]];
const whaleVert=`
 // The cross-section basis follows the 44 arclength-constrained centres.
 uniform vec3 bones[44];uniform float t,phase,part,turn,skin,flipper,drive,gape;
 varying vec3 p,n,w;
 vec3 bend(float u){
  float x=clamp(u*43.,0.,42.9999);
  int j=int(floor(x));return mix(bones[j],bones[j+1],fract(x));
 }
 void main(){
  p=position;
  // A continuous peduncle transitions into a common chord pivot. The tips
  // lag under load while the two fluke roots stay attached in every pose.
  float rest=(3.35-p.x)/7.8;
  float span=clamp(abs(p.z)/1.62,0.,1.);
  float wing=step(1.5,part);
  // Keep the stock and both fluke roots in one rigid frame at their join.
  float hinge=mix(smoothstep(.842,.914,rest),1.,wing);
  float u=mix(rest,.942,hinge),x0=3.35-u*7.8;
  vec3 tangent=normalize(vec3(1.,0.,0.)-(bend(u+.012)-bend(u-.012))/.1872);
  vec3 up=normalize(cross(vec3(0.,0.,1.),tangent)),side=cross(tangent,up);
  float a=phase-5.94;
  float feather=hinge*drive*(.21*cos(a-.34)-.14*sin(a)-wing*.105*pow(max(0.,(span-.13)/.87),2.)*cos(a-.84));
  float cf=cos(feather),sf=sin(feather);
  mat3 frame=mat3(cf*tangent+sf*up,cf*up-sf*tangent,side);
  vec3 local=vec3(p.x-x0,p.yz),norm=normal;
  if(part<.5){
   float a=-.435*gape*smoothstep(2.08,2.43,p.x)*(1.-smoothstep(-.2,-.06,p.y));
   vec2 r=p.xy-vec2(2.14,.034);
   local.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*r-r;
  }
  float flank=smoothstep(.14,.44,rest)*(1.-smoothstep(.60,.96,rest));
  local.yz*=1.+(.005*sin(1.8*t+rest*5.)+.012*skin)*flank;
  if(part>.5&&part<1.5&&abs(p.z)<.30){
   local.z+=.053*smoothstep(.68,2.10,p.y)*(sin(phase-.56)-turn*1.8);
  }
  if(wing>.5){
   float flex=drive*(-.196*cos(a-.72)+.068*sin(a));
   local.y+=pow(max(0.,(span-.13)/.87),2.)*flex;
   norm.z-=2.*flex*p.z*norm.y/(1.62*1.62);
  }
  float tip=smoothstep(.71,1.97,abs(p.z))*step(-2.,p.x);
  local.y+=tip*(.12*sin(phase-.64+p.z*.23)+flipper*sign(p.z)*.28+turn*.17*p.z);
  local.x+=tip*(.088*cos(phase-.62)-.22*abs(turn));
  vec3 pos=vec3(x0,0.,0.)+bend(u)+frame*local;
  n=normalize(mat3(modelMatrix)*frame*norm);w=(modelMatrix*vec4(pos,1)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`;
const whaleFrag=common+sectionLight+`
 uniform float coatSeed,clearView,coatStyle,spirit;
 uniform float portrait,part,skin,crossing,podFade,ancient,echoReveal;
 vec2 gradAt(vec2 q){float a=hash(q)*6.2831853;return vec2(cos(a),sin(a));}
 float perlin(vec2 q){
  vec2 a=floor(q),b=fract(q),w=b*b*b*(b*(6.*b-15.)+10.);
  vec2 i=vec2(1.,0.),j=i.yx;
  return mix(mix(dot(gradAt(a),b),dot(gradAt(a+i),b-i),w.x),mix(dot(gradAt(a+j),b-j),dot(gradAt(a+1.),b-1.),w.x),w.y);
 }
varying vec3 p,n,w;
 float ovoid(vec2 q,vec2 radius,float angle){
  float c=cos(angle),s=sin(angle);
  vec2 a=mat2(c,-s,s,c)*q/radius;
  float r=dot(a,a),aa=clamp(fwidth(r)*.76+.075,.084,.32);return 1.-smoothstep(1.-aa,1.+aa,r);
 }
 void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-w),L=normalize(vec3(.51,.92,-.27));
  float x=p.x,y=p.y,z=abs(p.z);
  if(clearView>.01&&hash(floor(gl_FragCoord.xy))<clearView)discard;
  float litThrough=section(w);
  float perforation=max(litThrough,echoReveal*smoothstep(-1.4,1.76,x));
  if(perforation>.01&&hash(floor(gl_FragCoord.xy))<perforation*(part<.5?.996:.83))discard;
  float pale=0.,saddle=0.,iris=0.;
  // Low frequencies widen the pigment boundary. The derivative filter
  // removes sub-pixel detail on distant whales without shifting the pattern.
  vec2 stroke=vec2(x+.21*z,y+.34*z)+coatSeed*vec2(5.67,1.91);
  float fold=perlin(stroke*vec2(.93,1.68));
  stroke+=vec2(.32*fold,.15*perlin(stroke*1.74+.3));
  float close=1.-smoothstep(.006,.035,length(fwidth(stroke)));
  float nap=perlin(stroke*vec2(24.,64.))*close;
  float grain=.49*fold+.32*perlin(stroke*3.1)+.18*perlin(stroke*11.6)+.08*nap;
  float spread=.75+.38*sin(3.77*coatSeed);
  y+=grain*(.114+.087*ancient)*spread;
  if(part<.5){
   // Postocular marking, countershading, thoracic inset and upswept flank.
   float ey=ovoid(vec2(x-2.048,y-.209+.023*sin(6.*x)),vec2(.469,.168),-.31);
   float chin=-.161-.033*(3.35-x)-.41*smoothstep(.86,1.79,3.35-x);
   chin+=.19*smoothstep(1.61,2.32,3.35-x)+.28*smoothstep(1.,3.6,-x);
   float rump=ovoid(vec2(x+1.245,y+.30),vec2(.825,.172),-.39);
   pale=max(ey,max((1.-smoothstep(chin-.086,chin+.086,y))*smoothstep(-3.36,-2.89,x),rump));
   saddle=ovoid(vec2(x+1.105,y-.438),vec2(.654,.229),-.41)
          *(1.-ovoid(vec2(x+.724,y-.291),vec2(.562,.207),-.28));
   // Dark jawline wraps around the rostrum, tapering under the eye.
   float mouth=-.15-.09*(3.35-x)+.064*sin((3.35-x)*3.);
   iris=(1.-smoothstep(.005,.018,abs(y-mouth)))*smoothstep(2.53,2.95,x);
   pale*=1.-iris;
  }else if(part>1.5&&part<2.5){
   // Restrict the white fluke patch to the ventral surface.
   float base=-.052*smoothstep(.2,1.,z)+.13*smoothstep(1.37,1.6,z);
   pale=.80*smoothstep(.018,.068,base-p.y)*(1.-smoothstep(1.05,1.45,z));
  }
  float top=clamp(.5+.5*N.y,0.,1.);
  float lit=max(0.,dot(N,L));
  float rim=pow(1.-max(0.,dot(N,V)),3.);
  float highlight=pow(max(0.,dot(N,normalize(V+L))),46.);
  float shafts=cloud(vec2(w.x*.72+w.y*.25+t*.26,w.z*.83+t*.06));
  vec3 dark=mix(vec3(.009,.023,.045),vec3(.066,.129,.169),top*top);
  float striae=noise(vec2(x*6.8,(p.y+.34*z+.09*sin(x*2.))*88.));
  vec3 c=mix(dark,vec3(.345,.512,.546),saddle*(.62+.24*striae));
  c=mix(c,mix(vec3(.325,.574,.631),vec3(.965,.995,.963),.31*lit+.69*top),pale);
  if(coatStyle>.5&&coatStyle<2.5){
   vec3 base=coatStyle<1.5?vec3(.145,.294,.396):vec3(.20,.083,.039);
   vec3 marking=coatStyle<1.5?vec3(.83,.95,1.):vec3(1.,.78,.51);
   vec3 stain=mix(base,marking,clamp(pale+saddle*.67,0.,1.));
   c=mix(c,stain*(.42+.42*lit+.34*top+.25*grain+.11*striae),.85);
  }
  vec3 chilled=vec3(.51,.77,.98);
  float rear=smoothstep(.6,4.,-x);
  if(ancient>.0){
   float sideBand=smoothstep(-.12,.14,y+.21+.18*cos(1.94*x)-.35*grain);
   float cap=smoothstep(.29,.71,y+.14*grain);
   float ivory=max(pale,saddle*.95);
   if(part>.5&&y>.9)ivory=max(ivory,ovoid(vec2(x+.47,y-1.37),vec2(.17,.25),.52));
   vec3 old=mix(vec3(.52,.29,.15),vec3(.038,.032,.044),sideBand);
   old=mix(old,vec3(.51,.306,.169),cap*.83);
   old=mix(old,vec3(1.,.858,.592),ivory);
   c=mix(c,old*(.47+lit*.57+.43*grain+.18*striae)+.07*environment(reflect(-V,N),shafts),ancient);
  }
  c+=.157*grain*(.49+lit)+(.075*nap+.046*fold)*(.42+rim+highlight)+chilled*rear*(.18+.31*rim+.19*top);
  c+=vec3(.16,.30,.34)*pow(top,6.)*(.35+.57*shafts);
  c+=vec3(.54,.8,.86)*(.34*highlight+.20*rim+.12*caustic(w.xz*.49+w.y*.23)*top*top);
  // Wavelength-dependent caustics in body space and in water space.
  vec2 proj=vec2(w.x+.58*w.y,w.z-.31*w.y)+vec2(travel*.135,t*.062);
  float web=caustic(proj*.73)*(.47+.53*shafts);
  float daylight=clamp(exp(-.013*depth)*(.2+.8*sun),0.,1.);
  float exposed=clamp(.19+.8*top+.24*rim,.04,1.);
  c+=vec3(.48,.83,.82)*web*exposed*exposed*daylight*.62;
  c+=vec3(.24,.57,.63)*pow(rim,2.)*(.5+.68*shafts);
  float wet=1.-smoothstep(.028,.45,abs(w.y-.24-depth));
  vec3 R=reflect(-V,N);
  float rolloff=pow(clamp(1.-abs(dot(V,N)),0.,1.),4.);
  vec3 reflected=environment(R,shafts);
  float airskin=emerge*smoothstep(-.12,.11,w.y-depth);
  c=mix(c,c*vec3(1.04,.93,.85)+.061*reflected,airskin);
  c+=reflected*(.055+.31*rolloff+.092*airskin)*(1.-.54*pale);
  // A codirectional microfacet highlight follows the line of the skin.
  vec3 ridge=normalize(vec3(1.,.11*cos(x*2.5),-.05*sin(x*7.)));
  float bend=length(fwidth(N))/max(.001,length(fwidth(w)));
  float sheen=pow(max(.0,1.-pow(abs(dot(ridge,normalize(V+L))),2.)),5.)*smoothstep(.58,5.3,bend);
  c+=vec3(.16,.43,.49)*sheen*(.09+.23*rim+.26*skin);
  if(melt>.001){
   float layer=sin(7.4*x+3.2*p.z+3.7*noise(vec2(x,p.y*3.+.38*t))-.77*t);
   float glow=pow(max(.0,1.-abs(layer-.34)*5.4),2.);
   c=mix(c,vec3(.014,.095,.18)+vec3(.216,.89,.97)*(.21*lit+rim*.6+glow*.46),melt*(.49+.43*rim));
  }
  float window=smoothstep(.34,.89,R.y+.20*(shafts-.5));
  float flash=pow(max(0.,dot(R,normalize(vec3(.39,.78,-.42)))),24.);
  c+=daylight*vec3(.35,.74,.81)*(.17+.69*rolloff)*window;
  c+=vec3(1.,.92,.69)*(.16+.55*crossing)*flash*daylight;
  c+=vec3(.75,.94,.98)*wet*crossing*(.16+.36*web);
  if(crossing>.001){
   float backlit=pow(max(0.,dot(R,normalize(vec3(.33,.31,-.87)))),11.);
   c+=vec3(1.,.66,.33)*crossing*sun*(.50*backlit+.52*rolloff*top);
  }
  float speck=noise(vec2(x*68.,(p.y+z*.8)*121.));
  c*=.945+.046*speck+.058*striae;
  c*=.49+.51*shade;
  c+=vec3(.19,.51,.64)*deep*(rim*.58+.16*lit);
  vec2 neural=vec2(x*3.4,(p.y+z*.36)*6.3);
  float axon=1.-smoothstep(.01,.055,abs(sin(neural.y+.52*sin(x*2.8+t*.57)))*.83);
  float node=pow(abs(cos(neural.x*2.)),21.)*axon;
  c+=vec3(.23,.82,.83)*(.38*skin+.28*echo+.09*crystals)*(axon*.83+node*1.6);
  c+=vec3(.39,.86,.93)*exp(-abs(length(w)-ping*14.)*2.)*.62;
  c=mix(c,water(w.y*.16),podFade);

  c+=echo*vec3(.67,.39,.16)*(.12+rim);
  if(spirit>.001){
   // Pigment coordinates follow the articulated mesh. Nearby stars form a
   // broken triangular net, with smaller cool points across the flippers.
   vec2 sky=vec2(p.x+.26*p.z,p.y+.46*abs(p.z))*4.8;
   sky.x+=sky.y*.5;
   float line=min(min(abs(fract(sky.x+.5)-.5),abs(fract(sky.y+.5)-.5)),abs(fract(sky.x-sky.y+.5)-.5));
   vec2 site=floor(sky+.5);float seed=hash(site+coatSeed);
   vec2 d=sky-site;d.x-=.5*d.y;
   float edge=1.-smoothstep(.004,.017+fwidth(line),line);
   float star=smoothstep(.64,.97,seed)*(.72+.28*cos(2.*t+46.*seed));
   float radius=length(d),aa=max(.018,length(fwidth(sky))*.42);
   float spark=(1.-smoothstep(.021,.046+aa,radius))*.058/(.04+aa)+.39*exp(-radius*9.);
   float dust=hash(floor(sky*5.));
   vec3 aurora=mix(vec3(.48,.26,1.),vec3(.12,1.,.89),.5+.5*sin(1.6*p.x+grain+.49*t));
   vec3 night=vec3(.01,.017,.09)+vec3(.09,.12,.43)*(.45+grain)+c*(.37+.23*pale);
   night+=aurora*(.072*edge+.26*rim+1.3*pow(1.-clamp(abs(dot(N,V)),0.,1.),3.1));
   night+=vec3(.74,.93,1.)*(spark*star*2.3+.38*smoothstep(.983,1.,dust)*close);
   c=mix(c,night,spirit);
  }
  if(portrait>.0){
   float contour=pow(1.-abs(dot(N,V)),2.);
   float thread=.32*sin(1.6*x+t*.82)+.16*cos(z*3.2-t*1.31)+y*3.6;
   float path=abs(sin(thread+.01*sin(x*13.)+.14*sin(t+x*3.)));
   float streak=1.-smoothstep(.006,.029+fwidth(path),path);
   vec3 silver=vec3(.011,.019,.026)+vec3(.29,.43,.48)*(pale*.91+saddle*.41+.34*top*top);
   silver+=vec3(.29,.48,.55)*max(0.,N.y)*.24+vec3(.16,.44,.46)*contour;
   if(part>.5)silver+=vec3(.09,.18,.19)*lit;
   silver+=vec3(.5,1.,1.)*(smoothstep(.51,.85,contour)*1.6+streak*(.61+.14*sin(t+x))+.82*pow(contour,.9));
   c=mix(c,silver,portrait);
  }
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
  surface(loft(46,28,(u,a)=>{const [x,r,b,y]=curve(fluke,u);return [x+r*Math.cos(a),y+b*Math.sin(a),side*(1.62*u)]}),2,side<0);
  // Set the eyeball into the head surface.
  const ex=2.592,ey=.014,[hh,ww,off]=curve(whaleShape,(3.35-ex)/7.8);
  const ez=side*ww*Math.sqrt(1-Math.pow((ey-off)/hh,2));
  const eye=new T.Mesh(new T.SphereGeometry(.046,16,10),new T.MeshBasicMaterial({color:0x010b11}));
  eye.name='iris';eye.position.set(ex,ey,ez);eye.scale.set(1,.8,.51);animal.add(eye);
  const glint=new T.Mesh(new T.SphereGeometry(.014,12,9),new T.MeshBasicMaterial({color:0xd8f7ff}));
  glint.name='glint';glint.userData.rim=Math.abs(ez)+.036;glint.position.set(ex+.011,ey+.012,ez+.036*side);animal.add(glint);
 }
 return animal;
}
function makeReef(U){
 const g=new T.PlaneGeometry(172,176,164,152);g.rotateX(-Math.PI/2);
 // Concentrate the fixed vertex budget near the player and chimney foot.
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i);
  pos.setX(i,x*(.33+.67*x*x/7396));pos.setZ(i,z*(.33+.67*z*z/7744));
 }
 const bathy=new T.BufferAttribute(new Float32Array(g.attributes.position.count),1);g.setAttribute('bathy',bathy);
 const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 attribute float bathy;uniform float floorGap;uniform vec3 lattice;varying vec3 w;varying float pores;
 void main(){
  w=position;vec2 q=vec2(w.x+travel,w.z);
  float ridges=cloud(q*.072+31.);float rocks=cloud(q*.41);
  float far=smoothstep(4.,32.,length(w.xz));
  w.y=-floorGap+(ridges-.53)*(5.6+far*10.)+far*2.+(rocks-.5)*1.45+far*clamp(bathy,-4.,5.);
  vec2 bed=q*.235+currentLocal.xy;
  float fault=1.-abs(2.*cloud(bed*.94+3.95*ridges)-1.);
  float porosity=clamp(.44+.41*oceanProfile.w+.28*sin(.69*bed.x+.36*bed.y)-.27*rocks,.14,.88);
  float throat=smoothstep(porosity-.12,porosity+.22,noise(bed*3.56+1.91*rocks));
  pores=clamp(throat*(.43+.57*fault),0.,1.);
  float speedBend=clamp((oceanProfile.x-1450.)*.011+.8*abs(oceanProfile.y),.28,1.12);
  w.y+=(1.-smoothstep(21.,59.,length(w.xz)))*((.37-pores)*(.87+1.15*rift)+pow(fault,5.)*(.63+1.31*rift)*speedBend);
  float platform=min(length(w.xz-vec2(-5.8,-4.5)),min(length(w.xz-vec2(4.7,-5.1)),length(w.xz-vec2(10.2,-12.4))));
  w.y=mix(w.y,-floorGap+.075*(rocks-.5),rift*(1.-smoothstep(3.2,5.2,platform)));
  // A continuous wet corridor for the local shoal, including the outermost fins.
  w.y=min(w.y,-2.1+far*6.*smoothstep(18.,29.,length(w.xz)));
  float scarp=smoothstep(26.,54.,abs(w.z))*.38;
  float crags=1.-abs(2.*cloud(q*.087+1.39*rocks)-1.);
  float ridge=pow(crags,2.)*(6.+15.*ridges)+3.2*rocks;
  w.y=min(w.y,depth-.24);
  // Carve a basin around the active board. The shader and plates share
  // the current terrain datum even as the player ascends or descends.
  float bowl=smoothstep(.12,.68,lattice.x)*(1.-smoothstep(19.,33.,length(w.xz)));
  w.y=mix(w.y,-floorGap-.5-.38*rocks,bowl);
  w.y=mix(w.y,max(w.y,depth+.21+2.21*rocks+scarp*ridge),shore*smoothstep(11.,24.,-w.z));
  // The strand is fixed in the local chart frame as the swimmer turns.
  float bank=dot(w.xz,strandFrame.xy)+strandFrame.z;
  float slope=.066*(bank-max(0.,strandFrame.z))+.17*(rocks-.5);
  float ramp=-.84+slope+smoothstep(3.,24.,bank)*1.23*rocks+ridge*scarp*smoothstep(18.,31.,bank);
  w.y=mix(w.y,ramp-.26*max(0.,-bank),crawl);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,fragmentShader:common+`
 varying vec3 w;varying float pores;
 void main(){
  vec3 N=normalize(cross(dFdx(w),dFdy(w)));N*=sign(N.y);
  vec3 view=w-cameraPosition;float d=length(view);vec2 q=vec2(w.x+travel,w.z);
  float fleck=cloud(q*1.4),pock=noise(q*16.);
  float lit=max(.04,dot(N,normalize(vec3(.52,1.,-.18))));
  float sand=smoothstep(.46,.81,N.y*.54+.51*fleck);
  vec3 stone=mix(vec3(.013,.054,.082),vec3(.074,.169,.176),fleck);
  vec3 c=mix(stone,vec3(.17,.302,.291),.69*sand)*(.44+.56*lit)*(.64+pock*.39);
  float poresEdge=exp(-abs(pores-.54)*15.);
  float vein=pow(max(0.,1.-abs(.52-cloud(q*.46+pores*.64))*9.),3.);
  c*=1.-.40*pores;
  c+=vec3(.06,.13,.15)*(poresEdge*.77+vein*.63);
  float path=caustic(q*.28);
  c+=vec3(.13,.264,.228)*path*lit*.78;
  c*=shade;
  float marks=1.-smoothstep(.0,.11,abs(fract(w.y*.82)-.5));
  float scan=exp(-abs(length(w)-ping*14.)*.52);
  c+=vec3(.09,.72,.78)*(.38*marks*deep+scan*.8+marks*scan);
  c=veil(c,d,view.y/d);c*=1.-.44*max(0.,-view.y/d-.1);
  float farFog=smoothstep(11.,55.,d);
  float slit=pow(noise(vec2((q.x-q.y*.23)*.26,t*.095)),3.);
  c+=vec3(.022,.166,.181)*shade*farFog*(.52+slit);
  c=mix(c,vec3(.075,.133,.086)+fleck*vec3(.21,.19,.087),shore*smoothstep(depth-.34,depth+.13,w.y)*(.55+.45*sun));
  c+=vec3(.47,.102,.025)*rift*pow(fleck,4.)*smoothstep(.36,.61,pock);
  float porousGlow=poresEdge*(.48+.52*vein)*exp(-.033*d);
  c+=rift*vec3(.52,.115,.022)*porousGlow*(.72+.28*sin(t*.8+q.x*.42));
  c+=vec3(.041,.22,.27)*deep*vein*exp(-.038*d)*(.19+.81*poresEdge);
  if(crawl>0.){
   float bank=dot(w.xz,strandFrame.xy)+strandFrame.z;
   float along=dot(w.xz,vec2(-strandFrame.y,strandFrame.x))+strandFrame.w;
   float wash=bank+.25*sin(1.25*along+t)+.085*sin(3.4*along-t*1.6);
   vec2 sandUV=vec2(along,bank);
   float grain=noise(sandUV*31.);
   float wet=1.-smoothstep(-.35,1.65,wash);
   vec3 sandbed=mix(vec3(.059,.238,.287),vec3(.76,.59,.37),smoothstep(-.56,.17,wash));
   sandbed*=.79+.15*noise(sandUV*1.5)+.19*grain-.24*wet;
   float foam=exp(-abs(wash)*8.)+.29*exp(-abs(wash+.46)*14.);
   c=mix(c,sandbed*(.56+.44*sun)+vec3(.52,.68,.64)*foam*(.4+.68*grain),crawl*(1.-smoothstep(23.,33.,bank)));
  }
  c=mix(c,c.bgr,echo*.37);
  gl_FragColor=vec4(c,1.);
 }`});
 const mesh=new T.Group(),ocean=new T.Mesh(g,material);
 ocean.frustumCulled=false;mesh.add(ocean);
 const shelf=coralShelf(U,common);mesh.add(shelf.mesh);
 let loc=[1e4,1e4],yaw=-1,channel;
 return {mesh,update(s){
  // Share the ground grid. Allocate the sediment tile only on the first dive.
  if(s.river&&!channel){channel=riverbed(U,common,g);mesh.add(channel)}
  shelf.update(s);ocean.visible=!s.river&&!shelf.mesh.visible;
  if(channel)channel.visible=!!s.river;
  if(s.river||shelf.mesh.visible)return;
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
 const count=matchMedia('(pointer:coarse)').matches?5200:10240,geo=new T.BufferGeometry(),a=[];
 for(let i=0;i<count;i++)a.push(random(),random(),random());
 geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
 // Hardware bilinear filtering is linear in the two bytes of each component.
 // Clamp sampling to texel centres so adjacent time slices never bleed together.
 const atlas=new T.DataTexture(Uint8Array.from(atob(flow.data),c=>c.charCodeAt(0)),flow.width,flow.height*flow.frames);
 atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;
 U.wakeField={value:atlas};U.wakeSize={value:v3(flow.width,flow.height,flow.frames)};
 U.wakeScale={value:flow.scale};U.flukeBasis={value:new T.Matrix3()};U.wakePower={value:0};
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:common+`
 uniform vec4 spray;uniform float pixel,breath,crossing,floorGap,cloak;uniform vec3 bones[44];varying float alpha,glow,kind,twist;varying vec3 mist;
 uniform vec3 tail,wakeSize,vent;uniform mat3 flukeBasis;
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
  mist=vec3(0.);vec3 seed=position;float r=hash(seed.xy);
  // Marine snow settles slowly. Bubbles rise and sediment entrained near
  // the floor is most visible on a shelf. Drift is integrated, never v(t)*t.
  kind=r>.78?1.:r<.22?2.:0.;
  twist=31.4*seed.x+.52*t+.7*sin(t*.48+seed.y*73.);
  float settling=kind==1.?(.16+.24*r):-(.008+.035*seed.z);
  vec3 p=vec3(mod(seed.x*38.-travel*.89+waterDrift.x,38.)-19.,
   mod(seed.y*19.+settling*t+depth*.87,19.)-9.5,
   mod(seed.z*31.+waterDrift.y,31.)-20.);
  if(kind==2.)p.y=mix(p.y,-floorGap+.55+2.2*seed.y+.61*windSea.z,waterDrift.z);
  vec2 eddy=vec2(.39*p.z+.072*t,.39*p.x-.107*t);
  float topLayer=exp(-.25*max(0.,depth-p.y));
  p.xz+=vec2(-sin(eddy.x)*cos(eddy.y),cos(eddy.x)*sin(eddy.y))*(.51+.68*waterDrift.w);
  float orbital=.27318*dot(p.xz,windSea.xy)-swellPhases.x;
  p.xz+=windSea.xy*topLayer*windSea.w*cos(orbital);
  p.y+=topLayer*windSea.w*sin(orbital);
  float layer=seed.z*6.283+seed.x*21.;
  float drag=clamp(.73+.45*oceanProfile.w+.002*(oceanProfile.z-1025.),.6,1.23);
  p.y+=.32*sin(t*.48+seed.z*34.)+.36*drag*cos(.22*t+layer);
  p.z+=.45*cos(t*.39+seed.x*32.)+.48*drag*sin(.55*p.x+layer+t*.33);
  p.x+=sin(.26*t+p.z*.49)*(.44+drift*.18);
  if(seed.x<.52){
   p.y+=.82*sin(.29*p.x+layer*.25+t*.15);
   p.z+=3.25*cos(.14*p.x+2.*t*.097);
  }
  glow=step(.88,r);
  if(seed.y>.92){
   kind=4.;
   float drop=smoothstep(.59,.91,r);
   float u=fract(seed.x+t*(.55+.22*r+.16*drop));
   float theta=6.283185*seed.z+2.*u+.74*sin(6.*u+t);
   float spread=pow(u,.81)*(.34+1.14*r+.41*spray.z);
   p=vent+vec3(cos(theta)*spread-.45*u*u,u*(5.13-3.22*u-2.09*u*drop),sin(theta)*spread);
   p.xz+=windSea.xy*u*u*(.6+3.5*spray.z);
   p.y+=u*.24*sin(theta*4.+t*3.);
   float a=dot(normalize(p-cameraPosition),normalize(vec3(-.52,-.18-.83*sun,.47)));
   float arc=exp(-pow(abs(a-.744)*20.,2.))*sun*(1.-.88*spray.y);
   vec3 spec=.54+.46*cos(6.283*(vec3(.0,.67,.34)+clamp((a-.693)*9.,0.,1.)));
   mist=mix(vec3(.68,.83,.93),1.8*spec,arc);
   alpha=breath*(1.-u)*(.39+.14*spray.x+.14*(1.-spray.w)+.31*drop)*smoothstep(depth-.05,depth+.12,p.y);
   glow=.84;
  }else if(seed.y>.865&&crossing>.01){
   kind=1.;float age=fract(seed.x+t*(.49+r*.17));
   float side=seed.z<.5?-1.:1.;
   p=flukeBasis*vec3(2.87-5.42*age,0.,side*(.43+1.31*age+.19*r));
   p.y=depth+.13+(.18+.22*r)*sin(age*3.14)+.065*cos(t*3.+seed.x*45.);
   p.y+=splash*(.61+r*1.82)*sin(3.14159*age);
   alpha=crossing*(wakePower*.52+splash*.95)*sin(age*3.14);glow=.8;
  }else if(seed.y>.76){
   kind=1.;float age=fract(seed.x+travel*.077+t*.017);
   float h=(seed.z-.5)*(1.15+1.05*age);
   vec2 d=advect(age,h);
   vec3 local=vec3(-13.*age-d.x,h+d.y,(r-.5)*(2.1+1.05*age));
   p=tail+flukeBasis*local;
   glow=.38+min(.57,length(d));
   alpha=(.15+.13*r+.27*hit+.19*echo)*wakePower*(1.-age)*smoothstep(0.,.065,age);
   alpha*=1.-smoothstep(depth-.36,depth+.4,p.y);
  }else{
    alpha=(.075+.36*r*r)*(.66+.34*sin(t*.91+r*20.))*(1.-.62*crossing);
    alpha*=.53+.45*oceanProfile.w;
    alpha+=glow*(.17+.21*deep+.34*melt+.58*crystals)*pow(.5+.5*sin(t*.88+seed.y*64.),6.);
    alpha+=.11*deep*exp(-abs(p.y-.94*sin(p.x*.53)-.34*sin(p.z*.86+t*.41))*1.5);
    alpha*=1.-.92*emerge;
    alpha*=.72+.36*topLayer*windSea.z+.32*waterDrift.z;
    if(kind==2.)alpha*=.25+.95*waterDrift.z;
    alpha*=smoothstep(-floorGap-.31,-floorGap+.56,p.y);
    alpha*=1.-smoothstep(8.,9.5,abs(p.y));
    alpha*=1.-smoothstep(14.,19.,abs(p.x));
    alpha*=1.-smoothstep(12.,15.5,abs(p.z+4.5));
    alpha*=1.-smoothstep(depth-.36,depth+.4,p.y);
  }
  // Two counter-wound, articulated streams wrap the swimmer. Particles
  // fade below the surface and follow the same spine as the skinned body.
  if(cloak>.002&&seed.y<.16){
   float side=seed.z<.5?-1.:1.;
   float age=fract(seed.x+t*(.46+.013*seed.y));
   float tex=clamp((.039+.902*age)*43.,0.,42.999);
   int m=int(tex);vec3 spine=mix(bones[m],bones[m+1],fract(tex));
   float a=side*(10.6*age+.91*t)+.18*sin(19.*age+2.*t)+seed.y*2.3;
   float radius=.53+1.04*pow(max(0.,sin(3.14159*age)),.67)+.36*seed.z;
   vec3 local=vec3(3.35-7.8*tex/43.,radius*cos(a),radius*sin(a))+spine;
   vec3 anchor=tail-flukeBasis*(vec3(-4.,0.,0.)+mix(bones[40],bones[41],.506));
   p=anchor+flukeBasis*local;kind=3.;glow=.88;
   alpha=cloak*sin(age*3.14159)*(.25+.55*r)*(1.-smoothstep(depth-.41,depth-.04,p.y));
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  alpha*=smoothstep(.33,1.80,-view.z)*exp(.023*view.z);
  gl_Position=projectionMatrix*view;
  gl_PointSize=(kind==4.?mix(4.6,.85,smoothstep(.55,.88,r)):1.)*pixel*clamp((1.+r*2.7+glow*2.8)*11./max(.3,-view.z),.85,10.5);
 }`,fragmentShader:`
 varying float alpha,glow,kind,twist;varying vec3 mist;
 void main(){vec2 v=gl_PointCoord-.5;float f=length(v);float kernel=(1.-smoothstep(.015,.29,f))+.22*(1.-smoothstep(.1,.5,f));
  vec3 tint=mix(vec3(.43,.76,.81),vec3(.75,.93,.92),glow);
  if(kind==4.){tint=mist;kernel=.4*exp(-17.*f*f);}
  else if(kind==1.){
   float rim=exp(-72.*abs(f-.294));
   kernel=.18*kernel+rim*.66+exp(-178.*dot(v+vec2(.091,.13),v+vec2(.091,.13)));
  }else if(kind==3.){
   tint=mix(vec3(.20,.99,.83),vec3(.45,.74,1.),.5+.5*cos(twist));
   kernel=.78*kernel+.25*exp(-12.*f*f);
  }else{
   vec2 axis=vec2(cos(twist),sin(twist));
   float fibre=length(vec2(dot(axis,v),dot(vec2(-axis.y,axis.x),v)*1.97));
   kernel=.40*kernel+.72*(1.-smoothstep(.04,.39,fibre));
   if(kind==2.)tint=vec3(.87,.78,.52);
  }
  gl_FragColor=vec4(tint,alpha*kernel);}
 `});
 const obj=new T.Points(geo,m);obj.frustumCulled=false;return obj;
}
function poseUniforms(base,fade=0){
 return {...base,spirit:{value:0},coatStyle:{value:0},coatSeed:{value:0},clearView:{value:0},gape:{value:0},echoReveal:{value:0},bones:{value:Array.from({length:44},()=>v3())},drive:{value:1},turn:{value:0},flipper:{value:0},phase:{value:0},skin:{value:0},podFade:{value:fade}};
}
const neutral=v3(0,1,0);
export function createScene(canvas,{master=false}={}){
 const options={antialias:false,alpha:false,powerPreference:'high-performance'};
 const context=canvas.getContext('webgl2',options);
 if(!context||context.isContextLost())throw new Error('WebGL2 unavailable');
 const renderer=new T.WebGLRenderer({canvas,context,...options});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.05,180);
 const U={recall:{value:-1},riverOffset:{value:0},halfChannel:{value:24},bankZone:{value:new T.Vector4()},ancient:{value:0},spray:{value:new T.Vector4()},portrait:{value:0},focusDistance:{value:0},edgeBloom:{value:0},airHeight:{value:0},optic:{value:new T.Vector2()},oceanProfile:{value:new T.Vector4()},aperture:{value:new T.Vector4(-3,-3,.05,0)},disk:{value:new T.Vector4()},currentLocal:{value:v3()},melt:{value:0},emerge:{value:0},basis:{value:new T.Matrix3()},tail:{value:v3()},vent:{value:v3()},hull:{value:new T.Vector2()},spout:{value:new T.Vector2()}};
 for(const k of ['t','travel','depth','echo','drift','shade','aspect','angle','pixel','breath','floorGap','sun','ping','hit','deep','kelp','turn','flipper','river','crystals','crossing','viewAngle','waterline','rift','gravity','shore','splash'])U[k]={value:0};
 U.windSea={value:new T.Vector4(1,0,.12,.24)};
 U.stormBand={value:new T.Vector4()};U.waterDrift={value:new T.Vector4()};
 U.swellPhases={value:new T.Vector3()};U.cloak={value:0};
 U.strandFrame={value:new T.Vector4()};
 U.lattice={value:v3()};U.sourceBuoy={value:v3()};U.scanRadius={value:-8};U.crawl={value:0};Object.assign(U,poseUniforms(U));
 let seed=3441;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const animal=makeOrca(U),reef=makeReef(U),shoal=createShoal(U,random,common),forest=createGarden(U,random,common),past=ancestralShoal(U,common),wake=traces(U,common);
 const lens=refraction(U,renderer,common),updateLens=createVentField(U);
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const snow=particles(U,random);let density=1;
 scene.add(atmosphere(U,common),reef.mesh,shoal.mesh,animal,snow,forest,past.group,wake);
 // Geometry is shared across the pod, with independent skinning transforms for each whale.
 const ice=createIce(scene),originalFin=animal.children[1].geometry;
 const fins=profiles.map(profile=>{
  const g=originalFin.clone(),v=g.attributes.position,scale=profile.length/7.8;
  for(let i=0;i<v.count;i++){
   const u=(v.getY(i)-.595)/1.47;
   v.setY(i,.595+u*profile.fin/scale);
   v.setX(i,v.getX(i)+(profile.sex==='雄'&&profile.age>=16?.37:-.14)*u*u);
  }
  g.computeVertexNormals();g.computeBoundingSphere();return g;
 });
 function identity(obj,i){
  const a=profiles[i]||captain;
  obj.children[0].material.uniforms.coatSeed.value=(i??-1)+2;
  obj.scale.setScalar(a.length/7.8);obj.children[1].geometry=fins[i]||originalFin;
 }
 // Late arrivals share only the original skin, fin and eye meshes.
 // Never inherit live anatomy, particles or the player’s viewing angle.
 const bodyTemplate=animal.children.slice();
 function companion(j){
  const local=poseUniforms(U,.27+.042*j),obj=new T.Group();local.scanRadius={value:-8};
  for(const child of bodyTemplate)obj.add(child.clone());
  obj.traverse(o=>{if(o.material?.isShaderMaterial){const src=o.material;o.material=new T.ShaderMaterial({
   uniforms:{...local,part:src.uniforms.part},side:T.DoubleSide,vertexShader:src.vertexShader,fragmentShader:src.fragmentShader})}});
  const pupils=obj.children.filter(m=>m.name==='iris');
  pupils.forEach(m=>{m.material=m.material.clone();m.userData.rim=m.position.z});
  const pulse=oculus(obj,pupils,local);
  identity(obj,j);scene.add(obj);return {obj,local,pupils,pulse,shines:obj.children.filter(o=>o.name==='glint')};
 }
 const school=profiles.map((p,j)=>companion(j)),guests=[];
 function lightEyes(m,r,s,h){
  const blink=reduced.matches?1:r.blink,k=m.local.bones.value[4];
  for(const iris of m.pupils){
   iris.material.color.fromArray(s.emotion==='off'?[.002,.01,.024]:s.emotion==='rose'?[1,.18,.5]:r.rgb);
   iris.position.set(2.592+k.x,.014+k.y,iris.userData.rim+k.z);
   iris.scale.set(1.48,blink*(.56+.68*r.aperture),.77+r.aperture*.2)
  }
  for(const g of m.shines){
   g.position.set(2.603+k.x,.026+k.y,Math.sign(g.position.z)*g.userData.rim+k.z);g.scale.setScalar(blink)
  }
  m.pulse({emotion:s.emotion},blink,h*.68,r.rgb)
 }
 function visiting(s,dt,group){
  for(let j=0;j<guests.length;j++)guests[j].obj.visible=false;
  if(!group)return;
  group.list.forEach((p,i)=>{
   const m=guests[i]??=companion(i),{obj,local}=m,id=31+group.typeId*13+i;
   obj.visible=true;obj.position.set(p.x,p.y,p.z);
   obj.rotation.set(-p.turn*.26,-p.yaw,p.vy*.19,'YZX');
   const k=p.length/7.8;
   obj.scale.set(k,k*group.bulk,k*(group.bulk+(p.male?.04:-.04)));
   if(m.id!==id){
    if(m.id!=null)obj.children[1].geometry.dispose();
    const g=originalFin.clone(),v=g.attributes.position;
    for(let h=0;h<v.count;h++){
     const u=(v.getY(h)-.595)/1.47;
     v.setY(h,.595+u*p.fin/(k*group.bulk));v.setX(h,v.getX(h)+(p.male?.35:p.calf?-.36:-.2)*u*u)
    }
    g.computeVertexNormals();obj.children[1].geometry=g;m.id=id;m.eye=null;
   }
   local.spirit.value=p.spirit||0;local.coatSeed.value=id;local.podFade.value=clamp((Math.hypot(p.x,p.z)-4)/48,.12,.74);
   local.phase.value=p.phase;local.turn.value=p.turn;local.flipper.value=p.turn*.42;
   local.skin.value=.16+.61*p.alarm;local.drive.value=.79+.34*p.alarm;
   fitSpine({...p,amplitude:.038+.006*p.speed,rollRate:0},local.bones.value);
   m.eye=eyesAt(s,p,m.eye,dt,id);lightEyes(m,m.eye,s,canvas.height)
  })
 }
 const shell=[...animal.children],ribbon=nerveRibbon(U,common),world=pelagic(U,common),head=v3();
 animal.add(ribbon);scene.add(world.group);
 const echoes=echoWorld(scene,animal);
 const waves=outlineWaves(renderer,scene,camera,canvas,shell);
 U.stir={value:0};

 const banks=grove(U);scene.add(banks.group);
 const tunnel=fluidTunnel(U);scene.add(tunnel.group);
 const plates=createPlates(U);scene.add(plates.group);
 const biome=createBiome(U,common);scene.add(biome.group);
 const plankton=livingLight(U,random);scene.add(plankton);
 const efflux=wakeAndEcho(U,animal,paddle,curve,dorsal);scene.add(efflux.group);

 const eyes=shell.filter(obj=>obj.name==='iris'),glints=shell.filter(obj=>obj.name==='glint');
 const glimmer=oculus(animal,eyes,U);

 const web=arbors();scene.add(web.root);
 let memory,recallAge=0;
 function dream(){
  const set=new T.Scene(),herd=[],swarm=shoalDream();
  set.add(swarm.g);
  for(let i=0;i<2;i++){
   const local=poseUniforms(U);local.scanRadius={value:-8};const obj=makeOrca(local);
   herd.push({obj,local});set.add(obj);
   if(!i)oculus(obj,obj.children.filter(m=>m.name==='iris'),local)({sonar:0},1,canvas.height);
  }
  return {set,swarm,herd};
 }
 const nightEye=new T.Color(0x197ca4),darkEye=new T.Color(0x010b11),redEye=new T.Color(0xff1239),roseEye=new T.Color(0xff69be);
 for(const iris of eyes){iris.material=iris.material.clone();iris.userData.rim=Math.abs(iris.position.z)}
 let eyeHeat=0;
 let width=0,height=0,mode=0,anatomy,loading=false,closed=false;
 let memberReturn;
 function needAnatomy(){
  if(anatomy||loading||closed)return;
  loading=true;
  import('./anatomy.mjs').then(({createAnatomy,returnAnatomy})=>{
   memberReturn=returnAnatomy();
   if(!closed){anatomy=createAnatomy(U,common);animal.add(anatomy.group)}
  }).catch(error=>{loading=false;console.warn('Anatomy layer unavailable',error)});
 }
 let previousHeading;
 const frame=director();
 const focus=v3(),forward=v3(),offset=v3(),ahead=v3(),eye=v3(),water=v3(),lateral=v3(0,0,1);
 function render(s,dt=0){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  if(w!==width||h!==height){
   width=w;height=h;
   const budget=w<630?1810000:4900000;
   const pixel=master?1:Math.min(window.devicePixelRatio||1,2.35,Math.sqrt(budget/(w*h)));
   renderer.setPixelRatio(pixel);renderer.setSize(w,h,false);lens.resize(canvas.width,canvas.height);
   camera.aspect=w/h;camera.updateProjectionMatrix();U.aspect.value=camera.aspect;U.pixel.value=pixel;
  }
  const time=s.time??s.seconds,turn=s.turn||0,roll=Number.isFinite(s.roll)?s.roll:0;
  const sun=clamp(s.sun??.98,0,1),cross=1-clamp((s.depth-.055)/1.71,0,1);
  canvas.dataset.rollAngle=roll.toFixed(3);
  U.portrait.value=0;
  if(s.memoryShot!=null){
   if(!memory)memory=dream();
   const {set,swarm,herd}=memory,t=s.memoryShot;
   U.t.value=t;U.portrait.value=1;U.shade.value=.36;U.ping.value=99;
   swarm.U.clock.value=t;swarm.U.ratio.value=w/h;swarm.U.px.value=h/780;
   const yaw=-.58+.065*t;
   camera.position.set(.16+8.87*Math.sin(yaw),.59+.28*Math.sin(t),8.87*Math.cos(yaw));
   camera.lookAt(.18+.094*t,.14+.05*Math.sin(t),0);
   for(let i=0;i<2;i++){
    const {local,obj}=herd[i],phase=2.07*t+1.01+i*2.;
    local.phase.value=phase;local.drive.value=.88;
    fitSpine({...s,phase,turn:.18*Math.sin(t*.8+i),amplitude:.049},local.bones.value);
    obj.rotation.set(.03+.094*Math.sin(.74*t+i),-.13*i,.042*Math.cos(t+i));
    obj.position.set(i?4.36+.4*t:0,i?1.88+.24*Math.sin(t):-.07+.072*Math.sin(t*1.2),i?-1.2:0);
    obj.scale.setScalar(i?.414:1);
   }
   renderer.setRenderTarget(null);renderer.render(set,camera);return
  }
  const profile=waterProfile(s);
  U.oceanProfile.value.set(profile.speed,profile.gradient,profile.density,profile.silt);
  U.currentLocal.value.set((s.lon||0)*.004,(s.lat||0)*.006,s.flow||0);
  U.t.value=time;U.phase.value=s.phase;U.depth.value=s.depth;
  U.travel.value=(s.river?s.riverTravel:s.localTravel)??(s.distance??time*s.speed)/(s.travelScale||1);
  U.riverOffset.value=s.river?s.riverOffset||0:0;
  U.sun.value=sun;U.crossing.value=cross*cross*(3.-2.*cross);
  U.airHeight.value=s.airHeight||0;
  U.emerge.value=clamp(cross*(.68+.32*cross)+.32*(s.airHeight||0),0,1);
  U.shade.value=(.092+.908*Math.exp(-s.depth*.0068))*(.36+.64*sun);U.angle.value=s.heading;
  U.drift.value=s.flow||0;U.breath.value=s.breathing?Math.sin(Math.PI*clamp((s.breathTimer??1.2)/2.4,0,1)):0;
  U.ping.value=(s.sonar>=0&&s.sonar<3.1)?s.sonar:99;
  U.hit.value=clamp(s.hit||0,0,1);U.deep.value=s.deep||s.depth>=700?1:0;
  U.rift.value=(s.bottom-s.depth<=65&&!s.river)?clamp((s.depth-2300)/180,0,1):0;
  U.gravity.value=s.singularity??U.rift.value;
  U.splash.value=s.splash||0;U.shore.value=s.river?1:(s.shore||0);
  U.crawl.value=s.coast&&!s.iceCrawl?clamp((s.playa+12)/10,0,1):0;
  const normal=(s.coast?.heading??s.heading)-s.heading;
  U.strandFrame.value.set(Math.cos(normal),Math.sin(normal),s.playa||0,s.shoreAlong||0);
  U.turn.value=turn;U.flipper.value=Math.sin(roll)*.49-.48*s.pitch+clamp((s.rollRate||0)*.12,-.56,.56);
  U.skin.value=clamp(s.skin??.08,0,1);U.kelp.value=clamp(s.kelp||0,0,1);
  U.crystals.value=clamp(s.crystals||0,0,1);U.river.value=s.river?1:0;
  mode+=(+!!s.rewind-mode)*(1-Math.exp(-dt*6));U.echo.value=mode;
  U.floorGap.value=clamp(3.7+1.12*Math.log1p(Math.max(0,(s.bottom??80)-s.depth)),3.8,12.9);
  U.halfChannel.value=s.channelHalf||24;
  if(s.river||s.reefProbe)U.floorGap.value=Math.max(1,s.bottom-s.depth);
  U.drive.value=clamp(s.amplitude/.058,.25,1.45);fitSpine(s,U.bones.value);
  reef.update(s);shoal.update(s);past.update(s);forest.visible=U.kelp.value>.045&&!s.deep&&!s.river;
  const view=Number(s.view)||0;
  animal.visible=view!==2;
  plankton.visible=s.bioGlow!==false&&!s.crawling&&s.depth>.24&&!s.airHeight;
  U.stir.value=Math.min(4,.51+s.speed*.22+(s.hit||0));
  const duel=!!s.encounter&&!s.encounter.result;
  const urgent=duel||s.emotion==='alert'||s.emotion!=='rose'&&(s.burst>0||s.charge>0||s.airHeight>.01||s.oxygen<20||s.hit>.25||s.hunt);
  const vivid=s.emotion==='rose';
  grade(s,dt);U.ancient.value=s.ancientSkin?1:0;
  const eyeTarget=s.emotion==='off'?0:vivid?.92:1;
  eyeHeat+=(eyeTarget-eyeHeat)*(1-Math.exp(-dt*(eyeTarget>eyeHeat?11:3)));
  const aperture=clamp(.33+.62*(1-U.shade.value)+.06*Math.sin(time*1.7),.27,1);
  const blink=reduced.matches?1:s.readings[0].blink;
  for(const iris of eyes){
   iris.material.color.copy(darkEye).lerp(vivid?roseEye:redEye.fromArray(s.readings[0].rgb),eyeHeat);
   iris.scale.set(1.2+eyeHeat*.45,(.63+.57*aperture)*blink,.79+.24*eyeHeat);
   if(!eyeTarget)iris.material.color.lerp(nightEye,aperture*.82);
   iris.position.y=.014+U.bones.value[4].y;
   iris.position.z=Math.sign(iris.position.z)*iris.userData.rim+U.bones.value[4].z;
  }
  for(const g of glints){
   g.position.y=.026+U.bones.value[4].y;g.position.z=Math.sign(g.position.z)*g.userData.rim+U.bones.value[4].z;g.scale.setScalar(blink);
  }
  canvas.dataset.iris=eyeTarget?(vivid?'pink':s.readings[0].red<34?'blue':s.readings[0].red<67?'violet':'red'):'off';
  s.irisState=blink<.46?0:urgent?3:s.depth>180?2:1;s.pupil=aperture*blink;

  const b=s.encounter,contact=s.eco.lastCaught;
  const since=Math.min(time-(s.xrayAt??-10),s.hunt&&s.fishScan?.hits?.length&&s.time-s.fishScan.time<1.58?s.time-s.fishScan.time:10,contact?.by===-1?time-contact.clock:10,duel?b.time-b.shot:10);
  const flash=since>=0&&since<1.58?Math.min(1,since*7,(1.58-since)*2.4):0;
  const bite=flash*Math.min(1,Math.max(0,(since-.12)*2.35),Math.max(0,(.81-since)*14));
  U.echoReveal.value=anatomy?flash:0;U.gape.value=bite;
  canvas.dataset.gait=gait(s).name;
  canvas.dataset.jaw=bite>.5?'open':flash?'scan':'rest';
  glimmer(flash?{...s,layer:2}:s,blink,canvas.height,s.readings[0].rgb);
  const pinging=s.internalEcho!==false&&s.sonar>=0&&s.sonar<2.7&&s.depth>.24&&!s.crawling&&!s.airHeight;
  // Fetch the specimen during descent so a first pulse never drills an
  // empty hole in the skin on a cold connection.
  if(s.internalEcho!==false&&!loading&&!anatomy)needAnatomy();
  const beamOnly=pinging&&!!anatomy&&(s.layer||0)<2&&s.sonar<1.54;
  U.scanRadius.value=pinging&&anatomy?14*s.sonar:-8;
  const inspect=s.layer>0||s.species>0||flash>0||beamOnly;
  canvas.dataset.scan=beamOnly?'pulse':flash?'lock':'clear';
  if(inspect||duel||s.hunt)needAnatomy();
  for(const obj of shell)obj.visible=!(anatomy&&inspect)||!!((beamOnly||flash)&&!s.layer&&!s.species);
  if(flash){for(const o of eyes)o.visible=false;for(const o of glints)o.visible=false}
  if(anatomy){anatomy.group.visible=inspect;if(inspect)anatomy.update(flash||beamOnly?{...s,beamOnly,outerLayer:s.layer,layer:2}:s)}
  ribbon.visible=mode>.01||s.deep||s.hit>.05;
  animal.rotation.order='YZX';
  const breath=s.breathing?Math.sin(Math.PI*clamp((s.breathTimer??0)/2.4,0,1)):0;
  const air=s.airHeight||0,arc=s.flightPitch||0;
  identity(animal,s.controlled);
  animal.rotation.set(roll+turn*.055+.024*Math.sin(time*.93),-.31*turn+.041*Math.cos(time*.4),.67*s.pitch*(s.entry?1-s.entry/.52:1)+.016*Math.cos(s.phase-.28)+breath*.049+arc);
  animal.position.set(0,-.17+.046*Math.sin(s.phase-.52)+cross*(.125+.12*breath)+air,0);
  if(s.crawling){animal.rotation.x=.53+.14*Math.sin(s.phase);animal.position.y=(s.iceCrawl?s.iceCrawl.height+.71:-.04)+.041*Math.sin(s.phase*2.)}
  U.coatStyle.value=s.coatStyle||0;U.spirit.value=Number(s.coatStyle===3);
  trimFlukes(animal,U.bones.value,s,s.flight||air>.001||s.entry>0);
  head.set(2.61,.24,0).applyQuaternion(animal.quaternion).add(animal.position);
  U.sourceBuoy.value.copy(head);
  const bend=U.bones.value[40],next=U.bones.value[41];
  U.tail.value.copy(bend).lerp(next,.506);U.tail.value.x-=4.;
  U.tail.value.applyQuaternion(animal.quaternion).add(animal.position);
  U.vent.value.set(1.8,.78,0).applyQuaternion(animal.quaternion).add(animal.position);
  animal.updateMatrix();U.flukeBasis.value.setFromMatrix4(animal.matrix);
  U.wakePower.value=clamp(((s.speed||0)-.4)/3.8,0,1)*clamp(1.3-air,0,1);
  const dh=s.heading-(previousHeading??s.heading);previousHeading=s.heading;
  const angular=s.river?0:clamp(Math.atan2(Math.sin(dh),Math.cos(dh))/Math.max(.001,dt),-1.6,1.6);
  const frameDt=dt;
  const waiting=(s.crawling||s.beachRun)&&s.eco?.waiting;
  for(let j=0;j<school.length;j++){
   const {obj,local}=school[j];obj.visible=!!s.pod&&(!s.crawling||!!waiting)&&!!s.eco?.pod[j];identity(obj,s.controlled===j?-1:j);
   if(!obj.visible)continue;
   const member=s.eco.pod[j],v=member.speed||2.9;
   const phase=waiting?time*(1.48+.13*j)+j*2.4:s.phase-time*.23+j*1.538+Math.sin(time*.43+j)*1.1+.19*v;
   local.phase.value=phase;local.skin.value=.15+.24*s.readings[j+1].phase+.12*Math.sin(phase);
   const pose={species:0,phase,amplitude:clamp(.04+.005*v+.008*Math.sin(time*.7+j),.032,.087),
    turn:clamp(.18*Math.sin(.4*time+j)+.18*member.vz,-1,1),rollRate:member.airRoll||0};
   local.turn.value=pose.turn;local.flipper.value=pose.turn*.41-.11*member.vy;
   local.drive.value=clamp(pose.amplitude/.058,.3,1.42);fitSpine(pose,local.bones.value);
   lightEyes(school[j],s.readings[j+1],s,canvas.height);
   const a=.14*time+j*2.05;
   obj.rotation.order='YZX';obj.rotation.set(.12*Math.sin(a*1.3),.17*Math.cos(.5*a)+.22*j,.17*Math.cos(a+1.1)+s.pitch*.35);

   if(member){
    const dt=clamp(s.seconds-s.eco.clock,0,.10),f=member.flight;
    const jump=f?Math.max(0,f.y+dt*(f.vy-4.905*dt)):0;

    obj.position.set(member.x+dt*member.vx,member.y+dt*member.vy+jump,member.z+dt*member.vz);
    obj.rotation.y=obj.userData.yaw=waiting?-Math.atan2(member.vz,member.vx):swimYaw(member,s,obj.userData.yaw,frameDt,angular);
    obj.rotation.z=clamp(member.vy*.19,-.39,.39)+(member.arc||0);
    obj.rotation.x=f?member.airRoll:.07*Math.sin(a*1.3)+clamp(-member.vz*.14,-.45,.45);
    trimFlukes(obj,local.bones.value,s,f);
   }
  }
  const nearby=otherPods(s);
  canvas.dataset.spirit=nearby?.list.some(p=>p.spirit>0)?'1':'0';visiting(s,dt,nearby);
  canvas.dataset.visitors=nearby?nearby.type+' / '+nearby.list.length:'none';
  let returning=0;
  for(const m of school)illuminateMember(m);
  for(const m of guests)illuminateMember(m);
  canvas.dataset.returns=String(returning);
  function illuminateMember(m){
   const d=m.obj.position.distanceTo(head);
   const r=U.scanRadius.value-d;
   const on=pinging&&m.obj.visible&&d<29&&r>=-6.5&&r<=18.2;
   if(on&&memberReturn&&!m.inner)m.inner=memberReturn(m.local,m.obj);
   if(m.inner){m.inner.visible=on;if(on)returning++}
   m.local.scanRadius.value=m.inner&&on?U.scanRadius.value:-8;
  }
  const scale=Math.max(1,1.29/camera.aspect),sway=.37*Math.sin(.193*time);
  ahead.set(1,0,0).applyQuaternion(animal.quaternion);
  camera.up.copy(neutral);
  if(view===1){
   offset.set(-9.0,2.01,1.04).multiplyScalar(Math.max(1,.70/camera.aspect)).applyAxisAngle(lateral,.70*s.pitch);
   eye.copy(offset).add(animal.position);focus.copy(ahead).multiplyScalar(2.25).add(animal.position);
   camera.up.applyAxisAngle(ahead,Math.sin(roll)*.22);
  }else if(view===2){
   eye.copy(ahead).multiplyScalar(2.66).add(animal.position);
   focus.copy(eye).addScaledVector(ahead,10.);camera.up.applyQuaternion(animal.quaternion);
  }else if(view===3){
   const yaw=s.orbit?.[0]??.41,pitch=clamp(s.orbit?.[1]??.21,-1.35,1.35),distance=clamp(s.lensDistance||10.48,6.2,18)*scale;
   eye.set(distance*Math.sin(yaw)*Math.cos(pitch),distance*Math.sin(pitch),distance*Math.cos(yaw));focus.set(-.31,.07,0);
  }else{
   eye.set((-3.54+sway-1.18*turn)*scale,(1.22+.165*Math.sin(time*.21)-.61*s.pitch)*scale,(9.87+.18*Math.sin(time*.3))*scale);
   focus.set(.17,.14+.61*s.pitch,0);
  }
  if(s.river)eye.z=Math.min(8.,Math.max(-8.,eye.z));
  eye.y=Math.max(eye.y,-U.floorGap.value+1.7);
  if(view!==2)eye.y+=cross*.54;
  if(view===0||view===3){
   // Ease out during the breach so the complete roll and surrounding pod
   // remain legible without disturbing the first-person camera.
   eye.lerp(focus,-.32*(1-Math.exp(-.46*air)));
   eye.y+=air*.75;focus.y+=air*.84;
  }
  if(!s.crawling&&view!==2&&s.follow&&school[s.targetMember]?.obj.visible)focus.lerp(school[s.targetMember].obj.position,.40);
  if(duel&&view!==2){
   const close=s.duelLens,span=close?efflux.opponentLength(b.rigId):0;
   const bearing=close?Math.atan2(b.z,b.x):0;
   const az=(s.orbit?.[0]||0)-bearing,el=clamp(s.orbit?.[1]??.08,-.3,.75);
   // Keep the broadside clear of the control rail at both hull scales.
   // The shoal keeps swimming while the lens isolates this subject.
   if(close)shoal.mesh.visible=false;
   const narrow=clamp((1.3-camera.aspect)*1.6,0,1);
   const offset=span*(.095+.085*narrow);
   const dist=close?span*Math.max(.91,(1.77+.12*narrow)/camera.aspect):Math.max(17.9,40/camera.aspect)*(1+.04*Math.sin(time*1.4));
   const mix=s.encounterBlend??1;
   const centre=close?v3(b.x+offset*Math.cos(bearing),b.y-span*(.037+.043*narrow),b.z+offset*Math.sin(bearing))
    :v3(b.x*.51,.46+.25*b.y,.41*b.z);
   focus.lerp(centre,mix);
   eye.lerp(v3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(centre),mix);
  }
  const inspecting=!!(s.relicFocus&&s.gates===3&&overTrench(s)&&!s.rewind);
  camera.layers.set(inspecting?1:0);
  if(inspecting){
   const [az,el]=s.relicOrbit||[-.23,.08],dist=Math.max(5.2,14.15/camera.aspect);
   focus.set(3.5,-1.68,-3.95);
   eye.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(focus);
   camera.up.set(0,1,0);
  }
  tunnel.update(s,dt);biome.update(s);
  s.reduceMotion=reduced.matches;
  canvas.dataset.camera=frame(s,dt,camera,eye,focus,animal,school,guests,biome,U.floorGap.value,duel,inspecting);
  if(s.cameraFrame){eye.fromArray(s.cameraFrame.eye);focus.fromArray(s.cameraFrame.focus);}
  camera.position.copy(eye);camera.lookAt(focus);camera.updateMatrixWorld();
  U.basis.value.setFromMatrix4(camera.matrixWorld);
  U.optic.value.set(eye.y-(s.depth+.16),2./camera.projectionMatrix.elements[5]);
  U.crossing.value*=clamp((U.optic.value.x+.085)*3.55,0,1);
  water.set(0,.21+s.depth,0).project(camera);
  U.waterline.value=view===2?.46:clamp(.5+.5*water.y,.16,.83);
  if(air>.0)U.waterline.value=Math.max(.155,U.waterline.value-.024*air);
  if(s.crawling)U.waterline.value=.14;
  if(cross>.001){
   water.set(2.93,0,0).applyQuaternion(animal.quaternion).add(animal.position).project(camera);
   U.hull.value.x=view===2?.5:clamp(.5+.5*water.x,-.4,1.4);
   water.copy(U.tail.value).project(camera);U.hull.value.y=view===2?.5:clamp(.5+.5*water.x,-.4,1.4);
   water.copy(U.vent.value).project(camera);
   U.spout.value.set(.5+.5*water.x,view===2?2.:.5+.5*water.y);
  }
  forward.subVectors(focus,eye).normalize();U.viewAngle.value=s.heading+Math.atan2(forward.x,-forward.z);
  world.update(s,school,head,camera);
  updateLens(s,world.vents,camera,head,profile);
  echoes(s,head,camera);
  const dissolve=clamp(s.melt??Math.max(.81*mode,.13*Math.max(0,1-s.oxygen/16),.62*s.lensField.absorb),0,1);
  U.melt.value=dissolve*(reduced.matches?.36:1.)*(duel&&U.scanRadius.value>=0?.17:1.);
  if(inspecting){U.melt.value=0;U.aperture.value.w=0}
  const climate=lens.weather(s,dt,reduced.matches);
  density=master?1:clamp(density+(dt>0.034?-.016:dt<.021?.006:0),.48,1);
  const count=Math.floor(density*snow.geometry.attributes.position.count);
  snow.geometry.setDrawRange(0,count);canvas.dataset.particles=count;
  U.spray.value.set(climate.rain||0,climate.cloud||0,clamp(climate.ocean.wind/24,0,1),Math.max(0,s.envTemp??14)/30);
  const c=climate.ocean,si=Math.sin(s.heading||0),co=Math.cos(s.heading||0);
  const speed=Math.max(.001,c.wind);
  U.windSea.value.set((si*c.we+co*c.wn)/speed,(co*c.we-si*c.wn)/speed,c.rough,Math.min(1.35,c.height*.26)*(reduced.matches?.45:1));
  U.stormBand.value.set(si*c.dirE+co*c.dirN,co*c.dirE-si*c.dirN,c.spin,c.wall);
  U.swellPhases.value.set(s.swellPhase0||0,s.swellPhase1||0,s.swellPhase2||0);
  U.waterDrift.value.set(s.driftAlong||0,s.driftAcross||0,c.shelf,c.slope);
  U.cloak.value=inspect||s.crawling||s.airHeight>.05?0:clamp(+s.flowCloak||0,0,1);
  canvas.dataset.weather=Math.abs(c.spin)>.55&&c.wind>22?'cyclone':climate.rain>.27?'rain':climate.cloud>.65?'cloud':'clear';
  canvas.dataset.flowCloak=U.cloak.value>.05?'active':'off';
  canvas.dataset.aurora=climate.aurora>.04?'visible':'quiet';
  waves.draw(s,dt,reduced.matches,inspecting);
  s.finActive=finDecision(s);canvas.dataset.finWake=s.finActive?[s.dorsalTrace!==false?'dorsal':'',s.pectoralTrace!==false?'pectoral':''].filter(Boolean).join('+'):'off';
  recallAge=s.rewind?recallAge+dt:0;
  U.recall.value=s.rewind&&!reduced.matches?recallAge:-1;
  const duelAge=duel?s.encounter.time-s.encounter.impact:20;
  const neural=s.flashback??Math.max(mode*(.68+.27*Math.sin(1.33*recallAge)),duel&&duelAge>=0?Math.exp(-1.5*duelAge):0);
  web.run(neural*(reduced.matches?.16:1),s.filmtime??(s.rewind?recallAge*2.2:time),duel?4.15:1.,.23,canvas.height);
  canvas.dataset.neural=web.root.visible?'echo':'idle';
  ice.update(s);banks.update(s);efflux.update(s,head,dt);
  canvas.dataset.medusae=biome.drifters.children.filter(j=>j.visible).map(j=>j.name).join(',')||'none';
  if(duel)past.group.visible=false;
  U.edgeBloom.value=reduced.matches?0:duel?.82:s.dashing?.65:.12+.4*U.flowEnvelope.value;
  U.focusDistance.value=s.focalMetres||0;
  canvas.dataset.pod=String(s.eco.pod.length+1);
  const weave=s.weave;
  const grid=weave?.grid||0;
  const lag=1-Math.exp(-dt*2.2);
  U.lattice.value.x+=(grid-U.lattice.value.x)*lag;
  U.lattice.value.y+=((weave?.fall||0)-U.lattice.value.y)*lag;
  U.lattice.value.z+=((weave?.signal||0)-U.lattice.value.z)*lag;
  if(anatomy?.group.visible)canvas.dataset.surface=JSON.stringify(anatomy.group.userData);
  plates.update(s,dt,camera);
  canvas.dataset.flowScan=U.flowEnvelope.value.toFixed(3);
  canvas.dataset.reef=s.reefProbe?.site||'';
  canvas.dataset.circuit=s.circuit?[s.circuit.lon,s.circuit.lat,s.circuit.distance].join(','):'';
  canvas.dataset.edge=b?.bounds?String(b.bounds.margin):'';
  lens.draw(scene,camera,dt,!inspecting&&!reduced.matches&&Boolean(s.persistLight||mode>.12||s.lensField.absorb>.33));
 }
 function poreScreen(){
  const p=U.vent.value.clone().project(camera),r=canvas.getBoundingClientRect();
  if(p.z< -1||p.z>1||Math.abs(p.x)>1||Math.abs(p.y)>1)return null;
  return {x:r.left+(.5+.5*p.x)*r.width,y:r.top+(.5-.5*p.y)*r.height};
 }
 function memberScreen(){
  const rect=canvas.getBoundingClientRect(),out=[];
  for(const [index,{obj}] of school.entries()){
   if(!obj.visible)continue;
   const v=obj.position.clone().project(camera);
   if(v.z< -1||v.z>1||Math.abs(v.x)>1.18||Math.abs(v.y)>1.18)continue;
   const d=camera.position.distanceTo(obj.position);
   const project=x=>{
    const p=v3(x,0,0).applyMatrix4(obj.matrixWorld).project(camera);
    return {x:rect.left+rect.width*(.5+.5*p.x),y:rect.top+rect.height*(.5-.5*p.y)};
   };
   out.push({index,nose:project(2.85),tail:project(-3.15),d,x:rect.left+rect.width*(.5+.5*v.x),y:rect.top+rect.height*(.5-.5*v.y),
     r:clamp(1.91*rect.height*obj.scale.x*camera.zoom/Math.max(.2,d),22,128)});
  }
  return out;
 }
 function screenPoint(x,y,distance=14){
  const r=canvas.getBoundingClientRect();
  const d=v3(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height,.44).unproject(camera).sub(camera.position).normalize();
  const target=camera.position.clone().addScaledVector(d,distance);
  return {x:target.x,y:target.y,z:target.z};
 }
 function setZoom(value){camera.zoom=clamp(Number(value)||1,.72,2.8);camera.updateProjectionMatrix();return camera.zoom}
 return {render,fish:shoal.school,memberScreen,poreScreen,setZoom,screenPoint,emitter:()=>({x:head.x,y:head.y,z:head.z}),
  dispose(){closed=true;memory?.set.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});waves.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});U.wakeField.value.dispose();lens.dispose();renderer.dispose()}};
}
