import {sectionLight} from './illumination.mjs';
// Comparative study view for Antiterrastrae. The orca is the only measured
// skeleton. The other two retain the sonar labels and use a comparative rig.
import * as T from '../design/megalodon/vendor/three.module.js';
import {specimen,envelopes} from './anatomy-data.mjs';
import {clouds} from './ancestral.mjs';

export const speciesNames=['Orcinus orca','Zygophyseter','Pseudomacrosqualodelphis · proxy'];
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
// Orientation of the mounted skeleton relative to the swimming centreline.
// Stations are axial x, roll in radians, and the symmetry plane at y = .21.
// These values are fitted to reflected surface samples on successive sections.
const mount=[
 [-3.3,.17,.037],[-2,.19,.02],[-1,.2,.003],[-.2,.17,-.004],[.2,.27,-.013],
 [.5,.31,-.021],[.8,.3,-.052],[1.1,.25,-.095],[1.25,.265,-.09],[1.55,.3,-.05],
 [1.8,.31,-.008],[2.12,.25,-.005],[2.3,.25,0],[2.8,.26,.018],[3.2,.26,.022]
];
// C-301, same attribution and CC BY-SA 4.0 terms as anatomy-data.mjs.
// A minimum cut on the face adjacency graph separates both dentaries and
// attached teeth at the two jaw joints and one fused dental contact. These
// are delta-coded face indices into the existing preview, 255 continues.
// Split *only* shared display vertices. All original triangles are drawn once.
const dentaries='ggEGCAELAgEBAgUJBQcNCgEMAgUCBwECBAIECQUBAQEBBQEBAgUBCQEKBAcBBQgBAgsIBAIDAgUHAQUEAgECAwEBAgEDAwIDBAEBCAECAQUHAQUNBQEBBAYBBAECAQsBCwQCBQUCBgMDAwMCBAwEAgQOBgUBCQcCAwECCQ4BAQEEAgUEBQIGAgECAgENAQcBAgEBAgoGBAQBCAEBAgYBAQEBAQIKAwIFAgIEAQICAgQBBQMDBggDCAMGAQQDBwEEAw0BCgEBAQIEDAECAQIBBQUJAwgDBAEGBwUNAQEBAgUWAwYIBAIEAQIDAggHBAEGAQIBBAUCAQwBBQQCAwMSBAMBAQcDAwEDBgkHBQQEAwEMAQUFBQMBAQIEBgEDBgQEAgQBAQYBAgIIAgIBBAEDAwMQDAgECAEBDAcBAwYGAgECAgEQAQcHAgIBBQIIAgEBBAMGBAIDBgwKAgECBAEBAQEHBg4IAQcDAwIIAQECAQEBAQECBAEKCwEJAgUCCAMGAQIBAgoEBQsFAw0GAQQJDAYDDgMCAQUBAwYIAQcVDAUFAwETAQMTAwcBAwgaAg4KAgYEAQEaBgELDBcFBQUNDAkBAQEDAQIDBwIGAwEBDwoIAgMQAwcDCQETBAEDAQICBAEHBxUKBAYCBwUBBQIPAgcHAREWAQEBGAQFBQYOAQEBBQ4BBAICAREJAg8BFw8BIAEMIgMCAQkDBAEJBAIEGgQQBAcEBgQuBw8GBgkCCgYGAwUaJwYEIAEEBQEGHgUnAkIIDAECAQgHBAMCAx4+HgIPBgEJAgIHAQYFCgENAQoqAgIjBQEEEQ0WCAEFHAEBFAEKBR0DAgICAREELwMRAQEIAQQGBwsJEgIdAgUCAQEKAQwkCA0EBAICAQEFAxMGGwEBCQQIAwIPDQIFAQQMAQUXEAUBCAcQBgECCgkEEwcCCAECEzAWHgEBAQEBDhEEBQgpAgEBAQcJDSUDAQEeAwEBAQIBBgUREQoKDAITCgMWAw8IGhQFDAgGMgQNIgcJGxYGAQEDAQEBOQgJG0QDOAEgJQYKICMICB8CAgcXJAk4EgMHAwkSAgdRDiQNMAJGHREQHgs7LwQDKGICFyIIAgcCGgYIBgMiDDUNAwUEASoNBw0HMSkCGlACGA4wFwECARz/Vf89dCAWBOdAIQYMBD6cWBcxAQEBD3QHAgQBRhICMQELVxEBGW8zJwEYAkUvVRQEKZFrN0ELWRQRDQJEB01DMA09Gx3pQjoSgx9JCp9RAf+UP0EFBQeVFa9LuLj/Y4Gmq/8gDCkl1QUNRZ14SwgEWb0a/x4WB54BMFuHAS2sBgG5BmNTARwGVg2vQg==';
function articulate(v,faces){
 const lower=new Uint8Array(faces.length/3);
 let face=-1;
 for(const d of unpack(dentaries,Uint8Array)){face+=d;if(d!==255)lower[face]=1}
 const side=new Uint8Array(v.length/3),split=new Map();
 for(let i=0;i<faces.length;i++)side[faces[i]]|=1<<lower[Math.floor(i/3)];
 let n=side.length;
 for(let i=0;i<side.length;i++)if(side[i]===3)split.set(i,n++);
 const pos=new Float32Array(3*n),hinge=new Uint8Array(n),idx=faces.slice();
 pos.set(v);
 for(const [from,to] of split)pos.set(v.subarray(3*from,3*from+3),3*to);
 for(let i=0;i<faces.length;i++)if(lower[Math.floor(i/3)]){
  idx[i]=split.get(faces[i])??faces[i];hinge[idx[i]]=1;
 }
 const g=geometry(pos,idx);
 g.setAttribute('mandible',new T.BufferAttribute(hinge,1));
 return g;
}
function scan(id){
 const raw=unpack(specimen.positions,Int16Array),v=new Float32Array(raw.length);
 const axis=specimen.guides;
 for(let i=0;i<raw.length;i+=3){
  const x=raw[i]/5000,y=raw[i+1]/5000,z=raw[i+2]/5000;
  let k=0;while(k+2<axis.length&&axis[k+1][0]<x)k++;
  const u=clamp((x+5.01)/10.014),j=k+clamp((x-axis[k][0])/(axis[k+1][0]-axis[k][0]));
  const taper=.238*(1-clamp((u-.49)/.47)),a=3.18-7.25*u;
  let m=0;while(m+2<mount.length&&mount[m+1][0]<a)m++;
  const f=m+clamp((a-mount[m][0])/(mount[m+1][0]-mount[m][0]));
  const r=interpolate(mount,f,1),c=Math.cos(r),s=Math.sin(r);
  const dy=(y-interpolate(axis,j,1))*.56+taper-.21,dz=-(z-interpolate(axis,j,2))*.63-interpolate(mount,f,2);
  // 1.35 m occiput-to-rostrum display span on the 7.8 m captain.
  // Other members inherit the full rig's individual scale.
  v[i]=a>=2.025?1.88+1.35*(a-2.025)/1.155:a-.145*clamp((a-.45)/1.575);
  v[i+1]=(.21+c*dy+s*dz)*(id===2?.87:1);
  v[i+2]=(c*dz-s*dy)*(id===1?1.1:1);
 }
 const g=articulate(v,unpack(specimen.faces,Uint16Array));
 g.userData={source:'MSNUP C-301',comparative:!!id,license:'CC BY-SA 4.0',skullSpan:1.35,hinge:[2.14,.034]};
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
 uniform vec3 bones[44];uniform float t,amp,bias,size,breath,depth,phase,turn,flipper,gape;
 #ifdef SKELETON
 attribute float mandible;
 #endif
 varying vec3 n,w,p; varying float pathU;
 vec3 bend(float u){
  float x=clamp(u*43.,0.,42.9999);int j=int(floor(x));
  return mix(bones[j],bones[j+1],fract(x));
 }
 void main(){
  vec3 v=position,norm=normal;
  pathU=uv.x;
  #ifdef SKELETON
   // The rigid jaw turns about the estimated condylar axis. A tooth always
   // has exactly the same local transform as its socket.
   if(mandible>.5){
    float a=-.435*gape;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec2 h=vec2(2.14,.034);
    v.xy=h+rot*(v.xy-h);norm.xy=rot*norm.xy;
   }
  #elif defined(DOTS)
   float a=-.435*gape*smoothstep(2.08,2.43,v.x)*(1.-smoothstep(-.2,-.06,v.y));
   vec2 h=vec2(2.14,.034);
   v.xy=h+mat2(cos(a),sin(a),-sin(a),cos(a))*(v.xy-h);
  #endif
  if(amp>1.9){
   float pulse=.5+.5*cos(t*5.1);
   vec3 c=vec3(1.102,-.441,0.);
   v=c+(v-c)*(1.-.087*pow(pulse,4.));
  }else if(amp==1.){
   float rise=.095*breath-.115*min(1.,depth/700.);
   v.y+=rise*(v.y-.064);
  }else if(amp>0.){
   float f=amp*(.035*sin(t*3.8+bias)+.075*breath-.18*min(1.,depth/700.));
   v.yz*=1.+f;
  }
  // Keep the rostrum rigid in the same moving frame as the jaw hinge.
  float anchor=mix(v.x,2.14,smoothstep(1.63,1.88,position.x));
  float u=clamp((3.35-anchor)/7.8,0.,1.);
  vec3 tangent=normalize(vec3(1.,0.,0.)-(bend(u+.012)-bend(u-.012))/.1872);
  vec3 up=normalize(cross(vec3(0.,0.,1.),tangent)),side=cross(tangent,up);
  mat3 basis=mat3(tangent,up,side);
  float tip=smoothstep(.71,1.97,abs(v.z))*step(-2.,v.x);
  vec3 joint=vec3(tip*(.088*cos(phase-.62)-.22*abs(turn)),tip*(.12*sin(phase-.64+v.z*.23)+flipper*sign(v.z)*.28+turn*.17*v.z),0.);
  vec3 q=vec3(anchor,0.,0.)+bend(u)+basis*(vec3(v.x-anchor,v.yz)+joint);
  p=position;n=normalize(mat3(modelMatrix)*basis*norm);
  w=(modelMatrix*vec4(q,1.)).xyz;
  vec4 eye=viewMatrix*vec4(w,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(size*8./max(.1,-eye.z),1.,8.);
 }`;
const fs=`
 uniform float depth;
 ${sectionLight}
 uniform vec3 dye;uniform float t,alpha,echo,ping,deep,bias,kind,echoReveal;
 varying vec3 n,w,p; varying float pathU;
 void main(){
  float wave=pow(.5+.5*cos(3.3*p.x+3.6*t),12.);
  float bright=.07+.33*wave+.40*echo+.34*exp(-1.4*ping);
  float field=section(w);
  float opened=max(field,echoReveal*smoothstep(-1.4,1.76,p.x));
  float a=alpha;
  vec3 c=dye;
  #ifdef DOTS
   float rr=length(gl_PointCoord-.5);
   if(rr>.5)discard;
   a*=smoothstep(0.,.36,.5-rr)*(1.-.9*opened);
   float rnd=fract(93.87*sin(dot(p,vec3(13.1,42.6,7.91))));
   float star=pow(max(0.,sin(211.*rnd+t*(.76+1.25*rnd))),31.);
   c=mix(c,vec3(1.,.76,.34),step(.956,rnd))*(.53+.65*wave+bright+1.74*star+.19*rnd);
  #else
   vec3 eye=normalize(cameraPosition-w),normal=normalize(n);
   if(!gl_FrontFacing)normal=-normal;
   float edge=pow(max(0.,1.-abs(dot(eye,normal))),2.3);
   float light=.52+.46*dot(normal,normalize(vec3(.2,.82,.4)));
   if(kind==5.){
    float crest=pow(max(0.,dot(reflect(-normalize(vec3(.22,.73,.67)),normal),eye)),16.);
    float transport=pow(.5+.5*cos(6.28318*pathU*bias-t*5.1),12.)*step(.01,bias);
    c=dye*(.36+.73*light+.14*bright+.38*transport)
      +edge*(dye*.24+vec3(.12,.14,.19))+.18*crest;
    #ifdef REVEAL
     a*=max(echoReveal*.60,field);
    #endif
   }else if(kind==0.){
    if(opened>.001&&fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.99,78.21)))*43758.545)<opened)discard;
    float mottling=sin(p.x*8.+sin(p.z*4.))*sin(p.y*16.-p.z*4.);
    float belly=1.-smoothstep(-.56,-.16,p.y+mottling*.05);
    c=mix(c,vec3(.66,.78,.72),.88*belly)*(.3+light);
    c+=vec3(.15,.62,.67)*edge*(.55+bright)+.055*mottling*light;
   }else if(kind==2.){
    float enamel=smoothstep(2.60,2.78,p.x)*(1.-smoothstep(.046,.086,abs(p.y+.036+.21*(p.x-2.68))));
    vec3 ivory=mix(dye,vec3(1.,.94,.79),enamel);
    c=ivory*(.36+.69*light)+vec3(.08,.21,.24)*(edge+bright*.34);
    #ifdef REVEAL
     a*=max(echoReveal*mix(.22,1.,smoothstep(1.62,1.93,p.x)),field*mix(.51,.88,smoothstep(1.2,2.2,p.x)));
    #endif
   }else if(kind==3.){
    c=dye*(.44+.53*light+bright*.46)+vec3(.18,.24,.22)*edge;
   }else{
    c=dye*(.38+bright+edge);a*=.14+.8*edge;
   }
  #endif
  if(kind==2.||kind==5.){
   // Directional trabecular grain and finer branching soft-tissue markings.
   float grain=sin(p.x*73.+6.*sin(40.*p.z))*sin(124.*p.y+3.*sin(39.*p.x));
   float fibre=abs(sin(27.*p.y+6.*sin(6.*p.x+4.*p.z)+1.6*grain));
   float detail=1.-smoothstep(.012,.046,length(fwidth(p)));
   c*=1.+detail*(kind==2.?.15*grain:.085*grain-.21*(1.-smoothstep(.04,.18,fibre)));
   float lit=max(field,echoReveal);
   if(kind==2.)c=mix(c,c*.73+vec3(.025,.044,.061),lit);
   else c=mix(c,c*.89+vec3(.024,.036,.045),lit);
  }
  if(a<.003)discard;
  gl_FragColor=vec4(c,a);
 }`;
function element(U,g,kind,dye,alpha=1,size=0,amp=0,bias=0,reveal=false){
 const dots=size>0;
 const mat=new T.ShaderMaterial({
  uniforms:{...U,kind:{value:kind},dye:{value:new T.Vector3(...dye)},alpha:{value:alpha},size:{value:size},amp:{value:amp},bias:{value:bias}},
  defines:{...(dots?{DOTS:1}:kind===2?{SKELETON:1}:{}),...(reveal?{REVEAL:1}:{})},vertexShader:vs,fragmentShader:fs,transparent:alpha<1||dots,
  depthWrite:alpha>=1&&!dots,side:T.DoubleSide,blending:dots?T.AdditiveBlending:T.NormalBlending
 });
 const obj=dots?new T.Points(g,mat):new T.Mesh(g,mat);
 obj.frustumCulled=false;obj.renderOrder=dots?4:kind===4?3:1;
 return obj;
}
// Comparative soft tissues. All stations share the corrected scan frame.
// +x rostral, +y dorsal, +z animal right. No organ is a C-301 CT reading.
// Delphinid thorax: doi:10.1002/ar.22900. Orca heart: PMC8833494.
// Abdomen: NOAA TM-NMFS-SWFSC-198. Airway: doi:10.1292/jvms.61.1137.
function organs(U,mode){
 const group=new T.Group(),reveal=mode==='reveal',circulation=mode===3;
 const cyan=[.055,.73,.91],ice=[.55,.95,.99],red=[.97,.074,.145],
  arterial=[1,.24,.19],venous=[.185,.386,1],amber=[.95,.31,.065],
  cream=[1,.72,.405],violet=[.665,.31,.91];
 function add(g,name,c,a=1,amp=0,order=2,flow=0){
  const obj=element(U,g,5,c,reveal?a*.92:a,0,amp,flow,reveal);
  obj.name=name;obj.renderOrder=order;obj.material.side=T.FrontSide;
  group.add(obj);
 }
 // A section carries the centre, vertical and transverse radii. Cubic
 // interpolation rounds transitions but radii always stay within the stations.
 function volume(name,c,stations,alpha=1,amp=0,grain=0){
  const n=stations.length*6,m=28,p=[],faces=[];
  for(let i=0;i<=n;i++){
   const t=i/n*(stations.length-1),k=Math.min(Math.floor(t),stations.length-2),s=t-k;
   const [x,y,z,ry,rz]=stations[k].map((b,j)=>{
    const a=stations[Math.max(0,k-1)][j],d=stations[Math.min(stations.length-1,k+2)][j],c=stations[k+1][j];
    const value=b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(-a+3*b-3*c+d)));
    return clamp(value,Math.min(b,c),Math.max(b,c));
   });
   for(let j=0;j<m;j++){
    const a=j*2*Math.PI/m;
    const f=1+grain*Math.cos(1.42*i+.52*Math.cos(a*4))*Math.cos(a*7+i*.18);
    p.push(x,y+Math.cos(a)*ry*f,z+Math.sin(a)*rz*f);
    if(i<n){
     const k=i*m+j,l=i*m+(j+1)%m;
     faces.push(k,l,k+m,l,l+m,k+m);
    }
   }
  }
  add(geometry(new Float32Array(p),new Uint16Array(faces)),name,c,alpha,amp);
 }
 function tube(name,c,r,pts,alpha=.93,flow=0,amp=0){
  const path=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));
  add(new T.TubeGeometry(path,Math.max(12,pts.length*5),r,9,false),name,c,alpha,amp,3,flow);
 }
 // Broad, dorsoventrally flattened ventricles against the sternum. The base
 // is cranial and the apex is caudoventral and slightly left of centre.
 volume('Heart',red,[[.854,-.494,-.059,0,0],[.906,-.48,-.046,.068,.108],
  [1.045,-.45,-.018,.112,.181],[1.18,-.429,.008,.119,.193],
  [1.263,-.412,.009,.1,.155],[1.306,-.407,.008,0,0]],1,2);
 for(const side of [-1,1]){
  volume(side>0?'Right atrium':'Left atrium',[.83,.085,.18],[
   [1.161,-.382,side*.085,0,0],[1.241,-.365,side*.091,.08,.094],
   [1.305,-.368,side*.075,.061,.072],[1.346,-.373,side*.063,0,0]],1,2);
 }
 const flow=circulation?1:0;
 tube('Aortic arch',arterial,.027,[[1.164,-.38,-.034],[1.313,-.26,-.034],[1.273,-.113,-.035],
  [1.15,.003,-.029],[.83,.045,-.027],[.18,.061,-.027],[-.62,.024,-.027],[-1.201,-.014,-.024],[-1.655,-.043,-.021]],.95,5*flow);
 tube('Caudal vena cava',venous,.022,[[-1.64,-.077,.035],[-1.2,-.055,.038],[-.62,-.012,.039],
  [-.08,.009,.044],[.42,-.029,.048],[.86,-.181,.058],[1.239,-.362,.069]],.93,4*flow);
 // Keep the upper airway above the heart. There is a separate right
 // tracheal bronchus in front of the principal bifurcation.
 tube('Trachea',ice,.034,[[1.986,-.126,0],[1.74,-.158,0],[1.522,-.142,0],[1.386,-.127,0]]);
 tube('Right tracheal bronchus',ice,.014,[[1.541,-.143,0],[1.515,-.109,.106],[1.527,-.069,.175]]);
 for(const side of [-1,1]){
  // Taper toward the sloping diaphragm. The dorsal margins stop short of
  // the ribs and the ventral surfaces flank the heart without crossing it.
  volume(side>0?'Right lung':'Left lung',cyan,[
   [.154,.067,side*.173,0,0],[.246,.029,side*.19,.069,.11],
   [.47,-.022,side*.209,.146,.152],[.726,-.068,side*.217,.191,.151],
   [1.017,-.083,side*.201,.21,.14],[1.287,-.087,side*.182,.202,.125],
   [1.503,-.069,side*.161,.152,.104],[1.64,-.068,side*.14,.069,.072],[1.693,-.062,side*.117,0,0]
  ],circulation?.32:.7,1);
  tube('Principal bronchus',ice,.016,[[1.386,-.127,0],[1.254,-.102,side*.143],
   [1.12,-.072,side*.18],[.79,-.053,side*.21],[.408,.003,side*.201]],.92,0,1);
  if(!reveal)for(let i=0;i<5;i++){
   const x=1.136-.134*i,y=-.073+i*.009,z=.183+.006*i;
   for(const d of [-1,1])tube('Bronchial branch',ice,.0065,[[x,y,side*z],
    [x-.062,y+d*.046,side*(z+.032)],[x-.13,y+d*.099,side*(z+.063)]],.72,0,1);
  }
  tube('Pulmonary artery',venous,.016,[[1.143,-.372,.055*side],[1.195,-.249,.147*side],
   [1.039,-.175,.191*side],[.807,-.116,.225*side]],.94,flow);
  tube('Pulmonary vein',arterial,.013,[[.888,-.174,side*.21],[1.095,-.221,side*.15],
   [1.226,-.315,-.051],[1.252,-.368,-.08]],.94,flow);
 }
 // Diaphragm, liver and three connected stomach compartments. The broad
 // forestomach occupies the left side. No gallbladder is drawn.
 for(const side of [-1,1])tube('Diaphragmatic margin',[.83,.96,.83],.007,
  [[.127,.062,.17*side],[.296,-.105,.332*side],[.565,-.262,.356*side],
   [.746,-.435,.225*side],[.797,-.555,0]],.6);
 const abdominal=circulation?.38:reveal?.79:1;
 volume('Liver · right lobe',amber,[[-.24,-.262,.172,0,0],[-.071,-.259,.175,.123,.147],
  [.153,-.249,.157,.152,.176],[.36,-.336,.143,.168,.166],[.562,-.414,.116,.128,.142],[.714,-.469,.081,0,0]],abdominal);
 volume('Liver · left lobe',[.99,.361,.077],[[.062,-.365,-.136,0,0],[.228,-.347,-.111,.116,.128],
  [.393,-.378,-.094,.142,.119],[.563,-.429,-.07,.109,.11],[.713,-.472,-.057,0,0]],abdominal);
 tube('Oesophagus',cream,.024,[[1.979,-.046,-.022],[1.615,-.044,-.036],[1.339,-.048,-.04],
  [.92,-.056,-.03],[.402,-.057,-.035],[.182,-.078,-.087],[.055,-.144,-.165]],.84);
 volume('Forestomach',cream,[[-.53,-.27,-.191,0,0],[-.425,-.24,-.195,.134,.111],
  [-.241,-.212,-.192,.169,.146],[-.068,-.207,-.199,.149,.128],
  [.093,-.155,-.165,.069,.079],[.16,-.116,-.122,0,0]],abdominal);
 volume('Main stomach',[.99,.636,.343],[[-.551,-.318,-.033,0,0],[-.448,-.317,-.026,.109,.109],
  [-.318,-.302,-.018,.121,.126],[-.205,-.309,-.051,0,0]],abdominal);
 tube('Pyloric stomach',cream,.047,[[-.356,-.307,.022],[-.35,-.309,.119],[-.281,-.342,.139],[-.189,-.371,.088]],abdominal);
 // Folded intestinal route and renal segmentation are schematic. Neither
 // the length nor the number of reniculi is a specimen measurement.
 tube('Intestinal loops',[.859,.563,.354],.037,[[-.189,-.371,.088],[-.217,-.409,.132],[-.519,-.42,.1],
  [-.659,-.323,.069],[-.772,-.288,.024],[-.961,-.363,.051],[-1.119,-.304,.058],
  [-1.024,-.239,-.025],[-.75,-.221,-.08],[-.642,-.321,-.102],[-.585,-.408,-.084],
  [-.744,-.436,-.072],[-.983,-.419,-.053],[-1.211,-.346,-.08],[-1.341,-.257,-.056],[-1.543,-.254,0]],abdominal*.86);
 for(const side of [-1,1]){
  const delta=side>0?.046:0;
  volume(side>0?'Right kidney':'Left kidney',violet,[
   [-1.307,-.114,.177*side,0,0],[-1.18,-.104,side*.196,.084,.083],[-.968,-.093,side*.209,.11,.108],
   [-.78,-.092,side*.215,.106,.11],[-.643,-.088,side*.214,.079,.092],[-.557,-.072,side*.195,0,0]
  ].map(([x,...p])=>[x+delta,...p]),abdominal,0,.117);
  tube('Renal artery',arterial,.011,[[-.746,.016,-.026],[-.811,-.031,side*.102],[-.887,-.083,side*.171]],.95,flow);
  tube('Renal vein',venous,.013,[[-1.014,-.095,side*.196],[-.973,-.079,side*.133],[-.928,-.039,.038]],.95,flow);
 }
 if(circulation){
  tube('Cranial vena cava',venous,.019,[[1.972,-.206,.102],[1.723,-.25,.103],[1.519,-.319,.101],[1.266,-.363,.086]],.93,flow);
  tube('Hepatic vein',venous,.015,[[.238,-.269,.144],[.314,-.121,.083],[.349,-.013,.05]],.9,flow);
  for(const side of [-1,1])tube('Carotid artery',arterial,.011,[[1.297,-.159,-.035],[1.451,-.186,side*.078],
   [1.718,-.197,side*.091],[2.021,-.156,side*.083],[2.135,.099,side*.073]],.94,flow);
  volume('Brain · comparative',[.949,.693,.359],[[1.987,.161,0,0,0],[2.075,.194,0,.066,.103],
   [2.159,.213,0,.089,.135],[2.253,.22,0,.063,.095],[2.294,.232,0,0,0]],.78);
  volume('Melon · comparative',[.981,.749,.396],[[2.41,.284,0,0,0],[2.547,.296,0,.092,.155],
   [2.702,.251,0,.117,.185],[2.842,.198,0,.091,.151],[2.985,.138,0,0,0]],.67);
  tube('Spinal cord',[.98,.741,.381],.015,[[-3.591,.012,0],[-2.23,.076,0],[-1.121,.136,0],
   [-.45,.174,0],[.578,.214,0],[1.268,.247,0],[1.921,.185,0],[2.125,.197,0]],.87);
 }
 return group;
}
export function createAnatomy(U,common){
 const group=new T.Group(),cache=new Map();group.name='Comparative anatomy';group.visible=false;
 let previous='';
 function update(s){
  const id=clamp(Math.trunc(+s.species||0),0,2),layer=clamp(Math.trunc(+s.layer||0),0,4);
  const reveal=layer===2&&(U.echoReveal.value>0||s.beamOnly);
  const outer=reveal&&(s.outerLayer===1||id)?(s.outerLayer===1?1:0):-1;
  const mode=reveal?'reveal':layer,key=id+'/'+mode+'/'+outer;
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
  // Reuse the regular point cloud or fossil exterior outside the shell.
  if(outer>=0){
   if(!entry[outer]?.children.length){
    update({species:id,layer:outer});
    previous=key;
   }
   group.add(entry[outer]);
  }
  const current=entry[mode]??=new T.Group();
  if(!current.children.length){
   const dye=id===1?[.16,.39,.5]:id===2?[.24,.53,.48]:[.11,.46,.53];
   if(!layer){
    current.add(element(U,surface,0,dye));
    appendages(U,current,id,surface,dye);
   }else if(layer===1){
    current.add(element(U,surface,1,id===1?[.98,.72,.36]:id===2?[.55,.91,.71]:[.20,.89,1],.9,id?3.8:1.75));
   }else{
    if(!entry.skeleton)entry.skeleton=scan(id);
    current.add(element(U,entry.skeleton,2,[.96,.82,.60],reveal?.99:layer===2?1:layer===4?.13:.14,0,0,0,0,reveal));
    if(!reveal)current.add(element(U,surface,1,dye,layer===2?.18:.14,1.65));
    if(layer>=3||reveal)current.add(organs(U,mode));
   }
  }
  group.add(current);group.userData={species:speciesNames[id],layer,source:surface.userData.source||'player skin',points:surface.attributes.position.count,comparativeSkeleton:!!id,schematicOrgans:layer>=3||reveal};
 }
 return {group,update};
}

// Pod members share the same anatomical mesh buffers. Each material binds
// to its owner's spine. Limit the flash to thorax, abdomen and axial bones.
export function returnAnatomy(){
 const root=new T.Group(),store=new Map();
 return (local,obj)=>{
  if(store.has(obj))return store.get(obj);
  if(!root.children.length){
   root.add(element(local,scan(0),2,[.94,.82,.67],.89,0,0,0,0,true));
   const soft=organs(local,'reveal');
   for(const o of [...soft.children])if(/heart|lung|liver|stomach|kidney|aortic arch|vena cava/i.test(o.name))root.add(o);
  }
  const copy=new T.Group();
  for(const o of root.children){
   const mat=o.material;
   const m=new T.ShaderMaterial({uniforms:{...mat.uniforms,...local},vertexShader:vs,fragmentShader:fs,
    defines:mat.defines,transparent:true,depthWrite:false,side:mat.side});
   const node=new T.Mesh(o.geometry,m);node.frustumCulled=false;node.renderOrder=o.renderOrder;copy.add(node)
  }
  obj.add(copy);store.set(obj,copy);return copy
 }
}
