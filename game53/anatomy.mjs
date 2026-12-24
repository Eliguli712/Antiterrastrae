// Comparative study view for Antiterrastrae. The orca is the only measured
// skeleton. The other two retain the sonar labels and use a comparative rig.
import * as T from '../design/megalodon/vendor/three.module.js';
import {specimen,envelopes} from './anatomy-data.mjs';
import {clouds} from './ancestral.mjs';

export const speciesNames=['Orcinus orca','Zygophyseter','Pseudomacrosqualodelfinae'];
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h));
const unpack=(s,Tp)=>new Tp(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
function interpolate(arr,x,i){
 const a=clamp(x,0,arr.length-1.00001),k=Math.floor(a);
 return arr[k][i]+(arr[k+1][i]-arr[k][i])*(a-k);
}
function geometry(x,index){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(x,3));
 if(index){g.setIndex(new T.BufferAttribute(index,1));g.computeVertexNormals()}
 return g;
}
export function sonar(id){
 const raw=unpack(clouds[id-1].data,Int16Array),spec=envelopes[id-1];
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<raw.length;i+=3){lo=Math.min(lo,raw[i]);hi=Math.max(hi,raw[i])}
 const xyz=new Float32Array(raw.length),q=7.8/(hi-lo);
 for(let i=0;i<raw.length;i+=3){
  const u=(hi-raw[i])/(hi-lo),j=u*spec.centers.length-.5;
  // Remove the baked-in pose so that one freely moving spine drives all layers.
  xyz[i]=3.35-7.8*u;
  xyz[i+1]=raw[i+1]*q-.86*interpolate(spec.centers,j,0);
  xyz[i+2]=raw[i+2]*q-.9*interpolate(spec.centers,j,1);
 }
 const g=geometry(xyz,unpack(spec.faces,Uint16Array));
 g.userData={source:clouds[id-1].id,units:'cm',originalLength:(hi-lo)*.01};
 return g;
}
function scan(id){
 const raw=unpack(specimen.positions,Int16Array),v=new Float32Array(raw.length);
 const axis=specimen.guides;
 for(let i=0;i<raw.length;i+=3){
  const x=raw[i]/5000,y=raw[i+1]/5000,z=raw[i+2]/5000;
  let k=0;while(k+2<axis.length&&axis[k+1][0]<x)k++;
  const u=clamp((x+5.01)/10.014),j=k+clamp((x-axis[k][0])/(axis[k+1][0]-axis[k][0]));
  const taper=.34*(1-clamp((u-.49)/.47));
  v[i]=3.18-7.25*u;
  v[i+1]=(y-interpolate(axis,j,1))*(id===2?.48:.56)+taper*.70;
  v[i+2]=-(z-interpolate(axis,j,2))*(id===1?.70:.63);
 }
 const g=geometry(v,unpack(specimen.faces,Uint16Array));
 g.userData={source:'MSNUP C-301',comparative:!!id,license:'CC BY-SA 4.0'};
 return g;
}
// Independent, area-proportional samples on the original indexed triangles.
// A seeded stream and the per-species cache hold positions across frames.
export function bodySamples(parent){
 const tiles=[],cdf=[];let total=0,seed=0xa04155;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const A=new T.Vector3(),B=A.clone(),C=A.clone();
 for(const obj of parent.children){
  if(!obj.isMesh||!obj.material?.uniforms?.part)continue;
  const p=obj.geometry.attributes.position,indices=obj.geometry.index.array;
  for(let j=0;j<indices.length;j+=3){
   A.fromBufferAttribute(p,indices[j]);B.fromBufferAttribute(p,indices[j+1]);C.fromBufferAttribute(p,indices[j+2]);
   const area=B.sub(A).cross(C.sub(A)).length();
   if(area<1e-10)continue;
   total+=area;tiles.push([p,indices,j]);cdf.push(total);
  }
 }
 if(!tiles.length)throw Error('No body triangles');
 const xyz=new Float32Array(3*12600);
 for(let i=0;i<xyz.length;i+=3){
  let lo=0,hi=tiles.length-1;const target=random()*total;
  while(lo<hi){const mid=(lo+hi)>>1;if(cdf[mid]<target)lo=mid+1;else hi=mid}
  const [p,idx,j]=tiles[lo],u=Math.sqrt(random()),v=random();
  A.fromBufferAttribute(p,idx[j]);B.fromBufferAttribute(p,idx[j+1]);C.fromBufferAttribute(p,idx[j+2]);
  A.multiplyScalar(1-u).addScaledVector(B,u*(1-v)).addScaledVector(C,u*v).toArray(xyz,i);
 }
 const output=geometry(xyz);output.userData.source='Area-sampled player skin';return output;
}
// Sparse returns carry very few points on thin appendages. These lofts are
// comparative skin geometry only. They never enter the measured return layer.
export function appendages(U,current,id,surface,dye){
 function loft(sample){
  const p=[],indices=[],n=20,m=18;
  for(let i=0;i<=n;i++)for(let j=0;j<m;j++){
   const a=2*Math.PI*j/m;
   p.push(...sample(i/n,Math.cos(a),Math.sin(a)));
   if(i<n){
    const k=i*m+j,l=i*m+(j+1)%m;
    indices.push(k,k+m,l,l,k+m,l+m);
   }
  }
  current.add(element(U,geometry(new Float32Array(p),new Uint16Array(indices)),0,dye));
 }
 const tall=id===2,tail=tall?1.38:1.54,hh=tall?.66:.43;
 loft((t,c,s)=>[-.61-.54*t+(.66-.638*t)*c,.59+hh*t,.094*(1-.97*t)*s]);
 for(const side of [-1,1]){
  loft((t,c,s)=>{
   const width=Math.sqrt(1-t*t)*(.35+.19*Math.sin(3.8*t))+.007;
   return [-3.95-.49*t*t+width*c,-.07-.085*Math.sin(Math.PI*t)+width*.2*s,side*tail*t];
  });
  loft((t,c,s)=>{
   const chord=(.385+.123*Math.sin(4*t))*Math.sqrt(1-t*t)+.006;
   return [1.38-1.07*t+chord*c,-.18-(tall?.72:.61)*t+.21*chord*s,side*(.51+(tall?.92:1.12)*t)];
  });
  const p=surface.attributes.position.array,x=tall?1.88:2.10;
  let best=Infinity,y=0,z=0;
  for(let i=0;i<p.length;i+=3){
   const err=(p[i]-x)**2+(p[i+1]+.025)**2;
   if(side*p[i+2]>.18&&err<best){best=err;y=p[i+1];z=p[i+2]}
  }
  const eye=new T.SphereGeometry(.049,12,8);eye.translate(x,y,z);
  current.add(element(U,eye,0,[.008,.018,.024]));
 }
}
const vs=`
 uniform vec3 bones[44];uniform float t,amp,bias,size,breath,depth,phase,turn,flipper;
 varying vec3 n,w,p;
 vec3 bend(float u){
  float x=clamp(u*43.,0.,42.9999);int j=int(floor(x));
  return mix(bones[j],bones[j+1],fract(x));
 }
 void main(){
  vec3 v=position;
  if(amp>0.){
   float f=amp*(.035*sin(t*3.8+bias)+.075*breath-.18*min(1.,depth/700.));
   v.yz*=1.+f;
  }
  float u=clamp((3.35-v.x)/7.8,0.,1.);
  vec3 tangent=normalize(vec3(1.,0.,0.)-(bend(u+.012)-bend(u-.012))/.1872);
  vec3 up=normalize(cross(vec3(0.,0.,1.),tangent)),side=cross(tangent,up);
  mat3 basis=mat3(tangent,up,side);
  float tip=smoothstep(.71,1.97,abs(v.z))*step(-2.,v.x);
  vec3 joint=vec3(tip*(.088*cos(phase-.62)-.22*abs(turn)),tip*(.12*sin(phase-.64+v.z*.23)+flipper*sign(v.z)*.28+turn*.17*v.z),0.);
  vec3 q=vec3(v.x,0.,0.)+bend(u)+basis*(vec3(0.,v.yz)+joint);
  p=v;n=normalize(mat3(modelMatrix)*basis*normal);
  w=(modelMatrix*vec4(q,1.)).xyz;
  vec4 eye=viewMatrix*vec4(w,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(size*8./max(.1,-eye.z),1.,8.);
 }`;
