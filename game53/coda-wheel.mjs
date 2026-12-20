import {calls,bladderReturns,assessReply,beginReply,options} from './pod-learning.mjs';
import {coda,analyse,display,soundCall} from './coda.mjs';
import {waterProfile} from './vent-field.mjs';
const tau=2*Math.PI,angles=[-tau/3,0,tau/3],flavours=['#98dcff','#99ffe0','#ffc288'];
const $=id=>document.getElementById(id),compact=matchMedia('(prefers-reduced-motion: reduce)');
const css=`
#podRing{display:grid;grid-template-columns:160px minmax(0,1fr);gap:16px;align-items:center;margin:16px 0;padding:11px 12px;border-block:1px solid #b2e7ec2c;background:radial-gradient(ellipse 150px 100px at 17% 50%,#08747e32,transparent);color:#c1e8ee}
#podRing canvas{width:100%;height:auto;touch-action:manipulation;cursor:pointer}
#podRing h3{font-size:13px;font-weight:500;letter-spacing:.1em;margin:0 0 7px;color:#c7fff2}
#podRing output{display:block;font:12px/1.65 system-ui;font-variant-numeric:tabular-nums;min-height:2.7em}
#podRing nav{display:flex;gap:4px;flex-wrap:wrap;margin:7px 0}
#podRing button{font:12px system-ui;color:#d7f4f6;border:1px solid #517281;padding:7px 10px;border-radius:20px}
#podRing button[aria-pressed=true]{background:#aff5e2;color:#043032;border-color:#aff5e2}
#podRing small{display:block;color:#92b3bc;font:11px/1.5 system-ui}
#podRing + .members{margin-top:8px}
#replyData{display:block;color:#ffd6a7;font-size:inherit;line-height:1.5}
@media(max-width:540px){#podRing{grid-template-columns:115px minmax(0,1fr);padding:10px 1px;gap:9px}
#podRing h3{letter-spacing:.02em;font-size:12px;margin-bottom:3px}
#podRing output{font-size:11px;line-height:1.55}
#podRing button{font-size:11px;padding:6px 8px}
#podRing small{font-size:10px}}
`;
const echoText=f=>f?'鱼鳔 #'+(f.id+1)+'　'+Math.round(f.bearing)%360+'° · '+f.range.toFixed(1)+' m · '+(1000*f.delay).toFixed(1)+' ms':'当前波束内无鱼鳔回波';
const readout=(m,names)=>names[m.member]+' · '+calls[m.action]+'　'+m.result+'　Q '+m.after.toFixed(2);
function paint(g,r,angle,alpha,t,echoes,showLetters=false){
 g.save();g.globalAlpha=alpha;g.lineWidth=1;
 const bg=g.createRadialGradient(0,0,0,0,0,r);
 bg.addColorStop(0,'#134252cc');bg.addColorStop(.85,'#071d34a8');bg.addColorStop(1,'#0a293955');
 g.beginPath();g.arc(0,0,r,0,tau);g.fillStyle=bg;g.fill();
 for(let i=0;i<3;i++){
  const a=angles[i]-tau/4,selected=i===angle;
  g.beginPath();g.arc(0,0,r*.98,a-1,a+1);g.arc(0,0,r*.41,a+1,a-1,true);g.closePath();
  g.fillStyle=flavours[i]+(selected?'38':'08');g.fill();g.strokeStyle=flavours[i]+(selected?'ed':'5d');g.stroke();
  if(showLetters){
   g.fillStyle=flavours[i];g.font='500 11px system-ui';g.textAlign='center';g.textBaseline='middle';
   g.fillText(calls[i],r*.69*Math.cos(a),r*.69*Math.sin(a));
  }
 }
 for(let i=0;i<90;i++){
  g.save();g.rotate(tau*i/90);g.strokeStyle=i%5?'#80c9d345':'#e5ffff';g.beginPath();g.moveTo(0,-r);g.lineTo(0,-r*(i%5?1.02:1.066));g.stroke();g.restore()
 }
 for(let j=0;j<echoes.length;j++){
  const e=echoes[j],a=e.azimuth,rho=r*(.42+.5*Math.min(1,e.range/20));
  g.fillStyle=j===0?'#fff8cd':'#c2fffc7b';g.beginPath();g.arc(Math.sin(a)*rho,-Math.cos(a)*rho,j===0?2.6:.9,0,tau);g.fill();
 }
 if(angle>=0){
  g.save();g.rotate(angles[angle]);g.strokeStyle=flavours[angle];g.shadowColor=g.strokeStyle;g.shadowBlur=9;
  g.lineWidth=1.2;g.beginPath();g.moveTo(0,-r*.35);g.lineTo(0,-r*(showLetters?.51:.98));g.stroke();g.restore();
 }
 if(!showLetters){
  g.rotate(t);g.strokeStyle='#9fffffc9';g.lineWidth=2;g.beginPath();g.arc(0,0,.94*r,-.28,.55);g.stroke();
  for(let j=1;j<=3;j++){
   const f=compact.matches?.5:(t/tau+j/3)%1;g.globalAlpha=alpha*(1-f);g.strokeStyle='#a1fff7';g.lineWidth=.8;
   g.beginPath();g.arc(0,0,(.25+f*1.1)*r,0,tau);g.stroke()
  }
 }
 g.restore();
}
export function createWheel(s,scene,audio,names){
 const style=document.createElement('style');style.textContent=css;document.head.append(style);
 const root=document.createElement('section');root.id='podRing';
 root.innerHTML='<canvas id="callCompass" width="320" height="320" aria-label="以鲸首为前方的鱼鳔方位图"></canvas><div><h3>应答转盘　/　模拟鱼鳔</h3><output></output><nav aria-label="协作方向"></nav><small></small></div>';
 $('channel').querySelector('.members').before(root);
 const dial=root.querySelector('canvas'),out=root.querySelector('output'),note=root.querySelector('small');
 const status=document.createElement('span');status.id='replyData';status.setAttribute('aria-live','polite');$('callData').after(status);
 let override=-1,reply=null,at=-1000;
 const soundings=ray=>bladderReturns(s,scene?.fish||[],scene?.emitter(),waterProfile(s).speed,ray);
 const buttons=['自选',...calls].map((txt,i)=>{
  const b=document.createElement('button');b.type='button';b.textContent=txt;b.dataset.order=i-1;
  b.onclick=()=>{override=i-1;refresh()};root.querySelector('nav').append(b);return b
 });
 dial.onclick=e=>{
  const a=dial.getBoundingClientRect(),x=e.clientX-a.x-a.width/2,y=e.clientY-a.y-a.height/2;
  const theta=Math.atan2(x,-y);buttons[Math.hypot(x,y)<a.width*.17?0:theta<-tau/6?1:theta>tau/6?3:2].click()
 };
 function refresh(){
  const echo=soundings(),m=s.eco.speech,prev=m?.last,o=options(s,Math.max(0,s.targetMember),echo);
  const action=override<0?o.choice:override;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i-1===override)));
  out.textContent=echoText(echo[0]);root.dataset.rounds=o.rounds;root.dataset.contacts=echo.length;
  note.textContent=(prev?readout(prev,names)+' · '+o.rounds+' 轮。':'点选扇区，再向同伴发声。')+'本局 Q 学习 · 虚构鲸语。';
  const g=dial.getContext('2d');g.setTransform(2,0,0,2,160,160);g.clearRect(-80,-80,160,160);paint(g,73,action,1,0,echo.slice(0,40),true);
  g.fillStyle='#e3fff8';g.textAlign='center';g.textBaseline='middle';g.font='500 12px system-ui';g.fillText(override<0?'自动':calls[action],0,-7);
  g.font='10px monospace';g.fillStyle='#a1c9d3';g.fillText('Q '+o.values[action].toFixed(2),0,9)
 }
 function answer(member){
  const echoes=soundings(),m=s.eco.pod[member],r=Math.hypot(m.x,m.y,m.z);
  const plan=beginReply(s,member,echoes,override);
  const a=coda(plan.action,r),decoded=analyse(a);
  if(!s.silent)soundCall(audio,a,r,m.z/Math.max(.1,r),s.lensField?.shift||0,true);
  const target=echoes.find(e=>e.id===plan.prey);
  reply={member,action:plan.action,echoes:echoes.slice(0,36),starts:decoded.starts};at=s.time;
  status.textContent=names[member]+' 回应 · '+calls[decoded.role]+'　'+(s.collect?'协作采集':echoText(target));
  status.dataset.action=plan.action;status.dataset.reply=decoded.role;status.dataset.pulses=decoded.starts.length;
  display($('bands'),decoded);
  return decoded.starts.length;
 }
 function update(){
  if(s.rewind){reply=null;status.textContent='';return}
  if(!s.eco.order)return;
  const feedback=assessReply(s,soundings());
  if(feedback){status.textContent=readout(feedback,names);status.dataset.rounds=s.eco.speech.rounds}
 }
 function draw(g,w,h){
  if(!reply||s.relicFocus)return;
  const elapsed=s.time-at;if(elapsed<0||elapsed>=2.9)return;
  const r=Math.min(w,h)*.186;
  const phase=compact.matches?0:elapsed*2.6,pulse=reply.starts.reduce((v,d)=>elapsed<d?v:Math.max(v,Math.exp((d-elapsed)*12)),0);
  g.save();g.translate(w*.5,h*.49);
  paint(g,r*(1+(compact.matches?0:.08*pulse)),reply.action,Math.min(1,(2.9-elapsed)*1.35),phase,reply.echoes);g.restore();
 }
 return {refresh,answer,update,draw,active:()=>!!reply&&s.time-at>=0&&s.time-at<2.9,
  directed(ray){const echo=soundings(ray);return echo.length?echoText(echo[0]):''},
  cancel(){reply=null;status.textContent='';delete status.dataset.reply},
  settle(){if(s.eco.order)assessReply(s,soundings(),true)}};
}
