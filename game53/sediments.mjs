// The three fictional corridors have individual deposits. Distances are in
// scene metres. The tidal level, scour and channel width come from stepRiver.
import * as T from '../design/megalodon/vendor/three.module.js';
import {deltaField} from './river-network.mjs';

// A mipmapped grain tile. RG contains pebble shading and coverage, B contains
// contact shadows at the much larger cobble scale, A is fine silt grain.
// Both the stones and their footprints are seeded together, once per scene.
function deposits(){
 const size=512,data=new Uint8Array(size*size*4),stones=[];
 let seed=4218;
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 for(let i=3;i<data.length;i+=4)data[i]=256*random();
 function stamp(x,z,r,aspect,angle,shadow){
  const c=Math.cos(angle)/r,s=Math.sin(angle)/r,tone=.32+.65*random(),reach=Math.ceil(r*1.6);
  for(let v=Math.floor(z)-reach;v<=z+reach;v++)for(let u=Math.floor(x)-reach;u<=x+reach;u++){
   const dx=u+.5-x,dz=v+.5-z;
   const a=dx*c+dz*s,b=(dz*c-dx*s)/aspect;
   const i=4*((u&(size-1))+size*(v&(size-1)));
   let d=a*a+b*b;
   if(shadow){
    data[i+2]=Math.max(data[i+2],245*Math.max(0,1-.46*d));
   }else if(d<1.9){
    d+=.09*b*a*a+.16*a*b*b+.065*(data[i+3]/255-.5);
    if(d<1){
     const h=Math.sqrt(1-d),sun=(dx*.63-dz*.31)/r+.74*h;
     data[i]=Math.min(255,255*tone*(.14+.8*Math.max(0,sun))*(.64+.36*h));
     data[i+1]=255;
    }else if(data[i+1]<240){
     data[i]=8;data[i+1]=Math.max(data[i+1],190*(1.9-d));
    }
   }
  }
 }
 for(let i=0;i<7200;i++)stamp(size*random(),size*random(),1.1+8.4*random()**4,.46+.52*random(),Math.PI*random(),false);
 for(let i=0;i<245;i++){
  const anchorX=random()*40-20,anchorZ=random()*40-20,scale=.21+.56*random()**2;
  const count=2+Math.floor(5*random());
  for(let j=0;j<count;j++){
   const x=j?anchorX+scale*(random()-.5)*5:anchorX;
   const z=j?anchorZ+scale*(random()-.5)*3:anchorZ;
   if(Math.max(Math.abs(z),Math.abs(x))>19.85)continue;
   const r=j?scale*(.17+.42*random()):scale,aspect=.55+.4*random(),angle=(random()-.5)*2.8;
   // Reject intersecting neighbours, including stones in adjacent groups.
   let clear=true;
   for(let k=0;k<stones.length;k+=7){
    const dx=x-stones[k],dz=z-stones[k+1],radius=r+stones[k+2];
    if(dx*dx+dz*dz<radius*radius){clear=false;break}
   }
   if(!clear)continue;
   stones.push(x,z,r,aspect,angle,random(),.32+.35*random());
   stamp(size*(.5+(x-.17*r)/40),size*(.5+(z+.09*r)/40),size*r/40,aspect,angle,true);
  }
 }
 const grit=new T.DataTexture(data,size,size);
 grit.wrapS=grit.wrapT=T.RepeatWrapping;
 grit.magFilter=T.LinearFilter;grit.minFilter=T.LinearMipmapLinearFilter;
 grit.generateMipmaps=true;grit.needsUpdate=true;
 return {stones,grit};
}

