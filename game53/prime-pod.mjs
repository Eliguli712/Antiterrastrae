// A corner is a control for a cell, never an extra neighbour. The local
// Eisenstein stencil travels with the aperture, just like the call lanes.
import {captain,profiles} from './pod.mjs';
const roster=[captain,...profiles];
const tau=2*Math.PI;
const mix=n=>{
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return (n^(n>>>16))>>>0
};
export function scatterKey(seed,a,b){
 // Match the seafloor's signed, low 20 bits at a viewport seam.
 return mix(seed^Math.imul(a<<12>>12,0x8da6b343)^Math.imul(b<<12>>12,0xd8163841))
}
export function attachCorners(m,sites){
 const layouts=new Map();
 let slots=[0,1,2,3,4,5];
 function layout(){
  if(!layouts.has(m.radius)){
   const primes=sites.filter(q=>q.p&&m.active[q.i]);
   // R=5 and 11 have prime vertices. For a nonprime vertex take the
   // nearest legal point in that sextant. Rotate the same tie-break six
   // times so every corner is equally far from its cell.
   const east=primes.filter(v=>v.x>0&&v.b>=0&&Math.abs(v.y)<=v.x/Math.sqrt(3))
    .sort((u,v)=>(u.n-m.radius*(2*u.a-u.b))-(v.n-m.radius*(2*v.a-v.b))||v.n-u.n)[0];
   let {a,b}=east;
   const anchors=[];
   for(let k=0;k<6;k++){
    anchors.push(primes.find(p=>p.a===a&&p.b===b));
    [a,b]=[a-b,a]
   }
   layouts.set(m.radius,{anchors,primes})
  }
  return layouts.get(m.radius)
 }
 function bind(){
  m.corners=m.mode===1?layout().anchors.map((p,j)=>{
   const index=slots[j],whale=roster[index];
   return {...p,id:whale.name,member:index,voice:1+index%2,length:whale.length,fin:whale.fin}
  }):[];
 }
 m.refreshCorners=bind;
 m.setRoster=(size,pilot=0)=>{
  const order=Array.from({length:size},(_,i)=>i);
  if(pilot<size)order[pilot]=0;
  order[0]=pilot;
  if(!m.roster||m.roster[0].member!==pilot||m.roster.length!==size){
   slots=order.slice(0,6);
   m.roster=order.map(member=>({member,id:roster[member].name}));
   bind()
  }
 };
 // Occupancy belongs to the site, independently of which pod member
 // monitors it. Swapping members must never edit a paused generation.
 m.assign=(j,member)=>{
  if(!m.corners[j]||!m.roster.some(w=>w.member===member))return;
  const from=slots.indexOf(member);
  if(from>=0)slots[from]=slots[j];
  slots[j]=member;bind()
 };
 m.toggleCorner=j=>{
  const p=m.corners[j];if(!p)return;
  m.chosen=j;m.paint(p.i,m.board[p.i]?0:p.voice)
 };
 m.scatter=seed=>{
  if(m.mode!==1)return;
  m.seed=seed===undefined?mix((m.seed+0x9e3779b9)>>>0):seed>>>0;
  // Randomise only prime locations. Balance the rim separately so even
  // the smallest view has both pods and three lit, three silent tips.
  const {primes}=layout();
  const keys=new Map();
  for(const p of primes){
   const h=scatterKey(m.seed,p.a+m.origin[0],p.b+m.origin[1]);
   keys.set(p.i,h);
   m.board[p.i]=h/4294967296<.38?1+(h&1):0;
   m.trail[p.i]=0
  }
  const order=m.corners.slice().sort((p,q)=>keys.get(p.i)-keys.get(q.i));
  order.forEach((p,k)=>m.board[p.i]=k<3?p.voice:0);
  for(const voice of [1,2]){
   const candidate=primes.find(p=>!m.corners.some(q=>q.i===p.i)&&(p.a>0?1:2)===voice);
   if(candidate&&!primes.some(p=>m.board[p.i]===voice))m.board[candidate.i]=voice
  }
  const {i}=m.corners[m.chosen];m.paint(i,m.board[i])
 };
 m.setRoster(roster.length)
}

