import * as T from '../design/megalodon/vendor/three.module.js';
import {W,R} from './recurrence.mjs';

// One finite axial window, with each board cell represented exactly once.
// Keep the distant wall separate from the cell addresses. Growing a radius
// adds a complete six-sided ring to each of the two instanced draws.
const ring=64,rows=14,tau=2*Math.PI,wallCount=ring*rows;
// ink-field.mjs supplies signed low 20 bits of the unbounded coordinates.
// Keep differences short across its seam without ever wrapping board reads.
const local=n=>(n<<12)>>12;
function seedAt(a,b){
 let n=Math.imul(local(a),73856093)^Math.imul(local(b),19349663)^37261;
 n=Math.imul(n^(n>>>15),0x2c1b3c6d);
 return ((n^(n>>>12))>>>0)/4294967296;
}
function stations(){
 const p=[],keys=[];
 for(let j=0;j<rows;j++)for(let i=0;i<ring;i++)
  p.push(tau*(i+.5*(j%2))/ring,j-5,1,seedAt(i,j));
 for(let r=0;r<=R;r++)for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){
  if(Math.max(Math.abs(a),Math.abs(b),Math.abs(a-b))!==r)continue;
  p.push(a-b*.5,-b,-r,seedAt(a,b));keys.push(a+R+W*(b+R));
 }
 const cells=new T.InstancedBufferAttribute(new Uint8Array(p.length/2),2,true);
 const station=new T.InstancedBufferAttribute(new Float32Array(p),4);
 cells.setUsage(T.DynamicDrawUsage);station.setUsage(T.DynamicDrawUsage);
 return {keys,cells,station};
}

// A single, lazily allocated mipmapped tile. Independent channels supply
// wash, broken brush marks and pulp grain without a fragment noise loop.
function paper(){
 const data=new Uint8Array(128*128*4);
 let n=114719;
 for(let i=0;i<data.length;i++){
  n=(Math.imul(n,1664525)+1013904223)>>>0;
  data[i]=n>>>24;
 }
 const t=new T.DataTexture(data,128,128);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}

