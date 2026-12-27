import * as T from '../design/megalodon/vendor/three.module.js';
import {W,R} from './recurrence.mjs';

// One finite axial window, with each board cell represented exactly once.
// Keep the distant wall separate from the cell addresses. Growing a radius
// adds a complete six-sided ring to the plate, cube and particle draws.
const ring=64,rows=14,tau=2*Math.PI,wallCount=ring*rows;
// ink-field.mjs supplies signed low 20 bits of the unbounded coordinates.
// Keep differences short across its seam without ever wrapping board reads.
const local=n=>(n<<12)>>12;
function seedAt(a,b,seed=37261){
 let n=Math.imul(local(a),73856093)^Math.imul(local(b),19349663)^seed;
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
 const corner=new T.InstancedBufferAttribute(new Uint8Array(p.length),4);
 const station=new T.InstancedBufferAttribute(new Float32Array(p),4);
 for(const a of [cells,station,corner])a.setUsage(T.DynamicDrawUsage);
 return {keys,cells,station,corner};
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
 g.setAttribute('occupant',table.corner);
 g.setIndex(ix);g.instanceCount=table.station.count;
 return g
}

// One stratified sample in each sector, two inner samples and a wispy
// particle. The last point is reserved for the assigned whale's marker.
function scatter(table){
 const g=new T.InstancedBufferGeometry(),p=[];
 for(let j=0;j<10;j++)p.push(j/6,(j*.61803399)%1,j);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('station',table.station);g.setAttribute('occupancy',table.cells);
 g.setAttribute('occupant',table.corner);g.instanceCount=table.station.count;
 return g;
}

const vs=`
 attribute vec4 station;
 attribute vec4 occupant;
 attribute vec2 occupancy,edge;
 uniform vec3 lattice,sourceBuoy;
 uniform float floorGap;
 uniform vec4 movement,phase,arena,rival;
 uniform vec3 impact,scope,tone;
 uniform vec2 page;
 uniform bool wash;
 #ifdef MOTE
  uniform sampler2D fibre;
  uniform float pixels;
 #endif
 varying vec3 borders,color;
 varying vec2 paperUV;
 varying float opacity,rim;
 void main(){
  float t=movement.x,speed=movement.y,turn=movement.z,pressure=movement.w;
  float seed=station.w,wall=step(.5,station.z);
  float corner=step(.5,occupant.x);
  #ifdef MOTE
   if((position.z>8.5&&corner<.5)||(wall>.5&&position.z>1.5)){
    gl_Position=vec4(-3.,0.,0.,1.);return;
   }
  #endif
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
   // Even the deepest prism ends beyond the radius-eleven corner sites.
   pitch*=1.21;
   base=centre-22.6*extent*up;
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
   base=centre+vec3(seat.x*pitch,-floorGap-.43,seat.y*pitch);
   up=vec3(0.,1.,0.);xaxis=vec3(1.,0.,0.);zaxis=vec3(0.,0.,1.);
   float radius=max(abs(seat.y)*1.1547,abs(seat.x)+abs(seat.y)*.57735);
   fade=1.-smoothstep(.60,1.085,radius/scope.z);
   fade=max(.89*corner,mix(fade,max(.23,fade),life));
   horizon=smoothstep(-3.,9.,dot(base.xz-centre.xz,phase.zw));
  }
  #ifdef CUBE
   fade*=wall>.5?smoothstep(.87,.98,seed):life;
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
   // All quiet cells, even prime sites and the six corners, sit on
   // the local bed. Crest, stimulus and neighbour effects require life.
   float relief=clamp(.11+.22*seed+.36*crest+.11*response+.12*horizon+.09*corner,.0,.94);
   float ceiling=mix(min(-1.94,cameraPosition.y-1.33),-.97,horizon);
   float room=max(0.,min(7.6*extent,ceiling+floorGap));
   height=.43+life*room*relief;
  }else height*=.31+.12*crest;
  vec3 voice=mix(vec3(.19,.83,1.),vec3(1.,.48,.15),step(1.5,occupant.x));
  #ifdef MOTE
   vec3 world=base+up*height;
   vec3 rand=fract(vec3(71.081,43.333,15.723)*seed+vec3(.479,.693,.337)*position.z);
   // Bilinear noise advected at two different rates. Sample in the
   // vertex stage so even the largest mist sprites cost a single lookup.
   vec3 flow=texture2D(fibre,rand.xy+t*vec2(.0016,-.0021)).rgb-.5;
   float alpha=strength*fade;
   float size;
   if(position.z>8.5){
    world+=up*(min(pitch,2.*extent)*(.94+.055*sin(t*1.7+occupant.w)));
    color=voice;opacity=alpha;
    borders=vec3(2.,occupant.y,occupant.z);
    size=.71*min(pitch,2.5*extent);
   }else{
    float angle=6.283185*(position.x+.14*rand.x+seed)+.38*flow.x+.12*turn;
    float radius=(position.z<5.5?.25:.08)+.17*rand.y;
    vec2 slide=radius*vec2(cos(angle),sin(angle))+.155*flow.yz;
    float mist=step(7.5,position.z);
    float drift=.5+.5*sin(t*(.31+.17*rand.x)+6.283185*rand.z+flow.y);
    world+=pitch*(xaxis*slide.x+zaxis*slide.y)+up*extent*(.13+.84*drift+.42*rand.y+.29*response);
    color=mix(mix(vec3(.57,.82,.96),vec3(1.,.915,.73),rand.z),voice,corner*.79);
    opacity=alpha*mix((.27+.53*drift+.19*response)*(.72+.28*life),.073,mist);
    size=mix(.022+.043*rand.y+.027*response,1.33+.77*rand.z,mist);
    borders=vec3(mist,0.,0.);
   }
   vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
   gl_Position=clip;
   float px=size*pixels*projectionMatrix[1][1]/max(.5,clip.w);
   gl_PointSize=position.z>8.5?clamp(px,16.,62.):clamp(px,1.3,position.z>7.5?106.:5.8);
   return;
  #else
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
  if(corner>.5){
   color=mix(color,voice*(.26+.59*occupant.y)*(.4+.6*diffuse),.77);
   rim=.77+.29*occupant.y;
   #ifdef CUBE
    // A vacant cell has an open wireframe. Occupancy changes the cell
    // fill independently of the identity of the whale stationed here.
    if(occupant.y<.5)borders.z+=2.;
   #endif
  }
  gl_Position=projectionMatrix*view;
  #endif
 }`;