const fs=`
 uniform vec3 dye;uniform float t,alpha,echo,ping,deep,bias,kind;
 varying vec3 n,w,p;
 void main(){
  float wave=pow(.5+.5*cos(3.3*p.x+3.6*t),12.);
  float bright=.07+.33*wave+.40*echo+.34*exp(-1.4*ping);
  float a=alpha;
  vec3 c=dye;
  #ifdef DOTS
   float rr=length(gl_PointCoord-.5);
   if(rr>.5)discard;
   a*=smoothstep(0.,.36,.5-rr);
   float rnd=fract(93.87*sin(dot(p,vec3(13.1,42.6,7.91))));
   float star=pow(max(0.,sin(211.*rnd+t*(.76+1.25*rnd))),31.);
   c=mix(c,vec3(1.,.76,.34),step(.956,rnd))*(.53+.65*wave+bright+1.74*star+.19*rnd);
  #else
   vec3 eye=normalize(cameraPosition-w),normal=normalize(n);
   if(!gl_FrontFacing)normal=-normal;
   float edge=pow(1.-abs(dot(eye,normal)),2.3);
   float light=.52+.46*dot(normal,normalize(vec3(.2,.82,.4)));
   if(kind==0.){
    float mottling=sin(p.x*8.+sin(p.z*4.))*sin(p.y*16.-p.z*4.);
    float belly=1.-smoothstep(-.56,-.16,p.y+mottling*.05);
    c=mix(c,vec3(.66,.78,.72),.88*belly)*(.3+light);
    c+=vec3(.15,.62,.67)*edge*(.55+bright)+.055*mottling*light;
   }else if(kind==2.){
    c=dye*(.51+.62*light)+vec3(.12,.38,.39)*(edge+bright*.45);
   }else if(kind==3.){
    c=dye*(.44+.53*light+bright*.46)+vec3(.18,.24,.22)*edge;
   }else{
    c=dye*(.38+bright+edge);a*=.14+.8*edge;
   }
  #endif
  gl_FragColor=vec4(c,a);
 }`;
