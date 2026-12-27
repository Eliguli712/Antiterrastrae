// Modern reef studies. Location references and the room-scale height field
// are shared with navigation in reef-sites. No network assets are required.
import * as T from '../design/megalodon/vendor/three.module.js';
import {polyps} from './reef-tendrils.mjs';
import {reefFrame,reefPatch} from './reef-sites.mjs';

const tau=Math.PI*2;
function generator(s){return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}
function bake(davies){
 const n=256,bytes=new Uint8Array(4*n*n);
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
  const p=reefPatch(64*i/n,64*j/n,davies);
  bytes[k]=Math.round((p.height+.2)*25.5);bytes[k+1]=255*p.rock;bytes[k+2]=255*p.rubble;
  bytes[k+3]=255
 }
 const tile=new T.DataTexture(bytes,n,n);
 tile.magFilter=tile.minFilter=T.LinearFilter;tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.needsUpdate=true;
 return tile
}

// Both levels use the same seeded scaffold. The close mesh adds a third
// generation of forks, fluted calices, and short radial corallites.
function form(kind,close){
 const tips=[],v=[],f=[],tint=[],rand=generator(212+kind),fine=generator(625+kind);
 const xyz=(r,u,h)=>new T.Vector3(r*Math.cos(u),h,r*Math.sin(u));
 function loop(n,m,point,centre=false){
  const offset=v.length/3;
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const [x,y,z,tip]=point(i*tau/n,j/(m-1),j);
   v.push(x,y,z);tint.push(tip);
   const a=offset+n*j+i,b=offset+n*j+(i+1)%n;
   if(j){
    if(centre&&j===m-1)f.push(a-n,a,b-n);
    else f.push(a-n,a,b,b,b-n,a-n)
   }
  }
 }
 function stem(a,b,r,s,bend,order){
  const d=b.clone().sub(a).normalize(),e=new T.Vector3(d.y,-d.x,0).normalize();
  const g=new T.Vector3().crossVectors(e,d);
  const path=t=>a.clone().lerp(b,t).addScaledVector(bend,4*t*(1-t));
  const n=close?[8,7,5,4][order]:3;
  const rows=close?[[0,.28,.56,.82,1],[0,.32,.62,.83,.94,1,1,1],[0,.48,.82,.95,1],[0,.8,1]][order]:
    order===0?[0,.5,1]:kind===1?[0,1]:[0,.78,1];
  loop(n,rows.length,(u,h,j)=>{
   const t=rows[j],cap=order&&t===1;
   // Roll the lip back toward a shaded, recessed axial cup. The centre
   // of its opening stays at the same anchor as the living polyp.
   const cup=close&&order===1&&cap;
   const w=cup?s*[1.04,.65,0][j-5]*(1+.084*Math.sin(3*u)):
    cap?.001:(r*(1-t)+s*t)*(1+.09*Math.sin(3*u+t*6));
   const p=path(t).addScaledVector(e,w*Math.cos(u)).addScaledVector(g,w*Math.sin(u));
   if(cup){
    p.addScaledVector(d,s*(j===7?-.61:.11*Math.cos(3*u)+.12));
    return [p.x,p.y,p.z,[.96,.62,-.62][j-5]]
   }
   return [p.x,p.y,p.z,order?Math.max(0,(t-.68)*2.98):.04*t]
  },close&&order===1);
  return path
 }
 function fork(p,az,len,r,run,order){
  const tip=p.clone().add(xyz(run,az,len));
  const path=stem(p,tip,r,r*.55,xyz(run*.19,az+.26,-.024),order);
  tips.push(tip.toArray());
  if(!close)return;
  for(let k=0;k<(order===1?3:2);k++){
   const q=path(.24+.25*k),a=az+(k%2?1:-1)*(1.1+fine()*.96);
   const end=q.clone().add(xyz(r*(1.23+fine()*1.24),a,len*(.23+fine()*.3)));
   stem(q,end,r*.51,r*.31,xyz(.011,a,-.009),order+1)
  }
 }
 if(kind===0){
  const lobe=(a,u)=>{
   const b=(u-.2)*1.963,r=(1+.072*Math.sin(6*a+.3)*Math.cos(b*3)+.03*Math.cos(11*a)*Math.cos(b*5));
   return [r*Math.cos(a)*Math.cos(b),.27+1.04*Math.sin(b)*r,.88*r*Math.sin(a)*Math.cos(b),u*.32]
  };
  loop(close?40:16,close?21:10,lobe);
  for(let j=0;j<12;j++)tips.push(lobe(j*2.39996,.54+.038*j).slice(0,3))
 }else if(kind===1){
  stem(xyz(0,0,-.28),xyz(.1,0,.86),.21,.106,xyz(.04,1,0),0);
  for(let j=0;j<3;j++){
   const y=.89-.205*j,r=[1,.72,.55][j],ax=[.1,-.4,.49][j],az=[0,.27,-.22][j];
   const plate=(a,t)=>{
    const s=r*t*(1+.079*Math.sin(5*a+3*j)+.034*Math.sin(9*a));
    return xyz(s,a,s*(.089*Math.sin(2*a)+.061*Math.cos(5*a))+.065*t*t)
     .multiply(new T.Vector3(1,1,.86)).add(new T.Vector3(ax,y,az))
   };
   const rings=close?[.01,.52,.91,1,.98,.81,.47,.01]:[.01,1,.01];
   loop(close?48:18,rings.length,(a,h,i)=>{
    const p=plate(a,rings[i]);
    p.y+=(close?[-.26,-.14,-.062,-.029,.005,.008,.01,0]:[-.26,-.02,0])[i];
    return [p.x,p.y,p.z,Math.max(.06,(rings[i]-.75)*3.1)]
   });
   for(let i=0;i<13;i++){
    const a=i*2.39996,t=.84*Math.sqrt((i+.5)/13),p=plate(a,t);p.y-=.058;
    fork(p,a,.194+.11*rand(),.048,.034+.088*t,1);
    if(close){
     const b=a+.23,q=plate(b,.84);q.y-=.045;
     fork(q,b,.1+.09*fine(),.034,.073,2)
    }
   }
  }
 }else{
  // Spreading lower boughs turn upwards. Stagger the opposing fans to
  // preserve open water between the branches instead of a solid canopy.
  for(let i=0;i<10;i++){
   const a=i*2.39996,r=.19+.72*Math.sqrt((i+.3)/10),h=1.47-.66*r+.24*rand();
   const elbow=xyz(.83*r,a,h*.56);
   const trunk=stem(xyz(.055,a,-.3),elbow,.129,.077,xyz(.094,a-.37,-.062),0);
   const tip=xyz(r,a+.074,h);
   const limb=stem(elbow,tip,.087,.036,xyz(.082,a+.12,-.043),1);
   tips.push(tip.toArray());
   for(let j=0;j<5;j++){
    const p=j===0?trunk(.76):limb(.013+.206*(j-1)),b=a+(j%2?1:-1)*(.7+1.43*rand());
    fork(p,b,.235+.228*rand(),.059-.004*j,.142+.18*rand(),1);
    if(close){
     const q=limb(.13+.18*j);
     fork(q,b+2.4,.085+.113*fine(),.033,.065+.052*fine(),2)
    }
   }
  }
 }
 const g=new T.InstancedBufferGeometry();g.userData.tips=tips;
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(f);
 g.setAttribute('growth',new T.Float32BufferAttribute(tint,1));g.computeVertexNormals();
 return g
}
// Jittered low-discrepancy candidates with a periodic exclusion radius.
// Colonies prefer raised, hard substrate. Sand channels stay visible.
export function colonies(davies){
 const r=generator(davies?0x6234:0x1439),colonies=[];
 for(let i=0;i<1550&&colonies.length<440;i++){
  const x=((i*.754877666+.033*r())%1)*64-32,y=((i*.56984029+.033*r())%1)*64-32;
  const {rock,height}=reefPatch(x,y,davies);
  if(rock<.31||r()>rock*.92)continue;
  const kind=r()<.32?0:r()<(davies?.51:.32)?1:2;
  const s=.34+1.28*r()**1.6;
  if(colonies.some(p=>{
   let dx=Math.abs(x-p.x),dy=Math.abs(y-p.y);
   return Math.min(dx,64-dx)**2+Math.min(dy,64-dy)**2<(.91*(p.s+s))**2
  }))continue;
  colonies.push({x,y,height,s,kind,angle:r()*tau,color:r()})
 }
 return colonies
}
const zone=`
 uniform sampler2D bath;
 // East, north (reduced modulo 64 m), sine, cosine of true heading.
 uniform vec4 sector;
 uniform vec3 relief;
 varying vec3 w;
 varying vec2 xy;
 vec2 ground(vec2 p){return mat2(sector.z,sector.w,sector.w,-sector.z)*p;}
 vec3 mineral(vec2 p){return texture2D(bath,p/64.+.5/256.).rgb;}
 float level(vec3 data,vec2 local){
  float h=-relief.y+relief.z*(data.r*10.-.2-relief.x);
  // At near-bottom trim retain a passage for the flukes and a low camera.
  float hull=smoothstep(1.6,6.3,length(local*vec2(.68,1.)));
  return min(h,-1.6+11.*hull);
 }
`;
const sunlight=`
 vec3 finish(vec3 albedo,vec3 N,float occlusion){
  vec3 ray=w-cameraPosition;
  float d=max(.01,length(ray)),waterDepth=max(0.,depth-w.y);
  vec3 L=normalize(vec3(.46,.72,-.29));
  float lit=.48+.58*max(0.,dot(N,L));
  float weave=caustic(xy*.29+w.y*.07);
  vec3 c=albedo*(vec3(.53,.72,.83)+vec3(.48,.33,.16)*exp(-.073*waterDepth));
  c*=occlusion*(lit+.35*weave)*(.71+.38*sun);
  c+=vec3(.1,.39,.38)*lit*weave*.43;
  c+=vec3(.18,.8,.83)*exp(-abs(length(w)-ping*14.)*.79)*(.25+.64*lit);
  c=mix(c,c.bgr,echo*.34);
  return veil(c,d,ray.y/d);
 }
`;
function build(U,common,davies){
 const u={...U,bath:{value:bake(davies)},sector:{value:new T.Vector4()},relief:{value:new T.Vector3()}};
 const plane=new T.PlaneGeometry(82,82,208,208);plane.rotateX(-Math.PI/2);
 const bed=new T.Mesh(plane,new T.ShaderMaterial({
  uniforms:u,side:T.DoubleSide,vertexShader:common+zone+`
   void main(){
    w=position;
    w.xz*=.62+1.59*pow(abs(w.xz)/41.,vec2(3.));
    xy=ground(w.xz)+sector.xy;
    w.y=level(mineral(xy),w.xz);
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
   }`,
  fragmentShader:common+zone+sunlight+`
   void main(){
    vec3 data=mineral(xy),X=dFdx(w),Y=dFdy(w),N=normalize(cross(X,Y));
    if(N.y<0.)N=-N;
    float grain=noise(xy*33.),slope=1.-N.y;
    float tide=cloud(xy*vec2(2.2,4.1)+w.y*.18);
    float wave=sin(15.4*xy.x+3.1*xy.y+3.92*cloud(xy*.8));
    float rock=smoothstep(.21,.78,data.g+.63*slope+.37*(tide-.45));
    float grit=.004*grain+.027*tide+.021*wave*(1.-rock);
    vec3 A=cross(Y,N),B=cross(N,X);float det=dot(X,A);
    N=normalize(N-(dFdx(grit)*A+dFdy(grit)*B)*sign(det)/max(1e-8,abs(det)));
    vec3 chalk=vec3(.74,.791,.62)*(.78+.3*grain+.15*wave);
    vec3 pink=mix(vec3(.133,.207,.155),vec3(.536,.324,.291),tide);
    vec3 rockColour=pink*(.48+.81*data.b+.38*grain);
    float ledge=abs(fract(1.35*w.y+1.7*tide+.13*grain)-.5);
    rockColour+=vec3(.23,.149,.102)*(1.-smoothstep(.03,.15,ledge))*slope;
    vec3 c=mix(chalk,rockColour,rock);
    gl_FragColor=vec4(finish(c,N,.64+.36*data.b),1.);
   }`
 }));
 bed.frustumCulled=false;
 const groups=colonies(davies),tips=[],layers=[];
 // Retain the same bilinear contact elevation on the CPU as on the GPU.
 const data=u.bath.value.image.data;
 const at=(i,j)=>data[((j&255)*256+(i&255))*4]/25.5-.2;
 for(const g of groups){
  // Slightly elliptical crowns, conserving footprint area in both LODs.
  g.spread=1+(.5-g.color)*(g.kind===2?.27:.14);
  const i=Math.floor(g.x*4),j=Math.floor(g.y*4),x=g.x*4-i,y=g.y*4-j;
  g.height=(at(i,j)*(1-x)+at(i+1,j)*x)*(1-y)+(at(i,j+1)*(1-x)+at(i+1,j+1)*x)*y
 }
 for(let i=0;i<3;i++){
  const vary='varying vec3 detail,axis;varying float edge,toneF;';
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,defines:{FORM:i},
   vertexShader:common+zone+vary+`
    attribute vec4 site;
    attribute vec2 tone;
    attribute float growth;
    void main(){
     vec2 box=mod(site.xy-sector.xy+32.,64.)-32.;
     vec2 base=ground(box);
     float h=level(mineral(site.xy),base);
     float room=smoothstep(1.1,4.,length(vec3(base.x*.65,min(0.,h+.84),base.y)));
     room*=1.-smoothstep(26.,31.,max(abs(box.x),abs(box.y)));
     float size=min((depth-h)*.53,site.z)*room*relief.z;
     mat2 turn=mat2(cos(site.w),sin(site.w),-sin(site.w),cos(site.w));
     vec2 spread=vec2(tone.y,1./tone.y);
     vec2 xz=turn*(position.xz*spread)*size;
     w.xz=base+ground(xz);
     w.y=h+(position.y-.13)*size-.19;
     xy=site.xy+xz;
     detail=position;axis.xz=ground(turn*(normal.xz/spread));axis.y=normal.y;
     edge=growth;toneF=tone.x;
     gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
   fragmentShader:common+zone+sunlight+vary+`
    void main(){
     vec3 N=normalize(axis);
     if(dot(N,cameraPosition-w)<0.)N=-N;
     vec2 uv=(detail.xz+detail.y*vec2(.54,-.8));
     float pores=noise(uv*62.),age=cloud(uv*4.4+toneF);
     // Staggered corallite pits with raised rims, filtered at distance.
     vec2 lattice=uv*26.+vec2(age,noise(uv*4.8))*1.34;
     float fade=1.-smoothstep(.2,.72,length(fwidth(lattice)));
     lattice.x+=.5*mod(floor(lattice.y),2.);
     vec2 cell=fract(lattice)-.5+.22*(vec2(hash(floor(lattice)),hash(floor(lattice)+.31))-.5);
     float pit=length(cell)+.113*(pores-.5);
     float lip=1.-smoothstep(.025,.136,abs(pit-.286));
     float mouth=1.-smoothstep(.09,.24,pit);
     float septa=cos(9.*atan(cell.y,cell.x+.00001));

     vec3 c;
     #if FORM==0
      float groove=abs(sin(12.4*detail.x+18.2*detail.z+16.*detail.y+21.*cloud(uv*2.3)));
      c=mix(vec3(.31,.234,.118),vec3(.88,.64,.263),toneF)*(.54+.53*groove);
      c=mix(c,vec3(.49,.72,.397),.53*age);
     #elif FORM==1
      c=mix(vec3(.52,.173,.176),vec3(1.,.51,.25),toneF);
      c*=.86+.21*sin(53.*length(detail.xz)+5.*age);
     #else
      c=mix(vec3(.32,.214,.607),vec3(.995,.364,.213),toneF);
      c=mix(c,vec3(.82,.672,.94),smoothstep(.56,1.3,detail.y)*.39);
     #endif
     float rim=pow(1.-abs(dot(N,normalize(cameraPosition-w))),3.);
     c=mix(c,vec3(.99,.89,.781),max(0.,edge))*(1.+min(0.,edge))+rim*vec3(.096,.127,.101);
     c*=.79+.36*pores+.32*age+fade*(lip*(.19+.1*septa)-.36*mouth);
     c+=fade*lip*vec3(.061,.04,.024);
     gl_FragColor=vec4(finish(c,N,.61+.49*smoothstep(-.12,.85,detail.y)),1.);
    }`
  });
  const items=groups.filter(p=>p.kind===i);
  for(const close of [false,true]){
   const g=form(i,close);
   if(close)tips.push(g.userData.tips);
   const site=new T.InstancedBufferAttribute(new Float32Array(items.length*4),4);
   const tone=new T.InstancedBufferAttribute(new Float32Array(items.length*2),2);
   g.setAttribute('site',site.setUsage(T.DynamicDrawUsage));
   g.setAttribute('tone',tone.setUsage(T.DynamicDrawUsage));
   const cluster=new T.Mesh(g,mat);cluster.frustumCulled=false;bed.add(cluster);
   cluster.name=(close?'near':'far')+'-'+i;
   layers.push(()=>{
    let count=0;
    for(const p of items)if(p.close===close){
     site.setXYZW(count,p.x,p.y,p.s,p.angle);tone.setXY(count++,p.color,p.spread)
    }
    site.needsUpdate=tone.needsUpdate=true;g.instanceCount=count;cluster.visible=count>0
   })
  }
 }
 bed.userData.feed=polyps(bed,groups,tips,()=>{for(const update of layers)update()});
 bed.material.addEventListener('dispose',()=>u.bath.value.dispose());
 return bed
}
export function coralShelf(U,common){
 const mesh=new T.Group(),local=new Map();
 mesh.visible=false;
 return {mesh,update(s){
  s.reefProbe=null;
  const f=reefFrame(s.lon,s.lat);
  mesh.visible=!!f&&!s.river&&!s.crawling&&!s.encounter&&f.blend>.88&&s.depth<48&&s.bottom-s.depth<39;
  if(!mesh.visible){s.reefDetail=false;return}
  if(!local.has(f.davies)){
   const bed=build(U,common,f.davies);mesh.add(bed);local.set(f.davies,bed)
  }
  for(const [key,obj] of local)obj.visible=key===f.davies;
  const u=local.get(f.davies).material.uniforms;
  u.sector.value.set(f.east%64,f.north%64,Math.sin(s.heading),Math.cos(s.heading));
  const gap=Math.max(1.22,s.bottom-s.depth);
  u.relief.value.set(reefPatch(f.east,f.north,f.davies).height,gap,1-Math.max(0,Math.min(1,(s.bottom-23)/15)));
  local.get(f.davies).userData.feed(s,f,u);
  if(!s.reefProbe)s.reefDetail=false;
  U.floorGap.value=gap
 }}
}
