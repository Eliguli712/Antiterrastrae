import {createFjord} from './fjord.mjs';
import {deltaField} from './river-network.mjs';
import {landClimate} from './bank-climate.mjs';
import * as T from '../design/megalodon/vendor/three.module.js';

// q always remains in channel coordinates. Offset only the final world-space
// position, so an individual tree, its roots, leaves and cliff stay together.
const fields=deltaField+`
 uniform float t,depth,river,crawl,sun,shore,bankTravel;
 uniform vec4 windSea,bankZone,season,habitat;
 uniform vec3 keyLight;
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
 float estuary(){return mix(max(crawl,smoothstep(.58,.98,shore)),1.,river);}
 vec3 terrainFog(vec3 c,vec3 p,float fog){
  vec3 ray=normalize(p-cameraPosition);
  float rim=pow(max(dot(keyLight,ray),0.),4.);
  vec3 haze=mix(vec3(.40,.55,.65),vec3(.98,.75,.51),rim*.61+(.29-.28*sun));
  return mix(c,haze,min(.95,fog))*(.24+.76*sun);
 }
`;

// Continuous two-sided apron with three different erosion scales. The first
// break at the water is scarred by side arms. Distant folds turn across the
// vanishing point, hiding the finite end of the river patch.
function relief(U,coarse){
 const w=coarse?150:264,h=coarse?41:73;
 const strip=new T.PlaneGeometry(304,1,w,h);strip.rotateX(-Math.PI/2);
 const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:fields+`
  varying vec3 wp,stone;
  varying vec2 face;
  void main(){
   float side=instanceMatrix[3].z;
   if(river<.5&&side>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   // Snap the moving sample grid, not heights. Steep ridges do not crawl.
   float stepX=304./${w.toFixed(1)};
   float qx=position.x+floor(bankTravel/stepX)*stepX;
   float x=qx-bankTravel;
   float u=position.z+.5,d=2.+u*(31.+64.*u);
   float farBank=smoothstep(89.,142.,abs(x))*river;
   float limit=mix(24.,halfChannel,river);
   float meander=1.9*sin(qx*.092)*river;
   vec2 q=vec2(qx,side*(d+limit-(limit+12.)*farBank)-meander);
   vec2 p=vec2(qx*side,d)+vec2(54.,22.)*bankZone.x;
   float gap=river*creek(q)*(1.-farBank);
   float rough=cloud(p*.12);
   float spurs=cloud(p*vec2(.084,.036)+3.2*rough);
   float back=cloud(p*vec2(.026,.042)+rough*.7);
   float fold=abs(2.*cloud(vec2(p.x+.46*d,d-p.x*.11)*.055+rough)-1.);
   float bluffs=1.-smoothstep(.1,.5,fold);
   float ridge=cloud(vec2(.036*p.x,.021*d)+spurs*.51);
   float peaks=pow(1.-abs(2.*ridge-1.),3.)*(.36+.87*back);
   // A karst gorge, low forested alluvium, weathered sandstone, open coast.

   float dry=habitat.x;
   float gorge=habitat.y;
   float highland=habitat.z;
   float warp=d+6.*(rough-.5)+4.2*(back-.5);
   float cliff=smoothstep(7.,10.+5.*spurs,warp)*(1.-smoothstep(14.,28.,warp));
   float ledge=cliff*(.45+bluffs*.58+spurs*.32);
   float shoulder=smoothstep(14.,37.,d)*(1.-smoothstep(34.,55.,d));
   float mid=shoulder*(.19+spurs*.26+peaks*.67);
   float outer=smoothstep(37.,67.,d)*(1.-smoothstep(79.,98.,d));
   float high=outer*(.19+.61*peaks+.27*rough+.4*spurs);
   float edge=(1.-smoothstep(136.,152.,abs(x)))*smoothstep(3.,9.,d)*(1.-smoothstep(88.,98.,d));
   float rise=ledge*(.72+highland*4.8+gorge*10.+dry*4.4);
   rise+=mid*(5.+highland*20.+gorge*12.+dry*4.);
   rise+=high*(16.+highland*42.+gorge*10.);
   // Sub-horizontal terraces are stronger in drier terrain.
   float strata=rise*.49+.094*p.x+.48*rough;
   rise+=.36*(dry+.46*gorge)*(smoothstep(.25,.72,fract(strata))-fract(strata));
   float y=depth-3.4+estuary()*edge*(5.1+rise+rough*2.6)*(1.-gap);
   wp=vec3(x,y,q.y-river*riverOffset);
   stone=vec3(q.x,y-depth,q.y);
   face=vec2(spurs,outer);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,fragmentShader:fields+`
  varying vec3 wp,stone;
  varying vec2 face;
  void main(){
   vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));N*=N.y<0.?-1.:1.;
   float dry=habitat.x,slope=1.-N.y;
   float ripple=cloud(stone.xz*.22);
   float line=stone.y+.118*stone.x+.057*stone.z+.37*ripple;
   float outcrop=noise(vec2(dot(stone.xz,vec2(.41,.32)),line*2.8));
   float veins=abs(fract(line*.64+.26*outcrop)-.5);
   float seam=1.-smoothstep(.0,.039+fwidth(line)*.43,veins);
   float column=noise(vec2(stone.x*1.65,.19*line+ripple));
   float joint=1.-smoothstep(0.,.046,abs(column-.48));
   float pock=noise(stone.xz*4.+stone.y*.76);
   float abrasion=clamp(1.+.48*(outcrop-.5)+.29*(pock-.5)-.24*seam-.30*joint,.36,1.44);
   float lit=clamp(dot(N,keyLight),0.,1.);
   float rock=smoothstep(.10,.55,slope+.28*(ripple-.35)+.28*dry);
   vec3 schist=mix(vec3(.19,.235,.228),vec3(.68,.60,.475),.22+.46*column+.19*face.x);
   vec3 ochre=mix(vec3(.42,.224,.122),vec3(.93,.73,.49),ripple);
   vec3 bare=mix(schist,ochre,dry)*abrasion;
   vec3 grass=mix(vec3(.052,.147,.101),vec3(.24,.337,.106),ripple);
   grass=mix(grass,vec3(.50,.30,.081),season.x*.45);
   grass=mix( grass,vec3(.68,.506,.28),dry);
   float snow=smoothstep(38.,52.,stone.y+5.*ripple-season.w*1.75)*smoothstep(.28,.61,N.y);
   vec3 c=mix(grass,bare,rock);
   c=mix(c,vec3(.91,.947,.96),snow);
   float occlusion=.65+.3*face.x+.18*column;
   // Fold shadows, bench ledges, and a narrow wet line at the cliff base.
   float shelf=exp(-5.*abs(stone.y-.23));
   occlusion*=1.-.24*shelf;
   c+=vec3(.065,.061,.034)*smoothstep(.52,.82,outcrop)*slope;
   c=mix(c,vec3(.061,.126,.084),.38*(1.-dry)*smoothstep(.39,.72,rock)*(1.-smoothstep(.6,6.,stone.y))*ripple);
   c*=vec3(.48,.58,.69)*(.53+.38*N.y)+vec3(1.02,.94,.79)*lit;
   c*=occlusion*(.74+.26*smoothstep(.2,5.,stone.y));
   float dist=distance(cameraPosition,wp);
   float fog=.04+.64*smoothstep(30.,159.,dist)+.09*face.y;
   fog+=.1*exp(-.069*abs(stone.y-5.))*smoothstep(43.,91.,dist);
   gl_FragColor=vec4(terrainFog(c,wp,fog),1.);
  }`});
 const mesh=new T.InstancedMesh(strip,material,2);
 mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-1));
 mesh.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,1));
 mesh.name='Watershed · escarpment, foothill, divide';mesh.frustumCulled=false;
 return mesh;
}

const rooted=fields+`
 attribute vec4 root;
 vec3 anchor(out float size){
  float x=mod(root.x-bankTravel+92.,184.)-92.;
  float qx=x+bankTravel;
  float z=mix(-24.4-(abs(root.y)-19.6)*.52,root.y+sign(root.y)*(halfChannel-17.)-1.9*sin(qx*.092),river);
  vec2 q=vec2(qx,z);
  size=(1.-smoothstep(76.,92.,abs(x)))*estuary();
  if(river>.5)size*=1.-smoothstep(.02,.35,creek(q));
  else if(root.y>0.)size=0.;
  float rock=cloud(q*.41);
  float base=depth+.67+.65*rock-.43*bankZone.y;
  if(river<.5)base=mix(depth+.19+2.21*rock,-.84-.066*z+1.4*rock,crawl);
  return vec3(x,base-.14-4.*(1.-size),z-river*riverOffset);
 }
