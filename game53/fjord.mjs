import * as T from '../design/megalodon/vendor/three.module.js';
import {iceGap} from './ice.mjs';
import {landClimate} from './bank-climate.mjs';

// Local scenic relief on the polar coast and along the game's migrating
// ice front. The 15 Ma chart and the open-water collision mask stay intact.
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
export function fjordWeight(s){
 const latitude=Math.abs(s.lat||0);
 if(s.river||latitude<=57||s.depth>=24)return 0;
 const coast=s.crawling?1:s.shore||0;
 const fringe=1-smooth(2,2.95,iceGap(s.lon||0,s.lat,s.time));
 return smooth(57,61,latitude)*Math.max(coast,fringe)*(1-smooth(14,24,s.depth||0));
}

// Perlin gradient noise with a quintic fade. Rotate the lattice at each
// octave to keep the shoulders and hanging valleys free of grid alignment.
const shared=`
 uniform float t,sun;
 uniform vec4 fjord;
 uniform vec3 polarLight;
 varying vec3 bed,world;
 varying float pool,glacier;
 vec2 gradient(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  vec2 v=fract((a.xx+a.yz)*a.zy)*2.-1.;
  return v*inversesqrt(max(.0001,dot(v,v)));
 }
 float perlin(vec2 p){
  vec2 i=floor(p),f=fract(p),w=f*f*f*(f*(6.*f-15.)+10.);
  vec2 a=vec2(1.,0.),b=a.yx;
  float x=mix(dot(gradient(i),f),dot(gradient(i+a),f-a),w.x);
  float y=mix(dot(gradient(i+b),f-b),dot(gradient(i+1.),f-1.),w.x);
  return mix(x,y,w.y);
 }
 float drift(vec2 p){
  mat2 m=mat2(1.63,-1.21,1.21,1.63);
  return perlin(p)+.48*perlin(m*p)+.23*perlin(m*m*p)+.11*perlin(m*m*m*p);
 }
`;

