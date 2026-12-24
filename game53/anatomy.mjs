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
  if(amp>1.9){
   float pulse=.5+.5*cos(t*5.1);
   vec3 c=vec3(1.08,-.364,-.144);
   v=c+(v-c)*(1.-.087*pow(pulse,4.));
  }else if(amp==1.){
   float rise=.095*breath-.115*min(1.,depth/700.);
   v.y+=rise*(v.y-.064);
  }else if(amp>0.){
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
   if(kind==5.){
    float crest=pow(max(0.,dot(reflect(-normalize(vec3(.22,.73,.67)),normal),eye)),16.);
    float wash=pow(.5+.5*cos(9.*p.x+3.5*t),12.);
    c=dye*(.44+.52*light+.22*bright+.14*wash)
      +edge*(dye*.35+vec3(.19,.195,.26))+.26*crest;
   }else if(kind==0.){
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
// Schematic odontocete viscera in the same rest coordinates as scan(0).
// +x rostral, +y dorsal, +z animal right. The C-301 mount is slightly
// oblique in transverse section; taper the thoracic offset caudally.
// Cardiac orientation follows PMC8833494. Relative abdominal topology is
// comparative (NOAA TM-NMFS-SWFSC-198), not soft-tissue CT for C-301.
function organs(U,group){
 const cyan=[.045,.72,.92],ice=[.53,.98,1],red=[.98,.055,.135],
       amber=[.92,.28,.04],cream=[1,.73,.39],violet=[.72,.25,.87];
 const frame=(x,y,z)=>new T.Vector3(x,y,z+clamp((x+.5)/1.05)*(-.08+.18*y));
 function add(g,name,c,a=1,amp=0,order=2){
  const obj=element(U,g,5,c,a,0,amp);
  obj.name=name;obj.renderOrder=order;obj.material.side=T.FrontSide;
  group.add(obj);
 }
 // Each station specifies the axial centre and dorsoventral / transverse
 // radii. Continuous sections keep the tapered lung bases inside the ribs.
 function volume(name,c,stations,alpha=1,amp=0,ripple=0){
  const n=44,m=28,p=[],faces=[];
  for(let i=0;i<=n;i++){
   const t=i/n*(stations.length-1),[x,y,z,ry,rz]=[0,1,2,3,4].map(j=>interpolate(stations,t,j));
   for(let j=0;j<m;j++){
    const a=j*2*Math.PI/m;
    const f=1+ripple*(Math.sin(1.41*i+.34*Math.sin(a*3))*Math.cos(a*7+i*.15));
    p.push(...frame(x,y+Math.cos(a)*ry*f,z+Math.sin(a)*rz*f).toArray());
    if(i<n){
     const k=i*m+j,l=i*m+(j+1)%m;
     faces.push(k,l,k+m,l,l+m,k+m);
    }
   }
  }
  add(geometry(new Float32Array(p),new Uint16Array(faces)),name,c,alpha,amp);
 }
 function tube(name,c,r,pts,alpha=.89){
  const path=new T.CatmullRomCurve3(pts.map(q=>frame(...q)));
  add(new T.TubeGeometry(path,Math.max(12,pts.length*4),r,8,false),name,c,alpha,0,3);
 }
 // Heart base cranial, apex caudoventral. Dorsoventral flattening and a
 // slight leftward apex, with contraction centred on the ventricles.
 volume('Heart',red,[[.77,-.433,-.062,0,0],[.86,-.414,-.03,.062,.105],
  [1,-.379,0,.112,.186],[1.13,-.35,0,.13,.194],[1.22,-.33,0,.104,.151],
  [1.295,-.306,.017,0,0]],1,2);
 tube('Aortic arch',[1,.15,.16],.031,[[1.15,-.27,-.03],[1.26,-.16,-.046],[1.17,-.09,-.034],[.94,-.075,-.025],[.24,-.03,-.024],[-.59,.013,-.024],[-1.56,.045,-.022]]);
 tube('Caudal vena cava',[.15,.36,1],.024,[[-1.56,.01,.036],[-.8,-.021,.044],[-.1,-.066,.044],[.49,-.129,.046],[1.12,-.25,.037]]);
 tube('Trachea',ice,.035,[[1.72,-.1,0],[1.54,-.106,0],[1.38,-.126,0]]);
 for(const side of [-1,1]){
  volume(side>0?'Right lung':'Left lung',cyan,[
   [.105,.043,side*.135,0,0],[.23,.006,side*.159,.08,.094],
   [.46,-.052,side*.183,.146,.138],[.7,-.085,side*.183,.172,.135],
   [.91,-.078,side*.167,.16,.12],[1.15,-.082,side*.15,.157,.106],
   [1.34,-.091,side*.134,.123,.09],[1.49,-.106,side*.11,0,0]],.73,1);
  tube('Principal bronchus',ice,.017,[[1.38,-.126,0],[1.24,-.104,.145*side],[.92,-.068,.175*side],[.43,-.03,.178*side]]);
  for(let i=0;i<5;i++){
   const x=1.19-.135*i,y=-.079+i*.007;
   for(const d of [-1,1])tube('Bronchial branch',ice,.006,[[x,y,side*.17],
    [x-.067,y+d*.036,side*.202],[x-.159,y+d*.083,side*.226]],.68);
  }
  tube('Pulmonary artery',[.29,.49,1],.017,[[1.108,-.295,.055*side],[1.18,-.2,.128*side],[1.027,-.135,.157*side],[.79,-.128,.21*side]]);
  tube('Renal artery',[1,.23,.26],.01,[[-.73,.016,-.024],[-.78,-.027,side*.123],[-.88,-.053,side*.204]]);
  // Reniculate surface texture is symbolic, not a count of reniculi.
  volume(side>0?'Right kidney':'Left kidney',violet,[
   [-1.29,-.056,side*.192,0,0],[-1.16,-.059,side*.22,.08,.094],
   [-.96,-.062,side*.24,.107,.114],[-.76,-.056,side*.245,.111,.112],
   [-.59,-.04,side*.236,.079,.09],[-.491,-.033,side*.223,0,0]],1,0,.095);
 }
 // The diaphragm slopes caudodorsally. Each liver lobe lies on its
 // abdominal side, the broad forestomach to the animal's left.
 for(const side of [-1,1])tube('Diaphragmatic margin',[.85,.98,.83],.009,
  [[.071,.054,.162*side],[.252,-.102,.283*side],[.52,-.246,.295*side],[.68,-.421,.21*side],[.739,-.558,.035*side]],.63);
 volume('Liver · right lobe',amber,[[-.226,-.23,.138,0,0],[-.064,-.216,.132,.127,.17],[.133,-.243,.124,.177,.197],[.334,-.32,.12,.177,.183],[.503,-.396,.113,.126,.137],[.644,-.458,.098,0,0]]);
 volume('Liver · left lobe',[.99,.355,.061],[[.024,-.36,-.132,0,0],[.184,-.325,-.121,.117,.137],[.369,-.363,-.108,.146,.132],[.542,-.424,-.08,.096,.108],[.646,-.46,-.061,0,0]]);
 volume('Forestomach',cream,[[-.493,-.232,-.195,0,0],[-.398,-.24,-.202,.134,.114],
  [-.226,-.218,-.205,.181,.142],[-.047,-.201,-.208,.159,.136],[.103,-.141,-.186,.062,.084],[.181,-.105,-.132,0,0]]);
 volume('Main stomach',[.99,.64,.36],[[-.526,-.321,-.034,0,0],[-.433,-.327,-.032,.109,.113],
  [-.298,-.329,-.014,.118,.124],[-.185,-.32,-.023,0,0]]);
 tube('Pyloric stomach',cream,.056,[[-.355,-.309,.019],[-.326,-.308,.114],[-.25,-.335,.149],[-.158,-.37,.132]],1);
 return group;
}

function inner(U,source,vital){
 if(vital)return organs(U,new T.Group());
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
    current.add(element(U,surface,1,id===1?[.98,.72,.36]:id===2?[.55,.91,.71]:[.20,.89,1],.9,id?3.8:1.75));
   }else{
    if(!entry.skeleton)entry.skeleton=scan(id);
    current.add(element(U,entry.skeleton,2,[.96,.82,.60],layer===2?1:layer===4?.115:.18));
    current.add(element(U,surface,1,dye,layer===2?.18:.14,1.65));
    if(layer>=3)current.add(inner(U,surface,layer===4));
   }
  }
  group.add(current);group.userData={species:speciesNames[id],layer,source:surface.userData.source||'player skin',points:surface.attributes.position.count,comparativeSkeleton:!!id};
 }
 return {group,update};
}