// Render particles in stable cell-local coordinates. The jittered samples
// stay fixed as the camera pans. A smooth noise field advects them between
// time samples. A moving mote never feeds back into the CPU board.
function smooth(v){return v*v*(3-2*v)}
const unit=n=>n/4294967296;
function flow(h,t){
 const f=Math.floor(t),u=smooth(t-f);
 const a=mix(h+f),b=mix(h+f+1);
 return unit(a+(b-a)*u)-.5
}
const cornerAngle=j=>-j*tau/6;
export function drawDrift(c,m,sites,u,time){
 const t=time*.43;
 c.save();c.globalCompositeOperation='lighter';
 for(const p of sites){
  if(!m.active[p.i])continue;
  const seed=scatterKey(m.seed,m.origin[0]+p.a,m.origin[1]+p.b);
  const v=m.board[p.i],n=(p.p?3:1)+(v?3:0)+(seed&1);
  const a=flow(seed,t),b=flow(seed^0x7347,t*.81);
  const x=p.x*u,y=p.y*u;
  c.fillStyle=v===1?'#66e8ce':v===2?'#ff916a':p.p?'#b6e7ef':'#86b9dc';
  const opacity=(v ? .75 : p.p ? .51 : .34)*(1-.64*(p.n/(m.radius*m.radius))**2);
  for(let k=0;k<n;k++){
   const h=mix(seed+719*k),j=mix(h+1);
   const f=unit(h)*tau+t*((j&1)?.3:-.29);
   const r=.33*Math.sqrt(unit(j));
   const dx=r*Math.cos(f)+a*.24,dy=r*Math.sin(f)+b*.24;
   const px=x+u*dx,py=y+u*dy;
   const glint=.6+.4*Math.sin(f*3+time*1.5);
   const size=(.58+(h&15)/15)*Math.min(1.55,u/20);
   c.globalAlpha=opacity*glint;
   c.fillRect(px,py,size,size);
   if((h&31)===15){
    c.globalAlpha*=.26;
    c.fillRect(px-size,py-size,size*3,size*3)
   }
  }
 }
 c.restore()
}
export function drawMembers(c,m,u){
 c.save();c.lineCap='round';
 for(const [j,p] of m.corners.entries()){
  const t=cornerAngle(j),v=m.board[p.i],tone=['#96b5ca','#7fffe3','#ffab82'][v];
  const x=p.x*u,y=p.y*u,mark=256;
  c.strokeStyle=tone;c.lineWidth=1.25;
  c.beginPath();c.moveTo(mark*Math.cos(t),mark*Math.sin(t));c.lineTo(x,y);c.stroke();
  c.fillStyle='#031a28';c.beginPath();c.arc(x,y,8,0,tau);c.fill();c.stroke();
  if(v){c.fillStyle=tone;c.beginPath();c.arc(x,y,5,0,tau);c.fill()}
  c.save();c.rotate(t);c.translate(mark,0);
  c.beginPath();c.arc(0,0,15.2,0,tau);c.fillStyle='#041a28';c.fill();
  c.strokeStyle=j===m.chosen?'#fff8d9':tone;c.lineWidth=j===m.chosen?2:1;c.stroke();
  // Each profile supplies the relative length and fin proportions.
  c.rotate(Math.PI/2);c.scale(.74+.04*p.length,.76+.16*p.fin);
  c.beginPath();c.moveTo(12,0);c.bezierCurveTo(12,-4,7,-5,4,-4);
  c.quadraticCurveTo(1,-10,-2,-8);c.lineTo(0,-4);
  c.quadraticCurveTo(-5,-3,-8,-1);c.quadraticCurveTo(-9,-4,-12,-5);
  c.lineTo(-11,0);c.lineTo(-12,5);c.quadraticCurveTo(-9,4,-8,1);
  c.quadraticCurveTo(-5,3,0,4);c.lineTo(-2,8);c.quadraticCurveTo(1,10,4,4);
  c.bezierCurveTo(7,5,12,4,12,0);c.closePath();
  c.fillStyle=v?tone:'#153345';c.fill();c.strokeStyle=v?tone:'#b1c8da';c.lineWidth=1;c.stroke();
  c.fillStyle=v?'#102b32':'#d1ebeb';c.fillRect(5,-3,3,1.5);c.fillRect(5,1.5,3,1.5);
  c.restore();
  const lx=282*Math.cos(t),ly=282*Math.sin(t);
  c.fillStyle='#061b27';c.beginPath();c.arc(lx,ly,10,0,tau);c.fill();
  c.fillStyle=j===m.chosen?'#ffefbd':tone;c.font='bold 15px ui-monospace, monospace';
  c.textAlign='center';c.textBaseline='middle';c.fillText(j+1,lx,ly)
 }
 c.restore()
}
