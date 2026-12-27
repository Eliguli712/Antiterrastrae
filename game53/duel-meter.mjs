import {fronts} from './confrontation.mjs';

const $=id=>document.getElementById(id);
const lang=()=>({'zh-Hans':0,zh:0,de:2,el:3,'art-x-nomoi':4}[document.documentElement.lang]??1);
const chamber=['共振室','Resonance chamber','Resonanzraum','Θάλαμος συντονισμού','Camera di eco'];
const adapt=['反冲窗口','Counter window','Konterzeit','Αντίδραση','Contra'];
const prompt=['按 Z 或轻点波形，在粉色波峰进入青色区时反击。承受冲击后，本场反击窗口会变宽。',
 'Tap the wave or press Z when the pink crest enters cyan. Surviving a shock widens the counter window for this duel.',
 'Sobald die rosa Spitze im türkisen Feld ist, Welle antippen oder Z drücken. Überstandene Treffer verlängern die Konterzeit im Duell.',
 'Πάτησε το κύμα ή Z όταν η ροζ κορυφή μπει στο κυανό. Κάθε χτύπημα που αντέχεις δίνει περισσότερο χρόνο αντίδρασης.',
 'Z o tangent il unda in il campo cyane. Il impeto ampliet il tempo di contra.'];
const wait=['Z · 等待青色区','Z · Wait for cyan','Z · Auf Türkis warten','Z · Περίμενε','Z · Attendent'];
const now=['Z · 立即反击','Z · Counter now','Z · Jetzt kontern','Z · Αντίδραση','Z · Contra'];
const release=['反冲波发出','Counterwave sent','Gegenwelle','Αντικύμα','Contra'];
const missed=['失配','Miss','Fehlschlag','Αστοχία','Errata'];
const escaped=['闪避','Evaded','Ausgewichen','Αποφυγή','Evita'];
const px=800,py=96,tau=Math.PI*2;
const coral='#ff85ae',ice='#63ffe3';
function render(g,b,f,reduced){
 const inset=12,width=px-2*inset,x=u=>inset+u*width;
 g.clearRect(0,0,px,py);
 const L=x(f.left),R=x(f.right),gain=b.adaptation||0;
 const heat=f.live||b.answer;
 g.fillStyle=heat?'#2edfc442':'#2edfc422';g.fillRect(L,0,R-L,py);
 // A bright extension marks the extra reaction time earned from damage.
 const bonus=(R-L)*gain/(100+gain);
 g.fillStyle='#8effe42a';g.fillRect(R-bonus,0,bonus,py);
 g.fillStyle=heat?'#92fce9':'#63ddcc';
 for(const at of [L,R]){
  g.fillRect(at-1,2,2,py-4);
  const w=at===L?13:-13;
  for(const y of [2,py-5])g.fillRect(at,y,w,3)
 }
 for(let i=0;i<=40;i++){
  const at=x(i/40),size=i%5?4:9;
  g.fillStyle='#a2d2e43e';g.fillRect(at-1,py-size,2,size)
 }
 // These two pulses have opposite polarity. Their centres coincide exactly
 // at the simulation's impact time. The residual wave splits and decays.
 const time=reduced?0:b.time,t=b.time-b.impact;
 const after=b.blocked?ice:coral;
 g.save();g.translate(inset,py*.5);g.lineJoin='round';
 function trace(path,ink,thickness,glow=0){
  g.strokeStyle=g.shadowColor=ink;g.shadowBlur=reduced?0:glow;
  g.lineWidth=thickness;g.stroke(path)
 }
 const base=new Path2D(),shock=new Path2D(),anti=new Path2D(),echo=new Path2D();
 const peak=(d)=>Math.exp(-Math.abs(d)*14)*Math.cos(d*93);
 const drive=f.incoming?(28+11*b.load):0;
 const reply=f.outgoing?(b.answer?34+gain*.18:17*Math.max(0,1-(b.time-b.shot)/.52)):0;
 const travel=Math.min(1.4,t*.8);
 for(let i=0;i<=width;i+=2){
  const u=i/width;
  const vibration=(3+2*b.guard+1.6*Math.sin(19*u+2.1*time))*Math.sin(52*u+4.3*time);
  const d=u-f.shock,a=u-f.reply;
  base.lineTo(i,vibration);
  if(drive&&Math.abs(d)<.29)shock.lineTo(i,vibration-drive*peak(d));
  if(reply&&Math.abs(a)<.29)anti.lineTo(i,vibration+reply*peak(a));
  if(f.impact>.025){
   const d=Math.abs(u-b.impactAt)-travel;
   echo.lineTo(i,vibration+35*f.impact*Math.cos(83*d)*Math.exp(-Math.abs(d)*6))
  }
 }
 trace(base,'#9cc7f37a',2);
 if(drive)trace(shock,coral,4.2,10);
 if(reply)trace(anti,ice,4.5,10);
 if(f.impact>.025)trace(echo,after,3,8);
 g.shadowBlur=0;
 function tip(u,delta,ink){
  const cx=u*width;
  g.fillStyle=ink;g.beginPath();g.moveTo(cx,delta);g.lineTo(cx-8,delta-Math.sign(delta)*9);g.lineTo(cx+8,delta-Math.sign(delta)*9);g.closePath();g.fill();
  g.fillRect(cx-1,-py*.45,2,py*.9)
 }
 if(drive)tip(f.shock,45,coral);
 if(reply)tip(f.reply,-45,ice);
 g.restore();
}
export function duelMeter(){
 const hud=$('versus'),bar=$('pulseBar'),canvas=$('waveBar'),g=canvas.getContext('2d');
 const counter=$('counter'),flank=$('flank'),motion=matchMedia('(prefers-reduced-motion:reduce)');
 bar.onclick=()=>counter.click();
 const set=(id,text)=>{
  const el=$(id);if(el.dataset.label!==text){el.dataset.label=text;el.textContent=text}
 };
 let next=0;
 return (s,clock)=>{
  const b=s.encounter;
  if(hud.hidden===!!b)hud.hidden=!b;
  if(!b)return;
  const f=fronts(b),i=lang();
  flank.disabled=!!(b.order||b.answer||f.q>.69||b.time-b.rally<(b.style===2?4:5.6)||b.result);
  flank.classList.toggle('linked',!!b.order);
  counter.classList.toggle('window',f.live);
  const label=b.result?(b.result==='won'?(b.escaped?'突围成功 · 返回':'已稳定 · 返回'):'氧气耗尽 · 返回'):b.answer?
   b.contact>0?release[i]:'回波相遇':f.live?now[i]:b.last===-1&&b.time-b.shot<.52?missed[i]:
   b.last===2&&b.time-b.impact<.96?escaped[i]:wait[i];
  set('counter',label);
  const instruction=b.result?label:prompt[i];
  if(bar.dataset.instruction!==instruction){
   bar.dataset.instruction=instruction;bar.title=instruction;bar.setAttribute('aria-label',instruction);
  }
  set('chamberName',chamber[i]);set('opponent',b.opponent);
  set('lockCount',b.locks+' / '+b.goal);
  set('antiShock',adapt[i]+' +'+b.adaptation+'%');
  set('balance','◇ '+Math.round(100*b.health)+'%');
  if(g)render(g,b,f,motion.matches);
  if(clock<next)return;
  next=clock+130;
  const range=Math.hypot(b.x-2.6,b.z,b.y);
  set('range007',range.toFixed(1)+' m  '+Math.round(Math.atan2(b.z,b.x-2.6)*57.296)+'°  '+(range*2e3/1500).toFixed(1)+' ms  ×'+b.chain+(b.evaded>.85?' ◇':''));
  set('shiftYears',b.bounds?'↗ '+Math.max(0,b.bounds.along).toFixed(1)+' m':'Δ '+((s.age-b.age)/1e6).toFixed(2)+' Ma');
 }
}
