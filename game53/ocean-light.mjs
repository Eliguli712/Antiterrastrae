// Optical water column, with underwater single-scatter integration and a grazing waterline.
import * as T from '../design/megalodon/vendor/three.module.js';
import {createWeather,skyShader,rainShader} from './weather.mjs';
function weatherUniforms(U){
 U.weatherFront??={value:new T.Vector4()};
 U.weatherSky??={value:new T.Vector4(0,0,1,1)};
}
// Three swells and two short dispersive wave trains in the swimmer's horizontal frame. Reflect
// from the analytic slope and fade sub-pixel wave trains towards the horizon.
const waveShader=`
 vec3 wavesAt(vec2 pos,float range){
  vec2 d=windSea.xy,b=vec2(-d.y,d.x);
  vec2 k=d*.273182,k2=(d*.889+b*.458)*.537024,k3=(d*.62-b*.785)*1.532484;
  vec3 f=vec3(dot(pos,k),dot(pos,k2)+.83,dot(pos,k3)+4.12)-swellPhases;
  vec3 A=vec3(.61,.25,.098)*windSea.w*(1.-smoothstep(vec3(72.,44.,17.),vec3(168.,111.,63.),vec3(range)));
  vec3 C=A*cos(f);
  vec3 wave=vec3(dot(A,sin(f)),k*C.x+k2*C.y+k3*C.z);
  // Gravity waves resolving into wind ripples. Suppress the high frequencies
  // first as the grazing ray footprint expands.
  if(range<31.){
   vec2 u=(.942*d+.336*b)*5.7,v=(.74*d-.673*b)*13.6;
   vec2 phase=vec2(dot(u,pos),dot(v,pos))-t*vec2(7.478,11.551);
   vec2 amp=vec2(.018,.005)*(.28+.72*windSea.w)*(1.-smoothstep(vec2(9.,4.),vec2(31.,15.),vec2(range)));
   vec2 slope=amp*cos(phase);
   wave+=vec3(dot(amp,sin(phase)),u*slope.x+v*slope.y);
  }
  return wave;
 }
`;
const quad=`varying vec2 q;
void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}`;
// Metre-scale bubble trails. A seeded distribution, analytic motion and a
// single point draw keep the charge wake independent of display frame rate.
function entrainedAir(U,common){
 const n=1100,seed=new Float32Array(n*3);
 let state=37517;
 for(let i=0;i<seed.length;i++){
  state=(Math.imul(1664525,state)+1013904223)>>>0;
  seed[i]=state/4294967296;
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(seed,3));
 const material=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:true,
  vertexShader:common+`
  uniform float floorGap,pixel,wakePower;
  uniform vec3 tail;
  uniform mat3 flukeBasis;
  varying vec4 film;
  void main(){
   vec3 s=position;
   float sizeKey=hash(s.xy+7.);
   float radius=.004+.031*sizeKey*sizeKey*sizeKey;
   float rise=.71*sqrt(19.62*radius);
   float phase=6.283185*s.z+(.83+1.21*s.y)*t;
   vec3 p;
   float fade;
   if(s.z<.52){
    // Entrained air exits each fluke tip along a widening helical wake.
    float age=fract(s.x+travel*.108+.028*t);
    float signZ=s.y<.5?-1.:1.;
    float a=phase+age*14.;
    float r=(.04+.52*age)*fract(2.*s.y);
    vec3 jet=vec3(-9.25*age,r*cos(a),signZ*(.48+1.4*age+.45*sizeKey+r*sin(a)));
    p=tail+flukeBasis*jet;
    p.y+=rise*age*2.4;
    fade=smoothstep(.0,.09,age)*(1.-smoothstep(.37,1.,age))*wakePower;
    fade*=.21+.57*exp(-depth*.27)+.5*splash+.16*echo;
   }else{
    // Wrap only in the transparent fringe. Sway also varies by diameter.
    p=mod(vec3(26.*s.x-travel+waterDrift.x,15.*s.y+t*rise,
      25.*fract(s.z*7.3)+waterDrift.y),vec3(26.,15.,25.))-vec3(13.,7.5,12.5);
    p.xz+=vec2(.135*sin(phase),.095*cos(phase*1.43));
    fade=(1.-smoothstep(9.,12.,max(abs(p.x),abs(p.z))))*(1.-smoothstep(5.6,7.4,abs(p.y)));
    fade*=.46+.28*exp(-depth*.095);
   }
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float distanceToEye=max(.1,-mv.z);
   fade*=smoothstep(-floorGap,-floorGap+.54,p.y)*(1.-smoothstep(depth-.27,depth+.09,p.y));
   fade*=smoothstep(.42,1.63,distanceToEye)*exp(-.054*distanceToEye)*(1.-crawl);
   gl_PointSize=clamp(pixel*radius*1420./distanceToEye,1.3,35.);
   film=vec4(fade,phase,(.06+.16*sizeKey),1./gl_PointSize);
   gl_Position=fade>.002?projectionMatrix*mv:vec4(2.,2.,2.,1.);
  }`,
  fragmentShader:`
  uniform float sun,deep,echo;
  varying vec4 film;
  void main(){
   vec2 xy=gl_PointCoord*2.-1.;
   xy.y=xy.y*(1.+film.z)+.08*sin(film.y)*xy.x;
   float r=length(xy),aa=max(.045,1.38*film.w);
   float cover=1.-smoothstep(1.-aa,1.+aa,r);
   vec3 normal=vec3(xy,sqrt(max(.0,1.-r*r)));
   float rim=smoothstep(.52-aa,1.,r);
   float reflection=pow(max(.0,dot(normal,vec3(-.421,-.689,.586))),19.);
   float underside=smoothstep(.05,.93,xy.y)*rim;
   vec3 tint=mix(vec3(.25,.82,.98),vec3(.59,.46,1.),.5+.5*sin(10.*r+film.y));
   tint=mix(tint,vec3(.76,1.,.97),underside);
   tint+=vec3(1.,.99,.83)*reflection+.21*(deep+echo)*vec3(.04,.71,.94);
   float alpha=cover*(.07+.66*rim+.96*reflection+.38*underside);
   gl_FragColor=vec4(tint*(.75+.25*sun),clamp(film.x*alpha,.0,1.));
  }`});
 const points=new T.Points(geo,material);
 points.frustumCulled=false;
 points.renderOrder=3;
 return points;
}
export function atmosphere(U,common){
 weatherUniforms(U);
 const m=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:U,vertexShader:quad,fragmentShader:common+`
 varying vec2 q;
 uniform float aspect,angle,crossing,waterline;
 uniform mat3 basis;
 ${skyShader}
 ${waveShader}
 float stars(vec2 p,float layer){
  vec2 a=p*vec2(118.,90.)*layer;
  vec2 cell=floor(a);
  float star=hash(cell);
  vec2 delta=fract(a)-vec2(.17+.66*hash(cell+445.),.17+.66*hash(cell+84.));
  float rad=length(delta);
  return step(.961,star)*(.55+.45*hash(cell+12.))*exp(-rad*rad*137.)*(.82+.18*sin(t*.44+star*192.));
 }
 // Step a ray through a refractive density field. Light comes from one moving
 // direction, attenuated along each ray rather than using a fixed texture.
 float scatter(vec3 D,vec3 L){
  float mu=dot(D,L),g=.50;
  float mie=(1.-g*g)/pow(max(.09,1.+g*g-2.*g*mu),1.5);
  vec2 lightGradient=L.xz/max(.16,L.y);
  vec2 dir=D.xz-D.y*lightGradient;
  vec2 start=cameraPosition.xz-cameraPosition.y*lightGradient+vec2(travel*.48,t*.048);
  float sum=0.;float dist=2.+hash(gl_FragCoord.xy)*1.1;
  for(int i=0;i<5;i++){
   vec2 pt=(start+dir*dist)*vec2(.29,.21);
   float v=noise(pt+noise(pt*2.7+t*.14)*.38);
   sum+=smoothstep(.37,.88,v)*exp(-dist*.052);
   dist+=3.4;
  }
  return sum*(.10+.085*mie)*smoothstep(-.66,.68,D.y);
 }
 void main(){
  vec2 uv=q,d=(q-.5)*vec2(aspect,1.);
  vec3 D=normalize(basis*vec3(d*optic.y,-1.));
  vec3 L=normalize(vec3(.24+.40*sin(angle*.88),.81,-.35+.21*cos(angle)));
  float y=uv.y,night=1.-sun;
  float murk=oceanProfile.w;
  float strat=clamp(abs(oceanProfile.y)*4.1,.0,.93);
  float airHorizon=.5-((basis*vec3(d.x*optic.y,0.,-1.)).y)/max(.01,basis[1].y*optic.y);
  float discontinuity=exp(-abs(y-(.51+strat*.11))/.053)*strat;
  vec2 light=vec2(.64+.197*sin(angle+.2)+.017*sin(t*.075),1.126);
  vec2 ray=(uv-light)*vec2(aspect,1.);
  float dist=length(ray),fan=ray.x/max(.051,-ray.y);
  // Resolve the shaft direction in the rotating view, including zoom.

  vec2 angular=(D.xz*L.y-L.xz*D.y);
  fan=mix(fan,dot(angular,vec2(.88,.47))/sqrt(.12+dot(angular,angular)),.73);
  dist=mix(dist,length(D-L),.73);
  float r1=noise(vec2(fan*5.3+t*.078,t*.09));
  float r2=noise(vec2(fan*31.+r1*.76+t*.095,t*.08));
  float thin=noise(vec2(fan*99.+r2*.81-t*.11,t*.064));
  float beams=pow(.56*r1+.31*r2+.13*thin,2.3);
  float glow=exp(-3.6*dist);
  float mist=cloud(uv*vec2(4.,3.)+vec2(t*.022+travel*.012,0.));
  float zenith=clamp(.55*y+.43*smoothstep(-.65,.38,D.y),0.,1.);
  vec3 band=mix(vec3(.003,.026,.075),vec3(.01,.227,.338),smoothstep(.045,.71,zenith));
  band+=vec3(.021,.321,.266)*(1.14+.41*mist)*pow(zenith,2.5);
  vec3 lightColor=mix(vec3(.34,.42,.70),vec3(1.,.946,.715),sun);
  band+=lightColor*glow*1.07+vec3(.48,.90,.88)*beams*pow(y,.72)*(.46+glow*2.42);
  // A focused core and a broader scatter halo share the same moving source.
  float amber=exp(-dist*5.8)*sun;
  band+=vec3(1.,.52,.12)*amber*(.91+beams*1.5);
  band+=vec3(.30,.73,.77)*pow(thin,7.)*r1*smoothstep(.08,.86,y);
  float shafts=scatter(D,L);
  band+=vec3(.37,.76,.80)*shafts*(.41+.38*murk);
  // Light shafts narrow into caustic ribbons at the Snell window.
  float veil=.5+.5*cos(32.*fan+1.9*r1+3.6*r2+t*.21);
  float streak=pow(veil,6.)*smoothstep(.21,.84,r2)*smoothstep(.19,.88,y);
  band+=vec3(.16,.42,.43)*streak*(.36+shafts)*(.23+.77*sun);
  band*=1.-.17*discontinuity;
  band=mix(band,band*vec3(.99,1.04,.74)+vec3(.08,.096,.036),murk*.61);
  // Nearly vertical columns are very faint close to the seafloor.
  float strand=noise(vec2((uv.x+.021*y)*33.+travel*.036,t*.067));
  band+=lightColor*pow(strand,8.)*.27*smoothstep(.13,1.,y);
  // Project a rippled surface onto rays travelling up out of the water.
  float h=max(.016,D.y);
  vec2 sea=(cameraPosition.xz+D.xz*min(96.,max(.2,depth+.16-cameraPosition.y)/h))*vec2(.23,.29)+vec2(travel*.21,t*.082);
  float r=noise(sea*.69+vec2(t*.2,0.));
  float tex=cloud(sea*1.53+r*1.64+vec2(.11*t,.014*t));
  float reflection=smoothstep(.53,.79,tex)*.65+.3*smoothstep(.66,.84,r);
  float surface=smoothstep(.08,.38,D.y)*exp(-depth*.023);
  band=mix(band,band*(.42+tex*.94)+vec3(.63,.87,.80)*reflection*(.58+glow),surface);
  float fold=1.-smoothstep(.0,.073,abs(tex-.56));
  band+=surface*fold*fold*vec3(.33,.40,.37)*(.45+.65*glow);
  if(D.y>.018&&depth<76.){
   float reach=max(.1,depth+.16-cameraPosition.y)/D.y;
   vec3 sw=wavesAt(cameraPosition.xz+D.xz*reach+vec2(travel,0.)-waterDrift.xy,reach);
   float focusing=smoothstep(.015,.29,dot(D.xz,sw.yz));
   band*=1.+(.36*focusing-.095*sw.x)*surface;
   float skyCone=smoothstep(.59,.77,dot(D,normalize(vec3(-sw.y,1.,-sw.z))));
   band+=vec3(.29,.52,.53)*surface*skyCone*(.24+.76*fold)*sun;
  }
  band*=1.-(.26*weatherFront.y+.15*stormBand.w)*exp(-depth/74.);
  vec3 c=band*shade+vec3(.003,.012,.031)*night;
  c=mix(c,c*vec3(.69,.82,1.36),night*.85);
  // Above the water the sun and stars replace the underwater scattering field.
  if(crossing>.001){
   float waves=sin(uv.x*24.+t*1.7)*.005+noise(vec2(uv.x*65.+travel*.35,t*.55))*.009;
   float horizon=airHorizon+waves*.23;
   float air=smoothstep(horizon-.001,horizon+.002,y);
   float height=max(0.,y-horizon);
   vec3 airSky=mix(vec3(1.,.764,.554),vec3(.065,.294,.534),smoothstep(0.,.395,height));
   float sunDisk=length((uv-vec2(light.x,min(1.14,airHorizon+.159)))*vec2(aspect,1.));
   airSky+=vec3(1.,.78,.37)*(.82*exp(-sunDisk*10.)+.85*(1.-smoothstep(.025,.029,sunDisk)));
   vec2 cloudplane=vec2(uv.x*2.85+.017*t+angle*.6,height*9.2+1.33);
   cloudplane+=windSea.xy*(.015+.034*windSea.z)*t;
   float vapour=cloud(cloudplane+vec2(.15*noise(cloudplane*2.3),.21*noise(cloudplane+t*.012)));
   if(abs(stormBand.z)>.02){
    vec2 dome=D.xz/max(.12,D.y+.38)-stormBand.xy*.84;
    float phase=atan(dome.y,dome.x)+sign(stormBand.z)*(3.4*log(1.+length(dome))-.11*t);
    float spiral=pow(.5+.5*cos(3.*phase+2.*vapour),3.);
    vapour=mix(vapour,.30+.54*vapour+.29*spiral,abs(stormBand.z));
   }
   float cloudEdge=smoothstep(.52,.63,vapour)*smoothstep(.021,.10,height);
   airSky=mix(airSky,vec3(.13,.29,.38)+vec3(.91,.72,.54)*(1.-smoothstep(.59,.82,vapour)),.64*cloudEdge);
   airSky+=vec3(.98,.63,.29)*exp(-sunDisk*4.)*max(0.,.56-vapour);
   float cover=weatherFront.y;
   float overcast=cover*smoothstep(.13,.71,vapour+.18*cover);
   vec3 dark=vec3(.008,.019,.059)+vec3(.18,.34,.40)*exp(-height*14.);
   if(air>.0&&sun<.71){
    float opening=(1.-.75*cloudEdge)*(1.-overcast);
    dark+=starLight(D)*opening*(1.-smoothstep(.06,.71,sun));
    if(weatherFront.z>.001)dark+=polarCurtain(D)*weatherFront.z*opening;
   }
   airSky=mix(dark,airSky,sun);
   vec3 rainCloud=mix(vec3(.029,.055,.09),vec3(.23,.32,.41),sun)
     *(.65+.98*(1.-vapour)+.49*exp(-height*11.));
   rainCloud*=1.-.34*stormBand.w-.23*abs(stormBand.z);
   airSky=mix(airSky,rainCloud,.94*overcast);
   airSky+=vec3(.18,.25,.27)*stormBand.w*exp(-height*8.);
   float below=max(.002,horizon-y);
   vec2 wavefield=vec2(d.x*.56/below+travel*.43,t*.36+.67/below);
   float water=cloud(wavefield+noise(wavefield*.41+t*.25));
   float swell=.5+.5*sin(wavefield.y*.74+.36*t+water*4.3);
   water=mix(water,swell,.22);
   vec3 seaSky=mix(vec3(.009,.11,.16),vec3(.11,.51,.53),water)*(.33+.67*sun);
   seaSky+=smoothstep(.55,.86,water)*vec3(.94,.80,.60)*(.29+sun*.8)*exp(-abs(uv.x-light.x)*10.);
   seaSky+=vec3(.8,.88,.92)*.4*exp(-below*60.);
   seaSky*=1.-.36*cover;
   c=mix(c,mix(seaSky,airSky,air),crossing);
  }
  float outer=clamp(.8*deep+.48*night+.35*echo,0.,1.);
  vec2 sphere=d+vec2(.035*angle+t*.0025,.008*sin(t*.09));
  if(outer>.06){
   c+=vec3(.58,.89,1.)*(stars(sphere,1.)+.35*stars(sphere,1.7))*outer*smoothstep(.17,.69,y)*(1.-crossing);
   vec2 v=sphere*vec2(3.5,5.9);
   float stream=cloud(v+1.29*noise(v+vec2(.21*t,0.)));
   c+=vec3(.045,.16,.256)*deep*pow(stream,4.1);
  }
  c+=deep*vec3(.018,.042,.081)*pow(1.-abs(sin(uv.x*4.+uv.y*2.+t*.056)),2.);
  c*=1.-.63*pow(length((uv-.5)*vec2(1.16,.97)),2.);
  c+=vec3(.006)*(hash(gl_FragCoord.xy)-.5);
  c=mix(c,c.bgr*vec3(.88,.84,1.21)+vec3(.06,.1,.22),echo*.6);
  gl_FragColor=vec4(c,1.);
 }`});
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),m);mesh.frustumCulled=false;mesh.renderOrder=-1000;
 mesh.add(entrainedAir(U,common));return mesh;
}
export function refraction(U,renderer,common){
 weatherUniforms(U);
 const weather=createWeather(U.weatherFront.value,U.weatherSky.value);
 const target=new T.WebGLRenderTarget(2,2,{depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 // The aperture reads scene depth, so a nearby whale occludes the disc.
 const depthMap=new T.DepthTexture(2,2,T.UnsignedIntType);
 target.depthTexture=depthMap;
 // Only transient tissue returns occupy layer 6. Filtering this premultiplied
 // half-resolution buffer leaves teeth, control glyphs and sediment sharp.
 const tissue=new T.WebGLRenderTarget(2,2,{depthBuffer:false,stencilBuffer:false});
 const samples=Math.min(4,renderer.capabilities.maxSamples||0);
 const history=Array.from({length:2},()=>new T.WebGLRenderTarget(2,2,{depthBuffer:false,stencilBuffer:false}));
 let active=false,read=0,lastTime=0;
 const fxScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{...U,softLayer:{value:tissue.texture},scanning:{value:0},source:{value:target.texture},linearDepth:{value:depthMap},historyLight:{value:history[0].texture},
 viewerOrigin:{value:new T.Vector3()},keep:{value:0},stepXY:{value:new T.Vector2()}},
 vertexShader:quad,fragmentShader:common+`
 varying vec2 q;uniform sampler2D source;uniform vec2 stepXY,hull,spout;
 uniform float recall,aspect,crossing,waterline,breath,keep,angle,focusDistance,edgeBloom,scanRadius,echoReveal;
 uniform vec3 viewerOrigin,vent,tail;
 uniform mat3 basis;
 uniform sampler2D linearDepth,historyLight,softLayer;
 uniform float scanning;
 uniform vec3 lattice;
 ${rainShader}
 ${waveShader}
 float distanceAt(vec2 point){
  float z=texture2D(linearDepth,point).r;
  return 9./max(.05,180.-z*179.95);
 }
 float lum(vec3 paint){return dot(paint,vec3(.23,.64,.13));}
 vec3 filterEdge(vec2 point,vec3 base,vec3 east,vec3 north){
  vec3 west=texture2D(source,point-vec2(stepXY.x,0.)).rgb;
  vec3 south=texture2D(source,point-vec2(0.,stepXY.y)).rgb;
  vec4 taps=vec4(lum(east),lum(north),lum(west),lum(south));
  float hi=max(max(taps.x,taps.y),max(taps.z,taps.w));
  float lo=min(min(taps.x,taps.y),min(taps.z,taps.w));
  float contrast=max(hi,lum(base))-min(lo,lum(base));
  if(contrast<max(.048,hi*.15))return base;
  vec2 slope=vec2(taps.y-taps.w,taps.z-taps.x);
  vec2 stepper=stepXY*slope/max(.088,length(slope));
  vec3 soft=.5*(texture2D(source,point+.64*stepper).rgb+texture2D(source,point-.64*stepper).rgb);
  return mix(base,soft,.31*smoothstep(.055,.25,contrast));
 }
 vec3 corona(vec2 a,vec3 src,float visible){
  float rad=max(.001,length(a)),tilt=disk.x;
  a=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*a;
  float phase=atan(a.y,a.x),turn=t*disk.y;
  // A warped annulus, its lensed rear side and field-aligned ejecta.
  float phi=phase-turn*.29;
  float lens=exp(-abs(rad-1.08)*19.);
  float h=.17*sin(1.8*a.x+t*.56)+.48*exp(-a.x*a.x*.36);
  vec2 plane=vec2(a.x,(a.y-h)*3.55);
  float r=length(plane),angle=atan(plane.y,plane.x);
  float velocity=cos(angle)*disk.y;
  float spiral=angle-.49*turn+log(max(r,.05))*4.5;
  vec2 track=vec2(3.2*sin(spiral),3.2*cos(spiral))+r*vec2(8.,5.2);
  float strands=.17+.94*noise(track)*noise(track*.39+turn*.15);
  float trail=exp(-abs((r-1.73)*1.61))*smoothstep(.96,1.25,r);
  float ring=exp(-abs(length(vec2(a.x,(a.y+h*.55)*4.1))-1.28)*5.);
  float stream=exp(-abs(rad-1.47-.175*sin(3.*phi+1.3*rad))*(6.+3.*sin(phi)));
  float arc=pow(max(0.,cos(phi*2.+turn*.19)),3.);
  float tide=.5+.5*cos(t*.46+sin(phi*3.));
  float ejection=arc*exp(-abs(rad-1.2-.95*tide-.38*cos(4.*phi))*15.)*tide;
  float molten=clamp(.51+.47*velocity+1.1*disk.z,.0,1.);
  vec3 hue=mix(vec3(1.19,.32,.093),vec3(.21,.7,1.32),molten);
  vec3 c=src*(1.-.76*exp(-.54*rad));
  c+=hue*(.122*exp(-rad*.78)+.48*stream*(.3+.7*arc)+.092*ring+.72*ejection+.22*lens);
  c+=mix(hue,vec3(.84,.98,1.),.27)*trail*strands*(1.5+.47*velocity);
  c+=vec3(.72,.85,.94)*lens*pow(.68+.31*cos(phase-.55*turn),2.);
  c=mix(vec3(.001,.002,.008),c,smoothstep(.847,1.,rad));
  c+=vec3(.76,.84,1.)*exp(-abs(rad-.99)*69.)*.72;
  return mix(src,c,visible*(1.-smoothstep(3.6,5.8,rad)));
 }
 void main(){
  vec2 d=q-.5,uv=q;float r=length(d*vec2(aspect,1.));
  float layer=exp(-abs(depth-76.)*.024)+.69*exp(-abs(depth-510.)*.014);
  float pulse=exp(-abs(r-.39*ping)*52.)*step(0.,ping)*exp(-ping*.7);
  float wave=sin(d.y*66.+t*.54+4.*sin(d.x*4.+t*.31));
  float thermal=.23+layer*.87+abs(oceanProfile.y)*.81;
  uv+=.00122*thermal*vec2(wave,sin(d.x*41.+t*.69+wave));
  uv+=d*(pulse*.035+hit*.023+echo*.009*sin(44.*r-t*3.6));
  vec2 axis=vec2(aspect,1.);
  vec2 a=(q-aperture.xy)*axis/max(.005,aperture.z);
  float u2=dot(a,a),occlusion=0.;
  if(aperture.w>.001&&u2<36.){
   occlusion=aperture.w*smoothstep(disk.w-1.05,disk.w+.02,distanceAt(uv));
   vec2 deflect=(a*.82+disk.y*vec2(-a.y,a.x)*.18)/(u2+.49);
   uv-=occlusion*deflect*aperture.z/axis*(1.-smoothstep(12.,36.,u2));
  }
  // Keep the centre sharp, refract only the periphery under sensory strain.
  float outer=smoothstep(.23,.79,r);
  float sheet=noise(d*vec2(23.,8.)+vec2(.27*t,0.))-.5;
  if(melt>.001)uv+=vec2(.012*sheet,.037*sheet+.007*sin(11.*d.x+2.2*t))*outer*melt;
  uv=clamp(uv,vec2(.0001),vec2(.9999));
  vec3 c=texture2D(source,uv).rgb;
  vec3 cx=texture2D(source,uv+vec2(stepXY.x,0.)).rgb;
  vec3 cy=texture2D(source,uv+vec2(0.,stepXY.y)).rgb;
  float edge=clamp(length(c-cx)+length(c-cy),0.,1.);
  c=filterEdge(uv,c,cx,cy);
  if(focusDistance>0.){
   float z=distanceAt(uv);
   float coc=clamp(focusDistance/max(.1,z)-1.3,0.,.65);
   vec3 sum=c;float mass=1.;
   for(int i=0;i<15;i++){
    float a=float(i)*2.399963;
    vec2 tap=uv+stepXY*vec2(cos(a),sin(a))*sqrt(float(i)+.5)*coc*1.73;
    float w=smoothstep(-1.4,.0,distanceAt(tap)-min(z,focusDistance));
    sum+=w*texture2D(source,tap).rgb;mass+=w;
   }
   c=mix(c,sum/mass,.82);
  }
  if(edgeBloom>.18){
   vec3 spill=vec3(0.);
   for(int j=0;j<12;j++){
    float phi=float(j)*2.399963;
    vec3 sampleColor=texture2D(source,uv+stepXY*vec2(cos(phi),sin(phi))*(2.+float(j)*.89)).rgb;
    spill+=sampleColor*smoothstep(.45,.94,max(max(sampleColor.r,sampleColor.g),sampleColor.b));
   }
   c+=spill*.047*edgeBloom;
  }
  vec3 halo=(cx+cy+texture2D(source,uv-stepXY*2.).rgb)*.333;
  if(melt>.001||occlusion>.001){
   vec2 prism=d*outer*.007*melt+a*(disk.z*occlusion*aperture.z*.16/(u2+.41))/axis;
   c.r=mix(c.r,texture2D(source,uv+prism).r,.63);
   c.b=mix(c.b,texture2D(source,uv-prism).b,.63);
  }
  if(occlusion>.001)c=corona(a,c,occlusion);
  c+=max(halo-.64,vec3(0.))*.23;
  // Reserve detail in the bright scan. Fade the edge halo for the first
  // and second returns, retaining the travelling ring and its colour.
  float readout=max(echoReveal,step(0.,scanRadius)*(1.-smoothstep(26.,37.,scanRadius)));
  c+=pulse*vec3(.16,.78,.84)*(.36+edge*2.)*(1.-readout*.65);
  float polar=.5+.5*cos(2.*atan(d.y,d.x)+t*.25+r*3.);
  c=mix(c,c*mix(vec3(.74,1.,1.25),vec3(1.06,1.19,.93),polar),deep*.65);
  c+=vec3(.20,.81,.89)*edge*(1.-.86*readout)*(deep*.33+echo*.56+max(0.,1.-.58*ping)*.49*step(0.,ping));
  c+=vec3(.85,.59,.26)*hit*.15*max(0.,r-.13);
  // Waterline is projected through the current camera. Split the image into
  // transmitted underwater light, Fresnel reflection, and the air-side view.
  if(crossing>.001){
   float horizon=waterline+.008*sin(14.*q.x+t*1.65)+.003*sin(q.x*59.-t*.63);
   horizon+=.008*(noise(vec2(79.*q.x+t*1.35,t*.91))-.5);
   float delta=horizon-q.y;
   vec3 cameraRay=basis*vec3((uv-.5)*vec2(aspect,1.)*optic.y,-1.);
   float surfaceAt=optic.x/max(.0001,-cameraRay.y);
   vec2 seaOrigin=viewerOrigin.xz+vec2(travel,0.)-waterDrift.xy;
   vec3 waveSlope=vec3(0.);
   if(cameraRay.y<-.0001&&optic.x>0.){
    // Solve eyeY + v.y*t = wave(eyeXZ + v.xz*t) in camera-depth
    // units. Cap grazing rays and use the directional derivative to
    // avoid oscillation at a steep crest.
    for(int refinement=0;refinement<3;refinement++){
     if(surfaceAt>180.)break;
     waveSlope=wavesAt(seaOrigin+cameraRay.xz*surfaceAt,surfaceAt);
     float residual=optic.x+cameraRay.y*surfaceAt-waveSlope.x;
     float slope=max(.04,-cameraRay.y+dot(waveSlope.yz,cameraRay.xz));
     surfaceAt=clamp(surfaceAt+clamp(residual/slope,-.42*surfaceAt,.55*surfaceAt),.001,181.);
    }
   }
   float eyeZ=distanceAt(uv);
   float underwater=smoothstep(-.10,.09,(eyeZ-surfaceAt)*max(.01,-cameraRay.y));
   float wetRay=step(.0,optic.x)*step(cameraRay.y,-.0001)*underwater;
   float skyOffset=max(.01,-cameraRay.y);
   vec2 swells=cameraRay.xz*min(180.,max(.2,surfaceAt));
   swells+=seaOrigin-windSea.xy*t*.29;
   float distant=smoothstep(16.,96.,surfaceAt);
   float chopA=noise(swells*vec2(.61,.92)+vec2(t*.69,0.));
   float chopB=noise(swells*vec2(2.17,3.9)+chopA*1.67+vec2(-t*.38,t*.61));
   chopA=mix(chopA,.52,.78*distant);chopB=mix(chopB,.5,.82*distant);
   vec2 capillary=(vec2(chopA,chopB)-.5)*vec2(.23,.17)*(.64+windSea.z*1.63);
   vec2 normalXZ=capillary-waveSlope.yz;
   vec3 waveN=normalize(vec3(normalXZ.x,1.,normalXZ.y));
   vec3 mirrorRay=reflect(normalize(cameraRay),waveN);
   float sunx=.64+.197*sin(angle+.2)+.017*sin(t*.075);
   float shine=exp(-abs(uv.x-sunx)*aspect*10.)*sun;
   vec3 tide=mix(vec3(.018,.132,.196),vec3(.016,.295,.32),chopB)*(.21+.79*sun);
   float thinBand=exp(-skyOffset*7.);
   tide=mix(tide,environment(mirrorRay,chopA),.21+.44*thinBand);
   tide+=vec3(.59,.67,.63)*.5*exp(-skyOffset*36.)*sun;
   tide=mix(tide,vec3(.29,.45,.51)*(.18+.82*sun),.51*distant);
   tide+=vec3(.48,.33,.20)*sun*thinBand*distant*.51;
   float spark=smoothstep(.46,.80,chopB*.55+.45*chopA);
   tide+=vec3(.94,.68,.41)*shine*(.096+spark*(.63+thinBand));
   tide+=vec3(.59,.80,.84)*smoothstep(.72,.92,chopB*.72+chopA*.28)*.38;
   // Whitecaps concentrate at steep wind-facing crests, especially over
   // shallows. Blue-green light penetrates the thin crest before it breaks.
   float steep=length(waveSlope.yz);
   float crestLight=smoothstep(.07,.55,waveSlope.x+.17*steep);
   float foamMask=crestLight*smoothstep(.39,.84,.41*chopA+.49*chopB+.46*steep+.16*waterDrift.z);
   float scatterBlue=clamp(.29-.5*dot(waveN,normalize(-cameraRay)),.0,.8);
   tide*=1.-.49*weatherFront.y;
   tide+=vec3(.018,.16,.13)*crestLight*(.32+.68*sun);
   tide+=vec3(.041,.075,.06)*waterDrift.z*(1.-distant);
   tide+=vec3(.14,.27,.31)*scatterBlue;
   // Advect cellular whitecaps with the swell. Use a world-space V wake
   // tied to the swimmer rather than the viewing direction.
   if(wetRay>.0&&surfaceAt<34.){
    vec2 hitPoint=viewerOrigin.xz+cameraRay.xz*surfaceAt;
    vec2 forward=(vent.xz-tail.xz)/max(.001,length(vent.xz-tail.xz));
    vec2 deltaPos=hitPoint-vent.xz;
    float back=-dot(deltaPos,forward),lateral=abs(dot(deltaPos,vec2(-forward.y,forward.x)));
    float front=lateral-.41-.23*back-.29*(chopA-.5);
    float wake=exp(-abs(front)*4.6)*smoothstep(-.24,.77,back)*(1.-smoothstep(3.,13.,back));
    wake*=1.-smoothstep(.12,1.36,airHeight);
    float near=1.-smoothstep(11.,34.,surfaceAt);
    vec2 foamPos=swells*vec2(3.7,5.4)+vec2(chopA,chopB)*1.74;
    float froth=noise(foamPos+vec2(.2*t,-.31*t));
    float lace=1.-smoothstep(.021,.15,abs(froth-.55));
    float fizz=smoothstep(.44,.81,noise(foamPos*2.79+froth*1.3))*(1.-smoothstep(5.,15.,surfaceAt));
    foamMask*=mix(1.,.38+lace+.92*fizz,near);
    foamMask+=near*wake*(.29+.64*lace+.66*fizz);
    float luminous=(.08+.92*(1.-sun))*(.33+.67*waterDrift.z);
    tide+=vec3(.01,.94,.79)*luminous*near*(wake+.42*crestLight)*(.18+.68*lace+.71*fizz);
   }
   tide+=vec3(.84,.94,.99)*foamMask*(.28+.54*windSea.z)*(.26+.74*sun);
   tide+=vec3(.99,.89,.71)*pow(max(.0,mirrorRay.y),10.)*.12*sun;
   if(weatherFront.z>.001){
    // The narrow reflected band breaks across each wave normal.
    float shimmer=exp(-abs(mirrorRay.y-.16)*8.)*(.25+.75*chopB);
    tide+=vec3(.045,.31,.23)*shimmer*weatherFront.z*(1.-weatherFront.y);
   }
   // The water plane occludes submerged schools before the exposed body.
   // Projecting at each texel keeps the horizon level during an orbital drag.
   float nearBody=1.-smoothstep(8.,15.,eyeZ);
   float transmit=.39*nearBody*exp(-max(0.,eyeZ-surfaceAt)*.72);
   c=mix(c,tide,wetRay*crossing*(1.-transmit)*(1.-crawl));
   float footprint=smoothstep(min(hull.x,hull.y)-.09,min(hull.x,hull.y)+.05,q.x)
                 *(1.-smoothstep(max(hull.x,hull.y),max(hull.x,hull.y)+.14,q.x));
   float contact=footprint*(1.-smoothstep(.14,1.31,airHeight));
   float film=smoothstep(-.006,.021,delta)*(.22+.78*contact);
   vec2 p=vec2(q.x*21.+travel*.21,max(.001,delta)*109.+t*.73);
   float ripple=noise(p+noise(p*.41+t*.31)*1.34);
   float glitter=noise(p*vec2(3.4,2.3)+vec2(t*.71,ripple*3.));
   vec2 rp=vec2(uv.x+.020*(ripple-.5),clamp(horizon+delta*.71+.024*(ripple-.4)+.007*glitter,.002,.998));
   vec3 refl=texture2D(source,rp).rgb;
   vec3 trans=texture2D(source,vec2(q.x+.012*(ripple-.5),q.y+.006*(ripple-.5))).rgb;
   float fresnel=clamp(.16+.52*exp(-max(0.,delta)*13.)+.16*ripple,0.,.8);
   float seaAge=max(.013,delta);
   vec2 sw=vec2((q.x-.5)*aspect*2.9/seaAge+.36*travel,1.06/seaAge-.53*t);
   float chop=noise(sw+vec2(1.39*ripple+t*.14,glitter*.25));
   float foamLine=smoothstep(.80,.965,.55*chop+.28*ripple+.27*glitter);
   float glaze=pow(clamp(.26*ripple+.74*chop,0.,1.),4.);
   refl=mix(refl,vec3(.161,.386,.532)+vec3(.84,.70,.42)*glaze*sun,.23+.21*(1.-exp(-seaAge*11.)));
   vec3 sea=mix(trans*vec3(.38,.71,.83)+vec3(.01,.102,.133),refl*vec3(.65,.86,.93),fresnel);
   sea+=vec3(.22,.37,.41)*smoothstep(.72,.92,ripple)*(.37+.63*sun);
   sea+=vec3(.55,.75,.79)*(.53*foamLine+.12*glaze)*(.43+.57*sun);
   sea+=vec3(.27,.55,.59)*exp(-seaAge*53.)*(.35+.32*chop);
   float gold=exp(-abs(q.x-sunx)*8.)*sun;
   float sparkle=smoothstep(.59,.81,.48*ripple+.52*glitter);
   sea+=vec3(1.,.75,.41)*gold*(.068+sparkle*.88);
   // Broad spreading wake from the projected bow. Foamy patches break up
   // as they spread out, so the water stays attached in the orbit camera.
   float span=hull.x-hull.y,side=sign(span);
   float away=(hull.x-q.x)*side*aspect;
   float band=delta-.009-.063*max(0.,away);
   float crest=abs(band+.011*(ripple-.5));
   float foam=exp(-crest*76.)*smoothstep(-.04,.04,away)*exp(-max(0.,away)*1.7)*smoothstep(.014,.09,abs(span));
   sea+=vec3(.86,.98,.98)*foam*(.12+.78*smoothstep(.39,.75,glitter))*(.38+.62*sun);
   sea+=vec3(.71,.92,.96)*splash*exp(-abs(delta-.058*(1.-splash))*18.)*(.22+.71*glitter);
   sea=mix(sea,tide,wetRay*(.48+.45*(1.-nearBody)));
   float wakeBand=exp(-abs(delta-.006)*111.)*(.12+.36*chopB);
   sea+=vec3(.56,.92,.93)*wakeBand*foamLine;
   c=mix(c,sea,film*crossing*mix(wetRay,1.,crawl));
   float innerWake=exp(-abs(delta+.007*(glitter-.5))*185.)*(.16+.45*chopA);
   float wakeBow=exp(-abs(away+.02-.055*sin(delta*46.)) * 22.)*exp(-abs(delta)*11.);
   float wakeFluke=exp(-abs((hull.y-q.x)*aspect-.026*sin(delta*41.)) * 13.)*exp(-abs(delta)*8.);
   float feather=.74*innerWake+.61*foamLine*(wakeBow+wakeFluke)+.35*foam;
   c+=vec3(.71,.95,.90)*crossing*contact*feather*wetRay;
   // A single expanding impact ring stays in the water under a breach.
   vec2 wet=vec2((q.x-hull.y)*aspect,delta*3.07);
   float eruption=exp(-abs(length(wet)-.16-.18*(1.-splash))*43.);
   c+=vec3(.64,.85,.87)*splash*eruption*(.27+.73*chopB);
   if(airHeight>.08){
    vec2 shadePt=vec2((q.x-.5*(hull.x+hull.y))*aspect,delta-.062);
    c*=1.-.25*exp(-dot(shadePt*vec2(3.1,14.),shadePt*vec2(3.1,14.)))*wetRay;
   }
   if(breath>.01){
    vec2 plume=(uv-spout)*vec2(aspect,1.);
    float u=clamp(plume.y/.25,0.,1.);
    float fog=cloud(vec2(plume.x*28.+t*.55,plume.y*15.-t*1.53));
    float x=(plume.x+.074*u*u+.017*(fog-.5))/(.009+.054*u);
    float w=exp(-x*x)*smoothstep(0.,.023,plume.y)*(1.-smoothstep(.12,.27,plume.y));
    c+=vec3(.91,.86,.73)*w*breath*crossing*(.27+.60*fog)*(.18+.82*sun);
   }
   if(weatherFront.x>.001&&optic.x>.0){
    float rate=weatherFront.x*crossing*smoothstep(.0,.19,optic.x);
    float stopAt=min(eyeZ,cameraRay.y<-.0001?surfaceAt:180.);
    float haze=rate*(1.-exp(-stopAt*.018))*.38;
    c=mix(c,mix(vec3(.037,.089,.14),vec3(.47,.57,.64),sun),haze);
    vec2 filmUV=(uv-.5)*vec2(aspect,1.);
    float streak=.34*drops(filmUV,1.,stopAt,rate)+.49*drops(filmUV,2.,stopAt,rate);
    float rings=0.;
    if(wetRay>.001&&surfaceAt<22.)
     rings=rainRings(cameraRay.xz*surfaceAt+vec2(travel*.52,.0),surfaceAt)*wetRay*(1.-crawl);
    vec3 silver=mix(vec3(.39,.62,.80),vec3(.86,.95,.99),sun);
    c+=silver*(.57*streak*weatherSky.z+.53*rings)*rate;
   }
  }
  c=mix(c,vec3(dot(c,vec3(.24,.66,.10))),echo*.28);
  if(keep>.001){
   vec2 offset=vec2(.002*sheet,-.008*(.35+sheet));
   vec3 last=texture2D(historyLight,clamp(q+offset*melt,vec2(0.),vec2(1.))).rgb;
   c=max(c,last*keep*vec3(.962,.996,1.));
  }
  if(scanning>.5){
   vec2 off=max(stepXY*1.65,vec2(.0017/aspect,.0017));
   vec4 mist=texture2D(softLayer,uv)*4.;
   for(int k=0;k<8;k++){
    float phi=float(k)*.785398;
    vec2 dir=vec2(cos(phi),sin(phi));
    mist+=texture2D(softLayer,uv+off*dir)*1.65;
    mist+=texture2D(softLayer,uv+off*dir*2.1)*.48;
   }
   mist/=21.04;
   float penumbra=texture2D(softLayer,uv+vec2(-1.,2.)*off).a;
   float bone=smoothstep(.08,.52,min(c.r,c.g));
   c=c*(1.-.39*penumbra)*(1.-mist.a*(.91-.22*bone))+mist.rgb*1.17;
  }
  if(lattice.x>.001){
   float z=min(distanceAt(uv),29.);
   vec3 P=viewerOrigin+basis*vec3((uv-.5)*vec2(aspect,1.)*optic.y,-1.)*z;
   P.x+=travel*.4;
   P.y-=depth;
   P*=.94+.28*lattice.z;
   vec3 w=max(fwidth(P),vec3(.0001));
   vec3 coord=abs(fract(P-.5)-.5)/w;
   vec3 strokes=(1.-smoothstep(vec3(.05),vec3(1.15),coord))*(1.-smoothstep(vec3(.10),vec3(.56),w));
   float grid=max(max(strokes.x,strokes.y),strokes.z);
   float crest=.32+.68*pow(.5+.5*cos(length(P-viewerOrigin+vec3(0.,depth,0.))*.92-1.8*t),5.);
   c+=.25*lattice.x*grid*mix(vec3(.06,.36,.43),vec3(.71,.87,.93),lattice.z)*crest;
   float grey=lum(c);
   c=mix(c,vec3(smoothstep(.015,.86,grey)),lattice.y);
  }
  if(recall>=0.){
   float silver=1.-smoothstep(.21,.46,recall);
   float flare=exp(-pow(abs(recall-.115)*16.,2.));
   vec2 offset=d*.014*smoothstep(.26,.59,recall)*exp(-.9*recall);
   c.rb=mix(c.rb,vec2(texture2D(source,uv+offset).r,texture2D(source,uv-offset).b),.65*smoothstep(.22,.53,recall)*exp(-recall*.52));
   c=mix(c,vec3(smoothstep(.008,.79,lum(c))+.23*flare),silver);
  }
  gl_FragColor=vec4(c,1.);
 }`});
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),mat);plane.frustumCulled=false;fxScene.add(plane);
 const copy=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{frame:{value:null}},
  vertexShader:quad,fragmentShader:'varying vec2 q;uniform sampler2D frame;void main(){gl_FragColor=texture2D(frame,q);}'});
 function resize(w,h){
  // Tiled mobile GPUs and high-DPI screens use the edge resolve alone.
  const n=w*h<=2200000&&!matchMedia('(pointer:coarse)').matches?samples:0;
  if(n!==target.samples){target.dispose();target.samples=n}
  tissue.setSize(Math.max(1,w>>1),Math.max(1,h>>1));target.setSize(w,h);mat.uniforms.stepXY.value.set(1/w,1/h);
  for(const dst of history)dst.setSize(w,h);
  active=false;
 }
 function draw(scene,camera,dt=1/60,persist=false){
  const scan=camera.layers.isEnabled(0)&&(U.scanRadius.value>=0||U.echoReveal.value>.001);
  mat.uniforms.scanning.value=+scan;
  if(scan){
   const mask=camera.layers.mask,alpha=renderer.getClearAlpha();
   camera.layers.set(6);renderer.setClearAlpha(0);renderer.setRenderTarget(tissue);renderer.render(scene,camera);
   renderer.setClearAlpha(alpha);camera.layers.mask=mask;
  }
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  // This pass renders through an orthographic camera. Preserve the game
  // camera origin so waves stay fixed in the water while orbiting the pod.
  mat.uniforms.viewerOrigin.value.setFromMatrixPosition(camera.matrixWorld);
  const now=U.t.value;
  const retain=active&&persist&&Math.abs(now-lastTime)<1;
  mat.uniforms.historyLight.value=history[read].texture;
  mat.uniforms.keep.value=retain?Math.exp(-Math.max(.007,Math.min(.18,dt))*(3.15-1.34*U.melt.value)):0;
  plane.material=mat;renderer.setRenderTarget(persist?history[1-read]:null);renderer.render(fxScene,ortho);
  if(persist){
   read=1-read;copy.uniforms.frame.value=history[read].texture;
   plane.material=copy;renderer.setRenderTarget(null);renderer.render(fxScene,ortho);
  }
  active=persist;lastTime=now;
 }
 return {resize,draw,weather,dispose(){tissue.dispose();target.dispose();for(const dst of history)dst.dispose();plane.geometry.dispose();mat.dispose();copy.dispose()}};
}