// Indexed caps and flat-shaded sides. A separate edge coordinate per face
// avoids drawing diagonals or radial spokes across the hexagonal lids.
function solid(table,cube){
 const g=new T.InstancedBufferGeometry(),p=[],norm=[],edges=[],ix=[];
 const n=cube?4:6;
 function vertex(x,y,z,nx,ny,nz,u,v){
  p.push(x,y,z);norm.push(nx,ny,nz);edges.push(u,v);
 }
 const point=i=>[Math.cos(tau*(i+.5)/n),Math.sin(tau*(i+.5)/n)];
 for(let i=0;i<n;i++){
  const [x,z]=point(i),[a,b]=point(i+1),h=tau*(i+1)/n;
  const nx=Math.cos(h),nz=Math.sin(h),k=p.length/3;
  vertex(x,0,z,nx,0,nz,0,0);vertex(x,1,z,nx,0,nz,0,1);
  vertex(a,0,b,nx,0,nz,1,0);vertex(a,1,b,nx,0,nz,1,1);
  ix.push(k,k+1,k+2,k+2,k+1,k+3);
 }
 for(let y=1;y>=(cube?0:1);y--){
  const k=p.length/3;
  vertex(0,y,0,0,2*y-1,0,1,0);
  for(let i=0;i<n;i++){
   const [x,z]=point(i);
   vertex(x,y,z,0,2*y-1,0,0,0);
   const a=k+1+i,b=k+1+(i+1)%n;
   if(y)ix.push(k,b,a);else ix.push(k,a,b);
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
 g.setAttribute('edge',new T.Float32BufferAttribute(edges,2));
 g.setAttribute('station',table.station);g.setAttribute('occupancy',table.cells);
 g.setIndex(ix);g.instanceCount=table.station.count;
 return g
}

const vs=`
 attribute vec4 station;
 attribute vec2 occupancy,edge;
 uniform vec3 lattice,sourceBuoy;
 uniform vec4 movement,phase,arena,rival;
 uniform vec3 impact,scope,tone;
 uniform vec2 page;
 uniform bool wash;
 varying vec3 borders,color;
 varying vec2 paperUV;
 varying float opacity,rim;
 void main(){
  float t=movement.x,speed=movement.y,turn=movement.z,pressure=movement.w;
  float seed=station.w,wall=step(.5,station.z);
  float life=min(1.,occupancy.x+occupancy.y);
  float signal=clamp(lattice.z,0.,1.);
  float extent=1.+.49*arena.z;
  float pitch=1.68*extent;
  float strength=clamp(lattice.x,0.,1.);
  vec3 centre=vec3(arena.x,0.,arena.y);
  vec3 base,up,xaxis,zaxis;
  float fade,horizon;
  if(wall>.5){
   vec2 dir=vec2(cos(station.x),sin(station.x));
   up=-vec3(dir.x,0.,dir.y);xaxis=vec3(-dir.y,0.,dir.x);zaxis=vec3(0.,-1.,0.);
   base=centre-19.5*extent*up;
   base.y=station.y*pitch*.866;
   // Only retain the arc beyond the animals. A free orbit simply brings
   // the next arc into view without rotating the pattern with the camera.
   float away=dot(dir,phase.zw);
   fade=smoothstep(.12,.71,away)*(1.-smoothstep(2.2,8.,station.y));
   fade*=smoothstep(-5.2,-2.4,station.y);
   horizon=1.;
  }else{
   pitch*=11.5/(scope.z+.5);
   vec2 seat=station.xy*vec2(1.,.8660254)+scope.xy;
   base=centre+vec3(seat.x*pitch,-7.5*extent,seat.y*pitch);
   up=vec3(0.,1.,0.);xaxis=vec3(1.,0.,0.);zaxis=vec3(0.,0.,1.);
   float radius=max(abs(seat.y)*1.1547,abs(seat.x)+abs(seat.y)*.57735);
   fade=1.-smoothstep(.60,1.085,radius/scope.z);
   fade=mix(fade,max(.23,fade),life);
   horizon=smoothstep(-3.,9.,dot(base.xz-centre.xz,phase.zw));
  }
  #ifdef CUBE
   // Lift occupied cells, with a few quiet drifting cubes between them.
   fade*=max(life,smoothstep(.87,.98,seed));
  #endif
  if(fade<.005){gl_Position=vec4(-3.,0.,0.,1.);return;}
  vec2 loc=base.xz-centre.xz;
  vec3 face=base+up*(wall>.5?2.8:3.5)*extent;
  float pulse=1.-smoothstep(.06,2.45,abs(distance(face,sourceBuoy)-phase.y));
  float response=pulse;
  if(arena.z>.001){
   float front=1.-smoothstep(.08,2.8,abs(distance(face,rival.xyz)-rival.w));
   float shock=1.-smoothstep(.02,2.8,abs(distance(face.xz,impact.xy)-impact.z));
   response=max(response,arena.z*max(.8*front,shock));
  }
  float path=arena.w<.5?loc.x:arena.w<1.5?loc.y:length(loc);
  float wake=sin(.92*path+.49*abs(loc.y+3.*turn)+t*1.04+phase.x);
  float tide=sin(.54*loc.y+.73*base.y-.84*t+3.6*turn+.35*loc.x);
  float swell=.5+.25*wake+.25*tide;
  float crest=clamp(.20*seed+.7*swell+.15*signal+.15*life,0.,1.);
  float height=extent*(1.73+1.6*seed+1.8*crest+.83*life+.89*response);
  if(wall<.5){
   height+=extent*(1.62*horizon-.8);
   // Drop all near columns below a low, first-person or orbiting eye.
   float ceiling=mix(min(-3.3*extent,cameraPosition.y-2.62*extent),-1.58*extent,horizon);
   height=min(height,ceiling-base.y);
   fade*=smoothstep(.15,1.2,height);
  }else height*=.62+.25*crest;
  vec3 axis=position,n=normal;
  vec3 world;
  #ifdef CUBE
   float a=t*(.12+.11*seed)+6.283*seed+turn*.44+.35*response;
   mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
   axis.xz=.707107*spin*axis.xz;n.xz=spin*n.xz;
   float tilt=.19*sin(2.1*a)+.14*turn;
   mat2 roll=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
   axis.y-=.5;axis.yz=roll*axis.yz;n.yz=roll*n.yz;
   float span=min(pitch,1.97*extent)*(.175+.15*seed+.126*life+.08*response);
   float lift=span*(.84+.51*crest+.64*response);
   world=base+up*(height+lift+span*axis.y)+span*(xaxis*axis.x+zaxis*axis.z);
  #else
   world=base+up*height*axis.y+pitch*.553*(xaxis*axis.x+zaxis*axis.z);
  #endif
  vec3 N=xaxis*n.x+up*n.y+zaxis*n.z;
  vec3 light=normalize(vec3(-.55+.23*turn,.86,.35));
  float diffuse=max(dot(N,light),0.);
  float weight=mix(.82,.53,wall);
  #ifdef CUBE
   weight=.95;
  #endif
  // Keep a dark middle value behind the silhouette. Let the sonar crest
  // and the blue/orange board populations catch the brightest highlights.
  vec4 view=viewMatrix*vec4(world,1.);
  float centreBand=1.-smoothstep(.025,.237,abs(view.y)/max(.01,-view.z));
  float scanning=step(0.,phase.y)*(1.-smoothstep(19.,29.,phase.y));
  weight*=1.-(.21+.23*arena.z+.31*scanning)*centreBand-.1*arena.z;
  opacity=strength*fade*(.79+.21*response);
  if(wash){
   // Reserve unpainted paper at high points. The tide pulls darker washes
   // down each facet. Board populations read as indigo and vermilion.
   float relief=.026*cos(pressure)+.34*crest+.32*diffuse+.19*position.y+.14*seed+.17*response;
   vec3 ink=vec3(.024,.029,.033)+tone*.085;
   vec3 stone=vec3(.185,.208,.194)+.51*tone;
   vec3 white=mix(vec3(.984,.936,.813),tone,.22);
   vec3 pigment=mix(ink,stone,smoothstep(.03,.68,relief));
   pigment=mix(pigment,white,smoothstep(.43,.99,relief));
   pigment=mix(pigment,vec3(.082,.261,.415)*(.56+relief),.86*occupancy.x);
   pigment=mix(pigment,vec3(.787,.216,.093)*(.4+relief),.86*occupancy.y);
   color=pigment*(.40+.78*weight);
   rim=.39+.33*seed+.18*response;
   opacity*=mix(.93,.61,wall);
   // Ink stays on the facets when the lens or board origin moves.
   paperUV=wall>.5?vec2(station.x*10.186,station.y):station.xy+page;
   paperUV+=position.xz*.554+vec2(.28,.89)*position.y;
  }else{
   vec3 look=normalize(cameraPosition-world);
   float glint=pow(max(dot(N,normalize(look+light)),0.),18.);
   float edgeLight=1.-abs(dot(N,look));
   float cool=.5+.5*sin(3.4*seed+.119*loc.x+.16*base.y+.52*pressure+.3*t);
   vec3 violet=vec3(.297,.152,.61),ice=vec3(.045,.53,.74),silver=vec3(.68,.855,.94);
   vec3 tint=mix(violet,ice,cool);
   tint=mix(tint,silver,.20*crest+.23*signal);
   tint=mix(tint,tone,.12+.23*(1.-crest));
   tint=mix(tint,vec3(.055,.71,1.),occupancy.x);
   tint=mix(tint,vec3(1.,.356,.082),occupancy.y);
   float raised=.28+.72*position.y;
   float lum=(.15+.4*diffuse+.17*crest+.17*life)*raised;
   float sheen=.14*edgeLight+.27*glint+.25*response;
   #ifdef CUBE
    lum=.38+.47*diffuse+.25*life;
    sheen+=.12+.14*signal;
   #endif
   color=weight*(tint*(lum+.21*response)+silver*sheen);
   rim=weight*(.13+.25*crest+.47*response+.24*life+.16*signal);
  }
  borders=vec3(edge,abs(normal.y));
  gl_Position=projectionMatrix*view;
 }`;

const fs=`
 uniform bool wash;
 uniform sampler2D fibre;
 varying vec2 paperUV;
 varying vec3 borders,color;
 varying float opacity,rim;
 void main(){
  vec2 d=mix(min(borders.xy,1.-borders.xy),vec2(borders.x,1.),borders.z);
  vec2 aa=max(fwidth(d),vec2(.0001));
  float radius=min(d.x/aa.x,d.y/aa.y);
  if(opacity<.018)discard;
  if(wash){
   vec4 pool=texture2D(fibre,paperUV/64.);
   vec4 dry=texture2D(fibre,paperUV*vec2(.03125,.25)+pool.rg*.009);
   vec4 pulp=texture2D(fibre,paperUV*.5);
   float grain=pulp.g-pulp.b;
   float spread=pool.r*.58+dry.b*.42;
   float r=radius+grain*.49+.83*(dry.r-.5);
   float mark=1.-smoothstep(0.,.6+1.67*spread,r);
   float bleed=1.-smoothstep(.16,2.9+5.6*spread,r);
   float split=(1.-smoothstep(.0,.65,abs(r-2.4*spread-1.1)))*smoothstep(.32,.76,dry.g);
   float pigment=clamp(rim*(.84*mark+.31*bleed+.26*split),0.,.95);
   vec3 c=mix(color,vec3(.012,.021,.029),pigment);
   c*=.79+.29*pool.b+.13*dry.a;
   c+=vec3(.072,.07,.064)*grain;
   float edgeFade=smoothstep(0.,.085,min(d.x,d.y));
   gl_FragColor=vec4(c,opacity*(.61+.32*edgeFade+.07*dry.r));
   return;
  }
  float line=1.-smoothstep(.0,1.12,radius);
  float edge=1.-smoothstep(.0,3.7,radius);
  vec3 light=mix(vec3(.36,.86,1.),vec3(.89,.96,1.),borders.z);
  gl_FragColor=vec4(color+light*rim*(.84*line+.17*edge),opacity);
 }`;

export function createPlates(U){
 const group=new T.Group(),table=stations();
 group.name='Echo plates';group.visible=false;
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const axis=new T.Vector3(),movement=new T.Vector4(),phase=new T.Vector4(),
  arena=new T.Vector4(),rival=new T.Vector4(),impact=new T.Vector3();
 const scope=new T.Vector3(0,0,R),page=new T.Vector2(),tone=new T.Vector3(),sample=new T.Vector3();
 const uniforms={lattice:U.lattice,sourceBuoy:U.sourceBuoy??{value:new T.Vector3()},
  wash:{value:false},fibre:{value:null}};
 for(const [k,value] of Object.entries({movement,phase,arena,rival,impact,scope,page,tone}))uniforms[k]={value};
 for(const cube of [false,true]){
  const material=new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,
   defines:cube?{CUBE:1}:{},transparent:true,depthWrite:true});
  const mesh=new T.Mesh(solid(table,cube),material);
  mesh.name=cube?'Echo cubes':'Hexagonal columns';mesh.frustumCulled=false;
  mesh.renderOrder=cube?-16:-17;group.add(mesh);
 }
 let drift=0,originA=0,originB=0,previousRadius=0;
 function update(s,dt,camera){
  const first=!group.visible;
  group.visible=U.lattice.value.x>.01;
  if(!group.visible)return;
  const slow=reduced?.matches;
  const b=s.encounter&&!s.encounter.result?s.encounter:null;
  const speed=Math.min(1,Math.abs(s.speed||0)/10),turn=Math.max(-1,Math.min(1,s.turn||0));
  const blend=b?s.encounterBlend??1:0;
  const beat=b?.time||0;
  const depth=Math.log1p(Math.max(0,s.depth||0));
  const weave=s.weave,board=weave?.board,alpha=first||slow?1:-Math.expm1(-16*dt);
  const radius=Math.max(5,Math.min(R,Math.round(weave?.radius??R)));
  const count=1+3*radius*(radius+1);
  const a0=weave?.origin?.[0]??0,b0=weave?.origin?.[1]??0;
  const da=local(a0-originA),db=local(b0-originB),moved=!!(da||db);
  if(radius!==previousRadius){
   for(const o of group.children)o.geometry.instanceCount=wallCount+count;
  }
  if(moved){
   // Translate in the projected axial basis, then ease to the new centre.
   // A global cell keeps its grain, relief and pigment in all six directions.
   if(Math.max(Math.abs(da),Math.abs(db),Math.abs(da-db))<=radius){
    scope.x+=da-.5*db;scope.y-=db*.8660254;
   }else scope.x=scope.y=0;
   // The wash tile repeats after 64 units. Keep the shader UVs close
   // to zero even after a very long excursion, preserving fine grain.
   page.set((a0-.5*b0)%64,-b0%64);
   for(let i=0;i<table.keys.length;i++){
    const key=table.keys[i];
    table.station.array[4*(wallCount+i)+3]=seedAt(a0+key%W-R,b0+Math.floor(key/W)-R);
   }
   table.station.needsUpdate=true;
   originA=a0;originB=b0;
  }
  scope.x*=1-alpha;scope.y*=1-alpha;scope.z+=alpha*(radius-scope.z);
  if(weave?.tone)sample.fromArray(weave.tone).clampScalar(0,1);
  else sample.set(.09,.32,.43);
  tone.lerp(sample,first||slow?1:-Math.expm1(-4.8*dt));
  uniforms.wash.value=weave?.mode===1;
  if(uniforms.wash.value&&!uniforms.fibre.value)uniforms.fibre.value=paper();
  const a=table.cells.array;
  const transition=moved||radius!==previousRadius?1:alpha;
  previousRadius=radius;
  let dirty=false;
  for(let i=0;i<count;i++){
   const owner=board?.[table.keys[i]];
   for(let j=0;j<2;j++){
    const k=(wallCount+i)*2+j,target=owner===j+1?255:0,d=target-a[k];
    if(!d)continue;
    a[k]=Math.abs(d)<=3?target:a[k]+Math.sign(d)*Math.ceil(transition*Math.abs(d));
    dirty=true;
   }
  }
  if(dirty)table.cells.needsUpdate=true;
  camera.getWorldDirection(axis);
  if(!slow)drift=(drift+Math.max(0,Math.min(dt,.15))*speed*2.37)%tau;
  movement.set(slow?0:s.time||0,speed,turn,depth);
  phase.set(drift,s.sonar>=0&&s.sonar<3.5?14*s.sonar:-10,axis.x,axis.z);
  arena.set((b?.x||0)*blend*.5,(b?.z||0)*blend*.5,blend,s.weave?.mode||0);
  rival.set(b?.x||0,b?.y||0,b?.z||0,b?.period?29*b.cycle/b.period:-10);
  impact.set(b?.hit?.[0]||0,b?.hit?.[2]||0,b&&beat-b.impact<3?(beat-b.impact)*14:-10);
 }
 return {group,update};
}
