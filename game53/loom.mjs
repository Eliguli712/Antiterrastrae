import {gestures,waterTone} from './ink-field.mjs';
import {W,createLoom,rings} from './recurrence.mjs';
import {drawGlyph} from './echo-forms.mjs';
const $=id=>document.getElementById(id);
const lines=['第一头鲸沉下去。没有文字，谁会记得回家的水路？','幼鲸接过失声者的歌。文明始于别人也能继承一条生路。','一次躲避只救自己。群体把让另一群沉默的办法传给幼鲸，战争就有了记忆。','同一份记忆能传授归途，也能教会封锁。你不再发声，下一代仍在选择。'];
const guide=['先传唱三次。青色与橙色代表两群鲸。点图调谐，点网格改写细胞。','试着连续截断三次，观察海水失去颜色。','松手后，等待两次混合新生。若一群消失，点格子补入它的颜色。','三段回声已解。继续传唱可以让海水复色。'];
const names=['Ante verba','Politismo','Polemo','Politismo  /  Polemo'];
const questions=['','幼鲸记住了刚才那条水路。','你们排练过的沉默，正沿另一群鲸的归途扩散。','有一段旋律在你闭口以后继续了。'];
const set=(id,value)=>{
 const el=$(id);
 if(el.dataset.last!==String(value)){el.dataset.last=value;el.textContent=value}
};
export function installLoom(s,open,notice){
 const panel=$('loom'),field=$('loomGlyph'),chips=$('loomCells'),scope=$('loomScope');
 const tone=waterTone();
 const m=createLoom(),modes=Array.from($('loomModes').children);
 const actions=['loomCarry','loomCut','loomFree'];
 let running=true,animation,prev=0,last=0,elapsed=0,hits=[],page=0,seen=0,phase=0,drift=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 chips.width=chips.height=W*10;
 function transmit(){
  const active=$('loomWorld').checked;
  s.weave={grid:active?.72+.28*m.signal:0,fall:active?m.fall:0,signal:m.signal,mode:m.mode,
   tone:m.tone,origin:m.origin,radius:m.mode===1?m.radius:11,board:m.board.slice(),generation:m.g,route:m.route,decoded:m.decoded,
   seed:m.seed,corners:m.corners};
 }
 gestures(field,m,show);
 const members=$('primeWhale'),controls=$('primeControls'),corners=$('inkCorners');
 const pauseEdit=fn=>{running=false;elapsed=0;fn();show()};
 const buttons=Array.from({length:6},(_,j)=>{
  const b=document.createElement('button'),angle=-j*Math.PI/3;
  b.type='button';b.style.left=(50+256/6*Math.cos(angle))+'%';
  b.style.top=(50+256/6*Math.sin(angle))+'%';
  b.onclick=()=>pauseEdit(()=>m.toggleCorner(j));
  corners.append(b);return b
 });
 members.onchange=()=>{m.assign(m.chosen,Number(members.value));show()};
 $('primeLife').onclick=()=>pauseEdit(()=>m.toggleCorner(m.chosen));
 $('primeScatter').onclick=()=>pauseEdit(()=>m.scatter());
 function showCorners(c){
  controls.hidden=corners.hidden=m.mode!==1;
  if(controls.hidden)return;
  const active=m.corners[m.chosen];
  members.value=String(active.member);
  set('primeSite',(m.chosen+1)+' · √'+active.n);
  const life=m.board[active.i];
  set('primeLife',life?'● 活':'○ 死');
  $('primeLife').dataset.state=life;
  for(const [j,p] of m.corners.entries()){
   const state=m.board[p.i],b=buttons[j];
   if(b.dataset.member!==p.id||+b.dataset.state!==state){
    b.dataset.state=state;b.dataset.member=p.id;b.title=p.id;
    b.setAttribute('aria-label',(j+1)+' · '+p.id+' · '+(state?'活格':'死格'));
    b.setAttribute('aria-pressed',String(!!state))
   }
   const site=p.a+','+p.b;
   if(b.dataset.site!==site)b.dataset.site=site;
   c.strokeStyle=j===m.chosen?'#fff6ba':state?'#e2ffff':'#83acc1';
   c.lineWidth=j===m.chosen?2:1;
   c.strokeRect((p.i%W)*10+1,(p.i/W|0)*10+1,8,8)
  }
 }
 function show(){
  $('inkPad').hidden=m.mode!==1;
  field.style.touchAction=m.mode===1?'none':'auto';
  panel.dataset.scope=m.coords.join(',')+','+m.radius;
  for(const [k,b] of modes.entries())b.setAttribute('aria-pressed',k===m.mode);
  for(const [k,id] of actions.entries()){
   $(id).disabled=!m.feed;
   $(id).setAttribute('aria-pressed',m.feed&&m.route===[1,-1,0][k])
  }
  set('loomClock','G '+String(m.g).padStart(5,'0')+'   /   '+(running?'RUN':'HOLD'));
  set('ringRead',m.feed?'ω '+String(m.ordinal).padStart(4,'0')+'   ·   √'+rings[m.lane]:'B3 / S23');
  set('loomRule',['r = exp(0.113 θ)','('+m.coords.join(', ')+') · R '+m.radius,'n = 3 … 10'][m.mode]);
  set('loomCue',m.feed?'AR(2)    '+m.signal.toFixed(3)+'   ×   '+m.writes:'LIFE');
  set('loomCount','A '+m.a+'   B '+m.b+'\n+ '+m.births+'   − '+m.deaths);
  set('loomProof','I   '+m.proof[0]+'/3       II   '+m.proof[1]+'/3       III   '+m.proof[2]+'/2');
  set('loomHint',m.feed?guide[m.learned[0]?m.learned[1]?m.learned[2]?3:2:1:0]:'纯康威模式。每格在空白、青色和橙色之间切换。');
  set('loomName',names[page]);set('loomLine',lines[page]);
  set('loomRun',running?'暂停':'继续');
  const c=chips.getContext('2d');c.fillStyle='#001017';c.fillRect(0,0,230,230);
  for(let i=0;i<m.board.length;i++){
   if(!m.active[i])continue;
   const x=i%W*10,y=(i/W|0)*10;
   c.fillStyle=m.board[i]===1?'#78ffe6':m.board[i]===2?'#ff9c73':m.trail[i]>46?'#295463':'#0c2834';
   c.fillRect(x+1,y+1,8,8);
   if(i===m.address){c.strokeStyle='white';c.lineWidth=2;c.strokeRect(x-1,y-1,12,12)}
  }
  showCorners(c);
  const b=scope.getContext('2d');b.clearRect(0,0,260,90);b.beginPath();
  for(let i=0;i<64;i++)b.lineTo(i*4,83-.29*m.history[(m.g+i+1)%64]);
  b.strokeStyle='#86efdf';b.lineWidth=2.8;b.stroke();
  panel.dataset.frame=m.g;panel.dataset.decoded=m.decoded;panel.dataset.fall=m.fall.toFixed(2);
  field.style.filter='grayscale('+m.fall+')';
 }
 function advance(){
  const before=m.learned;m.tick();
  m.learned.forEach((q,i)=>{if(q&&!before[i])page=i+1});
  show()
 }
 function frame(now){
  if(!panel.open)return;
  const dt=Math.min(200,now-prev);prev=now;
  drift+=dt*(running ? .001 : .00042);
  if(running){
   elapsed+=dt;phase+=dt*.001;const every=1000/Number($('loomSpeed').value);
   while(elapsed>=every){advance();elapsed-=every}
  }
  if(now-last>1000/(reduced.matches?12:30)){
   last=now;
   const size=Math.min(1440,Math.round(field.clientWidth*Math.min(2,devicePixelRatio||1)));
   if(size&&size!==field.width)field.width=field.height=size;
   hits=drawGlyph(field,m,reduced.matches?0:m.mode===1?drift:phase)
  }
  animation=requestAnimationFrame(frame)
 }
 function enter(){
  if(panel.open)return;
  m.setRoster(Math.max(6,(s.eco?.pod.length||0)+1),(s.controlled??-1)+1);
  members.replaceChildren(...m.roster.map(w=>new Option(w.id,String(w.member))));
  document.querySelector('dialog[open]')?.close();open('loom');
  prev=performance.now();last=0;show();frame(prev)
 }
 $('echoLabB').onclick=$('echoLabJ').onclick=enter;
 $('loomBack').onclick=()=>panel.close();
 panel.addEventListener('close',()=>{
  cancelAnimationFrame(animation);transmit();seen=s.time;
  if(!s.weave.grid)notice('回声映射已关闭。');
  else if(page)notice(questions[page])
 });
 modes.forEach((b,k)=>b.onclick=()=>{m.shift(0,0,m.radius,k);show()});
 $('loomStep').onclick=()=>{running=false;elapsed=0;advance()};
 $('loomRun').onclick=()=>{running=!running;show()};
 $('loomReset').onclick=()=>{m.reset();page=0;phase=0;elapsed=0;$('loomAR').checked=true;show()};
 $('loomAR').onchange=e=>{m.route=0;m.writes=0;m.feed=e.target.checked;show()};
 actions.forEach((id,i)=>$(id).onclick=()=>{
  m.call([1,-1,0][i]);if(m.learned[i])page=i+1;show()
 });
 chips.onclick=e=>{
  const box=chips.getBoundingClientRect(),i=Math.floor(W*(e.clientX-box.left)/box.width)+W*Math.floor(W*(e.clientY-box.top)/box.height);
  if(i>=0&&i<m.board.length)m.paint(i,(m.board[i]+1)%3);
  show()
 };
 field.onclick=e=>{
  const r=field.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*600-300,y=(e.clientY-r.top)/r.height*600-300;
  if(m.mode===1){
   const u=228.8/m.radius;
   const j=m.corners.findIndex(p=>Math.hypot(p.x*u-x,p.y*u-y)<=Math.min(u*.55,17));
   if(j!==-1){pauseEdit(()=>m.toggleCorner(j));return}
  }
  let best=Infinity,chosen;
  for(const h of hits){const d=(x-h[0])**2+(y-h[1])**2;if(d<best){chosen=h;best=d}}
  if(chosen){m.tune(chosen[2],chosen[3]);if(m.feed&&m.route)m.call(m.route);show()}
 };
 // Revisit a decoded fragment when it actually applies to a later call.
 let previousEvent='',lastSeaTick=-1;
 return {enter,observe(now){
  m.tone=tone($('sea'),now);
  if(s.weave)s.weave.tone=m.tone
 },update(){
  if(!s.weave?.grid)return;
  // Let the same CPU simulation continue under the swimmer. A paused
  // experiment stays frozen. The game world still reacts to turns and sonar.
  if(running&&(s.time-lastSeaTick>.48||lastSeaTick>s.time)){
   lastSeaTick=s.time;
   const before=m.learned;m.tick();transmit();
   m.learned.forEach((q,i)=>{if(q&&!before[i]){page=i+1;notice(questions[page]);seen=s.time}})
  }
  if(s.time-seen<12)return;
  const kind=s.encounter?.blocked?2:s.pod&&s.sonar<.2?1:s.rewind?3:0;
  if(kind&&m.learned[kind-1]&&previousEvent!==kind){
   notice(questions[kind]);previousEvent=kind;seen=s.time
  }
 }}
}