const terrain=`
 uniform vec4 bankZone;
 uniform float floorGap;
 // Choose a different part of the sediment field in each river.
 vec2 alluvial(vec2 q){return q+bankZone.x*vec2(13.71,-11.33);}
 float offsetBank(vec2 q){return abs(q.y+1.9*sin(q.x*.092));}
 float bedHeight(vec2 q){
  vec2 p=alluvial(q);
  vec2 boat=vec2(travel,riverOffset);
  float hummock=noise(p*vec2(.19,.31));
  float phase=2.52*p.x+.46*p.y+3.6*noise(p*vec2(.12,.35));
  float bar=.6*sin(phase)+.21*sin(2.*phase+.65);
  // The central swim lane has at most a few centimetres of positive relief.
  float margin=smoothstep(2.4,6.,length((q-boat)*vec2(.61,1.)));
  float lateral=offsetBank(q)/halfChannel,mid=offsetBank(boat)/halfChannel;
  // The outside of the bend cuts through inclined beds. On the inside,
  // decelerating water leaves a crescent bar with a fine ripple train.
  float bankRise=2.*(smoothstep(.17,.76,lateral)-smoothstep(.17,.76,mid));
  float curvature=sin(q.x*.092)*sign(q.y+1.9*sin(q.x*.092));
  float pointBar=smoothstep(.48,.74,lateral)*(.68*curvature+.1*bar);
  float cut=1.-smoothstep(.045,.22,abs(lateral-.61+.05*bar));
  float pool=.39*sin(.11*p.x+.29*p.y)*noise(p*.035);
  float ledge=noise(p*vec2(.27,.83))-.5;
  float relief=(.22+.14*margin)*(hummock-.5)+(.064+.059*margin)*bar;
  return -floorGap+max(-.245,relief-.136+.091*margin)
   +margin*(bankRise+pointBar-.49*cut+pool+.47*ledge);
 }
 float stoneField(vec2 local,vec2 q){
  float rim=max(abs(local.x),abs(local.y));
  return (1.-smoothstep(15.,19.,rim))*(1.-smoothstep(.60,.713,offsetBank(q)/halfChannel));
 }
`;

const light=`
 uniform sampler2D grit;
 const vec3 beam=vec3(.691,.67,-.27);
 // Amber clay, blue-grey gravel and a pale sand bar, respectively.
 vec3 deposit(vec3 amazon,vec3 yangtze,vec3 nile){
  return bankZone.x<.5?amazon:(bankZone.x<1.5?yangtze:nile);
 }
 vec3 limestone(){
  return deposit(vec3(.62,.45,.28),vec3(.52,.575,.54),vec3(.74,.61,.39));
 }
 vec3 shale(){
  return deposit(vec3(.163,.099,.082),vec3(.073,.114,.138),vec3(.198,.152,.118));
 }
 vec3 submerged(vec3 w,vec3 N,vec3 albedo,float gloss){
  vec3 ray=w-cameraPosition;
  float dist=max(.01,length(ray));
  vec2 q=vec2(w.x+travel,w.z+riverOffset);
  float lit=max(0.,dot(N,beam));
  float flash=pow(max(0.,dot(N,normalize(beam-ray/dist))),27.)*gloss;
  float lace=caustic(q*.29+w.y*.048);
  float silty=exp(-.022*max(0.,depth-w.y));
  vec3 c=albedo*(.47+.75*lit)*(vec3(.70,.95,1.)+vec3(.23,.06,.0)*silty);
  c+=vec3(.36,.53,.55)*(flash*.42+lace*lit*(.12+.31*silty));
  c*=shade;
  // Keep sonar contour and rewind response continuous across exposed stones.
  float scan=exp(-abs(length(w)-ping*14.)*.52);
  c+=vec3(.09,.72,.78)*scan*(.8+1.-smoothstep(.0,.11,abs(fract(w.y*.82)-.5)));
  c=veil(c,dist,ray.y/dist);
  c+=vec3(.023,.116,.13)*shade*smoothstep(11.,48.,dist);
  return mix(c,c.bgr,echo*.37);
 }
`;

