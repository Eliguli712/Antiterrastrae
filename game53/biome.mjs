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
  jellies.update(s,t,d);
  lines.visible=s.finActive===true&&!!s.flowView&&(s.flowView!==3||s.turbulent!==false);
  if(lines.visible)U.flowScan.value.set(s.flowView,Math.min(1,s.speed/10),s.shearProxy??.38,+d*.75);
 }
 return {group,update}
}
// Parametric organisms. Mesh parameters (circumferential or transverse,
// attachment-to-tip, organ index) stay attached to the tissue as it pulses.
// MBARI references: giant-phantom-jelly, deep-sea-crown-jelly, red-siphonophore,
// Biodiversity and Biooptics 2020 Expedition log 1. Light from intercepted sonar
// is the game's sensory overlay. Sizes in the foreground are enlarged for clarity.
function gelatin(U,common){
 const group=new T.Group();
 const vertex=common+`
 uniform float phase,turn;
 varying vec3 W,coord;
 const float tau=6.2831853;
 vec2 unitDir(float a){return vec2(cos(a),sin(a));}
 vec3 stem(float f){
   return vec3(2.48*f-.34+.3*sin(5.*f-.58*t),-3.68*f+.21*cos(f*7.+1.2*t),.52*sin(f*7.-t*.42));
 }
 void main(){
  coord=position;
  float a=position.x*tau,y=position.y,j=position.z,b=t*1.49;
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
   float f=max(0.,(j-1.)/49.);
   vec3 center=stem(f);
   float lat=3.14159*y;
   float scale=j<.5?.105:j<13.?.153:.082;
   vec2 arm=unitDir(j*2.39996)*scale*(j<.5?0.:.89);
   vec2 driftDir=unitDir(a)*(sin(lat)*scale*(.83+.18*cos(3.*b-j*.41))*(.66+.44*y));
   p=center+vec3(arm+driftDir,cos(lat)*scale*1.5).xzy;
  #else
   float f=(j+13.)/50.;
   p=stem(f);float phase2=y*6.4+j-t;
   if(j<.5){p=stem(y);p.x+=(position.x-.5)*.025;}
   else {
    p+=vec3((position.x-.5)*.011-y*(.55+.3*sin(phase2)), -y*(.4+fract(j*.67)),.4*y*cos(phase2));
   }
  #endif
  W=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`;
 const fragment=`
 uniform float t,ping,echo,depth;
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
   col=mix(vec3(.28,.72,.97),vec3(1.,.34,.42),step(13.,j));
   hot=.33+.72*gleam(y-.78,.085)+.42*cos(4.*t-.28*j);
   alpha=.58+.38*rim;
  #else
   col=vec3(.07,.76,.94);hot=.46;alpha=.55*(1.-y*.83);
  #endif
  vec3 glint=spectral*(hot+.81*rim)+vec3(.18,.73,1.)*(.48*rim+wake*(.4+hot)+.26*echo);
  float falloff=exp(-.052*max(0.,length(W-cameraPosition)-9.));
  gl_FragColor=vec4(col*lift+glint,clamp((alpha+.22*wake)*falloff,0.,1.)*smoothstep(0.,.28,depth-W.y));
 }`;
 const meshes=[];
 function cloth(organ,n,m,num){
  const g=new T.BufferGeometry(),vertices=[],indices=[];
  for(let j=0;j<num;j++)for(let a=0;a<=m;a++)for(let b=0;b<=n;b++){
   const k=vertices.length/3;
   vertices.push(b/n,a/m,j);
   if(a*b)indices.push(k,k-n-1,k-1,k-1,k-n-1,k-n-2)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  const material=new T.ShaderMaterial({uniforms:U,transparent:true,side:T.DoubleSide,depthWrite:false,defines:{ORGAN:organ},
   blending:organ<2?T.NormalBlending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:fragment});
  material.forceSinglePass=organ>1;
  const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;meshes[organ]=mesh;return mesh
 }
 const phantom=new T.Group(),crown=new T.Group(),comb=new T.Group(),chain=new T.Group();
 phantom.name='Stygiomedusa gigantea';crown.name='Atolla';comb.name='Ctenophora';chain.name='Siphonophora';
 phantom.add(cloth(1,21,105,4),cloth(0,144,41,1));
 crown.add(cloth(3,1,68,22),cloth(2,118,35,1));
 comb.add(cloth(4,84,42,1));
 chain.add(cloth(6,1,20,36),cloth(5,14,9,51));
 group.add(phantom,crown,comb,chain);
 const background=[comb.clone(),crown.clone(),comb.clone(),chain.clone()];
 group.add(...background);
 function update(s,t,d){
  const show=!!s.jellyShow;
  const join=Math.max(0,Math.min(1,1-s.sonar/3.2))*(show?1:.28);
  group.visible=show||s.bioGlow!==false&&s.depth>120&&!s.crawling;
  if(!group.visible)return;
  group.children.forEach((j,i)=>{
   const dx=i*4.7,phase=t*.36+dx;
   const h=show||i>3?1:Math.min(1,(s.depth-120)/160);
   j.visible=show?i<4:i!==0||s.depth>370;
   if(!j.visible)return;
   const base=[
    [-4.65,2.1,1.5,.99],[4.42,1.95,1.8,.64],[3.57,-1.71,2.4,.76],
    [-1.62,2.99,.7,.44],[-6,1,-5,.36],[1,.6,-9,.46],[6,3,-7,.19],[2,-.5,-7,.55]
   ][i];
   let x=base[0],y=base[1],z=base[2],size=base[3];
   if(!show){
    x=((12+x*1.7-d*.38+24000)%24)-12;
    z=i<4?-3.1-i*.63:z;size*=.56*h; y+=.52*Math.sin(t*.22+dx);
    if(i===0){size=.82;z=-3.84;y+=.33;}
   }
   j.position.set(x+.22*Math.sin(phase),y+.17*Math.cos(phase+dx),z+.14*Math.cos(t*.29+dx));
   if(i<4){
    const phase=i*1.570796+t*.27;
    j.position.x+=join*(.68*Math.cos(phase)-.17*x);
    j.position.y+=join*(.18*Math.sin(phase)+.16*(s.flow||0));
    j.position.z+=join*.49*Math.cos(phase+1.2);
   }
   j.scale.setScalar(size);
   j.rotation.set((i===1||i===5?.69:.06)+.13*Math.cos(phase),.17*Math.sin(phase),.17*Math.sin(phase*1.3)+(i===2?-.27:0))
  });
 }
 return {group,update};
}