function element(U,g,kind,dye,alpha=1,size=0,amp=0,bias=0){
 const dots=size>0;
 const mat=new T.ShaderMaterial({
  uniforms:{...U,kind:{value:kind},dye:{value:new T.Vector3(...dye)},alpha:{value:alpha},size:{value:size},amp:{value:amp},bias:{value:bias}},
  defines:dots?{DOTS:1}:{},vertexShader:vs,fragmentShader:fs,transparent:alpha<1||dots,
  depthWrite:alpha>=1&&!dots,side:T.DoubleSide,blending:dots?T.AdditiveBlending:T.NormalBlending
 });
 const obj=dots?new T.Points(g,mat):new T.Mesh(g,mat);
 obj.frustumCulled=false;obj.renderOrder=dots?4:kind===4?3:1;
 return obj;
}
function inner(U,source,vital){
 // The original biosonar demonstrator fits an acoustic cavity to 16
 // cross-sections. Use the body samples, never infer CT tissue from a return.
 const p=source.attributes.position.array;
 const bins=Array.from({length:16},()=>[10,-10,10,-10]);
 for(let i=0;i<p.length;i+=3){
  const q=bins[clamp(Math.floor((3.35-p[i])*16/7.8),0,15)];
  q[0]=Math.min(q[0],p[i+1]);q[1]=Math.max(q[1],p[i+1]);
  q[2]=Math.min(q[2],p[i+2]);q[3]=Math.max(q[3],p[i+2]);
 }
 const spaces=bins.slice(3,9).filter(b=>b[1]>b[0]);
 const width=Math.min(.63,...spaces.map(b=>.37*(b[3]-b[2]))),h=Math.min(.55,...spaces.map(b=>.36*(b[1]-b[0])));
 const group=new T.Group();
 function ellipsoid(x,y,z,rx,ry,rz,col,opacity=.76,amp=0){
  const g=new T.SphereGeometry(1,28,18);g.scale(rx,ry,rz);g.translate(x,y,z);
  group.add(element(U,g,3,col,opacity,0,amp,z*2.6));
 }
 if(vital){
  for(const side of [-1,1]){
   ellipsoid(.37,.215,.23*side,.87,.23,.179,[.05,.84,1],.66,1);
   ellipsoid(-.98,-.06,.15*side,.39,.086,.082,[.75,.27,.68],.9);
  }
  ellipsoid(1.02,-.15,.075,.225,.247,.214,[1,.135,.19],.99,1.85);
  ellipsoid(.12,-.209,-.035,.54,.184,.31,[.91,.41,.085],.93);
  ellipsoid(-.58,-.18,.03,.35,.185,.267,[.95,.61,.34],.86);
  for(const side of [-1,1]){
   const vessel=new T.CatmullRomCurve3([[1.02,-.15,0],[1.22,.13,side*.13],[.67,.29,side*.19],[-.52,.18,.1*side],[-1.44,.02,.07*side]].map(q=>new T.Vector3(...q)));
   group.add(element(U,new T.TubeGeometry(vessel,42,.028,7,false),3,side<0?[.1,.47,1]:[1,.17,.23],.94));
  }
  return group;
 }
 // Conceptual acoustic/respiratory layers only. No fossil organ claims.
 const cyan=[.12,.79,.82],coral=[1,.32,.18],gold=[1,.72,.32];
 for(const side of [-1,1])ellipsoid(.31,.08,.42*width*side,1.21,.72*h,width*.35,cyan,.69,1);
 ellipsoid(1.02,-.19,0,.28,.227,.246,coral,.96,.8);
 ellipsoid(2.57,.14,0,.38,.244,.28,gold,.85);
 const points=[[-3.87,0,0],[-2.41,.105,0],[-.62,.25,0],[1.05,.32,0],[2.15,.26,0]];
 const line=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
 group.add(element(U,new T.TubeGeometry(line,56,.026,7,false),3,gold,.94));
 for(let i=0;i<17;i++){const v=line.getPoint(i/17);ellipsoid(v.x,v.y,v.z,.046,.046,.046,gold,.93)}
 return group;
}
export function createAnatomy(U,common){
 const group=new T.Group(),cache=new Map();group.name='Comparative anatomy';group.visible=false;
 let previous='';
 function update(s){
  const id=clamp(Math.trunc(+s.species||0),0,2),layer=clamp(Math.trunc(+s.layer||0),0,4);
  const key=id+'/'+layer;
  if(key===previous)return;
  if(!group.parent)return;
  group.visible=!!(id||layer);
  group.clear();previous=key;
  if(!group.visible)return;
  if(!cache.has(id)){
   const surface=id?sonar(id):bodySamples(group.parent);
   cache.set(id,{surface});
  }
  const entry=cache.get(id),surface=entry.surface;
  const current=entry[layer]??=new T.Group();
  if(!current.children.length){
   const dye=id===1?[.16,.39,.5]:id===2?[.24,.53,.48]:[.11,.46,.53];
   if(!layer){
    current.add(element(U,surface,0,dye));
    appendages(U,current,id,surface,dye);
   }else if(layer===1){
    current.add(element(U,surface,1,id===1?[.98,.72,.36]:id===2?[.55,.91,.71]:[.20,.89,1],.9,id?3.8:2.35));
   }else{
    if(!entry.skeleton)entry.skeleton=scan(id);
    current.add(element(U,entry.skeleton,2,[.96,.82,.60],layer===2?1:.18));
    current.add(element(U,surface,1,dye,layer===2?.18:.14,1.65));
    if(layer>=3)current.add(inner(U,surface,layer===4));
   }
  }
  group.add(current);group.userData={species:speciesNames[id],layer,source:surface.userData.source||'player skin',points:surface.attributes.position.count,comparativeSkeleton:!!id};
 }
 return {group,update};
}
