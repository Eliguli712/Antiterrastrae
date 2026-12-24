import * as T from '../design/megalodon/vendor/three.module.js';
// Lantern colonies, translucent medusae and fictional shelf ruins. All positions
// are in the player's local volume. No sprites or baked video.
export function createBiome(U,common){
 const group=new T.Group(),colonies=new T.Group(),arches=new T.Group();
 group.add(colonies,arches);
 const bell=new T.SphereGeometry(1,48,26,0,Math.PI*2,0,1.76);
 const thread=new T.BufferGeometry(),points=[];
 for(let k=0;k<23;k++)for(let j=0;j<42;j++)for(let a=0;a<2;a++)points.push(k*2.39996,(j+a)/42,k);
 thread.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const light=common+`
 uniform float id;
 varying vec3 body;varying float v;
 void main(){
  vec3 p=position;
  float phase=2.54*t+id;
  #ifdef TENDRIL
   float h=p.y;
   float a=p.x+.41*sin(phase-.9*h+p.z*.1);
   float rad=(.19+.77*fract(p.z*.35))*(1.-.51*h);
   p=vec3(rad*cos(a)+h*.32*sin(phase-h*7.+a),-.1-h*(1.7+1.8*fract(p.z*.46)),rad*sin(a)+h*.31*cos(h*7.+phase));
   p.x+=h*h*(.54+.38*sin(.74*t+id));v=(1.-h)*.68;
  #else
   float a=atan(p.z,p.x);v=sin(22.*a+.37*p.y);
   p.y=.64*p.y+.055*v*(1.-p.y);
  #endif
  p.xz*=.91+.11*sin(phase+p.y*2.);
  body=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
 const iridescence=`varying vec3 body;varying float v;uniform float id,t;
 void main(){
  vec3 sheen=.53+.47*cos(vec3(.2,2.1,4.1)+body.y*6.+body.x*2.1+id+t*1.53);
  #ifdef TENDRIL
   gl_FragColor=vec4(mix(vec3(.16,.76,1.),sheen,.58),v*.59);
  #else
   vec3 n=normalize(vec3(body.x,1.6*body.y,body.z));
   float edge=pow(1.-abs(dot(n,normalize(cameraPosition-(modelMatrix*vec4(body,1.)).xyz))),2.);
   float rib=pow(max(0.,v),8.);
   float rim=1.-smoothstep(.03,.095,abs(body.y+.10));
   float core=exp(-4.2*dot(body.xz,body.xz));
   gl_FragColor=vec4(.32*vec3(.22,.72,1.)+sheen*.88+core*vec3(1.,.35,.19),.075+.49*edge+.34*rim+.18*rib+.32*core);
  #endif
 }`;
 for(let i=0;i<10;i++){
  const jelly=new T.Group();colonies.add(jelly);
  for(const tentacle of [false,true]){
   const m=new T.ShaderMaterial({uniforms:{...U,id:{value:i*1.31}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    defines:tentacle?{TENDRIL:1}:{},vertexShader:light,fragmentShader:'uniform mat4 modelMatrix;'+iridescence});
   jelly.add(tentacle?new T.LineSegments(thread,m):new T.Mesh(bell,m))
  }
  jelly.scale.setScalar(.24+.38*(.5+.5*Math.sin(3.7*i)));
 }
 const tmp=new T.Object3D(),zooids=new T.InstancedMesh(new T.SphereGeometry(1,9,7),new T.MeshBasicMaterial({transparent:true,opacity:.47,depthWrite:false,blending:T.AdditiveBlending}),192);
 zooids.frustumCulled=false;group.add(zooids);
 for(let i=0;i<192;i++)zooids.setColorAt(i,new T.Color().setHSL(.54+.15*Math.cos(i*.23),.84,.47));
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
 vertexShader:`uniform vec4 flowScan;uniform float depth,t;varying vec4 tint;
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
  tint=vec4(dye,(1.-h*h)*.65*smoothstep(0.,.5,depth-p.y)*(1.-smoothstep(5.,8.8,abs(x))));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`}));
 lines.frustumCulled=false;group.add(lines);
 function update(s){
  const t=U.t.value,d=U.travel.value;
  arches.visible=!s.crawling&&!s.river&&s.depth>4&&s.depth<72&&(s.shelf||s.kelp>.4);
  arches.position.set(-Math.sin(d*.05)*4,-U.floorGap.value-.2,0);
  zooids.visible=colonies.visible=s.bioGlow!==false&&s.depth>120&&!s.crawling;
  if(colonies.visible){
   colonies.children.forEach((j,i)=>j.position.set(((17+i*8.518-d*.29+30000)%30)-15,2.6*Math.sin(i*3.77+t*.26)+.65,-2.2-i*.83));
   for(let j=0;j<192;j++){
    const i=j%64,k=Math.floor(j/64),a=.22*i+.83*t+2*k;
    tmp.position.set(5-5.6*k-.043*i+.42*Math.sin(a)+.22*Math.cos(.74*t),3-i*.083+.41*Math.cos(.5*t+k),-6+k*1.7+.23*Math.sin(a));
    const r=.025+.040*(.5+.5*Math.sin(a*2.6));tmp.scale.set(r,r*1.34,r);tmp.rotation.set(0,a,a*.27);tmp.updateMatrix();zooids.setMatrixAt(j,tmp.matrix)
   }
   zooids.instanceMatrix.needsUpdate=true;
  }
  lines.visible=!!s.flowView&&!s.crawling&&!(s.airHeight>.1);
  if(lines.visible)U.flowScan.value.set(s.flowView,Math.min(1,s.speed/10),s.shearProxy??.38,+d*.75);
 }
 return {group,update}
}
