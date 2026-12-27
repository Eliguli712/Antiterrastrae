import {Vector3} from '../design/megalodon/vendor/three.module.js';
// Camera space only. View selection never changes physics or the pilot heading.
const v=()=>new Vector3(),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const candidates=[[0,0],[.27,.18],[-.27,.18],[.5,.04],[-.5,.04],[.07,.42],[-.1,-.22]];
function sight(eye,focus,point,radius){
 const x=eye.x-focus.x,y=eye.y-focus.y,z=eye.z-focus.z;
 const a=point.x-focus.x,b=point.y-focus.y,c=point.z-focus.z;
 const u=(a*x+b*y+c*z)/(x*x+y*y+z*z);
 if(u<.055||u>1.15)return 0;
 const d=Math.hypot(a-u*x,b-u*y,c-u*z);
 return Math.max(0,1-d/(radius+.46*(1-u)))**2;
}
export function director(){
 const last=v(),aim=v(),test=v(),best=v(),body=v(),tip=v();
 const lastPolyp=v();
 let prev='',slot=0,anchor=0,clock=-1;
 return (s,dt,camera,eye,focus,animal,school,guests,biome,gap,duel,scripted)=>{
  const view=s.view||0,mode=s.cameraMode||'auto',age=s.time-(s.xrayAt??-100);
  const scan=age>=0&&age<1.65&&!duel&&view!==2,close=scan||s.layer>1;
  const auto=mode!=='classic',t=s.time;
  const examine=auto&&close&&!duel&&!s.relicFocus&&!s.airHeight&&view===0;
  const composed=scripted||s.cameraFrame||s.filmtime!=null;
  const inspectReef=!!(s.reefDetail&&s.flowSense&&s.reefProbe?.point&&!duel&&!composed);
  const linger=(s.cameraIdle??s.idle??0)-22;
  const cruise=auto&&!composed&&!s.relicFocus&&!duel&&view===0&&mode==='auto'&&!s.airHeight&&!s.beachRun&&!close&&!s.encounter;
  const take=cruise&&linger>=0&&!s.reduceMotion?Math.floor(linger/8)%5:-1;
  const manual=!inspectReef&&(!auto||composed||s.relicFocus||view===2||view===1||view===3&&!duel||s.crawling);
  const ratio=camera.aspect,scale=Math.max(1,1.46/ratio);
  const key=inspectReef?'polyp':take>=0?'cinema'+take:s.circuit?'ring':duel?'chamber':examine?scan?'jaw':'organs':s.river?'channel':s.airHeight>.1?'breach':mode;
  if(!manual){
   if(inspectReef){
    const p=s.reefProbe.point;
    focus.set(p.x,p.y,p.z);
    // A stationary colony moves in the swimmer's frame. Carry both ends
    // of the camera rig with it and ease only the framing offset.
    if(prev==='polyp'){
     test.subVectors(focus,lastPolyp);last.add(test);aim.add(test)
    }
    lastPolyp.copy(focus);
    eye.copy(focus).addScaledVector(test.set(.44,.77,1.04),Math.max(.78,.73/ratio));
   }else if(examine){
    focus.set(scan?1.92:.15,scan?-.025:-.08,0).applyMatrix4(animal.matrix);
    const distance=scan?Math.max(3.65,4.75/ratio):Math.max(5.9,10.3/ratio);
    eye.set(.04*distance,.045*distance,distance).add(focus);
   }else if(!duel&&!s.airHeight&&!s.follow){
    if(mode==='bed'||(mode==='auto'&&s.river&&gap<8&&s.depth>3)){
     focus.set(.26,-.56,0);eye.set(-3.72,2.91,9.1).multiplyScalar(scale);
    }else if(mode==='flank'){
     focus.set(-.38,.12,0);eye.set(.18,.45,9.26).multiplyScalar(scale);
    }else if(mode==='wide'){
     focus.set(0,.34,-3.1);eye.set(-3.8,3.2,14.7).multiplyScalar(scale);
    }
   }
   // Film cuts use the same sightline and near-bed scoring as the pilot camera.
   if(cruise&&!inspectReef&&(s.circuit||take>=0)){
    const u=linger*.27,drift=Math.sin(u),shoal=s.depth<1.7||s.crawling;
    if(s.circuit&&(s.circuit.distance<32)){
     const a=s.circuit,alt=take===2?1:0;
     focus.set(a.x*.59,-.42,a.z*.59);
     eye.set(-6.+alt*10.,(alt?7.8:15.)+2*drift,Math.sign(-a.z||1)*17.).multiplyScalar(scale);
    }else if(take===0||take===3){
     focus.set(.27,.12,-1.28);
     eye.set(take===0?-6.3:5.35,shoal?2.8:Math.min(4.5,.74*s.depth),8.2+1.1*drift).multiplyScalar(scale);
    }else if(take===1){
     focus.set(0,-.16,0);eye.set(-1+1.5*drift,shoal?1.15:Math.max(1.2-gap,-1.6),8.54).multiplyScalar(scale);
    }else if(take===2){
     focus.set(-.75,0,-2.15);eye.set(-3,shoal?7.6:6.6,13.7).multiplyScalar(scale);
    }else if(take===4){
     focus.set(.85,.12,0);eye.set(5.53,1.06+.47*drift,6.45).multiplyScalar(scale);
    }
   }
   const dx=eye.x-focus.x,dz=eye.z-focus.z,r=Math.hypot(dx,dz),az=Math.atan2(dx,dz);
   const bank=s.river?Math.max(3.8,(s.channelHalf||22)-1.52):Infinity;
   const deck=-gap+(inspectReef?.29:s.river?.66:1.55);
   const limit=s.depth>1.75&&!s.airHeight&&!s.circuit?s.depth-.49:Infinity;
   const bankZ=s.river?-(s.riverOffset||0)-1.9*Math.sin((s.riverTravel||0)*.092):0;
   body.copy(animal.position);tip.set(2.48,.04,0).applyMatrix4(animal.matrix);
   const blockers=[];
   for(const group of [school,guests])for(const m of group)if(m.obj.visible){
    const o=m.obj,p=o.position;
    if(p.distanceToSquared(focus)>(r+6)**2)continue;
    for(const u of [-2.48,0,2.17]){
     const point=v().set(u*o.scale.x,0,0).applyQuaternion(o.quaternion).add(p);
     blockers.push([point,o.scale.y*(u===0?1.1:.84)])
    }
   }
   if(biome.drifters.visible)for(const j of biome.drifters.children)if(j.visible)blockers.push([j.position,j.scale.x*1.4]);
   if(s.kelp>.4&&s.depth>4&&s.depth<72&&!s.river){
    for(let i=-2;i<=2;i++)for(const f of [-1,1])
     for(const y of [2,5,8])blockers.push([v().set(7*i+2.81*f-anchor,y-gap,-8+2*Math.sin(2.1*i)),1.6])
   }
   let score=Infinity,winner=0;
   const userOrbit=duel&&Math.abs(s.orbit?.[0]||0)>.03;
   for(let k=0;k<(userOrbit?1:candidates.length);k++){
    const [angle,lift]=candidates[k],a=az+angle*(close?.6:1);
    test.set(focus.x+Math.sin(a)*r,clamp(eye.y+lift*r,deck,limit),focus.z+Math.cos(a)*r);
    if(Math.abs(test.z-bankZ)>bank){
     const lean=Math.sqrt(Math.max(0,r*r-bank*bank));
     test.z=bankZ+bank*Math.sign(test.z-bankZ);test.x=focus.x+Math.sign(test.x||-1)*lean;
    }
    let cost=.56*Math.abs(angle)+.38*Math.abs(lift)+(k===slot?0:.098);
    for(const [p,rad] of blockers){
     cost+=4*sight(test,body,p,rad)+5*sight(test,tip,p,rad)+1.5*sight(test,focus,p,rad);
     if(duel)cost+=4*sight(test,s.encounter,p,rad);
    }
    if(cost<score){score=cost;winner=k;best.copy(test)}
   }
   const snap=!prev||t<clock||t-clock>.46||key==='chamber'&&prev!==key||s.river&&key==='channel'&&prev!=='channel';
   slot=winner;
   if(snap){last.copy(best);aim.copy(focus)}
   else{
    const f=-Math.expm1(-(scan?13:duel?7:inspectReef?7:take>=0?1.28:5.6)*Math.min(.1,dt));
    last.lerp(best,f);aim.lerp(focus,f);
   }
   last.y=clamp(last.y,deck,limit);last.z=clamp(last.z,bankZ-bank,bankZ+bank);
   eye.copy(last);focus.copy(aim);prev=key;
  }else{
   last.copy(eye);aim.copy(focus);prev='';slot=0
  }
  clock=t;anchor=Math.sin((s.distance||0)/Math.max(1,s.travelScale)*.05)*4;
  // A whale passing between camera and subject can cross even during a
  // camera transition. Fade that foreground individual only.
  for(const group of [school,guests])for(const m of group){
   if(!m.obj.visible)continue;
   let coverage=0;
   if(auto&&!composed&&view!==2){
    for(const u of [-2.36,0,2.09]){
     const p=test.set(u*m.obj.scale.x,0,0).applyQuaternion(m.obj.quaternion).add(m.obj.position);
     coverage=Math.max(coverage,sight(eye,focus,p,1.28*m.obj.scale.y));
    }
   }
   const target=clamp(coverage*3.4,0,.98);
   m.local.clearView.value+=(target-m.local.clearView.value)*(-Math.expm1(-dt*15));
   if(m.inner&&target>.45)m.inner.visible=false;
  }
  return composed?'film':manual?'manual':key+'-'+slot;
 }
}