const bedVertex=`
 varying vec3 w;
 void main(){
  w=position;
  // Half-metre cells throughout the cobble field. Stretch the outer
  // cells towards the skyline beyond that field.
  vec2 rim=max(abs(w.xz)-20.,vec2(0.));
  w.xz+=sign(w.xz)*rim*rim*.077;
  vec2 q=vec2(w.x+travel,w.z+riverOffset);
  float bankD=offsetBank(q);
  float bank=smoothstep(halfChannel*.77,halfChannel,bankD);
  w.y=bedHeight(q);
  if(bank>0.){
   // Same tributary cuts and floodplain levels as the bank and root meshes.
   float rocks=cloud(q*.41);
   float scarp=smoothstep(halfChannel+8.,halfChannel+28.,bankD);
   float crags=1.-abs(2.*cloud(q*.087+1.39*rocks)-1.);
   float ridge=crags*crags*(6.+15.*cloud(q*.072+31.))+3.2*rocks;
   float floodplain=depth+.67+.65*rocks-.43*bankZone.y;
   float rise=scarp*mix(1.8,.24*ridge,bankZone.w*(bankZone.x==2.?.14:1.));
   float wetMargin=mix(floodplain+rise,depth-2.6,creek(q));
   w.y=min(depth+1.5+rise,mix(w.y,wetMargin,bank));
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }
`;

const bedFragment=`
 varying vec3 w;
 void main(){
  vec2 q=vec2(w.x+travel,w.z+riverOffset),p=alluvial(q);
  vec3 dx=dFdx(w),dy=dFdy(w);
  vec3 N=normalize(cross(dx,dy));if(N.y<0.)N=-N;
  float level=w.y+floorGap;
  float bank=offsetBank(q)/halfChannel;
  vec2 uv=p+vec2(.27,1.)*level;
  // Scour exposes gravel lenses. Finer silt settles in the side arms and
  // sand collects in long streaks, separated by transverse current ripples.
  float bands=cloud(p*vec2(.11,.43));
  float wash=cloud(uv*vec2(.38,1.17)+1.53*bands);
  float speck=cloud(uv*6.31);
  float phase=14.1*p.x+1.72*p.y+7.6*wash+4.3*bands+.47*speck;
  float ripple=sin(phase+.46*sin(phase-.65));
  float sand=smoothstep(.21,.74,.64*bands+.36*wash+.09*ripple+.16*step(1.5,bankZone.x));
  float gravel=smoothstep(.32,.66,.54*wash+.46*(1.-bands)+.21*(speck-.5)+.083*bankZone.z
              +.17*step(.5,bankZone.x)*step(bankZone.x,1.5)-.19*bank-.05);
  vec4 fine=texture2D(grit,uv*.559);
  vec4 coarse=texture2D(grit,uv*.171+vec2(.18,.39));
  float grain=texture2D(grit,uv*.103).a;
  float shadow=texture2D(grit,p/40.+.5).b*stoneField(w.xz,q);
  vec3 mud=deposit(vec3(.33,.185,.118),vec3(.259,.235,.199),vec3(.284,.188,.125));
  vec3 silt=deposit(vec3(.52,.353,.205),vec3(.45,.454,.365),vec3(.68,.503,.274));
  vec3 c=mix(mud,silt,sand);
  c*=(.52+.65*speck+.21*grain+.14*ripple*sand);
  // Dark laminae follow the eroded faces of channel cuts.
  float cut=smoothstep(.09,.68,1.-N.y);
  float seam=level*8.3+4.4*bands+1.12*wash+.26*speck;
  float stratum=sin(seam+.53*sin(seam*3.27));
  float strata=.5+.5*stratum;
  float fissure=1.-smoothstep(.007,.045+fwidth(uv.x*.23),abs(fract(.19*p.x+.1*bands+.079*level+.018*speck)-.5));
  float slump=noise(vec2(2.7*seam,.1*p.y));
  c=mix(c,mix(shale(),silt,.21+.65*strata),cut);
  float vein=1.-smoothstep(.02,.12,abs(fract(seam*.28)-.5));
  c+=limestone()*cut*.26*vein;
  c*=1.-cut*(.56*fissure+.23*slump);
  float biofilm=smoothstep(.48,.77,.43*wash+.49*speck+.2*bank);
  c=mix(c,c*vec3(.48,.84,.56),biofilm*.76*(1.-cut));
  // Bump normals from a surface gradient keep the grain attached on slopes.
  float relief=.0095*ripple*sand+.014*speck+.0022*grain+.004*strata*cut;
  vec3 X=cross(dy,N),Y=cross(N,dx);float det=dot(dx,X);
  vec3 grad=(dFdx(relief)*X+dFdy(relief)*Y)*sign(det)/max(1e-9,abs(det));
  N=normalize(N-grad);
  float gritMix=(.12+.88*gravel)*(1.-cut);
  c=mix(c,mix(.34*shale(),limestone(),fine.r),fine.g*(.34+.52*gravel)*(1.-cut));
  c=mix(c,mix(.28*shale(),limestone()*1.24,coarse.r),coarse.g*gritMix);
  c*=.86+.28*texture2D(grit,uv*.39).a;
  c*=1.-.86*shadow;
  vec3 colour=submerged(w,N,c,.43*(1.-gravel)+.04);
  vec3 dry=deposit(vec3(.10,.151,.071),vec3(.115,.151,.093),vec3(.37,.26,.137));
  dry=(dry+speck*vec3(.21,.19,.087))*(.55+.45*sun);
  gl_FragColor=vec4(mix(colour,dry,smoothstep(depth-.34,depth+.13,w.y)),1.);
 }
`;

