import {installHelm} from './helm.mjs';
let helm,immersion=0;
import {installLoom} from './loom.mjs';
let loom;
import {acousticOutput} from './soundscape.mjs';
import {installArch} from './lineage.mjs';
let arch;
import {fire,flank} from './confrontation.mjs';
let monitorSea;
import {installSchool} from './sea-school.mjs';
let fieldSchool;
import {installHuntCoach} from './hunt-coach.mjs';
let coach;
import {installMusic} from './music.mjs';
import './identity.mjs';
import {installNoetic} from './noetic.mjs';
let drawNoetic;
import {flightHud} from './flight-hud.mjs';
import {setupEvolutionLab} from './evolution-lab.mjs';
import {setupHistology} from './histology.mjs';
import {installMap} from './navigation.mjs';

import {connectPod} from './channel.mjs';
import {perception} from './perception.mjs';
let senses,channel,breach=false,mediumFilter,mediumGain,lastEncounter;
import {seaWindow} from './seawindow.mjs';
import {loadOcean} from './map.mjs';
import {createVoyage} from './voyage.mjs';
const $=id=>document.getElementById(id), show=(k,v)=>{if($(k).textContent!==v)$(k).textContent=v};
let voyage,scene,started=false,grounded=false,lastAction=0,last=0,frame,ctx,bus,muted=false,alertUntil=0;
const keys=new Set(),presses=new Map(),active=()=>{lastAction=performance.now()};
const paused=()=>!!document.querySelector('dialog[open]');
const visual=['weatherMode','waveMode','bioGlow','auroraEnabled','emotion'];
function preferences(){
 if(!voyage)return;
 const s=voyage.s;s.silent=muted;
 for(const id of visual){const field=$(id);s[id]=field.type==='checkbox'?field.checked:field.value}
}
function silence(next){
 muted=next;$('silent').checked=$('silentLaunch').checked=next;
 show('sound','海声 '+(next?'关':'开'));$('sound').setAttribute('aria-pressed',String(!next));
 try{localStorage.setItem('pelagic.quiet',String(next))}catch{}
 preferences();sound()
}
const updateMusic=installMusic();
for(const id of ['silent','silentLaunch'])$(id).onchange=e=>silence(e.target.checked);
try{silence(localStorage.getItem('pelagic.quiet')==='true')}catch{}
function sound(){
 if(!started||muted){
  if(bus){bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setValueAtTime(0,ctx.currentTime)}
  updateMusic(ctx,bus,voyage?.s,false);
  return;
 }
 if(!window.AudioContext)return;
 if(!ctx){
  ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.0;mediumFilter=ctx.createBiquadFilter();mediumFilter.type='lowpass';mediumFilter.frequency.value=18000;
  mediumGain=ctx.createGain();bus.connect(mediumFilter).connect(mediumGain);monitorSea=acousticOutput(ctx,mediumGain,bus);

  for(const hz of [55,82.41,110.18,164.81]){
   const o=ctx.createOscillator(),g=ctx.createGain(),l=ctx.createOscillator(),a=ctx.createGain();
   o.frequency.value=hz;l.frequency.value=.027+hz*.00017;a.gain.value=.025;g.gain.value=.029;l.connect(a).connect(g.gain);o.connect(g).connect(bus);l.start();o.start();
  }
 }
 ctx.resume().catch(()=>{});bus.gain.setTargetAtTime(muted||!started?0:.31,ctx.currentTime,.42);
 updateMusic(ctx,bus,voyage?.s,started&&!muted);
}
function ping(back=false){
 if(!ctx||muted)return;
 for(const [i,f] of [220,329.63,440].entries()){
  const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+(back?2-i:i)*.18;
  o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*(back?.54:1.012),t+1.5);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.084,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+3);
  o.connect(g).connect(bus);o.start(t);o.stop(t+3.1);
 }
}
function notice(t){show('memory',t);alertUntil=performance.now()+2200}
function rewind(){active();if(!channel.ready()){notice('点击联络，等待同伴回应');return}if(voyage.rewind()){channel.begin();ping(true);notice('思 想 回 溯')}else if(!voyage.s.rewind)notice('正在形成记忆')}
const holdThreshold=165;
let spaceDown=-1,breatheOnce=false;
function up(k,cancel=false){
 if(!keys.delete(k)||k!=='Space')return;
 if(!cancel&&spaceDown>=0&&performance.now()-spaceDown<holdThreshold&&!paused())breatheOnce=true;
 spaceDown=-1;
}
let spin=0,arc=null,heldK=0,tilt=0,neutralRoll=null,lastTilt=0;
const seaGesture=$('sea');
function setSpin(dir){
 if(spin&&!dir&&voyage)voyage.s.rollRate=0;
 spin=dir;seaGesture.dataset.roll=String(spin);if(dir)active()
}
// Opt-in roll about the display normal. Keep the neutral pose local to
// this session. If orientation samples stop, relinquish control promptly.
function attitude(e){
 if(!started||paused()||document.hidden||!$('tiltRoll').checked||e.beta==null||e.gamma==null){
  neutralRoll=null;tilt=0;return
 }
 const rad=Math.PI/180,theta=(screen.orientation?.angle??window.orientation??0)*rad;
 const value=Math.cos(theta)*Math.sin(rad*e.gamma)*Math.cos(rad*e.beta)+Math.sin(theta)*Math.sin(rad*e.beta);
 if(neutralRoll==null)neutralRoll=value;
 const diff=value-neutralRoll;
 lastTilt=performance.now();
 tilt=Math.abs(diff)>(tilt?.17:.29)?Math.sign(diff):0;
 if(!heldK&&!arc?.dir&&tilt!==spin)setSpin(tilt)
}
const sensor=window.DeviceOrientationEvent;
$('tiltOption').hidden=!sensor||!navigator.maxTouchPoints;
$('tiltRoll').onchange=async e=>{
 const box=e.target;
 neutralRoll=null;tilt=0;
 window.removeEventListener('deviceorientation',attitude);
 if(!box.checked){if(!heldK&&!arc?.dir)setSpin(0);return}
 try{
  if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')throw Error();
  if(box.checked)window.addEventListener('deviceorientation',attitude)
 }catch{box.checked=false;notice('请在水面画圈横滚')}
};
window.addEventListener('orientationchange',()=>{neutralRoll=null});
seaGesture.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return;
 arc=started&&!paused()&&e.pointerType==='touch'&&!voyage.s.relicFocus?
 {id:e.pointerId,points:[[e.clientX,e.clientY]],orbit:voyage.s.orbit?.slice(),view:voyage.s.view}:null;
},true);
seaGesture.addEventListener('pointermove',e=>{
 if(!arc||arc.id!==e.pointerId||paused())return;
 const a=arc.points,[x,y]=a.at(-1);
 if(arc.dir){e.stopImmediatePropagation();active();return}
 if(Math.hypot(x-e.clientX,y-e.clientY)<3)return;
 a.push([e.clientX,e.clientY]);if(a.length>96)a.shift();
 if(a.length<8)return;
 const X=a.map(p=>p[0]),Y=a.map(p=>p[1]);
 const w=Math.max(...X)-Math.min(...X),h=Math.max(...Y)-Math.min(...Y);
 if(Math.min(w,h)<43||Math.min(w,h)/Math.max(w,h)<.46)return;
 const cx=Math.min(...X)+w/2,cy=Math.min(...Y)+h/2;
 let turn=0,total=0,prev=null;
 for(const [u,v] of a){
  const d=Math.atan2(v-cy,u-cx);
  if(prev!==null){const angle=Math.atan2(Math.sin(d-prev),Math.cos(d-prev));turn+=angle;total+=Math.abs(angle)}
  prev=d;
 }
 if(Math.abs(turn)>4.35&&Math.abs(turn)>.87*total){
  arc.dir=Math.sign(turn);setSpin(arc.dir);
  if(arc.orbit)voyage.s.orbit=arc.orbit;voyage.s.view=arc.view;
  e.stopImmediatePropagation()
 }
},true);
for(const type of ['pointercancel','pointerup','lostpointercapture']){
 seaGesture.addEventListener(type,e=>{
  if(arc?.id!==e.pointerId)return;
  if(arc.dir)setSpin(heldK||tilt);arc=null
 },true)
}
function down(k){
 if(!started||paused())return;
 const t=performance.now();active();
 if(k==='Space'&&!keys.has(k))spaceDown=t;
 if(!keys.has(k)&&k!=='Space'){if(t-(presses.get(k)??-999)<335){if(['KeyW','ArrowUp'].includes(k)&&voyage.s.breachReady)breach=true;else if(voyage.s.breachAge<0&&!voyage.s.entry)rewind();presses.delete(k)}else presses.set(k,t)}
 if(!keys.has(k)){if(k==='KeyV'){channel.menu();return}if(k==='KeyR'){coach?.lift();return}if(k==='KeyF')channel.aim();else senses?.choose(k)}
 keys.add(k);
}
function release(){heldK=tilt=0;neutralRoll=null;arc=null;helm?.stop();setSpin(0);seaGesture.dataset.roll='0';keys.clear();presses.clear();spaceDown=-1;breach=false;breatheOnce=false}
window.onkeydown=e=>{
 if(started&&e.code==='KeyL'&&!e.repeat&&!e.metaKey&&!e.altKey&&!e.ctrlKey){
  if($('loom').open)$('loom').close();else if(!paused())loom.enter();
  return
 }
 if(e.code==='KeyJ'&&started&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if($('seaSchool').open)$('seaSchool').close();else if(!paused())$('trainingOpen').click();return}
 if($('atlas').open&&['KeyM','Escape'].includes(e.code)){e.preventDefault();$('atlas').close();return}
 if(started&&!paused()&&e.code==='KeyM'&&!e.repeat&&!e.metaKey&&!e.ctrlKey){$('mapBtn').click();return}
 if(paused()||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
 if(!started){if(e.code==='Enter'&&!e.repeat&&document.activeElement===document.body)$('dive').click();return}
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(e.code==='KeyK'){
  e.preventDefault();if(!e.repeat)setSpin(heldK=e.shiftKey?-1:1);return
 }
 if(!e.repeat&&e.code==='KeyO'){helm.orbit(e.shiftKey?-1:1);return}
 if(!e.repeat&&e.code==='KeyT'){helm.mode();return}
 if(e.code==='KeyX'&&voyage.s.encounter){if(!e.repeat)$('flank').click();return}
 if(e.code==='KeyZ'&&voyage.s.encounter){if(!e.repeat)$('counter').click();return}
 if(!e.repeat)down(e.code);
};
window.onkeyup=e=>{
 if(e.code==='KeyK'){heldK=0;setSpin(arc?.dir||tilt);return}
 up(e.code)
};window.onblur=()=>{release();spin=0;seaGesture.dataset.roll='0';arc=null};
document.addEventListener('visibilitychange',()=>{release();last=performance.now();if(ctx){if(document.hidden)ctx.suspend();else if(started)ctx.resume()}});
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);down(b.dataset.key)};
 b.onpointerup=()=>up(b.dataset.key);
 b.onlostpointercapture=b.onpointercancel=()=>up(b.dataset.key,true);
}
$('back').onclick=()=>{const t=performance.now();if(t-(presses.get('tap')??-999)<440)rewind();else notice('再点一次回溯');presses.set('tap',t)};
$('sound').onclick=()=>{active();silence(!muted)};
$('chartReturn').onclick=()=>$('atlas').close();
function open(id){release();active();$(id).showModal()}
for(const b of document.querySelectorAll('.x'))b.onclick=()=>b.closest('dialog').close();
for(const d of document.querySelectorAll('dialog'))d.onclose=()=>{active();last=performance.now()};
$('how').onclick=$('help').onclick=()=>open('guide');
function tick(now){
 if(!started)return;
 const dt=Math.min(.15,Math.max(.001,(now-last)/1000));last=now;
 if(!paused()&&!document.hidden){
  if(immersion){
   const left=Math.max(0,(immersion-now)/3000);
   $('immersion').firstElementChild.textContent=String(Math.ceil(3*left));
   $('immersion').style.setProperty('--time',left);
   if(left&&!keys.size&&!spin){
    scene.render(voyage.s,dt,voyage.s.trail);requestAnimationFrame(tick);return
   }
   if(!left||keys.size||spin){immersion=0;$('immersion').hidden=true;$('hud').classList.remove('arriving')}
  }
  if(tilt&&now-lastTilt>480){tilt=0;if(!heldK&&!arc?.dir)setSpin(0)}
  if(keys.size||spin)active();
  const is=(a,b)=>keys.has(a)||keys.has(b),s=voyage.s;
  s.cameraIdle=(now-lastAction)/1000;s.reduceMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const nav=helm.controls(is('KeyA','ArrowLeft')||is('KeyD','ArrowRight'));
  voyage.tick(dt,{...channel.inputs(),...nav,breach,up:is('KeyW','ArrowUp'),down:is('KeyS','ArrowDown'),left:is('KeyA','ArrowLeft'),right:is('KeyD','ArrowRight'),breath:keys.has('KeyH'),breatheOnce,dash:nav.dash||spaceDown>=0&&keys.has('Space')&&now-spaceDown>=holdThreshold,charge:is('ShiftLeft','ShiftRight'),continuous:spin,roll:spin||(Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))),idle:Math.max(0,(now-lastAction)/1000)});
  breach=false;breatheOnce=false;preferences();senses.update();flightHud(s);
  scene.render(s,dt,s.trail);helm.update(now);loom.observe(now);
  if(!muted)monitorSea?.(s);
  loom.update();fieldSchool(now);arch.tick(now);channel.update(now);coach.tick();updateMusic(ctx,bus,s,!muted);drawNoetic?.(now);
  const lens=s.lensField;
  if(ctx&&mediumGain){
   const a=lens?.absorb||0;
   mediumGain.gain.setTargetAtTime(1-a,ctx.currentTime,.084);
   mediumFilter.frequency.setTargetAtTime(18000*Math.exp(-3.35*a),ctx.currentTime,.09);
  }
  if(lens?.active&&lens.absorb>.37&&s.time-s.lastGate>10&&!s.relicFocus&&channel.ready()&&s.shock&&s.time-s.shock.time<2.2&&!s.rewind){
   const id=lens.seed+'/'+lens.episode;
   if(id!==lastEncounter){lastEncounter=id;if(Math.random()<.16+.52*lens.absorb**2)rewind()}
  }
  if(now>alertUntil)show('memory',s.rewind?'思 想 回 溯':s.iceBlockedUntil>s.time?'冰盖封航 · 沿冰缘绕行或等待冰退':s.oxygen<20?'轻按空格　上浮换气':'');
  show('state',s.rewind?'回溯中':s.airHeight>0?'跃出水面':s.crawling?'岸上挪动':s.breathing?'换气中':s.auto?'自动巡游':s.surface?'上浮中':s.dashing?'冲刺中':'自主游动');
  show('age',(s.age-(s.time%100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' 年');show('depth',s.depth.toFixed(1));
  show('head',String(Math.round(s.heading*180/Math.PI)%360).padStart(3,'0')+'°　'+['N','NE','E','SE','S','SW','W','NW'][Math.round(s.heading*4/Math.PI)%8]);
  show('oxygen',String(Math.round(s.oxygen)));show('floor',String(Math.round(s.bottom)));show('press',s.pressure.toFixed(2));show('flow',s.flow.toFixed(2));
  $('arc').style.strokeDashoffset=100-s.oxygen;$('arc').style.stroke=s.oxygen<25?'#ffb498':'#a3f5da';
 }
 requestAnimationFrame(tick);
}
$('home').onclick=()=>{started=false;immersion=0;$('immersion').hidden=true;release();channel.hide();$('senses').hidden=true;$('opening').hidden=false;$('hud').hidden=true;$('opening').classList.remove('leaving');show('enter','继续游动');sound()};
$('dive').onclick=()=>{
 if(!grounded){location.reload();return}
 if(started)return;started=true;arch.enter();$('senses').hidden=false;active();last=lastAction;
 voyage.s.coatStyle=Number($('coats').querySelector('[aria-pressed=true]').dataset.coat);
 immersion=lastAction+3000;$('immersion').hidden=false;$('hud').classList.add('arriving');
 $('dive').blur();$('opening').classList.add('leaving');$('hud').hidden=false;
 setTimeout(()=>{if(started)$('opening').hidden=true},1100);requestAnimationFrame(tick);
 try{sound();ping()}catch{muted=true;show('sound','海声 关')}
};
for(const b of $('coats').querySelectorAll('button')){
 b.onclick=()=>{
  for(const item of $('coats').children)item.setAttribute('aria-pressed',String(item===b));
  try{localStorage.setItem('pelagic.coat',b.dataset.coat)}catch{}
 };
 try{if(localStorage.getItem('pelagic.coat')===b.dataset.coat)b.click()}catch{}
}
async function init(){
 setupEvolutionLab();setupHistology();
 const ocean=loadOcean();
 await ocean;$('loading').value=1;show('ready','已载入 6,485,401 个古地形节点');voyage=createVoyage();fieldSchool=installSchool(voyage,open);arch=installArch(voyage,open);
 $('flank').onclick=()=>{if(started&&!paused()&&flank(voyage.s)){active();senses.pulse()}};

 $('counter').onclick=()=>{
  if(!started||paused())return;
  active();
  const s=voyage.s;
  if(s.encounter?.result){arch.finish();return}
  if(fire(s))senses.pulse()
 };installMap(voyage,open,notice,ping);
 preferences();$('loading').value=2;show('enter','准备下潜');
 const q=new URLSearchParams(location.search);
 if(q.has('lon')&&q.has('lat'))voyage.navigate(+q.get('lon'),+q.get('lat'));
 scene=await seaWindow($('sea'),voyage.s,()=>import('./scene.mjs'),notice);
 senses=perception(voyage,scene,notice,()=>[ctx,muted?null:bus],open,active);
 channel=connectPod(voyage,scene,notice,()=>[ctx,muted?null:bus],open,active,senses,source=>{
  if(!started||paused()||voyage.s.rewind)return;
  active();breatheOnce=true;$('sea').dataset.airTap=source;
  notice(voyage.s.depth>.48?'上浮换气':'换气中')
 });
 helm=installHelm(voyage,scene,senses,active,notice);
 coach=installHuntCoach(voyage.s,channel,active);
 loom=installLoom(voyage.s,open,notice);
 drawNoetic=installNoetic(voyage,open,notice,active,ping);
 $('loading').value=3;grounded=true;$('dive').disabled=false;show('enter','开始下潜');show('ready',$('sea').dataset.renderer==='2d'?'轻量游动视图 · 下潜后可重试 3D':'空格呼吸　·　方向键游动　·　联络后双击回溯');
}
init().catch(err=>{console.error(err);show('ready','未能加载古海地形，请检查网络后重试。');show('enter','重新加载');$('dive').disabled=false});
