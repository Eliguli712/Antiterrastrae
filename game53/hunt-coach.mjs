// Optional training on the same school, sonar returns and collision events as free play.
// Only completed lessons persist. A rewind abandons a drill, never repeats its reward.
import {fishPose,fishWater} from './ecology.mjs';
import {fishKind} from './forage.mjs';
import {validScan} from './density.mjs';
const key='pelagic.hunt.v1', $=id=>document.getElementById(id);
const rows={
 title:['围猎练习','Hunt practice','Jagdtraining','Εξάσκηση κυνηγιού','Schola venationis'],
 demo:['围猎演示','Watch the hunt','Jagd vorführen','Επίδειξη κυνηγιού','Venatio · visio'],
 track:['追踪鱼群','Track the shoal','Schwarm orten','Εντοπισμός ψαριών','Pisces · sonus'],
 team:['协同合围','Call the pod','Gemeinsam jagen','Ομαδικό κυνήγι','Venatio communis'],
 lift:['环流托举','Flow lift','Strömungsauftrieb','Άνωση ροής','Fluctus ascensus'],
 intro:['先看一次实战。青点是同伴，金色是领猎者，白点是鱼。两侧合围后，领猎者从空隙切入。','Watch a live hunt. Teal marks the pod, gold the lead and white the fish. Watch the lead slip between the two flanks.','Beobachte die Jagd. Türkis zeigt die Gruppe, Gold die Spitze und Weiß die Fische. Die Spitze stößt zwischen den Flanken vor.','Το κοπάδι φαίνεται σε τιρκουάζ, ο κυνηγός σε χρυσό και τα ψάρια σε λευκό. Δες την επίθεση ανάμεσα στις δύο πτέρυγες.','Orcae · virides. Dux · aureus. Pisces · albi. Latera circumdant.'],
 step1:['点声呐或按 F，再点水域。打开联络，选一种鱼或全部鱼类，点围猎。合围捕获两尾。','Aim with F or Sonar and tap the water. Open Contact, choose a species or all fish, then Hunt. Catch two together.','F oder Sonar wählen und ins Wasser tippen. Unter Kontakt eine Art oder alle Fische wählen. Jagen drücken und zwei fangen.','Πάτησε F ή Σόναρ και άγγιξε το νερό. Άνοιξε την επαφή, διάλεξε ψάρια και πάτησε Κυνήγι. Πιάστε δύο μαζί.','F · aqua. V · omnes pisces aut species. Venatio · II.'],
 step2:['再次探测并开始围猎。打开联络，点一名同伴。等它回应，在 18 秒内合捕三尾。超时可以再次联络。','Scan and start a new hunt. Open Contact and tap a pod member. After the reply, catch three in 18 seconds. Call again to retry.','Erneut orten und jagen. Unter Kontakt ein Tier antippen. Nach der Antwort in 18 Sekunden drei Fische fangen. Bei Bedarf erneut rufen.','Σάρωσε και ξεκίνα κυνήγι. Κάλεσε ένα μέλος. Μετά την απάντηση πιάστε τρία ψάρια σε 18 δευτερόλεπτα. Κάλεσε ξανά για νέα προσπάθεια.','F · aqua. V · venatio. Vox orcae · responsum. III pisces in 18 s.'],
 skill:['按 R 或点环流托举。水下水平直游，松开转向和冲刺 2.4 秒，水流会托起身体最多 6 秒。下潜可中断。','Press R or tap Flow lift. Swim level underwater without turning or dashing for 2.4 s. Ride the updraft for up to 6 s. Dive to cancel.','R oder Strömungsauftrieb wählen. 2,4 s unter Wasser waagerecht und ohne Sprint geradeaus schwimmen. Bis zu 6 s Auftrieb. Abtauchen bricht ab.','Πάτησε R ή Άνωση ροής. Κολύμπησε οριζόντια χωρίς στροφές ή επιτάχυνση για 2,4 s. Η ροή σε σηκώνει για 6 s. Βυθίσου για διακοπή.','R · aqua. Recte 2.4 s. Ascensus 6 s. Descensus · finis.'],
 scan:['点水域探测','Tap the water','Ins Wasser tippen','Άγγιξε το νερό','Aqua · sonus'],
 choose:['选鱼并围猎','Choose fish & hunt','Fische wählen','Διάλεξε ψάρια','Pisces · venatio'],
 reply:['点选同伴','Choose a partner','Partner wählen','Διάλεξε σύντροφο','Vox orcae'],
 wait:['等待回应','Awaiting reply','Auf Antwort warten','Αναμονή απάντησης','Responsum'],
 contain:['侧翼收拢','Flanks close in','Flanken schließen','Κλείσιμο κλοιού','Latera'],
 strike:['切入鱼群','Intercept','Abfangen','Αναχαίτιση','Impetus'],
 retry:['重新练习','Replay','Wiederholen','Επανάληψη','Iterum'],
 done:['捕获成功','Catch secured','Fang gelungen','Επιτυχία','Captura'],
 stop:['结束练习','End drill','Übung beenden','Τέλος άσκησης','Finis'],
 trim:['保持平游','Hold steady','Geradeaus','Σταθερά','Recte'],
 dive:['先潜入水下','Dive first','Erst abtauchen','Βυθίσου πρώτα','Sub aqua'],
 ready:['已解锁','Unlocked','Freigeschaltet','Διαθέσιμο','Apertus'],
};
const css=`
#huntDock{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:6px;max-width:min(260px,55vw);letter-spacing:0}
#huntDock button,#huntLesson button{border:1px solid #ace6dc5e;background:#061d2dd6;color:#c2f9ea;border-radius:18px;font:12px/1.4 system-ui;padding:7px 12px;touch-action:manipulation}
#huntDock button:hover,#huntLesson button:hover,#huntLesson button[aria-current=step]{background:#9ae7d8;color:#072737}
#huntDock button[data-state=won],#huntDock button[data-state=lift]{border-color:#f5d391;color:#ffe5a9;background:#092530e0}
#huntDock #huntStop{padding:4px 8px;font-size:16px}
#huntChart{display:block;height:138px;width:138px;flex-basis:138px;border-radius:50%;background:radial-gradient(circle,#042c37e8,#011b27b3);pointer-events:none}
#huntLesson{padding:12px 0;margin:10px 0;border-block:1px solid #9de2dd4d}
#huntLesson strong{font-size:14px;font-weight:500;color:#b2f4e9}
#huntLesson p{line-height:1.52;margin:8px 0}
#huntLesson nav{display:flex;gap:6px;flex-wrap:wrap}
#huntLesson button:disabled{cursor:default;opacity:.5}
#huntLesson button{padding:6px 10px}
body:has(#acoustics:not([hidden])) #huntChart,.relic-view #huntDock{display:none}
#hud:has(#huntDock[data-demo]) #echo-card{animation:drillFade 2.5s both}
@keyframes drillFade{0%,55%{opacity:1}100%{opacity:0}}
@media(max-height:650px),(max-width:700px){
 #huntDock button{padding:6px 9px;font-size:11px}
 #huntDock{gap:4px;margin-top:4px}
 #huntDock #huntStop{padding:3px 7px}
 #huntChart{width:95px;height:95px;flex-basis:95px}
 #hud:has(#huntDock) #memory{top:26%;width:64%;left:18%;font-size:12px;pointer-events:none}
}
@media(max-height:600px){#huntChart{display:none}#huntDock{max-width:39vw}}
`;
function radar(canvas,s){
 const g=canvas.getContext('2d'),e=s.eco,w=fishWater(s);
 g.setTransform(2,0,0,2,138,138);g.clearRect(-69,-69,138,138);
 g.lineWidth=.75;g.strokeStyle='#80c7d755';
 for(const r of [22,44,65]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()}
 g.beginPath();g.moveTo(0,-65);g.lineTo(0,65);g.moveTo(-65,0);g.lineTo(65,0);g.stroke();
 g.fillStyle='#ffffffb0';
 for(const h of s.fishScan?.hits||[]){
  if(s.preyKind>=0&&fishKind(h.id,s)!==s.preyKind)continue;
  const f=fishPose(e,h.id,w);if(f)g.fillRect(f.z*3.4,-f.x*3.4,1.75,1.75);
 }
 const goal=e.intercept;
 if(goal){
  g.strokeStyle='#ffd284aa';g.setLineDash([3,2]);g.beginPath();g.arc(goal.z*3.4,-goal.x*3.4,14,0,Math.PI*2);g.stroke();g.setLineDash([]);
 }
 for(const [i,p] of e.pod.entries()){
  if(p.leap||Math.hypot(p.x,p.z)>18.7)continue;
  g.save();g.translate(p.z*3.4,-p.x*3.4);g.rotate(Math.atan2(p.vz,p.vx+s.speed));
  g.fillStyle=e.lead===i?'#ffe290':'#6ffbe2';g.beginPath();g.ellipse(0,0,1.8,4.5,0,0,Math.PI*2);g.fill();g.restore();
 }
 g.fillStyle='#d3e7ff';g.beginPath();g.moveTo(0,-6);g.lineTo(3,4);g.lineTo(-3,4);g.fill();
}
export function installHuntCoach(s,channel,active){
 let mastery=0;
 try{mastery=Math.min(3,Math.max(0,Number(localStorage.getItem(key))|0))}catch{}
 let lesson=-1,phase='idle',previous=0,success=-1,count=0,expires=0,updated=-1,prevScan=null,waitUntil=0;
 const style=document.createElement('style');style.textContent=css;document.head.append(style);
 const dock=document.createElement('div');dock.id='huntDock';
 dock.innerHTML='<button id="huntTip" type="button"></button><button id="huntStop" hidden type="button">×</button><canvas id="huntChart" hidden width="276" height="276"></canvas>';
 $('telemetry').append(dock);
 const card=document.createElement('section');card.id='huntLesson';
 card.innerHTML='<strong></strong><p></p><nav></nav>';
 $('linkGuide').after(card);
 const tip=$('huntTip'),stop=$('huntStop'),chart=$('huntChart'),dialog=$('channel'),plan=$('plan');
 const t=k=>rows[k][Math.max(0,$('language').selectedIndex)];
 const label=['demo','track','team','lift'],instructions=['intro','step1','step2','skill'];
 const text=(el,str)=>{if(el.textContent!==str)el.textContent=str};
 function prepare(){
  s.flowAllowed=mastery===3;
  s.huntTier=lesson<0?Math.min(2,mastery):lesson;
 }
 function setPlan(mode){
  plan.value=mode;plan.dispatchEvent(new Event('change'));
 }
 function end(win=false){
  const guided=phase==='closing'||phase==='call'||phase==='wait';
  if(win){
   mastery=Math.max(mastery,lesson+1);success=s.time+3.6;
   try{localStorage.setItem(key,String(mastery))}catch{}
  }
  lesson=-1;phase='idle';s.encircleUntil=0;prepare();
  if(guided&&s.hunt&&!s.rewind)setPlan('cruise');
  paint();
 }
 function engage(){
  if(!s.hunt||!s.fishScan?.hits.length)return;
  previous=s.catches;count=0;phase=lesson===2?'call':'closing';
  s.encircleUntil=lesson===0?s.eco.clock+3.6:0;
  paint();
 }
 function start(i){
  if(i<0||i>mastery||s.rewind)return;
  active();if(dialog.open)dialog.close();
  if(lesson>=0)end();
  success=-1;
  if(i===3){if(!s.liftRest)s.flowArmed=!s.flowArmed;paint();return}
  s.flowArmed=false;
  lesson=i;prepare();setPlan('cruise');phase='scan';prevScan=s.fishScan;
  if(i===0&&s.depth>.7&&!s.crawling&&!s.airHeight){
   channel.probe(innerWidth*.5,innerHeight*.58);
   if(s.fishScan!==prevScan&&s.fishScan?.hits.length){s.preyKind=-1;setPlan('hunt');engage()}
  }
  if(phase==='scan'&&$('sense').getAttribute('aria-pressed')!=='true')channel.aim();
  paint();
 }
 function show(id){
  channel.menu();requestAnimationFrame(()=>$(id).scrollIntoView({block:'center'}));
 }
 tip.onclick=()=>{
  active();
  if(phase==='idle')start(mastery);
  else if(phase==='choose')show('density');
  else if(phase==='call')show('podRing');
  else if(phase==='scan'&&$('sense').getAttribute('aria-pressed')!=='true')channel.aim();
  else if(phase!=='scan')show('huntLesson');
 };
 stop.onclick=()=>{active();if(phase==='scan'&&$('sense').getAttribute('aria-pressed')==='true')channel.aim();end()};
 $('fishHunt').addEventListener('click',()=>{if(phase==='choose')engage()});
 plan.addEventListener('change',()=>{if(plan.value!=='hunt'&&['call','wait','closing'].includes(phase))end()});
 for(const b of dialog.querySelectorAll('[data-whale]'))b.addEventListener('click',()=>{
  if(phase==='call'){phase='wait';waitUntil=s.time+4;paint()}
 });
 window.addEventListener('pod-answer',()=>{
  if(phase!=='wait'&&phase!=='call')return;
  expires=s.time+18;count=0;previous=s.catches;phase='closing';paint();
 });
 function refresh(){
  const current=lesson>=0?lesson:mastery;
  text(card.querySelector('strong'),t('title')+'    '+mastery+' / 3');
  text(card.querySelector('p'),t(instructions[current]));
  const nav=card.querySelector('nav');
  nav.replaceChildren(...label.map((name,i)=>{
   const b=document.createElement('button');b.type='button';b.disabled=i>mastery;
   text(b,(i<mastery?t('retry')+' · ':i<3?i+1+' · ':'R · ')+t(name));
   if(i===current)b.setAttribute('aria-current','step');
   b.onclick=()=>start(i);return b
  }));
 }
 new MutationObserver(()=>{if(dialog.open)refresh()}).observe(dialog,{attributes:true,attributeFilter:['open']});
 for(const id of ['language','guideLanguage'])$(id).addEventListener('change',()=>{refresh();paint()});
 function paint(){
  let msg=mastery<3?(mastery+1)+' / 3 · '+t(label[mastery]):'R · '+t('lift'),state=phase;
  const dry=s.crawling||s.airHeight>0||s.depth<=.7;
  if(phase==='scan')msg=dry?t('dive'):'F · '+t('scan');
  if(phase==='choose')msg='V · '+t('choose');
  if(phase==='call')msg='V · '+t('reply');
  if(phase==='wait')msg=t('wait');
  if(phase==='closing'){
   msg=t((s.eco.helpers||0)>=2&&s.eco.clock>=s.encircleUntil?'strike':'contain')+' · '+count+' / '+(lesson+1);
   if(lesson===2)msg+=' · '+Math.max(0,Math.ceil(expires-s.time))+' s';
  }
  if(phase==='idle'&&mastery===3){
   if(s.liftRest>0)msg=t('lift')+' · '+Math.ceil(s.liftRest)+' s';
   else if(s.liftTime>0){msg=t('lift')+' · '+s.liftTime.toFixed(1)+' s';state='lift'}
   else if(s.flowArmed)msg=t('trim')+' · '+Math.floor(100*s.steadyTime/2.4)+'%';
   else if(dry||s.depth<=1.1)msg=t('dive')+' · R';
  }
  if(success>s.time&&phase==='idle'){msg=t('done')+' · '+(mastery===3?t('lift')+' '+t('ready'):t(label[mastery]));state='won'}
  dock.hidden=s.rewind||s.relicFocus;
  dock.toggleAttribute('data-demo',lesson===0&&phase==='closing');
  if(tip.dataset.state!==state)tip.dataset.state=state;
  text(tip,msg);tip.title=t(instructions[lesson<0?mastery:lesson]);stop.title=t('stop');stop.hidden=lesson<0;
  chart.hidden=phase!=='closing';if(!chart.hidden)radar(chart,s);
 }
 function tick(){
  if(s.encounter||s.rewind){if(lesson>=0)end();success=-1;dock.hidden=true;return}
  prepare();
  if(s.fishScan&&!validScan(s)){
   s.fishScan=null;s.preyKind=-1;
   if(lesson>=0){phase='scan';prevScan=null;setPlan('cruise');paint()}
  }
  if(phase==='scan'&&s.fishScan!==prevScan&&s.fishScan?.hits.length){
   phase='choose';paint();
  }
  if(phase==='wait'&&s.time>waitUntil)phase='call';
  if(phase==='closing'){
   if(!s.hunt){end();return}
   if(lesson===2&&s.time>expires){count=0;phase='call'}
   else if(s.catches>previous){
    const c=s.eco.lastCaught;previous=s.catches;
    if(c&&c.helpers>=2&&(s.preyKind<0||c.kind===s.preyKind)&&++count>=lesson+1){end(true);return}
   }
  }
  if(s.time-updated>=.1||s.time<updated){updated=s.time;paint()}
 }
 prepare();refresh();paint();
 return {tick,lift(){if(mastery===3)start(3)}};
}