const cobbleVertex=`
 attribute vec4 centre;
 attribute vec3 shape;
 varying vec3 w,normalStone;
 varying float mineral,exposed;
 // Barycentric interpolation on the same diagonal as PlaneGeometry. The
 // bed between samples is a triangle, not the analytic noise surface.
 float groundAt(vec2 local){
  vec2 cell=floor(2.*local),f=fract(2.*local);
  float h=.5;
  if(f.x+f.y>1.){cell+=1.;f=1.-f;h=-h;}
  vec2 at=.5*cell+vec2(travel,riverOffset);
  float y=bedHeight(at);
  return y+f.x*(bedHeight(at+vec2(h,0.))-y)+f.y*(bedHeight(at+vec2(0.,h))-y);
 }
 void main(){
  vec2 local=mod(centre.xy-alluvial(vec2(travel,riverOffset))+20.,40.)-20.;
  vec2 q=vec2(local.x+travel,local.y+riverOffset);
  float extent=stoneField(local,q);
  float r=centre.z;
  float a=shape.x;
  mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 p=position;
  mineral=shape.y;
  float tilt=(mineral-.5)*.34;
  float flattened=mix(min(.25,.071/r),shape.z,smoothstep(3.9,6.6,length(local*vec2(.72,1.))));
  float height=r*flattened;
  float wear=.96+.117*sin(3.92*p.x+4.2*p.z+23.*mineral)*sin(2.66*p.y-.68);
  vec2 delta=turn*(r*wear*vec2(p.x,centre.w*p.z));
  p.y=(p.y+tilt*p.x)*wear;
  w.xz=local+delta;
  // Each lower rim penetrates the same bed surface. Sink stones
  // before wrapping their positions or before the slope reaches a creek.
  exposed=p.y-.11-1.36*(1.-extent);
  w.y=groundAt(w.xz)+height*exposed;
  normalStone=vec3(normal.x-tilt*normal.y,normal.y/flattened,normal.z/centre.w);
  normalStone.xz=turn*normalStone.xz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }
`;
const cobbleFragment=`
 varying vec3 w,normalStone;
 varying float mineral,exposed;
 void main(){
  vec2 q=vec2(w.x+travel,w.z+riverOffset);
  float elevation=w.y+floorGap;
  vec2 uv=q+vec2(-.69,.86)*elevation+17.7*mineral;
  float pitting=cloud(uv*12.);
  float speck=texture2D(grit,uv*.136).a;
  float bed=elevation+.24*uv.x*(mineral-.6)+.06*uv.y;
  float lamina=bed*(32.+mineral*24.)+2.08*cloud(uv*2.14)+.47*pitting;
  float pale=1.-smoothstep(.12,.49,abs(sin(.54*lamina)));
  float grain=.49*pitting+.26*speck+.25*(.5+.5*cos(2.3*lamina));
  vec3 c=mix(shale(),limestone(),.04+.69*mineral*mineral);
  c*=.36+1.21*grain;
  c=mix(c,limestone(),pale*.41*smoothstep(.29,.53,grain));
  float calcite=abs(sin(.43*lamina+.31*pitting));
  float vein=1.-smoothstep(.006,.09+fwidth(calcite),calcite);
  c+=limestone()*.24*vein*(1.-smoothstep(.13,.73,fwidth(calcite)));
  c*=.78+.44*texture2D(grit,uv*.49).a;
  c*=.39+.61*smoothstep(-.07,.53,exposed);
  vec3 N=normalize(normalStone+vec3(pitting-.5,.0,speck-.5)*.32);
  gl_FragColor=vec4(submerged(w,N,c,.66),1.);
 }
`;

