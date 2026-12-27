import * as T from '../design/megalodon/vendor/three.module.js';
import {feed} from './reef-feeding.mjs';
const wrap=x=>x-64*Math.floor(.5+x/64),maxGroups=3;
const cap=maxGroups*18;
const kinds=['massive','table','branch'];
function make(count,point){
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(3*count),3),c=new T.BufferAttribute(new Float32Array(3*count),3);
 g.setAttribute('position',p.setUsage(T.DynamicDrawUsage));g.setAttribute('color',c.setUsage(T.DynamicDrawUsage));
 const opt={transparent:true,depthWrite:false,opacity:.78,vertexColors:true,blending:T.AdditiveBlending};
 const plankton=point?new T.ShaderMaterial({
  vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 dye;void main(){
   dye=color;
   vec4 mv=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(11./max(.21,-mv.z),1.6,8.);
  }`,
  fragmentShader:`varying vec3 dye;void main(){
   vec2 q=2.*gl_PointCoord-1.;
   float d=dot(q,q);
   gl_FragColor=vec4(dye,1.-smoothstep(.04,1.,d));
  }`
 }):null;
 const obj=point?new T.Points(g,plankton):new T.LineSegments(g,new T.LineBasicMaterial(opt));
 obj.frustumCulled=false;obj.renderOrder=3;
 let i=0;
 return {obj,start(){i=0},emit(x,y,z,r,g,b){p.setXYZ(i,x,y,z);c.setXYZ(i++,r,g,b)},
  finish(){g.setDrawRange(0,i);obj.visible=i>0;if(!i)return;
   for(const a of [p,c]){a.clearUpdateRanges();a.addUpdateRange(0,3*i);a.needsUpdate=true}
  }}
}
const smooth=(a,b,x)=>{const v=Math.min(1,Math.max(0,(x-a)/(b-a)));return v*v*(3-2*v)};
// One reusable cup and twelve tapered, curved tentacles. Their rings bend
// in the vertex shader, leaving only one small instance record per polyp.
function crown(root){
 const g=new T.InstancedBufferGeometry(),pos=[],parts=[],indices=[];
 function rings(n,m,vertex){
  const start=pos.length/3;
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   vertex(j,i*2*Math.PI/n);
   if(!j)continue;
   const a=start+j*n+i,b=start+j*n+(i+1)%n;
   indices.push(a-n,a,b,b,b-n,a-n)
  }
 }
 const cup=[[.13,-.28],[.235,-.09],[.27,.055],[.22,.112],[.092,.047],[.046,-.011],[0,-.02]];
 rings(24,cup.length,(j,u)=>{
  const [r,h]=cup[j];
  pos.push(r*Math.cos(u),h,r*Math.sin(u));
  parts.push(-1,r,u)
 });
 for(let k=0;k<12;k++){
  const a=k*Math.PI/6;
  rings(5,7,(j,u)=>{
   const r=[.064,.061,.055,.048,.039,.046,.005][j];
   pos.push(r*Math.cos(u),j/6,r*Math.sin(u));
   parts.push(k,Math.cos(a),Math.sin(a))
  })
 }
 const instances=n=>new T.InstancedBufferAttribute(new Float32Array(cap*n),n).setUsage(T.DynamicDrawUsage);
 const site=instances(4),motion=instances(4);
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);
 g.setAttribute('part',new T.Float32BufferAttribute(parts,3));
 g.setAttribute('anchor',site);g.setAttribute('motion',motion);
 const clock={value:0};
 const obj=new T.Mesh(g,new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{clock},
  vertexShader:`
   uniform float clock;
   attribute vec3 part;
   attribute vec4 anchor,motion;
   varying vec3 dye;
   void main(){
    vec3 p=position;
    float open=motion.z;
    vec3 amber=vec3(.96,.47,.212),mint=vec3(.41,.88,.79);
    if(part.x<0.){
     float r=part.y;
     float ridge=.5+.5*cos(12.*part.z);
     dye=mix(vec3(.145,.046,.08),amber,smoothstep(.045,.105,r));
     dye*=.81+.2*ridge+.46*smoothstep(.05,.1,p.y);
     if(r<.15)dye+=motion.w*vec3(.42,.48,.12);
    }else{
     float t=position.y,phase=part.x*2.4+anchor.x*.65;
     vec2 axis=part.yz,side=vec2(-axis.y,axis.x);
     float sway=sin(clock*2.4+phase);
     float reach=.206+t*(.16+1.16*open)-t*t*(.37-.22*open);
     p.xz=axis*(reach+position.x)+side*(position.z+.087*t*t*sway);
     p.xz+=motion.xy*t*t*(.35+open)*1.78;
     p.y=.022+t*(.4+open)*(1.29-.35*t+.13*sin(phase)+.061*sway);
     p.y-=position.x*t*.8;
     dye=mix(amber,mint,smoothstep(.01,.68,t));
     dye=mix(dye,vec3(1.,.92,.65),smoothstep(.77,.94,t));
     dye*=.77+.23*cos(phase)+2.8*position.x+4.5*position.z;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(anchor.xyz+p*anchor.w,1.);
   }`,
  fragmentShader:`
   varying vec3 dye;
   void main(){
    gl_FragColor=vec4(dye,1.);
   }`
 }));
 obj.frustumCulled=false;obj.name='reef-crowns';root.add(obj);
 return {
  start(t){clock.value=t;g.instanceCount=0},
  add(x,y,z,size,vx,vz,bud){
   const i=g.instanceCount++;
   site.setXYZW(i,x,y,z,size);motion.setXYZW(i,vx,vz,bud.opening,bud.capture)
  },
  finish(){obj.visible=g.instanceCount>0;site.needsUpdate=motion.needsUpdate=true}
 }
}
export function polyps(root,groups,tips,rebuild){
 const lines=make(cap*2,false),food=make(cap,true),tufts=crown(root);
 const marker=new T.Mesh(new T.RingGeometry(.119,.128,48),
  new T.MeshBasicMaterial({color:0x87fff4,transparent:true,opacity:.83,side:T.DoubleSide,depthWrite:false}));
 marker.onBeforeRender=(_,__,camera)=>{marker.quaternion.copy(camera.quaternion);marker.updateMatrixWorld()};
 root.add(lines.obj,food.obj,marker);
 let prev=-1,lock=null;
 for(const [index,c] of groups.entries()){
  c.serial=String(index+1).padStart(3,'0');
  const anchors=tips[c.kind],n=[12,15,18][c.kind];
  const samples=Array.from({length:n},(_,i)=>anchors[c.kind===1?i*2:Math.floor((i+.5)/n*anchors.length)]);
  // Keep the existing probe suffixes when resampling the taller scaffold.
  const apex=[11,1,17][c.kind];
  const highest=anchors.reduce((a,b)=>a[1]>b[1]?a:b);
  const duplicate=samples.indexOf(highest);
  if(duplicate>=0)samples[duplicate]=samples[apex];
  samples[apex]=highest;
  c.buds=samples.map((p,i)=>({
    p,phase:(i*.618+c.color)%1,opening:.37,extension:.47,serial:String(i+1).padStart(2,'0')
  }));
  c.apex=c.buds[apex]
 }
 const near=[],eye=new T.Vector3(0,3,9);
 root.onBeforeRender=(_,__,camera)=>eye.copy(camera.position);
 return (s,f,u)=>{
  const time=s.time??0,dt=time-prev;prev=time;
  const flow=!!(s.flowSense||s.flowView||s.reefDetail),{z:sn,w:cs}=u.sector.value,R=u.relief.value;
  near.length=0;lines.start();food.start();marker.visible=false;tufts.start(time);
  for(const g of groups){
   const dx=wrap(g.x-f.east),dy=wrap(g.y-f.north);
   if(dx*dx+dy*dy>26*26)continue;
   const x=sn*dx+cs*dy,z=cs*dx-sn*dy;
   const h=Math.min(-R.y+R.z*(g.height-R.x),-1.6+11*smooth(1.6,6.3,Math.hypot(.68*x,z)));
   const size=Math.min((s.depth-h)*.53,g.s)*smooth(1.1,4.,Math.hypot(.65*x,Math.min(0,h+.84),z))*R.z;
   if(size<.19)continue;
   g.d=Math.hypot(x,h+.72*size,z);g.wx=x;g.wz=z;g.h=h;g.size=size;
   const camera=Math.hypot(x-eye.x,h+.72*size-eye.y,z-eye.z);
   g.rank=Math.min(camera,g.d+1.8)/(.34+size)*(g.close?.88:1);
   near.push(g)
  }
  if(!s.reefDetail||!near.includes(lock)||lock.d>18)lock=null;
  const target=lock||near.reduce((a,b)=>b.d<18&&(!a||b.d<a.d)?b:a,null);
  if(s.reefDetail)lock=target;
  // Give the locked animal priority, then allocate a fixed detail budget
  // by apparent size with a little hysteresis at the boundary.
  if(target)target.rank=-1;
  near.sort((a,b)=>a.rank-b.rank);
  const detail=Math.min(12,near.length);
  for(let i=0;i<detail;i++)near[i].selected=true;
  let dirty=false;
  for(const g of groups){
   if(g.close!==!!g.selected){g.close=!!g.selected;dirty=true}
   g.selected=false
  }
  if(dirty)rebuild();
  if(!target){lines.finish();food.finish();tufts.finish();return}
  for(let i=0;i<Math.min(maxGroups,near.length);i++){
   const q=near[i],status=feed(q,s.oceanState||{},time,s.sun??.9,dt);

   const vx=sn*status.x+cs*status.z,vz=cs*status.x-sn*status.z;
   const c=Math.cos(q.angle),b=Math.sin(q.angle),signal=flow&&i===0;

   for(const bud of q.buds){
    // Same growth axes as the branch mesh, before rotating the colony.
    const [X,Y,Z]=bud.p,rx=X*q.spread,rz=Z/q.spread;
    const dx=(c*rx-b*rz)*q.size,dy=(c*rz+b*rx)*q.size;
    const x=q.wx+sn*dx+cs*dy,z=q.wz+cs*dx-sn*dy,h=q.h+(Y-.13)*q.size-.19;
    const scale=Math.min(1.27,q.size)*(signal&&bud===q.apex?.151:signal?.098:.067);
    tufts.add(x,h,z,scale,vx,vz,bud);
    if(i===0&&bud===q.apex){
     const tile=(Math.floor((f.east-q.x)/64+.5)+64)*128+(Math.floor((f.north-q.y)/64+.5)+64);
     const colony=(f.davies?'DA':'FU')+tile.toString(36).toUpperCase()+'-'+q.serial;
     s.reefProbe={colony,polyp:colony+'-'+bud.serial,distance:Math.hypot(x,h,z),bearing:Math.atan2(z,x),
      point:{x,y:h,z},kind:kinds[q.kind],site:f.davies?'davies':'fuvahmulah',
      speed:bud.speed,polyps:status.polyps,food:status.food,rate:bud.rate,extension:bud.opening};
     marker.visible=signal;marker.position.set(x,h+scale*.5,z);marker.scale.setScalar(Math.max(.65,scale*8.6))
    }
    if(!flow||status.speed<.005)continue;
    // Each particle follows the current all the way to the oral disc.
    const u=1-bud.phase,dist=u*(signal?2.3:1.2)/Math.max(status.speed,.05);
    const px=x-vx*dist,py=h+scale*.11+.32*u+.044*Math.sin(6*u),pz=z-vz*dist;
    food.emit(px,py,pz,.99,.77,.31);
    lines.emit(px,py,pz,.19,.58,.64);lines.emit(px-vx*.87,py+.02,pz-vz*.87,0,0,0)
   }
  }
  tufts.finish();lines.finish();food.finish()
 }
}
