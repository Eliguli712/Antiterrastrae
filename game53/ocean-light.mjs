// Optical water column, with underwater single-scatter integration and a grazing waterline.
import * as T from '../design/megalodon/vendor/three.module.js';
const quad=`varying vec2 q;
void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}`;
export function atmosphere(U,common){
 const m=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:U,vertexShader:quad,fragmentShader:common+`
 varying vec2 q;
 uniform float aspect,angle,crossing;
 uniform mat3 basis;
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
  vec3 D=normalize(basis*vec3(d*.788,-1.));
  vec3 L=normalize(vec3(.24+.40*sin(angle*.88),.81,-.35+.21*cos(angle)));
  float y=uv.y,night=1.-sun;
  vec2 light=vec2(.64+.197*sin(angle+.2)+.017*sin(t*.075),1.126);
  vec2 ray=(uv-light)*vec2(aspect,1.);
  float dist=length(ray),fan=ray.x/max(.051,-ray.y);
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
  band+=vec3(.37,.76,.80)*shafts*.52;
  // Nearly vertical columns are very faint close to the seafloor.
  float strand=noise(vec2((uv.x+.021*y)*33.+travel*.036,t*.067));
  band+=lightColor*pow(strand,8.)*.27*smoothstep(.13,1.,y);
  // Project a rippled surface onto rays travelling up out of the water.
  float h=max(.01,y-.64);
  vec2 sea=vec2((uv.x-.50)*aspect/h,1./h)*vec2(2.1,2.45)+vec2(travel*.21,t*.082);
  float r=noise(sea*.69+vec2(t*.2,0.));
  float tex=cloud(sea*1.53+r*1.64+vec2(.11*t,.014*t));
  float reflection=smoothstep(.53,.79,tex)*.65+.3*smoothstep(.66,.84,r);
  float surface=smoothstep(.69,.957,y)*exp(-depth*.023);
  band=mix(band,band*(.42+tex*.94)+vec3(.63,.87,.80)*reflection*(.58+glow),surface);
  float fold=1.-smoothstep(.0,.073,abs(tex-.56));
  band+=surface*fold*fold*vec3(.33,.40,.37)*(.45+.65*glow);
  vec3 c=band*shade+vec3(.003,.012,.031)*night;
  c=mix(c,c*vec3(.69,.82,1.36),night*.85);
  // Above the water the sun and stars replace the underwater scattering field.
  if(crossing>.001){
   float waves=sin(uv.x*24.+t*1.7)*.005+noise(vec2(uv.x*65.+travel*.35,t*.55))*.009;
   float horizon=.57+waves+.05*D.y;
   float air=smoothstep(horizon-.001,horizon+.002,y);
   float height=max(0.,y-horizon);
   vec3 airSky=mix(vec3(1.,.697,.433),vec3(.049,.355,.554),smoothstep(0.,.48,height));
   float sunDisk=length((uv-vec2(light.x,.74))*vec2(aspect,1.));
   airSky+=vec3(1.,.78,.37)*(.82*exp(-sunDisk*10.)+.85*(1.-smoothstep(.025,.029,sunDisk)));
   float vapour=cloud(vec2(uv.x*3.5+.016*t,height*14.+1.33));
   float cloudEdge=smoothstep(.52,.63,vapour)*smoothstep(.021,.10,height);
   airSky=mix(airSky,vec3(.13,.29,.38)+vec3(.91,.72,.54)*(1.-smoothstep(.59,.82,vapour)),.64*cloudEdge);
   airSky+=vec3(.98,.63,.29)*exp(-sunDisk*4.)*max(0.,.56-vapour);
   airSky=mix(vec3(.011,.036,.082)+vec3(.23,.44,.47)*exp(-height*12.)+vec3(stars(d+angle*.07,1.)*.85),airSky,sun);
   float below=max(.002,horizon-y);
   vec2 wavefield=vec2(d.x*.56/below+travel*.43,t*.36+.67/below);
   float water=cloud(wavefield+noise(wavefield*.41+t*.25));
   vec3 seaSky=mix(vec3(.009,.11,.16),vec3(.11,.51,.53),water)*(.33+.67*sun);
   seaSky+=smoothstep(.55,.86,water)*vec3(.94,.80,.60)*(.29+sun*.8)*exp(-abs(uv.x-light.x)*10.);
   seaSky+=vec3(.8,.88,.92)*.4*exp(-below*60.);
   c=mix(c,mix(seaSky,airSky,air),crossing);
  }
  float outer=clamp(.8*deep+.48*night+.35*echo,0.,1.);
  vec2 sphere=d+vec2(.035*angle+t*.0025,.008*sin(t*.09));
  if(outer>.06){
   c+=vec3(.58,.89,1.)*(stars(sphere,1.)+.35*stars(sphere,1.7))*outer*smoothstep(.17,.69,y);
   // An imagined gravitational caustic appears in the sensory field in deep water.
   vec2 center=vec2(.706+.075*sin(angle+t*.019),.735+.022*sin(.16*t));
   vec2 a=(q-center)*vec2(aspect,1.);
   float R=length(a),bend=atan(a.y,a.x);
   float disc=exp(-abs(length(a*vec2(1.,3.4))-.088)*95.);
   float lens=.50*exp(-abs(R-.063)*150.)+.19*exp(-R*11.);
   vec3 hot=mix(vec3(.49,.78,.96),vec3(.99,.66,.39),.5+.5*sin(bend+.3));
   c+=hot*(lens+disc*(.41+gravity))*(.54+.46*noise(vec2(bend*6.-t*.2,R*17.)))*rift;
   c*=1.-.997*rift*(1.-smoothstep(.047,.060,R));
   c+=vec3(.36,.62,.76)*rift*exp(-abs(R-.055)*455.);
   c+=rift*vec3(.56,.17,.06)*gravity*exp(-abs(R-.079)*88.)*(.5+.5*cos(8.*bend+t*.6));
  }
  c+=deep*vec3(.018,.042,.081)*pow(1.-abs(sin(uv.x*4.+uv.y*2.+t*.056)),2.);
  c*=1.-.63*pow(length((uv-.5)*vec2(1.16,.97)),2.);
  c+=vec3(.006)*(hash(gl_FragCoord.xy)-.5);
  c=mix(c,c.bgr*vec3(.88,.84,1.21)+vec3(.06,.1,.22),echo*.6);
  gl_FragColor=vec4(c,1.);
 }`});
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),m);mesh.frustumCulled=false;mesh.renderOrder=-1000;return mesh;
}
export function refraction(U,renderer,common){
 const target=new T.WebGLRenderTarget(2,2,{depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const fxScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{...U,source:{value:target.texture},stepXY:{value:new T.Vector2()}},
 vertexShader:quad,fragmentShader:common+`
 varying vec2 q;uniform sampler2D source;uniform vec2 stepXY,hull,spout;
 uniform float aspect,crossing,waterline,breath;
 void main(){
  vec2 d=q-.5,uv=q;float r=length(d*vec2(aspect,1.));
  float layer=exp(-abs(depth-76.)*.024)+.69*exp(-abs(depth-510.)*.014);
  float pulse=exp(-abs(r-.39*ping)*52.)*step(0.,ping)*exp(-ping*.7);
  float wave=sin(d.y*66.+t*.54+4.*sin(d.x*4.+t*.31));
  float thermal=.26+layer*.93;
  uv+=.00122*thermal*vec2(wave,sin(d.x*41.+t*.69+wave));
  uv+=d*(pulse*.035+hit*.023+echo*.009*sin(44.*r-t*3.6));
  vec2 lens=(q-vec2(.706+.075*sin(viewAngle+t*.019),.735+.022*sin(.16*t)))*vec2(aspect,1.);
  uv+=rift*lens*clamp((.00035+.0011*gravity)/(dot(lens,lens)+.003),0.,.32);
  vec3 c=texture2D(source,uv).rgb;
  vec3 cx=texture2D(source,uv+vec2(stepXY.x,0.)*1.75).rgb;
  vec3 cy=texture2D(source,uv+vec2(0.,stepXY.y)*1.75).rgb;
  float edge=clamp(length(c-cx)+length(c-cy),0.,1.);
  vec3 halo=(cx+cy+texture2D(source,uv-stepXY*2.).rgb)*.333;
  c+=max(halo-.64,vec3(0.))*.23;
  c+=pulse*vec3(.16,.78,.84)*(.36+edge*2.);
  float polar=.5+.5*cos(2.*atan(d.y,d.x)+t*.25+r*3.);
  c=mix(c,c*mix(vec3(.74,1.,1.25),vec3(1.06,1.19,.93),polar),deep*.65);
  c+=vec3(.20,.81,.89)*edge*(deep*.33+echo*.56+max(0.,1.-.58*ping)*.49*step(0.,ping));
  c+=vec3(.85,.59,.26)*hit*.15*max(0.,r-.13);
  // Waterline is projected through the current camera. Split the image into
  // transmitted underwater light, Fresnel reflection, and the air-side view.
  if(crossing>.001){
   float horizon=waterline+.008*sin(14.*q.x+t*1.65)+.003*sin(q.x*59.-t*.63);
   horizon+=.008*(noise(vec2(79.*q.x+t*1.35,t*.91))-.5);
   float delta=horizon-q.y;
   float film=smoothstep(-.002,.008,delta);
   vec2 p=vec2(q.x*21.+travel*.21,max(.001,delta)*109.+t*.73);
   float ripple=noise(p+noise(p*.41+t*.31)*1.34);
   float glitter=noise(p*vec2(3.4,2.3)+vec2(t*.71,ripple*3.));
   vec2 rp=vec2(uv.x+.020*(ripple-.5),clamp(horizon+delta*.71+.024*(ripple-.4)+.007*glitter,.002,.998));
   vec3 refl=texture2D(source,rp).rgb;
   vec3 trans=texture2D(source,vec2(q.x+.012*(ripple-.5),q.y+.006*(ripple-.5))).rgb;
   float fresnel=clamp(.17+.43*exp(-max(0.,delta)*13.)+.15*ripple,0.,.8);
   vec3 sea=mix(trans*vec3(.38,.71,.83)+vec3(.01,.102,.133),refl*vec3(.65,.86,.93),fresnel);
   sea+=vec3(.22,.37,.41)*smoothstep(.72,.92,ripple)*(.37+.63*sun);
   float gold=exp(-abs(q.x-.69)*8.)*sun;
   float sparkle=smoothstep(.59,.81,.48*ripple+.52*glitter);
   sea+=vec3(1.,.75,.41)*gold*(.068+sparkle*.88);
   // Broad spreading wake from the projected bow. Foamy patches break up
   // as they spread out, so the water stays attached in the orbit camera.
   float span=hull.x-hull.y,side=sign(span);
   float away=(hull.x-q.x)*side*aspect;
   float band=delta-.009-.063*max(0.,away);
   float crest=abs(band+.011*(ripple-.5));
   float foam=exp(-crest*76.)*smoothstep(-.04,.04,away)*exp(-away*1.7)*smoothstep(.014,.09,abs(span));
   sea+=vec3(.86,.98,.98)*foam*(.12+.78*smoothstep(.39,.75,glitter))*(.38+.62*sun);
   sea+=vec3(.71,.92,.96)*splash*exp(-abs(delta-.058*(1.-splash))*18.)*(.22+.71*glitter);
   c=mix(c,sea,film*crossing);
   c+=vec3(.71,.95,.90)*crossing*exp(-abs(delta)*322.)*(.16+.44*ripple);
   if(breath>.01){
    vec2 plume=(uv-spout)*vec2(aspect,1.);
    float u=clamp(plume.y/.25,0.,1.);
    float fog=cloud(vec2(plume.x*28.+t*.55,plume.y*15.-t*1.53));
    float x=(plume.x+.074*u*u+.017*(fog-.5))/(.009+.054*u);
    float w=exp(-x*x)*smoothstep(0.,.023,plume.y)*(1.-smoothstep(.12,.27,plume.y));
    c+=vec3(.91,.86,.73)*w*breath*crossing*(.27+.60*fog)*(.18+.82*sun);
   }
  }
  c=mix(c,vec3(dot(c,vec3(.24,.66,.10))),echo*.28);
  gl_FragColor=vec4(c,1.);
 }`});
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),mat);plane.frustumCulled=false;fxScene.add(plane);
 return {resize(w,h){target.setSize(w,h);mat.uniforms.stepXY.value.set(1/w,1/h);},
  draw(scene,camera){renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(fxScene,ortho)},
  dispose(){target.dispose();plane.geometry.dispose();mat.dispose()}};
}