export function riverbed(U,common){
 const {stones,grit}=deposits();
 const uniforms={...U,grit:{value:grit}},base=common+deltaField+terrain;
 const ground=new T.PlaneGeometry(88,88,176,176);ground.rotateX(-Math.PI/2);
 const bed=new T.Mesh(ground,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:base+bedVertex,fragmentShader:base+light+bedFragment}));
 const geometry=new T.InstancedBufferGeometry(),sphere=new T.SphereGeometry(1,16,5,0,2*Math.PI,0,2.1);
 geometry.setIndex(sphere.index);geometry.setAttribute('position',sphere.attributes.position);
 geometry.setAttribute('normal',sphere.attributes.normal);
 const buffer=new T.InstancedInterleavedBuffer(new Float32Array(stones),7);
 geometry.setAttribute('centre',new T.InterleavedBufferAttribute(buffer,4,0));
 geometry.setAttribute('shape',new T.InterleavedBufferAttribute(buffer,3,4));
 geometry.instanceCount=stones.length/7;
 const cobbles=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,
   vertexShader:base+cobbleVertex,fragmentShader:base+light+cobbleFragment}));
 bed.frustumCulled=cobbles.frustumCulled=false;
 bed.material.addEventListener('dispose',()=>grit.dispose());
 bed.add(cobbles,detritus(uniforms,base));
 return bed;
}

