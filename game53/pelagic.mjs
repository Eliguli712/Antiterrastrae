// Local world interactions. No extra render target, external textures, or
// post-processing passes. The plume, fibres and directed call are single draws.
import * as T from '../design/megalodon/vendor/three.module.js';
const xyz=()=>new T.Vector3();
const attr=a=>new T.Float32BufferAttribute(a,3);
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export function pelagic(U,common){
 const group=new T.Group(),rift=new T.Group(),crystal=new T.Group(),marker=new T.Group();
 group.add(rift,crystal,marker);
 const rock=new T.CylinderGeometry(.16,.54,1,9,4,true);
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+`
 varying vec3 P;varying float facing;
 void main(){
  P=position;
  vec3 p=P;p.xz*=.91+.24*noise(p.xy*7.);
  facing=.42+normal.z*.26+normal.x*.23;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
 }`,fragmentShader:common+`
 varying vec3 P;varying float facing;
 void main(){
  float rust=cloud(P.xy*4.+P.z*2.);
  float cracks=pow(max(0.,1.-6.*abs(.44-rust)),5.);
  vec3 c=mix(vec3(.012,.019,.038),vec3(.144,.195,.223),facing*rust);
  c+=vec3(.97,.32,.065)*rift*(.88*cracks+.75*smoothstep(.28,.50,P.y));
  gl_FragColor=vec4(c,1.);
 }`});
 const vents=new T.InstancedMesh(rock,mat,18);vents.frustumCulled=false;rift.add(vents);
 // Closed basalt aprons penetrate the bed, with the vent foot recessed
 // into their upper face. The plume begins at the transformed chimney lip.
 const footing=new T.InstancedMesh(new T.CylinderGeometry(.94,1.63,2.25,11,3),new T.MeshBasicMaterial({color:0x142735}),18);
 footing.frustumCulled=false;rift.add(footing);
 const dummy=new T.Object3D(),points=[];
 for(let i=0;i<18;i++){
  const k=i%3,a=i*2.3999,d=1.73*(i/18);
  const h=1.28+1.95*Math.pow(Math.sin(i*3.91+2),2);
  const x=[-5.8,4.7,10.2][k]+d*Math.cos(a),z=[-4.5,-5.1,-12.4][k]+d*Math.sin(a);
  dummy.position.set(x,h*.5-1,z);dummy.scale.set(.76+.65*d,h,1.);
  dummy.rotation.z=.135*Math.cos(i*3.51);dummy.updateMatrix();vents.setMatrixAt(i,dummy.matrix);
  const lip=new T.Vector3(0,.5,0).applyMatrix4(dummy.matrix);
  for(let j=0;j<44;j++)points.push(lip.x,lip.y,lip.z);
  dummy.position.set(x,-1.74,z);dummy.scale.set(1.2+.25*d,1,1.35);dummy.rotation.set(0,a,0);
  dummy.updateMatrix();footing.setMatrixAt(i,dummy.matrix);
 }
 const bore=new T.BufferGeometry();bore.setAttribute('position',attr(points));
 const ash=new T.Points(bore,new T.ShaderMaterial({uniforms:U,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:common+`
  uniform float pixel;varying float opacity,age;
  void main(){
   float i=float(gl_VertexID),r=hash(vec2(i,3.6));
   age=fract(hash(vec2(i,7.22))+t*(.084+.149*r));
   vec3 p=position;
   p.y+=age*(6.+3.4*r);
   p.xz+=vec2(sin(39.*r+age*5.),cos(9.*i+age*5.))*(.09+1.18*age);
   p.x+=age*age*(2.*drift+1.66)+.26*sin(t*.46+age*9.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   opacity=rift*(1.-age)*(.27+.55*r);gl_PointSize=pixel*clamp((3.+12.*age+4.*r)*15./max(1.,gl_Position.w),1.,23.);
  }`,fragmentShader:`
   varying float opacity,age;
   void main(){
    float r=length(gl_PointCoord-.5);
    vec3 c=mix(vec3(1.,.392,.102),vec3(.12,.56,.83),smoothstep(.02,.29,age));
    gl_FragColor=vec4(c,opacity*exp(-r*r*18.));
   }`}));
 ash.frustumCulled=false;rift.add(ash);
 const gem=new T.OctahedronGeometry(.40),core=new T.Mesh(gem,new T.MeshBasicMaterial({color:0x92ffe8,transparent:true,opacity:.71}));
 core.scale.y=1.59;crystal.add(core);
 const facets=new T.LineSegments(new T.EdgesGeometry(gem),new T.LineBasicMaterial({color:0xeefff7}));
 facets.scale.y=1.59;crystal.add(facets);
 const ring=new T.TorusGeometry(.72,.009,4,49);
 for(let j=0;j<2;j++){
  const glow=new T.Mesh(ring,new T.MeshBasicMaterial({color:0x59edff,transparent:true,opacity:.68,blending:T.AdditiveBlending}));
  glow.rotation.set(j*1.8+.2,.44+j,.2);crystal.add(glow);
 }
 const pointer=new T.Mesh(new T.TorusGeometry(1.32,.024,4,63,4.7),new T.MeshBasicMaterial({color:0xace6f4,transparent:true,depthWrite:false,opacity:.58,blending:T.AdditiveBlending}));
 marker.add(pointer);
 const lines=[],indices=[],step=54;
 for(let j=0;j<6;j++)for(let i=0;i<step;i++){
  lines.push(i/(step-1),j,0);if(i>0)indices.push(j*step+i-1,j*step+i);
 }
 const wire=new T.BufferGeometry();wire.setAttribute('position',attr(lines));wire.setIndex(indices);
 const src=xyz(),dst=xyz();
 const beam=new T.LineSegments(wire,new T.ShaderMaterial({uniforms:{...U,sourcePoint:{value:src},destination:{value:dst},age:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 vertexShader:common+`
  uniform vec3 sourcePoint,destination;uniform float age;varying float fade;
  void main(){
   float u=position.x,k=position.y;
   vec3 axis=normalize(destination-sourcePoint+vec3(.0001));
   vec3 dy=normalize(cross(axis,abs(axis.y)>.96?vec3(0.,0.,1.):vec3(0.,1.,0.)));
   vec3 dz=cross(axis,dy);
   float w=6.283*k/6.+u*8.-age*5.;
   vec3 p=mix(sourcePoint,destination,u)+(dy*cos(w)+dz*sin(w))*sin(3.1416*u)*(.06+.38*u);
   fade=(.21+.65*exp(-abs(u-fract(age*1.44))*18.))*(1.-smoothstep(.69,2.25,age));
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,fragmentShader:'varying float fade;void main(){gl_FragColor=vec4(.38,.98,1.,fade);}'}));
 beam.frustumCulled=false;group.add(beam);
 return {group,vents,update(s,school,emitter,camera){
  const t=U.t.value;
  rift.visible=U.rift.value>.01&&s.bottom-s.depth<=65&&!s.river;
  if(rift.visible)rift.position.y=1-U.floorGap.value;rift.updateWorldMatrix(true,true);
  const target=school[s.targetMember]?.obj,selected=target&&target.visible;
  marker.visible=!!selected;
  if(selected){marker.position.copy(target.position);marker.quaternion.copy(camera.quaternion);pointer.rotation.z=.65*t}
  const age=t-(s.signalAt??-1e6);
  beam.visible=age>=0&&age<2.25&&!!(selected||s.signalPoint);
  if(beam.visible){
   src.copy(emitter);dst.copy(selected?target.position:s.signalPoint);
   beam.material.uniforms.age.value=age;
  }
  crystal.visible=!!s.collect&&!!s.eco?.crystal;
  if(crystal.visible){
   const v=s.eco.crystal;
   crystal.position.set(v.x,v.y+.15*Math.sin(t*2.1),v.z);
   crystal.rotation.set(.24*Math.cos(t),t*1.1,.22);crystal.scale.setScalar(clamp(1.55-s.eco.retrieved,.08,1));
  }
 }};
}
export function nerveRibbon(U,common){
 const geo=new T.BufferGeometry(),v=[],idx=[];
 // Branch pairs are tied directly to the same joint transforms as the skin.
 for(let j=0;j<39;j++){
  const branch=j>0,segments=branch?10:104;
  for(let k=0;k<=segments;k++){
   let i=v.length/3;v.push(k/segments,j,branch?1:0);if(k)idx.push(i-1,i);
  }
 }
 geo.setAttribute('position',attr(v));geo.setIndex(idx);
 const neural=new T.LineSegments(geo,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
 vertexShader:common+`
  uniform vec3 bones[44];varying float intensity,axon;
  void main(){
   float u=position.x,j=position.y;axon=position.z;
   float a=axon>.5?.19+.037*floor((j-1.)*.5)+u*.066:.093+.855*u;
   float f=a*43.;int i=int(f);
   vec3 p=mix(bones[i],bones[i+1],fract(f))+vec3(3.35-7.8*a,0.,0.);
   float rad=.73*(1.-smoothstep(.43,.98,a)),side=mod(j,2.)*2.-1.;
   p.y+=rad*mix(.36,.36-.95*u,axon);
   p.z+=rad*side*sin(u*2.5)*axon;
   float signal=exp(-22.*abs(a-fract(t*.78)));
   intensity=(.65*echo+.13*deep+.29*hit)*(.59+.76*signal)*(1.-axon*u*.66);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,fragmentShader:'varying float intensity,axon;void main(){gl_FragColor=vec4(mix(vec3(1.,.79,.38),vec3(.31,.94,1.),axon),intensity);}'}));
 neural.frustumCulled=false;neural.renderOrder=10;return neural;
}
