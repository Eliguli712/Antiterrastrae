// A visual, not clinical, scale. All pod members use the same thresholds.
// Train a small state-action table on simulated search / contact / alert cycles.
const Q=new Float32Array(24*3);
let n=881;
const rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
const best=i=>Q[i]>=Q[i+1]&&Q[i]>=Q[i+2]?0:Q[i+1]>=Q[i+2]?1:2;
for(let k=0;k<10000;k++){
 const phase=k%4,deep=(k>>2)&1,prev=k%3,idx=3*(3*(2*phase+deep)+prev);
 const target=phase===3?0:phase===2?2:deep||phase===1?1:0;
 const a=rand()<.2?Math.floor(rand()*3):best(idx);
 const next=3*(3*(2*(rand()<.74?phase:(phase+1)%4)+deep)+a);
 Q[idx+a]+=.085*((a===target?1:0)-.14*(a!==prev)+.69*Q[next+best(next)]-Q[idx+a]);
}
export function eyesAt(s,p,prior,dt,id=0){
 const range=p?Math.hypot(p.x,p.y,p.z):0,arrival=s.sonar-range/14;
 const alert=p?p.oxygen<22||p.flight||p.leap>0||p.prey>=0||p.speed>6||p.energy<22:
  s.dashing||s.airHeight>0||s.hunt||s.oxygen<22;
 const reply=p?p.activity==='应答'||p.alarm>.18||s.sharing&&p.role==='scout':s.sharing||s.encounter?.guard;
 const phase=alert?3:reply?2:arrival>=0&&arrival<1.16+.3*Math.sin(id)?1:0;
 const depth=Math.max(0,s.depth-(p?.y||0));
 const action=best(3*(3*(phase*2+Number(depth>780))+(prior?.action||0)));
 const target=s.emotion==='rose'?0:[0,1,.5][action];
 const z=(prior?.z||0)+(target-(prior?.z||0))*(1-Math.exp(-(2.8+.49*Math.cos(id*3.14))*dt));
 const red=1-z,blue=z,green=.09+.3*z;
 const blink=1-.93*Math.pow(Math.max(0,Math.sin(s.seconds*(.7+.12*Math.cos(id*1.36))+id*2.4)),141);
 const aperture=Math.min(1,.45+.44*(1-Math.exp(-depth/54))+.07*Math.sin(id+s.seconds*1.3)+.09*+!!alert);
 return {z,action,phase,blink,aperture,red:Math.round(red*100),rgb:[red+.16*z,green,.12+.88*blue+.34*Math.sin(z*Math.PI)]}
}
export function grade(s,dt){
 const old=s.readings||[];
 s.readings=[null,...s.eco.pod].map((p,j)=>{
  const id=j===0?(s.controlled??-1)+1:j-1===s.controlled?0:j;
  return {...eyesAt(s,p,old.find(r=>r.id===id),dt,id),id}
 });
}
// Opponent-only comparative construction. Player jaw uses the articulated scan.
import * as T from '../design/megalodon/vendor/three.module.js';
export function jaws(){
 const rig=new T.Group(),lower=new T.Group(),upper=new T.Group();
 rig.add(lower,upper);rig.position.set(1.90,-.093,0);
 const bone=new T.MeshBasicMaterial({color:0xffe2ab,transparent:true,depthWrite:false});
 const enamel=new T.MeshBasicMaterial({color:0xdfffff,transparent:true,depthWrite:false});
 const g=new T.ConeGeometry(.028,.133,9);g.translate(0,.0665,0);
 const rows=[upper,lower];
 for(const [i,row] of rows.entries()){
  const sign=i?-1:1;
  const teeth=new T.InstancedMesh(g,enamel,24);row.add(teeth);teeth.renderOrder=21;
  for(const side of [-1,1]){
   const nodes=[];const path=u=>new T.Vector3(.07+1.28*u,sign*(.11+.055*u*u+.08*Math.exp(-u*8)),side*(.33-.26*u*u));
   for(let k=0;k<=14;k++)nodes.push(path(k/14));
   const strut=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(nodes),32,.048,9,false),bone);
   strut.renderOrder=19;row.add(strut);
   const t=new T.Object3D();
   for(let j=0;j<12;j++){
    t.position.copy(path(.23+.062*(j+.44*i)));t.scale.y=1.22-.014*j;t.rotation.z=(i?0:Math.PI)-sign*.13;
    t.updateMatrix();teeth.setMatrixAt(j+(side===1?12:0),t.matrix);
   }
  }
 }
 return {rig,set(reveal,gape){
  rig.visible=reveal>.02;lower.rotation.z=-gape*.51;enamel.opacity=reveal;bone.opacity=.68*reveal;
 }};
}