// A repeated alluvial patch with rooted streamers, fallen snags and broken
// valves. The whole object wraps at once and follows the signed river travel.
// A narrow safety envelope leaves the diving lane clear for the flukes.
function detritus(uniforms,base){
 const vertices=[],indices=[],anchor=[],nature=[];
 let seed=721;
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 for(let k=0;k<254;k++){
  const x=rnd()*48-24,z=rnd()*48-24,h=.42+1.1*rnd(),theta=6.28*rnd(),tint=rnd();
  const kind=k%9===0?1:k%3===0?2:0;
  const v=(a,b,c,j)=>{
   vertices.push(a,b,c);anchor.push(x,z,h,theta);nature.push(kind,tint,j)
  };
  const quad=(a,b,c,d)=>indices.push(a,b,c,b,d,c);
  if(kind===0){
   // Ribbons twist in the current. Their attachment points do not move.
   for(let j=0;j<10;j++){
    const angle=rnd()*6.28,A=Math.cos(angle),B=Math.sin(angle),l=.48+rnd()*.46;
    for(let n=0;n<6;n++){
     const p=n/5,width=.028*(1.-p*p)+.003;
     const g=.36*p*p+.082;
     for(const q of [-1,1])v(g*A+q*width*B,l*p-.12,g*B-q*width*A,p);
     const o=vertices.length/3-4;if(n)quad(o,o+1,o+2,o+3)
    }
   }
  }else if(kind===1){
   for(let j=0;j<6;j++){
    const a=j?rnd()*1.8-.9:-1.04,L=j?.36+.36*rnd():2.15;
    for(let n=0;n<=6;n++){
     const p=n/6,X=a+p*L,Y=.15+.098*Math.sin(3.*X),Z=.11*Math.cos(4.*X);
     const r=(j?.058:.174)*(1.-p*.79);
     const offset=vertices.length/3;
     for(let i=0;i<6;i++){
      const b=i*Math.PI/3;
      v(X,Y-.12+r*Math.cos(b)+(j?p*.24:0),Z+r*Math.sin(b)+(j?(j%2?1:-1)*p*.35:0),p);
      const m=offset+i,o=offset+(i+1)%6;if(n)quad(m-6,o-6,m,o)
     }
    }
   }
  }else{
   for(let j=0;j<9;j++){
    const a=rnd()-.5,b=rnd()-.5,l=.065+.15*rnd();
    for(let n=0;n<4;n++){
     const p=n/3,offset=vertices.length/3;
     for(let i=0;i<9;i++){
      const t=(i/8-.5)*1.84;
      v(a+l*p*Math.cos(t),-.03+l*(.1+.74*p-.21*t*t+.064*(i%2)),b+l*p*Math.sin(t),p);
      if(i&&n){const r=offset+i;quad(r-10,r-9,r-1,r)}
     }
    }
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('baseAt',new T.Float32BufferAttribute(anchor,4));
 g.setAttribute('detail',new T.Float32BufferAttribute(nature,3));
 g.setIndex(indices);
 const vary='varying vec3 w,identity,objectCoord;';
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:base+vary+`
   attribute vec4 baseAt;
   attribute vec3 detail;
   void main(){
    vec2 a=mod(baseAt.xy-alluvial(vec2(travel,riverOffset))+24.,48.)-24.;
    vec2 at=a+vec2(travel,riverOffset);
    float scale=baseAt.z*(1.-smoothstep(19.,23.,max(abs(a.x),abs(a.y))));
    scale*=1.-smoothstep(.64,.753,offsetBank(at)/halfChannel);
    vec3 p=position;
    float A=baseAt.w;
    p.xz=mat2(cos(A),sin(A),-sin(A),cos(A))*p.xz;
    if(detail.x<.5){
     float v=detail.z*detail.z;
     p.x+=v*(.23*sin(2.7*t+.49*at.x+p.z)+.39*sin(.56*t+at.y*.27));
     p.z+=v*.075*sin(1.9*t+.67*at.x+.36*at.y);
     p.y*=.64+.21*detail.y;
    }
    float clearance=smoothstep(2.5,5.3,length(a*vec2(.58,1.)));
    scale*=mix(.21,1.,clearance);
    w.xz=a+scale*p.xz;
    vec2 p0=at+(detail.x<.5?vec2(0.):scale*p.xz);
    w.y=bedHeight(p0)+scale*p.y-.051;
    identity=detail;objectCoord=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
   }`,
  fragmentShader:base+light+vary+`
   void main(){
    vec3 N=normalize(cross(dFdx(w),dFdy(w)));
    vec3 albedo;
    float fibre=noise(objectCoord.xz*vec2(13.,81.)+objectCoord.y*31.);
    if(identity.x<.5){
     albedo=mix(vec3(.07,.16,.066),vec3(.34,.42,.152),identity.y);
     albedo*=.43+.86*identity.z+.2*fibre;
    }else if(identity.x<1.5){
     albedo=mix(vec3(.135,.074,.032),vec3(.39,.23,.094),fibre);
    }else{
     albedo=mix(vec3(.277,.224,.173),vec3(.799,.78,.65),identity.z);
     albedo*=.77+.14*sin(24.*identity.z)+.2*fibre;
    }
    gl_FragColor=vec4(submerged(w,N,albedo,.21),1.);
   }`
 });
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;
 return mesh
}
