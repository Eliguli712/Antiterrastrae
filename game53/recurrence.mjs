import {createField} from './ink-field.mjs';
import {attachCorners} from './prime-pod.mjs';
// Two-colour Immigration Life. Births take the local majority's colour.
// The acoustic bus is a separate, switchable write AFTER each B3/S23 step.
export const W=23, R=11;
export const cell=(x,y)=>Math.abs(x)>R||Math.abs(y)>R?-1:x+R+W*(y+R);
const N=W*W, neighbors=new Uint16Array(8*N);
for(let i=0,j=0;i<N;i++){
 const x=i%W-R,y=(i/W|0)-R;
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(a||b)neighbors[j++]=cell(x+a,y+b)
}
function prime(n){
 if(n<2)return false;
 for(let k=2;k*k<=n;k++)if(n%k===0)return false;
 return true
}
export function eisenstein(a,b){
 if(!a||!b||a===b){const p=Math.max(Math.abs(a),Math.abs(b));return p%3===2&&prime(p)}
 return prime(a*a-a*b+b*b)
}
export const sites=[],rings=[];
for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){
 if(Math.abs(a-b)>R)continue;
 const n=a*a-a*b+b*b,p=eisenstein(a,b);
 sites.push({a,b,n,x:a-b/2,y:-b*Math.sqrt(.75),i:cell(a,b),p});
 if(p&&!rings.includes(n))rings.push(n)
}
rings.sort((a,b)=>a-b);
const lanes=rings.map(n=>sites.filter(s=>s.p&&s.n===n).sort((u,v)=>Math.atan2(u.y,u.x)-Math.atan2(v.y,v.x)));
export function life(src,dst,mask){
 let births=0,deaths=0,mixed=0;
 for(let i=0,j=0;i<N;i++){
  if(mask&&!mask[i]){dst[i]=src[i];j+=8;continue}
  let a=0,b=0;
  for(let k=0;k<8;k++){const q=neighbors[j++],t=mask&&!mask[q]?0:src[q];a+=+(t===1);b+=+(t===2)}
  const count=a+b,old=src[i];
  dst[i]=old?(count===2||count===3?old:0):(count===3?a>b?1:2:0);
  if(!old&&dst[i]){births++;if(a&&b)mixed++}
  if(old&&!dst[i])deaths++
 }
 return {births,deaths,mixed}
}
// Addresses are ordered by norm and then by phase within a shell. A stroke
// changes the resonant shell and the memory used to select the next one.
export function createLoom(){
 const field=createField(W);
 const m={active:new Uint8Array(N),board:new Uint8Array(N),next:new Uint8Array(N),trail:new Uint8Array(N),history:new Uint8Array(64),mode:0};
 const patch=(x,y,c)=>{for(const [a,b] of [[0,-1],[1,0],[-1,1],[0,1],[1,1]])m.board[cell(x+a,y+b)]=c};
 attachCorners(m,sites);
 m.reset=()=>{
  for(const a of [m.board,m.next,m.trail,m.history])a.fill(0);
  field.reset();m.active.fill(1);
  Object.assign(m,{radius:R,coords:["0","0"],origin:[0,0],g:0,ordinal:0,lane:0,cursor:0,address:cell(0,0),voice:1,feed:true,
   births:0,deaths:0,mixed:0,prev:.25,prev2:.25,signal:0,mode:0,load:0,
   shared:0,muted:0,kept:0,echoes:0,route:0,fall:0,step:0,writes:0,lastWrite:-1,
   learned:[false,false,false],proof:[0,0,0],lastAction:0,decoded:0,recording:null});
  for(const d of [-1,1]){
   patch(5*d,2*d,d===-1?1:2);patch(7*d,-6*d,d===-1?2:1);
   for(let i=0;i<3;i++)m.board[cell(d*(1+i),d)]=d===-1?1:2
  }
  m.chosen=0;m.seed=(Math.random()*4294967296)>>>0;
  m.refreshCorners();count()
 };
 function count(){
  let a=0,b=0;
  for(const c of m.board){a+=+(c===1);b+=+(c===2)}
  m.a=a;m.b=b
 }
 m.shift=(x,y,r=m.radius,mode=m.mode)=>{
  field.move(m,x,y,r,mode);
  if(!m.active[m.address])m.address=cell(0,0);
  m.refreshCorners();selectLane();count()
 };
 function selectLane(){
  for(let k=0;k<rings.length;k++){
   if(lanes[m.lane].some(v=>m.active[v.i]))return;
   m.lane=(m.lane+1)%rings.length
  }
 }
 m.paint=(i,v)=>{if(!m.active[i])return;m.board[i]=v;m.address=i;count()};
 m.tune=(j,phase=0)=>{
  m.lane=(j+rings.length)%rings.length;selectLane();
  const nodes=lanes[m.lane].filter(v=>m.active[v.i]);
  m.cursor=Math.floor(phase*nodes.length);m.address=nodes[m.cursor%nodes.length].i
 };
 // A pod can teach a three-cell call, interrupt it, or withdraw. Marks
 // represent actual cells transmitted or lost. A solitary erasure is not war.
 m.call=route=>{
  if(!m.feed)return;
  // Release the last learned three-note chord in a quiet patch. Its
  // descendants must be born by the unmodified Life rule, not this write.
  if(!route&&m.route&&m.recording&&m.muted){
   const {x,y,voices}=m.recording;
   let best=Infinity,start=0;
   for(let k=0;k<N;k++){
    const i=(k+m.address)%N,a=i%W-R,b=(i/W|0)-R;
    if(!m.active[i]||!m.active[cell(a+x,b+(x?0:y))]||!m.active[cell(a-x,b-(x?0:y))])continue;
    let cost=0;
    for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)cost+=+(m.board[cell(a+u,b+v)]!==0);
    if(cost<best){best=cost;start=i}
    if(!cost)break
   }
   const a=start%W-R,b=(start/W|0)-R;
   // The Clifford trace arrives on a diagonal and is turned a quarter
   // step to line up with a Moore axis at the receiving pod.
   for(let j=-1;j<=1;j++)m.board[cell(a+j*x,b+(x?0:j*y))]=voices[j+1];
   count()
  }
  m.route=route;m.writes=route?4:0;m.lastAction=m.g
 };
 m.tick=()=>{
  const stats=life(m.board,m.next,m.active);
  Object.assign(m,stats);
  for(let i=0;i<N;i++)m.trail[i]=m.board[i]?255:(m.trail[i]*.78)|0;
  const old=m.board;m.board=m.next;m.next=old;m.g++;
  const stimulus=Math.min(1,(stats.births+stats.mixed*2)/42);
  const y=Math.max(0,Math.min(1,1.18*m.prev-.48*m.prev2+.3*stimulus));
  m.prev2=m.prev;m.prev=y;m.signal=y;
  m.history[m.g%64]=Math.round(255*y);
  if(m.feed&&m.g%3===0){
   selectLane();const list=lanes[m.lane].filter(v=>m.active[v.i]),node=list[m.cursor%list.length];
   m.address=node.i;m.ordinal++;m.lastWrite=m.g;
   const side=m.voice,other=3-side;
   const dx=m.mode===1?0:1,dy=m.mode===0?0:m.mode===1?1:(m.ordinal%2?1:-1);
   const trace=[-1,0,1].map(d=>cell(node.a+d*dx,node.b+d*dy)).filter(i=>m.active[i]);
   if(m.writes){
    // One incoming voice per bus cycle. Either relay as an alternating
    // duet, or cancel the incoming voice and the cells along its route.
    m.board[node.i]=other;
    if(m.route>0){
     trace.forEach((i,k)=>m.board[i]=i===node.i?other:side);
     m.recording={x:dx,y:dy,voices:[side,other,side]};
     m.shared++;m.proof[0]=Math.min(3,m.proof[0]+1);
     m.fall=Math.max(0,m.fall-.17)
    }else{
     for(const i of trace){m.muted+=+(m.board[i]!==0);m.board[i]=0}
     m.proof[1]=Math.min(3,m.proof[1]+1);m.fall=Math.min(1,m.fall+.28)
    }
    m.writes--;m.voice=other;m.echoes++;
   }else if(!m.route){
    // Only a tone remembered by both sides can propagate without a sender.
    if(m.a&&m.b&&m.shared&&m.muted&&stats.mixed){m.kept+=stats.mixed;m.proof[2]=Math.min(2,m.kept)}
    if(!m.recording&&m.a&&m.b&&y>.028)m.board[node.i]=side;
   }
   m.cursor+=1+Math.floor(y*5)+(m.mode===2?m.ordinal%8:0);
   m.lane=(m.lane+1+Math.floor(4*y)+m.mode)%rings.length;selectLane();
  }
  if(m.feed&&!m.route&&m.shared&&m.muted&&m.a&&m.b&&stats.mixed&&m.g%3){
   m.kept+=stats.mixed;m.proof[2]=Math.min(2,m.kept)
  }
  m.learned=m.proof.map((n,j)=>n>=(j===2?2:3));
  m.decoded=m.learned.filter(Boolean).length;
  count()
 };
 m.reset();return m
}
