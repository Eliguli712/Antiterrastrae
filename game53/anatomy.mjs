import {pelagicInk} from './fossil-ink.mjs';
import {organs} from './viscera.mjs';
import {joints} from './stations.mjs';
import {articulation,bind} from './articulation.mjs';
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
 const nodes=new Uint8Array(n);
 nodes.set(joints);
 for(const [from,to] of split)nodes[to]=nodes[from];
 bind(g,nodes);
 g.userData.crown=nodes;
 return g;
}
function mapBody(raw,div){
 const v=new Float32Array(raw.length);
 const axis=specimen.guides;
 for(let i=0;i<raw.length;i+=3){
  const x=raw[i]/div,y=raw[i+1]/div,z=raw[i+2]/div;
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
  v[i+1]=(.21+c*dy+s*dz);
  v[i+2]=(c*dz-s*dy);
 }
 return v
}
function scan(id){
 const v=mapBody(unpack(specimen.positions,Int16Array),5000);
 const g=articulate(v,unpack(specimen.faces,Uint16Array));
 g.setAttribute('crown',new T.BufferAttribute(g.userData.crown.map(a=>+(a>=64)),1));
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
 loft((t,c,s)=>[-.58-.59*t+.14*Math.sin(3.14159*t)+(.71-.696*t)*c,.63+hh*t,.107*(1-.97*t)*s]);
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
 #ifdef VISCERA
 attribute vec3 tissue;
 #endif
 uniform vec3 bones[44];uniform float t,amp,bias,size,breath,depth,phase,turn,flipper,gape;
 #ifdef SKELETON
 attribute float mandible,station,crown;
 uniform float speciesId;
 #endif
 #ifdef VISCERA
 varying vec3 tissueDye;
 #endif
 varying vec3 n,w,p; varying float pathU;
 vec3 bend(float u){
  float x=clamp(u*43.,0.,42.9999);int j=int(floor(x));
  return mix(bones[j],bones[j+1],fract(x));
 }
 void main(){
  vec3 v=position,norm=normal;
  pathU=uv.x;
  #ifdef VISCERA
   tissueDye=tissue;
  #endif
  #ifdef SKELETON
   // Recess original crown estimates inside the alveolar margin before
   // adding the separate, species-specific comparative dental rows.
   if(speciesId>.5&&crown>.5&&v.x>2.58){
    float line=-.047-.20*(v.x-2.68);
    v.y=mandible>.5?min(v.y,line-.065):max(v.y,line+.054);
   }
   if(speciesId>1.5){v.y*=.87;v.z*=mix(1.,.75,smoothstep(2.2,3.19,v.x));}
   else if(speciesId>.5)v.z*=1.10;
   // The rigid jaw turns about the estimated condylar axis. A tooth always
   // has exactly the same local transform as its socket.
   if(mandible>.5){
    float a=-.435*gape;
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec2 h=vec2(2.14,.034);
    v.xy=h+rot*(v.xy-h);norm.xy=rot*norm.xy;
   }
  #elif !defined(VISCERA)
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
  #ifdef SKELETON
   anchor=station;
  #endif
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
 ${pelagicInk}
 uniform float speciesId;
 uniform float depth;
 ${sectionLight}
 uniform vec3 dye;uniform float t,alpha,echo,ping,deep,bias,kind,echoReveal;
 #ifdef VISCERA
 varying vec3 tissueDye;
 #endif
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
    vec3 ink=dye;
    #ifdef VISCERA
     ink=tissueDye;
    #endif
    float shade=smoothstep(.07,.99,light);
    float vault=.70+.30*smoothstep(-.45,.16,p.y);
    float occlusion=.78+.22*smoothstep(.016,.19,abs(p.z));
    c=ink*(.23+shade*vault*occlusion+.14*bright+.31*transport)
     +edge*(ink*.14+vec3(.04,.07,.09))+.092*crest;
    #ifdef REVEAL
     c=mix(vec3(.007,.017,.034),c,.74+.25*shade)+vec3(.014,.025,.04)*edge;
    #endif
    #ifdef REVEAL
     a*=max(echoReveal*.60,field);
    #endif
   }else if(kind==0.){
    if(opened>.001&&fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.99,78.21)))*43758.545)<opened)discard;
    if(dye.g>.03)c=mantle(p,normal,eye,light,edge,speciesId>1.5);
    else c=dye+vec3(.96,.78,.57)*pow(max(dot(normal,normalize(eye+vec3(.2,.34,.18))),0.),35.);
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
   c*=1.+detail*(kind==2.?.014*grain:.027*grain-.065*(1.-smoothstep(.04,.18,fibre)));
   float lit=max(field,echoReveal);
   if(kind==2.)c=mix(c,c*.88+vec3(.015,.028,.041),lit);
   else c=mix(c,c*.89+vec3(.024,.036,.045),lit);
  }
  if(a<.003)discard;
  gl_FragColor=vec4(c,a);
 }`;
function element(U,g,kind,dye,alpha=1,size=0,amp=0,bias=0,reveal=false){
 const dots=size>0;
 const mat=new T.ShaderMaterial({
  uniforms:{...U,speciesId:{value:0},kind:{value:kind},dye:{value:new T.Vector3(...dye)},alpha:{value:alpha},size:{value:size},amp:{value:amp},bias:{value:bias}},
  defines:{...(dots?{DOTS:1}:kind===2?{SKELETON:1}:{}),...(reveal?{REVEAL:1}:{})},vertexShader:vs,fragmentShader:fs,transparent:alpha<1||dots,
  depthWrite:alpha>=1&&!dots,side:T.DoubleSide,blending:dots?T.AdditiveBlending:T.NormalBlending
 });
 const obj=dots?new T.Points(g,mat):new T.Mesh(g,mat);
 if(kind===5&&reveal)obj.layers.set(6);
 obj.frustumCulled=false;obj.renderOrder=dots?4:kind===4?3:1;
 return obj;
}
// One immutable mapped skeleton, shared by both duel rigs. Refine the
// rostral block only for a close view. The two index sets never overlap.
let native,near,loading,failed,refining,api,atlas;
function rig(data){
 const g=geometry(mapBody(data.positions,1),data.indices);
 g.setAttribute('mandible',new T.BufferAttribute(data.labels.map(x=>+(x===1)),1));
 g.setAttribute('crown',new T.BufferAttribute(data.semantic?.map(x=>+(x===3))??new Uint8Array(data.labels.length),1));
 bind(g,data.labels);return g
}
function warm(){
 if(loading||failed||native)return;
 loading=true;
 import('./atlas-surface.mjs').then(async mod=>{
  api=mod;atlas=await mod.loadSurface();native=rig(atlas);
 }).catch(err=>{failed=true;console.warn('Using the local preview',err)})
}
function detail(){
 if(near||refining||!native)return;
 refining=true;
 setTimeout(async()=>{
  try{
   const patch=await api.refineSurface(atlas,{focus:[-4.65,-.02,-.314],extraBudget:350000});
   const base=new T.BufferGeometry();
   for(const [key,a] of Object.entries(native.attributes))base.setAttribute(key,a);
   base.setIndex(new T.BufferAttribute(api.suppressFaces(atlas,patch.replacedFaces),1));
   near=[base,rig(patch)]
  }catch(e){console.warn('Base surface only',e)}
 },90)
}
export function createAnatomy(U,common){
 if(!globalThis.navigator?.connection?.saveData)warm();
 const group=new T.Group(),cache=new Map();group.name='Comparative anatomy';group.visible=false;
 let previous='';
 function update(s){
  const id=clamp(Math.trunc(+s.species||0),0,2),layer=clamp(Math.trunc(+s.layer||0),0,4);
  const reveal=layer===2&&(U.echoReveal.value>0||s.beamOnly);
  const outer=reveal&&(s.outerLayer===1||id&&!s.abstract)?(s.outerLayer===1?1:0):-1;
  const mode=reveal?'reveal':layer,key=id+'/'+mode+'/'+outer;
  const close=!!(s.high||s.layer===2&&!reveal||s.lensDistance<6);
  if(close)detail();
  const hi=native&&(close||(!s.rival&&!s.encounter&&layer===2&&!matchMedia('(pointer:coarse)').matches)||s.rival);
  const level=hi?(near&&close?2:1):0;
  if(group.userData.level!==level)previous='';
  if(key===previous)return;
  if(!group.parent)return;
  group.visible=!!(id||layer);
  group.clear();previous=key;
  if(!group.visible)return;
  if(!cache.has(id)){
   const surface=s.rivalSurface||(id?sonar(id):bodySamples(group.parent));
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
    // Fit a tapered rostrum and fair the dorsal join in the illustrated
    // hull only. Preserve the unmodified point returns in the sonar layer.
    const hull=surface.clone(),xyz=hull.attributes.position.array;
    for(let i=0;i<xyz.length;i+=3){
     const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
     if(x>2.43){
      const v=clamp((x-2.43)/.92),k=v*v*(3-2*v);
      const r=Math.sqrt(clamp((3.354-x)/.12));
      xyz[i+1]=y*(1-k)+k*((id===2?.51:.70)*r*(y+.045)-.115);
      xyz[i+2]=z*(1-k+k*r*.84)
     }
     if(x<-.1&&x>-1.8&&y>.72&&Math.abs(z)<.34)xyz[i+1]=Math.min(y,.90+.12*x)
    }
    hull.computeVertexNormals();
    current.add(element(U,hull,0,dye));
    appendages(U,current,id,hull,dye);
    for(const obj of current.children)obj.material.uniforms.speciesId.value=id;
   }else if(layer===1){
    current.add(element(U,surface,1,id===1?[.98,.72,.36]:id===2?[.55,.91,.71]:[.20,.89,1],.9,id?3.8:1.75));
   }else{
    if(!entry.skeleton)entry.skeleton=scan(id);
    function bone(g,i){
     const mesh=element(U,g,2,i===0?[.28,.86,.91]:i===1?[.52,.67,.65]:[.975,.899,.74],reveal?.97:layer===2?1:i===0?.88:.14,0,0,0,reveal);
     mesh.material.uniforms.speciesId.value=id;
     mesh.name=g.userData.part||'C-301';return mesh
    }
    current.userData.body=[bone(entry.skeleton)];
    current.userData.bone=bone;
    current.add(...current.userData.body,...articulation(id).map(bone));
    if(!reveal)current.add(element(U,surface,1,dye,layer===2?.18:.14,1.65));
    if(layer>=3||reveal)current.add(organs(U,mode,id,element));
   }
  }
  const m=current.userData;
  if(m.body){
   if(level===2&&m.body.length===1)m.body.push(m.bone(near[1]));
   m.body[0].geometry=level===2?near[0]:level===1?native:entry.skeleton;
   if(m.body[1]){if(level===2)current.add(m.body[1]);else current.remove(m.body[1])}
  }
  const triangles=m.body?.reduce((sum,o)=>sum+(o.parent?o.geometry.index.count/3:0),0)||0;
  group.add(current);group.userData={level,triangles,hierarchy:native?2000000000:0,species:speciesNames[id],layer,source:surface.userData.source||'player skin',points:surface.attributes.position.count,comparativeSkeleton:!!id,schematicOrgans:layer>=3||reveal};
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
   root.add(element(local,scan(0),2,[.94,.85,.72],.89,0,0,0,true));
   const soft=organs(local,'reveal',0,element);
   for(const o of [...soft.children])if(o.userData.pod)root.add(o);
  }
  const copy=new T.Group();
  for(const o of root.children){
   const mat=o.material;
   const m=new T.ShaderMaterial({uniforms:{...mat.uniforms,...local},vertexShader:vs,fragmentShader:fs,
    defines:mat.defines,transparent:true,depthWrite:false,side:mat.side});
   const node=new T.Mesh(o.geometry,m);node.layers.mask=o.layers.mask;node.frustumCulled=false;node.renderOrder=o.renderOrder;copy.add(node)
  }
  obj.add(copy);store.set(obj,copy);return copy
 }
}