`;
const canopyV=rooted+`
 varying vec3 tint,texturePos;
 varying float vignette,light;
 void main(){
  float size;vec3 base=anchor(size);
  if(size<.012){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  vec3 s=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
  vec3 n=normalize(mat3(instanceMatrix)*(normal/s));
  vec2 gust=windSea.xy*(.3+windSea.z);
  float sway=sin(t*1.78+root.x*.18+root.y*.21+p.y*.43)+.44*sin(t*2.87+p.y*.63+root.x*.46);
  float autumn=smoothstep(.05,.89,season.x*(.6+.75*root.w)*(1.-.73*habitat.x));
  float dry=habitat.x;
  float h=clamp(p.y/root.z,.0,1.3);
  #ifdef LEAF
   float rough=hash(position.xy+root.ww);
   p+=position*(rough-.5)*min(root.z*.123,.66);
   p.xz+=gust*.067*sin(position.y*8.+t*2.64+root.x*.52);
   p.y-=dry*.31*position.y;
   p.xz*=1.+.11*dry+.1*(root.w-.5);
  #endif
  p.xz+=gust*sway*pow(max(p.y,0.),2.)*.0049;
  p.y*=1.-dry*.29;
  texturePos=p+vec3(root.x,0.,root.y);
  p=p*size+base;
  float sunlit=dot(n,keyLight);
  float shelter=.54+.46*smoothstep(-.06,1.28,h);
  vec3 eye=normalize(cameraPosition-p);
  float rim=pow(max(0.,dot(-keyLight,eye)),4.);
  float dapple=noise(texturePos.xz*.67+t*.035);
  light=clamp(.26+.65*sunlit+.43*dapple,0.,1.2);
  #ifdef LEAF
   vec3 shade=mix(vec3(.018,.081,.054),vec3(.117,.206,.065),root.w);
   vec3 lit=mix(vec3(.114,.40,.198),vec3(.59,.69,.13),root.w);
   lit=mix(lit,vec3(.57,.63,.19),dry*.45);
   vec3 ochre=mix(vec3(.98,.62,.091),vec3(.79,.222,.053),root.w);
   shade=mix(shade,.22*ochre,autumn);
   lit=mix(lit,ochre,autumn);
   tint=mix(shade,lit,clamp(.83*light,.01,1.))*shelter;
   tint+=lit*(rim*.36+.12)*max(0.,-sunlit)+vec3(.12,.13,.04)*pow(max(0.,dot(n,normalize(keyLight+eye))),16.);
   vignette=.5+.5*(1.-abs(dot(n,eye)));
  #else
   tint=mix(vec3(.078,.045,.035),vec3(.41,.31,.21),.8*light+.05*root.w);
   tint=mix(tint,vec3(.134,.18,.074),.55*dapple*(1.-dry)*(1.-h));
   vignette=0.;
  #endif
  float fog=smoothstep(24.,113.,length(cameraPosition-p));
  tint=terrainFog(tint,p,fog*.58);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
const canopyF=`
 varying vec3 tint,texturePos;
 varying float vignette,light;
 uniform vec4 season;
 void main(){
  vec2 q=texturePos.xy+texturePos.zy*vec2(.58,.46);
  #ifdef LEAF
   // Perturb the cell pitch and alternate canopy grain directions.
   vec2 uv=mat2(5.68,-4.87,4.72,7.36)*q;
   uv+=.34*sin(uv.yx*1.95)+.29*cos(uv*2.19+texturePos.z*.62);
   uv.y+=.5*mod(floor(uv.x),2.);
  #else
   vec2 uv=q*vec2(19.,1.05);
  #endif
  vec3 r=fract(floor(uv).xyx*.1031);r+=dot(r,r.yzx+33.33);
  float grain=fract((r.x+r.y)*r.z);
  vec2 f=fract(uv)-.5;f+=.28*(grain-.5);
  float leaf=exp(-7.*(1.7*f.x*f.x+f.y*f.y));
  #ifdef LEAF
   if(grain+.23*leaf<.095+smoothstep(.59,.97,vignette)*.55+.64*season.y)discard;
  #endif
  gl_FragColor=vec4(tint*(.67+.49*grain+.49*leaf*(.42+light)),1.);
 }`;

// One folded blade, stem and midrib. Reuse for windblown leaves and the
// living sedge fringe. Detached leaves start at the tips of real branches.
function blades(U,fallen,items){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([
  0,0,0, -.48,.29,.16, 0,.3,0, .48,.29,.16, -.39,.68,.22, 0,.69,0, .39,.68,.22, 0,1,.14
 ],3));
 g.setIndex([0,1,2,0,2,3,1,4,2,2,4,5,2,5,3,3,5,6,4,7,5,5,7,6]);
 for(const [key,offset] of [['root',0],['tip',4]]){
  const data=new Float32Array(items.length*4);
  items.forEach((item,i)=>data.set(item.slice(offset,offset+4),i*4));
  g.setAttribute(key,new T.InstancedBufferAttribute(data,4))
 }
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,defines:fallen?{FALL:1}:{},vertexShader:rooted+`
  attribute vec4 tip;
  varying vec3 tint;
  void main(){
   float size;vec3 base=anchor(size);
   if(size<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
   float rng=tip.w;
   vec3 v=position;
   float sway=sin(t*2.32+rng*72.+root.x*.32);
   float phi=31.4*rng;
   vec3 p=base;
   float hue=root.w;
   #ifdef FALL
    float amount=smoothstep(rng-.065,rng+.03,season.z);
    if(amount<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
    float clock=t*(.092+.107*rng);
    float age=fract(clock+hash(tip.xz));
    float flutter=clock*32.+9.*rng;
    v-=vec3(0.,.5,0.);
    float roll=.82*sin(flutter)+flutter*.47;
    v.yz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*v.yz;
    phi+=.44*flutter+1.6*sway;
    v*=vec3(.16,.36,.13)*(.59+.73*hue)*amount*smoothstep(0.,.095,age)*(1.-smoothstep(.85,1.,age));
    p.xz+=tip.xz;
    vec2 breeze=windSea.xy*(2.8+6.6*windSea.z);
    p.xz+=age*(breeze+vec2(1.8*sway,-sign(root.y)*(6.+rng*5.)+1.2*cos(flutter*.8)));
    float d=abs(p.z+river*riverOffset)-mix(23.4,halfChannel,river);
    float bed=mix(depth+.19,base.y+.23,smoothstep(-.8,1.2,d));
    p.y=mix(base.y+tip.y*(1.-habitat.x*.29),bed,smoothstep(0.,.98,age))+.085*sway;
    vec3 pigment=mix(vec3(.92,.31,.065),vec3(.87,.69,.179),hue);
    tint=mix(vec3(.31,.52,.158),pigment,clamp(.16+hue*.5+season.x,0.,1.));
    tint*=.48+.57*abs(cos(roll));
   #else
    p.xz+=tip.xz;
    p.y-=.61;
    v*=vec3(.12*tip.y,tip.y,.08*tip.y);
    v.x+=position.y*position.y*tip.y*(.15+.33*rng);
    v.xz+=windSea.xy*position.y*position.y*(.18+.22*windSea.z)*sway;
    tint=mix(vec3(.047,.12,.056),vec3(.405,.522,.124),position.y);
    tint=mix(tint,vec3(.655,.506,.224)*(.33+.84*position.y),min(1.,habitat.x+.31*season.x));
    tint*=.68+.5*hue+.19*sway;
   #endif
   v.xz=mat2(cos(phi),sin(phi),-sin(phi),cos(phi))*v.xz;
   p+=v*size;
   tint=terrainFog(tint,p,smoothstep(29.,99.,length(cameraPosition-p))*.62);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,fragmentShader:`
   varying vec3 tint;
   void main(){gl_FragColor=vec4(tint,1.);}
  `});
 const obj=new T.InstancedMesh(g,mat,items.length);
 obj.frustumCulled=false;obj.name=fallen?'Leaf drift':'Bank sedges';
 return obj;
}
export function grove(U){
 U.season={value:new T.Vector4()};U.habitat={value:new T.Vector4()};
 U.keyLight={value:new T.Vector3()};U.bankTravel={value:0};
 const group=new T.Group(),dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 const coarse=!!globalThis.matchMedia?.('(pointer: coarse)').matches;
 let seed=1013;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const trees=coarse?224:384;
 const drift=[],sedge=[];
 const branches=coarse?4:6,roots=coarse?2:4;
 const parts=[new T.CylinderGeometry(.39,1,1,coarse?4:5,1,true),new T.IcosahedronGeometry(1,0)].map((geo,leaf)=>{
  const capacity=trees*(leaf?branches*(coarse?2:3)+3:roots+branches*(coarse?1:2)+1);
  geo.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(capacity*4),4));
  const obj=new T.InstancedMesh(geo,new T.ShaderMaterial({uniforms:U,defines:leaf?{LEAF:1}:{},vertexShader:canopyV,fragmentShader:canopyF}),capacity);
  obj.count=0;obj.frustumCulled=false;group.add(obj);return obj;
 });
 group.add(relief(U,coarse));
 const sizes=[];
 for(let i=0;i<trees;i++){
  // Interleaved sides preserve the same vegetation distribution at each LOD.
  const x=random()*184-92,offset=random(),z=(i%2?-1:1)*(18.7+offset*5.9);
  const height=(.62+.54*offset)*(2.9+random()**1.38*8.6),colour=random();
  const add=(k)=>{
   const obj=parts[k];dummy.updateMatrix();
   obj.geometry.attributes.root.setXYZW(obj.count,x,z,height,colour);
   obj.setMatrixAt(obj.count++,dummy.matrix);
  };
  const limb=(a,b,r)=>{
   const axis=b.clone().sub(a);
   dummy.position.addVectors(a,b).multiplyScalar(.5);
   dummy.scale.set(r,axis.length(),r);dummy.quaternion.setFromUnitVectors(up,axis.normalize());
   add(0);
  };
  const leaves=(center,r)=>{
   dummy.position.copy(center);dummy.scale.set(r,r*(.52+random()*.42),r*(.77+random()*.44));
   dummy.rotation.set(random()*.74,random()*6.28,random()*.43);add(1);
  };
  const tip=new T.Vector3((random()-.5)*.22*height,height*.89,(random()-.5)*.23*height);
  const foot=new T.Vector3(0,-2.5,0);
  limb(foot,tip,.047*height);
  for(let j=0;j<roots;j++){
   const a=j*6.283/roots+x;
   limb(new T.Vector3(.19*height*Math.cos(a),-1.34,.19*height*Math.sin(a)),tip.clone().multiplyScalar(.28+random()*.20),.028*height);
  }
  for(let j=0;j<branches;j++){
   const a=2.4*j+x,u=(j+random()*.45)/branches,r=.25*height*(1.-.37*u);
   const crown=tip.clone().multiplyScalar(.78+.49*u);
   crown.x+=r*Math.cos(a);crown.z+=r*Math.sin(a);
   limb(foot.clone().lerp(tip,.49+.44*u),crown,.027*height);
   leaves(crown,.208*height);
   crown.y+=r*.55;crown.x+=r*.36*Math.sin(a);
   leaves(crown,.159*height);
   if(!coarse){
    const fork=crown.clone();
    fork.x+=.63*r*Math.cos(a+.39);fork.z+=.63*r*Math.sin(a+.39);fork.y-=.49*r;
    limb(tip.clone().lerp(crown,.6),fork,.010*height);
    leaves(fork,.089*height)
   }
   drift.push([x,z,height,colour,crown.x,crown.y,crown.z,random()]);
   if(!coarse)drift.push([x,z,height,colour,crown.x+.3,crown.y*.86,crown.z+.11,random()]);
  }
  leaves(tip,.23*height);
  // Low shrub belt covers exposed soil between the elevated crowns.
  for(let j=0;j<2;j++)leaves(new T.Vector3((random()-.5)*3,.52+random()*.49,(random()-.5)*2.2),.9+random()*1.62);
  const tuft=random()*1.5+1.1;
  for(let j=0;j<(coarse?6:12);j++){
   const u=(17.5+.82*offset)*Math.sign(z);
   sedge.push([x,u,height,colour,random()*1.7-.85,tuft*(.42+.74*random()),.84*random()-.42,random()]);
  }
  sizes.push([...parts.map(o=>o.count),drift.length,sedge.length]);
 }
 const leaves=blades(U,true,drift),marsh=blades(U,false,sedge);
 parts.push(leaves,marsh);
 group.add(leaves,marsh);
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const fjord=createFjord(U,coarse),coast=new T.Group();
 coast.add(group,fjord.group);
 return {group:coast,update(s){
  if(fjord.update(s)){group.visible=false;return}
  group.visible=!!(s.river||s.crawling||s.shore>.58)&&s.depth<18;
  const river=s.river?s.riverIndex:3,reach=s.riverT||0;
  U.bankZone.value.set(river,s.tideMetres||0,s.scour||0,s.river?Math.min(1,reach*.66):1);
  if(!group.visible){s.landClimate=null;return}
  const wind=U.windSea.value.z,rain=U.weatherFront?.value.x||0;
  const climate=s.landClimate=landClimate(s,wind,rain);
  const {fall,temperature,amber,winter,growth}=climate;
  const density=([1,.78,.35,.81][river]??.74)*growth;
  const count=Math.floor(density*trees);
  for(const [i,obj] of parts.entries())obj.count=count?sizes[count-1][i]:0;
  leaves.visible=fall>.002&&!reduced?.matches;
  const gorge=river===1?Math.min(1,Math.max(0,(reach-3.8)*.94)):0;
  const dry=river===2?Math.min(1,.39+reach*.5):0;
  const highland=river===3?.92:river===2?.14+dry*.24:river===1?.22+.73*gorge:Math.min(.29,.045+reach*.029);
  const azimuth=(s.day??.34)*Math.PI*2;
  U.season.value.set(amber,winter,leaves.visible?fall:0,temperature);
  U.habitat.value.set(dry,gorge,highland,rain);
  U.keyLight.value.set(.54*Math.sin(azimuth),.26+.7*U.sun.value,-.73).normalize();
  U.bankTravel.value=s.river?(s.riverTravel??U.travel.value):U.travel.value;
 }};
}
