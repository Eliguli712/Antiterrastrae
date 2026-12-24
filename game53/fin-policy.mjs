// A tabular wake policy trained on simulated observation costs, independent
// of the breathing actions. No action is allowed to override the dash gate.
const q=new Float32Array(64*2);
let seed=781,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const state=(z,v,r,prev)=>((z*4+v)*2+r)*2+prev;
for(let e=0;e<18000;e++){
 let z=e%4,v=e>>2&3,r=e>>4&1,prev=e>>5&1;
 for(let n=0;n<6;n++){
  const i=state(z,v,r,prev)*2;
  const a=rand()<.22?+(rand()<.5):+(q[i+1]>q[i]);
  const information=.30*v+.36*r+.07*z;
  const reward=(a?information-.43:0)-.092*Math.abs(a-prev);
  v=Math.min(3,Math.max(0,v+(rand()<.64?1:-1)));r=rand()<.32?1:0;
  const j=2*state(z,v,r,a);
  q[i+a]+=.048*(reward+(n<5?.68*Math.max(q[j],q[j+1]):0)-q[i+a]);prev=a;
 }
}
export function finDecision(s){
 if(s.dorsalTrace===false&&s.pectoralTrace===false||!s.dashing||s.finWake===false||s.airHeight>0||s.crawling||s.flight||s.rewind||s.breathing||s.depth<=.24||s.layer>1||s.species>0)return false;
 const c=s.oceanState||{},v=Math.hypot(s.speed-(c.east||0)*Math.sin(s.heading||0)-(c.north||0)*Math.cos(s.heading||0),c.vertical||0);
 const z=s.depth>780?3:s.depth>120?2:s.depth>2?1:0;
 const i=2*state(z,v>=12?3:v>=6?2:v>=3.5?1:0,+(Math.abs(s.turn||0)>.23||s.shearProxy>.55),+!!s.finActive);
 return !!s.flowView||q[i+1]>q[i];
}
