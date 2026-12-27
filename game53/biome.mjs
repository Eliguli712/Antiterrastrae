import {links,bells,feeders,bindColony} from './colony.mjs';
import {forms,position,allowed} from './medusae.mjs';
import * as T from '../design/megalodon/vendor/three.module.js';
// Lantern colonies, translucent medusae and fictional shelf ruins. All positions
// are in the player's local volume. No sprites or baked video.
export function createBiome(U,common){
 const group=new T.Group(),arches=new T.Group(),jellies=gelatin(U,common),tmp=new T.Object3D();
 group.add(jellies.group,arches);
 const stone=new T.ShaderMaterial({uniforms:U,vertexShader:`varying vec3 p,n,b;
 void main(){b=position;p=(instanceMatrix*vec4(position,1.)).xyz;n=normalize(mat3(instanceMatrix)*normal);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:common+`
 varying vec3 p,n,b;
 void main(){
  float grain=noise(vec2(p.x+p.z,p.y)*3.2)+.35*noise(p.xy*24.);
  float seam=pow(2.*min(max(abs(b.x),abs(b.y)),max(abs(b.x),abs(b.z))),12.);
  float l=.27+.69*max(0.,dot(n,normalize(vec3(.33,.92,.3))));
  vec3 stone=mix(vec3(.09,.18,.20),vec3(.48,.42,.22),grain*.64)*l;
  stone+=vec3(.1,.39,.35)*caustic(p.xy*.29)*l+vec3(.1,.43,.39)*seam*smoothstep(.82,1.2,grain);
  gl_FragColor=vec4(veil(stone,length(p-cameraPosition),.12),1.);
 }`});
 const blocks=new T.InstancedMesh(new T.BoxGeometry(),stone,140);let count=0;
 function add(x,y,z,a,w,h,d){
  tmp.position.set(x,y,z);tmp.rotation.set(.02*Math.sin(count),.04*Math.cos(count),a);
  tmp.scale.set(w,h,d);tmp.updateMatrix();blocks.setMatrixAt(count++,tmp.matrix);
 }
 for(let row=-2;row<=2;row++){
  const cx=row*7,z=-8+2*Math.sin(row*2.1);
  for(const s of [-1,1])for(let i=0;i<8;i++)add(cx+2.81*s,i*.93+.43,z,0,i===7||i<2?1.44:.92,.91,1.41);
  for(let i=0;i<11;i++){
   const a=(i+.5)*Math.PI/11;
   if(row===1&&i<4)continue;
   add(cx+2.8*Math.cos(a),7.43+2.8*Math.sin(a),z,a,1.08,.76,1.32)
  }
 }
 blocks.count=count;arches.add(blocks);
 // Fading tracer filaments. Use a body-of-revolution approximation for the
 // pressure coefficient, and the measured in-game speed, wave state and turn.
 U.flowScan={value:new T.Vector4()};
 const positions=[];
 for(let i=0;i<70;i++)for(let k=0;k<68;k++)for(let e=0;e<2;e++)positions.push(i,(k+e)/68,i*.61803399%1);
 const trails=new T.BufferGeometry();trails.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 const lines=new T.LineSegments(trails,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform vec4 flowScan;uniform float depth,t,flowEnvelope;varying vec4 tint;
 void main(){
  float k=position.x,h=position.y,a=k*2.39996;
  float x=9.-19.*fract((flowScan.w+k*1.426)/19.)+h*3.45;
  float core=exp(-.13*(x-.2)*(x-.2)),wake=smoothstep(1.,6.,-x);
  float r=.89+1.62*position.z+.48*core;
  float spin=flowScan.z*wake*sin(x*1.31+t*2.+a);
  vec3 p=vec3(x,r*cos(a+spin),r*sin(a+spin));
  float dp=exp(-1.25*(x-3.29)*(x-3.29))-.83*core;
  float m=flowScan.x<1.5?.22+.47*core+.21*flowScan.y:flowScan.x<2.5?.5+.49*dp:.08+.88*abs(spin);
  vec3 dye=mix(vec3(.11,.42,1.),vec3(.04,1.,.77),smoothstep(.06,.55,m));
  dye=mix(dye,vec3(1.,.32,.075),smoothstep(.57,.96,m));
  tint=vec4(dye,flowEnvelope*(1.-h*h)*.41*smoothstep(0.,.5,depth-p.y)*(1.-smoothstep(5.,8.8,abs(x))));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`}));
 lines.frustumCulled=false;group.add(lines);
 function update(s){
  const t=U.t.value,d=U.travel.value;
  arches.visible=!s.crawling&&!s.river&&s.depth>4&&s.depth<72&&(s.shelf||s.kelp>.4);
  arches.position.set(-Math.sin(d*.05)*4,-U.floorGap.value-.2,0);
  jellies.update(s,t);
  lines.visible=U.flowEnvelope.value>.004&&(s.flowView!==3||s.turbulent!==false);
  if(lines.visible)U.flowScan.value.set(s.flowView||U.flowScan.value.x,Math.min(1,s.speed/10),s.shearProxy??.38,+d*.75);
 }
 return {group,update,drifters:jellies.group}
}
// Parametric organisms. Mesh parameters (circumferential or transverse,
// attachment-to-tip, organ index) stay attached to the tissue as it pulses.
// MBARI references: giant-phantom-jelly, deep-sea-crown-jelly, red-siphonophore,
// Biodiversity and Biooptics 2020 Expedition log 1. Light from intercepted sonar
// is the game's sensory overlay. Sizes in the foreground are enlarged for clarity.
function gelatin(U,common){
 const group=new T.Group();
 const colony=`
 const float bells=${bells}.,feeders=${feeders}.;
 `;
 const vertex=common+`
 uniform float beat,activity;
 varying vec3 W,coord;
 const float tau=6.2831853;
 vec2 unitDir(float a){return vec2(cos(a),sin(a));}
 #if ORGAN==5 || ORGAN==6
 ${colony}
 uniform vec3 axis[${links+1}];
 vec3 stem(float f){
  float u=clamp(f*${links}.,0.,${links}.-.001);int i=int(u);
  return mix(axis[i],axis[i+1],fract(u));
 }
 mat3 socket(float f){
  vec3 t0=normalize(stem(f+.5/${links}.)-stem(f-.5/${links}.));
  vec3 s0=normalize(cross(vec3(0.,1.,0.),t0));
  return mat3(s0,cross(t0,s0),t0);
 }
 float feedingSite(float k){return .125+.875*(k+.65)/feeders;}
 // The tentacle departs from the base of its polyp. All branches sample
 // exactly the same animated backbone as the main strand.
 vec3 root(float k){return vec3(.012*sin(2.4*k),-.019,0.);}
 #if ORGAN==6
 vec3 filament(float k,float u){
  float phase=.44*k-.61*beat,side=sin(2.4*k);
  float flex=.5+.5*sin(phase+.9*side);
  float drop=(.82+1.54*fract(.613*k+.37))*(1.-.33*activity*flex*flex);
  float wave=phase+4.7*u+.46*sin(2.9*k+8.*u);
  vec3 dir=vec3(.38*side+.16*sin(wave),-.89+.08*flex,.21+.24*cos(.8*wave));
  dir.x+=.16*drift+.17*u*cos(1.21*wave);
  return root(k)+drop*u*dir;
 }
 #endif
 #endif
 void main(){
  coord=position;
  float a=position.x*tau,y=position.y,j=position.z,b=beat;
  float h=0.,r=0.;
  vec3 p=vec3(0.);
  #if ORGAN==0
   // Smooth central umbrella and a pleated, rolled-under margin; no tentacles.
   float skirt=smoothstep(.36,.99,y);
   float lat=2.17*y;
   h=.77*cos(lat)+skirt*(.052*sin(16.*a-.74*b)+.04*sin(8.*a+b));
   r=sin(lat)*(1.+.025*cos(a*8.)+skirt*.048*cos(a*16.-y*3.));
   r*=.985+.096*sin(b-y*1.74);
   p=vec3(unitDir(a)*r,h+.075*cos(b-y*2.4)).xzy;
  #elif ORGAN==1
   // Four oral sheets attached at the manubrium with travelling folds.
   float u=position.x*2.-1.,theta=tau*(j+.48)*.25;
   float f=y*15.-b+j*1.71;
   float w=(.063+.39*smoothstep(0.,.34,y))*(1.-.94*pow(y,3.2));
   float twist=theta+.6*sin(f*.59)+.58*y+.17*sin(b);
   float edge=pow(abs(u),3.);
   vec2 normal=unitDir(twist),across=vec2(-normal.y,normal.x);
   vec2 center=unitDir(theta)*(.11+.69*smoothstep(.0,.45,y));
   center+=y*vec2(-.82+.43*sin(f*.44),.53*cos(f*.42+.5));
   center+=sin(f)*.16*y*normal;center.x+=.33*y*sin(.58*t-y*7.);
   float flounce=sin(28.*y+u*5.+j-b)+.32*cos(57.*y+u*13.-b*2.);
   vec2 sheet=center+w*(u*across*(1.+edge*.16*flounce)+normal*(.35*cos(u*4.+f*.82)+.4*edge*flounce));
   h=.13-y*(5.65+.39*sin(j*4.5))+.08*cos(f)*y+.085*edge*flounce*y;
   p=vec3(sheet,h).xzy;
  #elif ORGAN==2
   // Atolla: steep crown, coronal furrow and marginal lappets.
   r=(.61*sin(1.57*min(1.,y/.52))+.38*smoothstep(.56,1.,y)-.078*exp(-420.*(y-.55)*(y-.55)));
   r*=1.+.08*sin(2.*b-3.*y)+.065*cos(22.*a)*smoothstep(.68,1.,y);
   h=.55-.48*smoothstep(.03,.52,y)-.27*smoothstep(.55,1.,y)+.04*cos(22.*a)*y;
   p=vec3(unitDir(a)*r,h).xzy;
  #elif ORGAN==3
   float ang=tau*j/22.,u=position.x-.5;
   float L=j<.5?7.5:.46+.42*fract(j*.712);
   vec2 c=unitDir(ang);
   float wave=b*1.62-3.*y*L+ang;
   vec2 trail=c*((1.+.08*sin(2.*b-3.))+.49*y+.11*sin(wave)*y);
   trail.x+=L*y*y*(.31+.17*sin(.42*wave));
   r=j<.5?.035:.028;
   p=vec3(trail+u*r*unitDir(ang+1.1),-.18-y*L*(.9+.07*sin(wave*.55))).xzy;
  #elif ORGAN==4
   // An ovoid ctenophore with eight meridional tracks of beating comb plates.
   float lat=3.14159*y;
   r=sin(lat)*(.68+.032*cos(8.*a))*(1.+.048*cos(b*1.09-lat*2.));
   p=vec3(unitDir(a)*r,cos(lat)).xzy;
  #elif ORGAN==5
   if(j==0.){
    // Gas float and narrow neck at the leading end of the stem.
    r=.138*sin(3.14159*y)*(1.25-.54*y);
    p=stem(0.)+socket(0.)*vec3(unitDir(a)*r,(y-1.)*.53);
   }else if(abs(j)<=bells){
    // Two offset rows of nectophores. Negative indices mark the inner
    // nectosac, pulled into the same opening as the outer bell.
    float k=abs(j),f=k*.125/bells,mature=smoothstep(0.,.066,f);
    float z=j<0.?.19+.81*y:y;
    float pulse=.5+.5*cos(beat*2.4-.63*k-.81*z+.26*sin(2.4*k));
    float squeeze=pulse*pulse*pulse;
    float size=.141+.061*mature;
    float angle=1.31+.44*sin(.24*k-.33*b)+3.14159*mod(k,2.);
    vec2 outwards=unitDir(angle),lateral=vec2(-outwards.y,outwards.x);
    float wall=j<0.?sin(2.33*y)*(.67+.15*y):sin(2.33*z);
    r=wall*(1.-.27*squeeze)*(1.+.069*cos(4.*a));
    float tilt=1.19+.4*(1.-mature)+.092*sin(b-.45*k);
    float collar=1.-smoothstep(.0,.26,z);
    float reach=(.14+tilt*sqrt(z)-.17*z*z)*(1.-collar);
    if(j>0.)r+=.17*collar;
    vec2 bell=outwards*(reach+.86*r*cos(a))+lateral*r*sin(a);
    h=(z-.36)*(1.98+.14*squeeze)-.39*r*cos(a);
    p=stem(f)+socket(f)*vec3(bell,h)*size;
   }else{
    float id=j-bells-1.,k=mod(id,feeders),f=feedingSite(k);
    float phase=.44*k-.61*beat,turn=sin(2.4*k);
    vec3 local;
    if(id<feeders){
     // Contractile feeding polyp with a short neck and lobed stomach.
     float swell=sin(3.14159*y),flex=sin(phase+3.*y);
     r=(.015+.057*swell*swell)*(.94+.13*flex+.1*cos(3.*a));
     h=y*(.263+.055*cos(phase)+.058*turn);
     local=root(k)+vec3(h*(.61*turn+.24*flex)+r*cos(a),-h,.53*h+r*sin(a));
    }else{
     // Curved protective bracts overlap along the stem like glass leaves.
     float side=id<2.*feeders?-1.:1.,u=position.x*2.-1.;
     float blade=sin(3.14159*y),tilt=.22*sin(phase+side+y*3.);
     float span=.13+.021*turn;
     local=vec3(side*span*(y+.48*blade-.43*u*u*blade),
                span*(u*blade+.68*y+tilt*y),y*(.29+.05*turn)-.04);
    }
    p=stem(f)+socket(f)*local;
   }
  #elif ORGAN==6
   if(j<.5){
    vec2 d=unitDir(a)*(.032+.005*cos(beat-y*28.));
    p=stem(y)+socket(y)*vec3(d,0.);
   }else{
    float k=mod(j-1.,feeders),f=feedingSite(k),branch=floor((j-1.)/feeders);
    vec3 strand=filament(k,branch==0.?y:branch*.2);
    if(branch>0.){
     float wave=.8*b-2.4*k+3.36*branch-3.8*y;
     strand+=y*vec3(.125*cos(wave),-.107+.044*sin(wave),.115*sin(wave));
    }
    p=stem(f)+socket(f)*strand;
    // Open a narrow ribbon across the view so the curtain stays legible
    // even where the stem turns away from the camera.
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*mat3(modelMatrix);
    float width=branch==0.?.032*(1.-.67*y):.013*(1.-.48*y);
    p+=right*(position.x-.5)*width;
   }
  #elif ORGAN==7
   // Ciliated planula with an asymmetric, gently curving long axis.
   float lat=3.14159*y;
   r=.46*sin(lat)*(.78+.46*y);
   p=vec3(unitDir(a)*r,cos(lat)).xzy;
   p.x+=.14*sin(b-3.*y)*y;
  #elif ORGAN==8
   // Eight bifurcating ephyra lappets, with the notch at each rhopalium.
   float lobe=pow(.5+.5*cos(8.*a),.49);
   float split=pow(.5+.5*cos(8.*a),14.);
   r=y*(.34+.77*lobe-.23*split);
   p=vec3(unitDir(a)*r*(.89+.1*sin(b-y)),.09-y*y*(.16+.24*cos(b-1.6*y))).xzy;
  #elif ORGAN==9
   r=sin(1.73*y)*(1.+.032*cos(16.*a)*y+.12*sin(b-2.*y));
   p=vec3(unitDir(a)*r,.48*cos(1.73*y)+.093*cos(b-y*2.4)).xzy;
  #elif ORGAN==10 || ORGAN==12
   float lat=2.09*y;
   float contractions=activity*.12*sin(b-1.72*y);
   r=sin(lat)*(.96+contractions+.024*cos(16.*a));
   h=cos(lat)*(ORGAN==10?.91:.64)+.05*activity*cos(b-y);
   p=vec3(unitDir(a)*r,h).xzy;
  #elif ORGAN==11 || ORGAN==13
   float ang=tau*j/(ORGAN==11?32.:48.);
   float longArm=mod(j,2.);
   float L=ORGAN==11?.41+1.56*longArm:.32+.39*fract(j*.67);
   float rad=sin(2.09)*(.96+activity*.12*sin(b-1.72)+.024*cos(16.*ang));
   float ext=ORGAN==11?1.-.61*activity:.42;
   vec2 arm=unitDir(ang)*(rad+L*ext*y+.08*y*sin(b+ang-5.*y));
   arm+=unitDir(ang+1.57)*((position.x-.5)*.044*(1.-y*.91)+.15*y*y*sin(ang+b-3.*y));
   p=vec3(arm,cos(2.09)*(ORGAN==11?.91:.64)+.05*activity*cos(b-1.)-y*L*(.99-.75*ext)+.09*sin(b-6.*y)*y).xzy;
  #endif
  W=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`;
 const fragment=`
 uniform float t,ping,echo,depth,floorGap,fader,beat;
 ${colony}
 varying vec3 W,coord;
 const float tau=6.2831853;
 float gleam(float x,float thin){
   float a=abs(fract(x+.5)-.5);
   return (1.-smoothstep(thin*.25,thin+fwidth(x),a))*min(1.,.36/max(.001,fwidth(x)));
 }
 void main(){
  vec3 n=normalize(cross(dFdx(W),dFdy(W)));
  vec3 v=normalize(cameraPosition-W);
  float rim=pow(clamp(1.-abs(dot(n,v)),0.,1.),2.);
  float a=coord.x*tau,y=coord.y,j=coord.z;
  float wake=exp(-1.7*abs(length(W-vec3(2.,.25,0.))-ping*14.));
  float lift=.36+.64*abs(dot(n,normalize(vec3(-.35,.84,.4))));
  vec3 spectral=.55+.45*cos(vec3(0.,2.09,4.18)+3.2*rim+8.*y+t*1.16+1.3*sin(a));
  float alpha=.3,hot=0.;
  vec3 col=vec3(.1,.5,.8);
  #if ORGAN==0
   float edge=smoothstep(.939,1.,y);
   float vein=gleam(16.*coord.x+.065*sin(y*17.+t),.07)*smoothstep(.1,.45,y);
   float fold=pow(max(0.,cos(8.*a)),5.)*sin(3.14*y);
   float lace=gleam(y*26.+.24*sin(a*16.),.08)*smoothstep(.65,.95,y);
   col=mix(vec3(.19,.025,.095),vec3(.78,.13,.25),lift*.8+fold*.21);
   hot=.27*vein+.8*edge+.25*lace;
   alpha=.66+.22*rim+hot*.24;
  #elif ORGAN==1
   float side=abs(coord.x*2.-1.);
   float stria=gleam(19.*coord.x+.18*sin(18.*y-2.*t+j),.065);
   float edge=smoothstep(.86,1.,side);
   col=mix(vec3(.3,.022,.105),vec3(.91,.17,.23),lift*(.74+.2*sin(y*14.-t+j)));
   hot=.15*stria+.58*edge+.17*pow(max(0.,cos(5.*a+8.*y-t*.72)),7.);
   alpha=(.52+.16*rim+.25*edge)*(1.-smoothstep(.83,1.,y));
  #elif ORGAN==2
   float arc=pow(.5+.5*cos(a*2.-6.*t),8.);
   float ring=gleam(y-.56,.044)+gleam(y-.94,.032);
   float rimDots=gleam(coord.x*22.,.17)*smoothstep(.67,.96,y);
   col=vec3(.86,.067,.103)*(.38+.64*lift)+vec3(.26,.63,.98)*arc*ring;
   hot=.63*ring+.9*rimDots+.28*gleam(coord.x*11.,.084)*y;
   alpha=.62+.34*arc;
  #elif ORGAN==3
   col=vec3(.84,.16,.29);hot=.47;alpha=.67*(1.-y);
  #elif ORGAN==4
   float row=gleam(coord.x*8.,.091)*sin(3.14*y);
   float beat=gleam(y*48.-t*3.9+.5*cos(4.*a),.31);
   spectral=.56+.44*cos(vec3(0.,2.09,4.18)+13.*y+1.3*cos(a*3.)+5.*rim-3.1*t);
   col=vec3(.054,.42,.66)+row*spectral;
   hot=row*(.95+.92*beat)+.19*gleam(coord.x*8.+.5,.045);
   alpha=.11+.54*rim+.86*row;
  #elif ORGAN==5
   if(j==0.){
    float cap=1.-smoothstep(.18,.43,y);
    col=mix(vec3(.49,.86,.91),vec3(.98,.36,.17),cap);
    alpha=.37+.48*rim+.31*cap;
   }else if(abs(j)<=bells){
    float edge=smoothstep(.84,.99,y);
    if(j<0.){
     // Four radial canals curve into a ring just inside the velum.
     float canal=gleam(4.*coord.x+.2*sin(6.*y),.079);
     float ring=gleam(y-.89,.045);
     float jet=.5+.5*cos(beat*2.4+.63*j-.81*y);
     float tissue=max(canal,ring);
     col=mix(vec3(.15,.46,.59),vec3(.52,.98,.93),tissue);
     col+=vec3(.48,.16,.08)*(1.-smoothstep(.0,.28,y));
     alpha=.27+.24*rim+(.34+.14*jet)*tissue;
    }else{
     float ridge=gleam(4.*coord.x+.5,.095);
     col=mix(vec3(.14,.55,.68),vec3(.64,.92,.95),max(edge,rim));
     alpha=.15+.33*rim+.33*edge+.11*ridge;
    }
   }else if(j<=bells+feeders){
    float stomach=sin(3.14159*y);
    col=mix(vec3(.95,.61,.33),vec3(.86,.17,.14),stomach*stomach);
    alpha=.54+.23*rim;
   }else{
    float edge=smoothstep(.55,.97,abs(coord.x*2.-1.));
    float vein=gleam(coord.x-.5,.037);
    col=mix(vec3(.09,.53,.66),vec3(.52,.88,.88),max(rim,edge));
    alpha=.25+.3*edge+.26*rim+.26*vein;
   }
  #elif ORGAN==6
   if(j==0.){
    col=vec3(.43,.82,.83);
    alpha=.59+.16*rim;
   }else{
    float branch=step(feeders+.5,j);
    float tip=branch*smoothstep(.68,.86,y);
    col=mix(vec3(.23,.79,.84),vec3(.99,.5,.23),tip);
    alpha=.63-.36*y+.37*tip;
   }
  #elif ORGAN==7
   col=mix(vec3(.3,.12,.2),vec3(1.,.72,.41),y);
   hot=.38*gleam(24.*coord.x+.26*sin(beat+y*18.),.22)+.68*rim;
   alpha=.43+.43*rim;
  #elif ORGAN==8 || ORGAN==9
   float scallop=cos(a*8.);
   float lobe=gleam(coord.x*8.,.047);
   float sacs=length(vec2(y-.31,.15*sin(a*2.)));
   float gonad=1.-smoothstep(.025,.051,abs(sacs-.098));
   col=mix(vec3(.13,.58,.84),vec3(1.,.32,.23),.52*scallop+.48)+vec3(.43,.1,.03)*gonad;
   hot=.75*gonad+.52*lobe+.96*smoothstep(.91,.984,y)+.48*pow(max(0.,scallop),7.);
   alpha=(ORGAN==8?.42:.22)+.49*gonad+.28*lobe+.3*rim;
  #elif ORGAN==10 || ORGAN==12
   float canal=gleam(8.*coord.x,.073);
   float jewel=gleam(8.*coord.x+.5,.18)*exp(-94.*(y-.57)*(y-.57));
   float edge=smoothstep(.9,.99,y);
   col=vec3(.94,.065,.18)*(.33+.46*canal+.3*y)+vec3(1.,.77,.12)*jewel;
   hot=.38*canal+.23*jewel+.6*edge+.36*gleam(32.*coord.x,.2)*y;
   alpha=(ORGAN==10?.17:.46)+.31*rim+.5*canal+.6*jewel;
  #elif ORGAN==11 || ORGAN==13
   col=vec3(.84,.18,.36);hot=.5;alpha=.69*(1.-y*.83);
  #endif
  #if ORGAN==5 || ORGAN==6
  vec3 glint=vec3(.15,.4,.47)*(.48*rim+.71*wake+.3*echo);
  lift=.65+.35*lift;
  float falloff=exp(-.035*max(0.,length(W-cameraPosition)-11.));
  #else
  vec3 glint=spectral*(hot+.81*rim)+vec3(.18,.73,1.)*(.48*rim+wake*(.4+hot)+.26*echo);
  float falloff=exp(-.052*max(0.,length(W-cameraPosition)-9.));
  #endif
  float d=length(W-cameraPosition);
  gl_FragColor=vec4(col*lift+glint,fader*smoothstep(.52,2.4,d)*smoothstep(.32,1.1,W.y+floorGap)*clamp((alpha+.22*wake)*falloff,0.,1.)*smoothstep(0.,.28,depth-W.y));
 }`;

 function cloth(organ,n,m,num,...patches){
  const g=new T.BufferGeometry(),vertices=[],indices=[];
  // Disjoint organ ranges share one indexed draw and one skeleton.
  for(const [across,along,count,first=0] of [[n,m,num],...patches]){
   for(let j=0;j<count;j++)for(let a=0;a<=along;a++)for(let b=0;b<=across;b++){
    const k=vertices.length/3;
    vertices.push(b/across,a/along,first+j);
    if(a*b)indices.push(k,k-across-1,k-1,k-1,k-across-1,k-across-2)
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  const material=new T.ShaderMaterial({uniforms:U,transparent:true,side:T.DoubleSide,depthWrite:false,defines:{ORGAN:organ},
   blending:organ<2||organ===5||organ===6?T.NormalBlending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:fragment});
  material.forceSinglePass=organ>1;
  const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;return mesh
 }
 // Shared immutable geometry, independent uniforms. Lazily instantiate only
 // the morphs encountered. Disappearing drifters return to a bounded pool.
 const specs=[[[1,21,105,4],[0,144,41,1]],[[3,1,68,22],[2,118,35,1]],[[4,84,42,1]],
  [[6,6,240,1,[1,20,feeders,1],[1,4,4*feeders,1+feeders]],
   [5,16,12,1,[10,8,bells,-bells],[16,12,bells,1],[7,6,feeders,1+bells],[4,4,2*feeders,1+bells+feeders]]],
  [[7,36,21,1]],[[8,144,18,1]],[[9,96,28,1]],
  [[10,96,28,1],[11,2,24,32]],[[12,96,24,1],[13,2,17,48]]];
 const templates=[],pools=forms.map(()=>[]),count=new Uint8Array(forms.length);
 function body(i,k){
  if(pools[i][k])return pools[i][k];
  const j=new T.Group(),state={beat:{value:0},fader:{value:1},activity:{value:1}};
  if(i===3)state.axis={value:Array.from({length:links+1},()=>new T.Vector3())};
  j.userData=state;j.name=forms[i][0];
  for(const template of templates[i]??=specs[i].map(args=>cloth(...args))){
   const mesh=template.clone(),mat=template.material;
   mesh.material=new T.ShaderMaterial({uniforms:{...U,...state},transparent:true,side:T.DoubleSide,depthWrite:false,
    defines:mat.defines,blending:mat.blending,vertexShader:vertex,fragmentShader:fragment});
   mesh.material.forceSinglePass=mat.forceSinglePass;
   j.add(mesh)
  }
  group.add(j);pools[i][k]=j;return j
 }
 // The opt-in 42 s field lesson magnifies specimens at separate stations.
 // Four Passages uses its original, explicitly staged composition.
 const film=[[0,-4.65,2.1,1.5,.99],[1,4.42,1.95,1.8,.64],[2,3.57,-1.71,2.4,.76],[3,-3.2,2.52,-2.7,.44]];
 const lessons={tube:[[3,-3.3,2.46,-1,.47]],jellies:film.slice(0,1),nursery:[[4,-3.7,1.4,3,.34],[4,-2.91,1.86,3,.18],[5,.1,1.9,3,.86],[6,3.76,1.28,2.64,1.08]],crossota:[[8,-3.62,1.22,2.76,1.07],[8,3.67,-1.34,2.37,.64]]};
 function update(s,t){
  group.visible=false;count.fill(0);
  for(const j of group.children)j.visible=false;
  if(s.crawling||s.river||s.beachRun||s.encounter||s.bioGlow===false||s.airHeight>0)return;
  const gap=Math.min(s.bottom-s.depth,U.floorGap.value);
  function pose({i,x,y,z,radius,shape,beat,tilt,yaw,fade,coast}){
   const yscale=radius*shape,room=gap+y-yscale*forms[i][3];
   if(room<.7||s.depth-y<1.4*Math.max(radius,yscale)||fade<=0)return;
   const j=body(i,count[i]++),state=j.userData;
   state.fader.value=fade*Math.min(1,room-.7);state.beat.value=beat;state.activity.value=coast;
   j.position.set(x,y,z);j.rotation.set((i===1?.69:i===5?1.01:i===4?.56:.06)+tilt,yaw,tilt*.87+(i===2?-.27:0));
   if(i===3){
    // Relative angles come from a head-to-tail travelling control wave.
    const axis=state.axis.value,span=32+13*Math.min(1,Math.max(0,(shape-.78)/.46));
    bindColony(axis,span,t,s.driftAcross||0,Math.max(0,1-s.sonar/2));
    j.rotation.set(0,.085*Math.sin(t*.37),0);j.scale.setScalar(1);
    if(axis.some(p=>p.y+y<2.25-gap||p.y+y>s.depth-.6))return;
   }else j.scale.set(radius,yscale,radius);
   group.visible=j.visible=true;
  }
  if(s.jellyShow){
   const movie=s.jellyShow===true;
   const age=movie?0:s.seconds-s.jellyStart;
   for(const [k,[i,x,y,z,radius]] of (movie?film:lessons[s.jellyShow]||[]).entries()){
    if(!movie&&(!allowed(i,s,s.depth-y)||!allowed(i,s,s.depth)))continue;
    const p=t*.36+k*4.7,join=Math.max(0,1-s.sonar/3.2),a=k*1.570796+t*.27;
    pose({i,x:x+.22*Math.sin(p)+join*(.68*Math.cos(a)-.17*x),
     y:y+.17*Math.cos(p+k*4.7)+join*(.18*Math.sin(a)+.16*(s.flow||0)),z:z+.14*Math.cos(t*.29+k*4.7)+join*.49*Math.cos(a+1.2),
     radius,shape:1+.09*Math.sin(k),beat:t*forms[i][5]+k*2.43,tilt:.13*Math.cos(p),yaw:.17*Math.sin(p),
     fade:movie?1:Math.max(0,Math.min(1,age*2,42-age)),coast:1})
   }
  }else if(s.drifters)for(const item of s.drifters.items){const v=position(item,s);if(v)pose(v)}
 }
 return {group,update};
}