function escarpment(coarse,U){
 const nx=coarse?248:448,ny=coarse?66:116;
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(280,1,nx,ny),new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:U,
  vertexShader:shared+`
   void main(){
    float side=instanceMatrix[3].z;
    float dx=280./${nx.toFixed(1)};
    float along=position.x+floor(fjord.x/dx)*dx;
    float x=along-fjord.x;
    float v=position.y+.5;
    float d=v*(54.+52.*v);
    vec2 p=vec2(along,side*d)+vec2(32.*side,83.*fjord.z+71.*side);
    float folds=drift(p*vec2(.045,.023));
    float chips=drift(p*.21);
    float shore=d-5.+3.9*folds+.98*chips;
    float valley=along-.23*d+6.*folds+side*8.+16.+fjord.z*4.;
    // A tributary scours a rounded U into the flank. Basins left behind
    // its lower rock sill hold level meltwater above the tidal zone.
    float crossValley=abs(mod(valley+40.,80.)-40.);
    float notch=smoothstep(4.,25.,crossValley+2.*chips);
    float bowl=length(vec2(crossValley*.081,(d-22.-3.*folds)*.066))+.18*chips;
    float bluff=smoothstep(1.,3.8,shore)*(1.-smoothstep(8.,26.,shore));
    float bench=1.2+1.12*folds+.59*chips+.052*d;
    float cliff=bluff*notch*(4.1+3.7*folds+chips);
    float uplands=smoothstep(12.,51.,shore);
    vec2 warp=p*vec2(.026,.031)+vec2(.43*folds,.17*chips);
    float crags=1.-abs(drift(warp));
    float spine=smoothstep(36.,66.,shore)*(1.-smoothstep(74.,103.,shore));
    float h=bench+cliff+uplands*(1.8+5.*folds+2.4*chips+5.*notch);
    h+=spine*(1.+14.*crags*crags+4.*folds);
    // The remnant tongue follows the tributary. Flatten its long profile
    // and leave the exposed bedrock on either side noticeably rougher.
    glacier=(1.-smoothstep(2.,8.,crossValley+1.7*chips))*smoothstep(33.,48.,d+5.*folds);
    h=mix(h,3.5+(d-33.)*.32+.65*chips,glacier*.86);
    float lake=1.-smoothstep(.8,1.3,bowl);
    h=mix(h,1.12+3.5*(bowl-.88),lake);
    pool=min(1.12-h,3.5*(.88-bowl));
    h=mix(-5.,max(.52,(h+max(0.,pool))*.6),smoothstep(-3.,1.,shore));
    float fade=(1.-smoothstep(123.,138.,abs(x)))*(1.-smoothstep(89.,104.,d));
    h=mix(-5.,h,fade*fjord.y);
    float wall=38.+d+6.*sin(along*.043)+5.*perlin(vec2(.067*along,side));
    bed=vec3(along,h,side*wall);
    world=(modelMatrix*vec4(x,h,bed.z,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }
  `,
  fragmentShader:shared+`
   void main(){
    vec3 dx=dFdx(world),dy=dFdy(world);
    vec3 n=normalize(cross(dx,dy));if(n.y<0.)n=-n;
    vec3 view=normalize(cameraPosition-world);
    float dist=distance(cameraPosition,world);
    // Glacial striae track dipping beds, broken by dark, near-vertical joints.
    float layer=bed.y*1.57+.14*bed.x+.065*bed.z;
    vec2 rockUV=vec2(bed.x+.39*bed.z,layer);
    float flow=drift(rockUV*.36);
    float grain=mix(perlin(rockUV*vec2(2.4,4.7)+flow),perlin(bed.xz*2.37+.8*flow),n.y);
    float cracks=perlin(rockUV*vec2(1.32,.18)+.52*flow);
    float joint=1.-smoothstep(.007,.04+.19*fwidth(cracks),abs(cracks));
    float band=layer+.26*flow;
    float scoring=perlin(vec2(rockUV.x*.42,band*3.6));
    float rough=clamp(1.+.37*scoring+.61*grain+.47*cracks-.34*joint,.43,1.51);
    vec3 rock=mix(vec3(.106,.134,.156),vec3(.48,.465,.42),.46+.6*flow)*rough;
    float heath=smoothstep(.43,.82,n.y+.3*flow)*(1.-smoothstep(3.8,8.,bed.y));
    vec3 tundra=mix(vec3(.113,.157,.081),vec3(.55,.344,.117),smoothstep(-.54,.53,flow+.35*grain));
    tundra=mix(tundra,vec3(.21,.236,.185),.68*fjord.z)*(.88+.51*grain);
    vec3 c=mix(rock,tundra,heath);
    float cold=fjord.w;
    float powder=smoothstep(3.,4.6,bed.y+3.8*flow+1.62*scoring+3.3*cold);
    float snow=powder*smoothstep(.45,.83,n.y+.19*grain+.29*flow);
    vec3 firn=mix(vec3(.37,.64,.75),vec3(.947,.963,.959),smoothstep(.28,.86,n.y+.27*scoring));
    c=mix(c,firn,snow);
    float seam=1.-smoothstep(.01,.089,abs(scoring+.15*flow));
    vec3 ice=mix(vec3(.17,.455,.57),vec3(.83,.94,.964),.69+.48*flow-.42*seam);
    c=mix(c,ice,smoothstep(.25,.91,glacier+.22*grain));
    float direct=max(0.,dot(n,polarLight));
    vec3 light=vec3(.42,.57,.79)*(.53+.41*n.y)+direct*vec3(.92,.81,.66);
    c*=light*(.57+.43*smoothstep(.1,1.34,bed.y));
    if(pool>0.){
     float ripple=perlin(bed.xz*vec2(.83,3.7)+t*vec2(.39,.73));
     float shine=pow(1.-clamp(view.y+.075*ripple,0.,1.),4.);
     vec3 lake=mix(vec3(.205,.569,.638),vec3(.046,.319,.427),smoothstep(0.,1.47,pool));
     lake+=vec3(.22,.27,.28)*(shine+.37*ripple);
     c=mix(c,lake,smoothstep(0.,.16,pool));
    }
    vec3 night=vec3(.115,.243,.34)+vec3(.024,.09,.046)*n.y;
    c*=mix(night,vec3(1.),sun);
    float haze=smoothstep(22.,157.,dist);
    float mist=.23*exp(-.16*abs(bed.y-1.4))*smoothstep(33.,88.,dist);
    vec3 sky=mix(vec3(.054,.13,.18),vec3(.56,.70,.817),sun);
    c=mix(c,sky,clamp(.04+.74*haze+mist,0.,.98));
    c=mix(vec3(.018,.087,.124)*(.49+.51*sun),c,smoothstep(-1.,.22,bed.y));
    gl_FragColor=vec4(c,1.);
   }
  `
 }),2);
 mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-1));
 mesh.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,1));
 mesh.name='Fjord · striated bedrock, tundra and tarns';
 mesh.frustumCulled=false;
 return mesh;
}

export function createFjord(U,coarse){
 const group=new T.Group(),fjord={value:new T.Vector4()},polarLight={value:new T.Vector3()};
 group.visible=false;
 let walls;
 return {group,update(s){
  const weight=fjordWeight(s);
  group.visible=weight>0;
  if(!group.visible){s.fjord=null;return false}
  if(!walls){walls=escarpment(coarse,{fjord,polarLight,t:U.t,sun:U.sun});group.add(walls)}
  const south=s.lat<0;
  const climate=s.landClimate=landClimate(s,U.windSea.value.z,U.weatherFront?.value.x);
  const cold=1-smooth(-4,11,climate.temperature);
  group.rotation.y=(s.heading||0)-(south?Math.PI:0);
  // Match the ice field's signed, rewindable displacement. Limit lateral
  // parallax so a turn never brings a scenic wall inside the orbit camera.
  const field=s.iceField;
  group.position.set(0,s.depth+.16,-10*Math.tanh((field?.z||0)/10)).applyQuaternion(group.quaternion);
  fjord.value.set(field?.x??U.travel.value*.29,weight,+south,cold);
  polarLight.value.set(.73*Math.cos((s.day||0)*Math.PI*2),.28+.6*U.sun.value,.59).normalize().applyQuaternion(group.quaternion);
  s.fjord={weight,cold};
  return true;
 }};
}