const fs=`
 uniform bool wash;
 uniform sampler2D fibre;
 varying vec2 paperUV;
 varying vec3 borders,color;
 varying float opacity,rim;
 void main(){
  float cap=mod(borders.z,2.);
  vec2 d=mix(min(borders.xy,1.-borders.xy),vec2(borders.x,1.),cap);
  vec2 aa=max(fwidth(d),vec2(.0001));
  float radius=min(d.x/aa.x,d.y/aa.y);
  if(opacity<.018)discard;
  if(borders.z>1.5){
   if(radius>1.3)discard;
   gl_FragColor=vec4(color*2.+vec3(.28,.41,.45),opacity*(1.-smoothstep(.35,1.3,radius)));
   return;
  }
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
   float h=paperUV.x*23.+paperUV.y*14.+1.8*pool.g;
   float hatch=1.-smoothstep(.0,.115+fwidth(h)*.55,abs(fract(h)-.5));
   c*=1.-.16*hatch*dry.g*(1.-smoothstep(.12,.59,fwidth(h)))*(1.-.72*cap);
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

const moteFS=`
 varying vec3 borders,color;
 varying float opacity;
 void main(){
  vec2 q=2.*gl_PointCoord-1.;
  float rr=dot(q,q);
  if(rr>1.)discard;
  if(borders.x<1.5){
   float soft=1.-rr;
   float halo=soft*soft*soft;
   float alpha=borders.x>.5?halo:.48*soft+.52*halo;
   gl_FragColor=vec4(color+.21*halo,opacity*alpha);
   return;
  }
  // A fluke on an unbroken disc for life, an open segmented rim for an
  // empty site. A notch follows the individual's assigned corner.
  float r=sqrt(rr),a=atan(q.y,q.x)+3.14159;
  float alive=borders.y;
  float ring=1.-smoothstep(.045,.115,abs(r-.81));
  float dash=mix(smoothstep(-.54,.04,cos(a*6.)),1.,alive);
  float notch=smoothstep(.94,.99,cos(a-borders.z*1.04719755))*smoothstep(.58,.75,r);
  float x=abs(q.x),y=q.y+.58*x-.095;
  float wing=1.-smoothstep(.125,.167,abs(y)+1.50*(x-.26)*(x-.26));
  float root=(1.-smoothstep(.05,.12,abs(x)))*(1.-smoothstep(.12,.17,abs(q.y-.19)));
  float symbol=max(wing,root);
  float back=1.-smoothstep(.68,.82,r);
  vec3 body=mix(vec3(.024,.062,.102),color*.71,alive);
  vec3 ink=mix(body,color,ring*dash);
  ink=mix(ink,vec3(.973,.984,.938),max(symbol,notch));
  float fill=max(back*(.46+.54*alive),max(ring*dash,max(symbol,notch)));
  gl_FragColor=vec4(ink,fill*opacity);
 }`;

export function createPlates(U){
 const group=new T.Group(),table=stations();
 group.name='Echo plates';group.visible=false;
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const axis=new T.Vector3(),movement=new T.Vector4(),phase=new T.Vector4(),
  arena=new T.Vector4(),rival=new T.Vector4(),impact=new T.Vector3();
 const scope=new T.Vector3(0,0,R),page=new T.Vector2(),tone=new T.Vector3(),sample=new T.Vector3();
 const uniforms={floorGap:U.floorGap??{value:7.5},lattice:U.lattice,sourceBuoy:U.sourceBuoy??{value:new T.Vector3()},
  wash:{value:false},fibre:{value:null},pixels:{value:360}};
 for(const [k,value] of Object.entries({movement,phase,arena,rival,impact,scope,page,tone}))uniforms[k]={value};
 for(const cube of [false,true]){
  const material=new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,
   defines:cube?{CUBE:1}:{},transparent:true,depthWrite:true});
  const mesh=new T.Mesh(solid(table,cube),material);
  mesh.name=cube?'Echo cubes':'Hexagonal columns';mesh.frustumCulled=false;
  mesh.renderOrder=cube?-16:-17;group.add(mesh);
 }
 const mist=new T.Points(scatter(table),new T.ShaderMaterial({
  uniforms,vertexShader:vs,fragmentShader:moteFS,defines:{MOTE:1},transparent:true,depthWrite:false
 }));
 mist.frustumCulled=false;mist.renderOrder=-15;mist.name='Drifting motes and pod markers';group.add(mist);
 const slots=new Uint8Array(W*W),viewport=new T.Vector2();
 mist.onBeforeRender=renderer=>{
  uniforms.pixels.value=renderer.getDrawingBufferSize(viewport).y*.5;
 };
 let drift=0,originA=0,originB=0,previousRadius=0,previousSeed=37261;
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
  const seed=(weave?.seed??37261)>>>0;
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
   originA=a0;originB=b0;
  }
  if(moved||seed!==previousSeed){
   for(let i=0;i<table.keys.length;i++){
    const key=table.keys[i];
    table.station.array[4*(wallCount+i)+3]=seedAt(a0+key%W-R,b0+Math.floor(key/W)-R,seed);
   }
   table.station.needsUpdate=true;
   previousSeed=seed;
  }
  scope.x*=1-alpha;scope.y*=1-alpha;scope.z+=alpha*(radius-scope.z);
  if(weave?.tone)sample.fromArray(weave.tone).clampScalar(0,1);
  else sample.set(.09,.32,.43);
  tone.lerp(sample,first||slow?1:-Math.expm1(-4.8*dt));
  uniforms.wash.value=weave?.mode===1;
  if(!uniforms.fibre.value)uniforms.fibre.value=paper();
  // The simulation alone resolves prime-constrained positions. Never
  // round to the nearest tile, wrap a coordinate or alter a board cell.
  const corners=weave?.corners,markers=table.corner.array;
  slots.fill(0);
  if(corners)for(let j=0;j<corners.length;j++){
   const c=corners[j];
   if(c&&c.i>=0&&c.i<slots.length)slots[c.i]=j+1;
  }
  const a=table.cells.array;
  const transition=moved||radius!==previousRadius?1:alpha;
  previousRadius=radius;
  let dirty=false,changed=false;
  for(let i=0;i<count;i++){
   const key=table.keys[i],owner=board?.[key],slot=slots[key],offset=4*(wallCount+i);
   if(slot){
    const person=corners[slot-1],id=String(person.id),alive=owner?1:0;
    let signature=0;
    for(let j=0;j<id.length;j++)signature=(signature*31+id.charCodeAt(j))&255;
    if(markers[offset]!==person.voice||markers[offset+1]!==alive||
       markers[offset+2]!==slot-1||markers[offset+3]!==signature){
     markers[offset]=person.voice;markers[offset+1]=alive;
     markers[offset+2]=slot-1;markers[offset+3]=signature;changed=true;
    }
   }else if(markers[offset]){
    markers.fill(0,offset,offset+4);changed=true;
   }
   for(let j=0;j<2;j++){
    const k=(wallCount+i)*2+j,target=owner===j+1?255:0,d=target-a[k];
    if(!d)continue;
    a[k]=!owner||Math.abs(d)<=3?target:a[k]+Math.sign(d)*Math.ceil(transition*Math.abs(d));
    dirty=true;
   }
  }
  if(dirty)table.cells.needsUpdate=true;
  if(changed)table.corner.needsUpdate=true;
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
