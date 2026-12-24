import {installDensity} from './density.mjs';
import {transferFlight} from './flight.mjs';
import {profiles,roster,describe} from './pod.mjs';
import {createWheel} from './coda-wheel.mjs';
import {sampleEcho,echoCard} from './directed-echo.mjs';
import {remember,overTrench} from './ossuary.mjs';
import {waterProfile} from './vent-field.mjs';
import {coda,analyse,display,soundCall} from './coda.mjs';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const roles=['前探','侧翼','合围'],code=['scout','flank','herd'],names=profiles.map(p=>p.name);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const timeLeft=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0');
export function connectPod(voyage,scene,notice,audio,open,active,senses,requestAir){
 const s=voyage.s,sea=$('sea'),panel=$('acoustics'),canvas=$('pathLight'),g=canvas.getContext('2d');
 let waiting=false,answered=false,due=0,zoom=1,aimed=false,drag=null,wasDeep=false,wasBack=false,branchTime=-10,flashStart=-10;
 let unlocked=false,lastStatus=0,takeover=-1,ack=-1,decode=null,autoLayer=true;
 const members=$('channel').querySelector('.members');
 for(let j=members.children.length;j<profiles.length;j++){
  const b=document.createElement('button');b.dataset.whale=j;members.append(b)
 }
 const card=echoCard(),wheel=createWheel(s,scene,audio,names);
 function arm(value){
  aimed=value;sea.style.cursor=value?'crosshair':'';
  $('sense').setAttribute('aria-pressed',String(value));
 }
 arm(false);
 const readShoal=installDensity(s,active);
 function probe(x,y){
  if(s.rewind||s.relicFocus||!scene)return;
  const echo=sampleEcho(s,scene,x,y);
  if(!echo){
   notice(s.crawling||s.airHeight>.1?'请先回到水下':'请选择水中的位置');return;
  }
  // A sounding is not a social call. Do not cancel a pending answer, take
  // control of a pod member or overwrite its spectrogram with a mock coda.
  if(!waiting&&!(s.pod&&s.targetMember>=0)){
   s.signalAt=s.time;s.signalPoint=echo.p;
  }
  s.directedEcho=echo;
  try{senses.pulse()}finally{delete s.directedEcho}
  arm(false);active();card.show(echo,x,y);readShoal(scene.emitter(),echo);
  const contact=wheel.directed(echo);if(contact)$('echo-card').dataset.contact=contact;else delete $('echo-card').dataset.contact;
  notice(contact);
 }
 const range=m=>Math.hypot(m.x,m.y,m.z);
 const language=()=>$('nomoi').checked;
 function chooseZoom(v){zoom=clamp(v,.72,2.8);scene?.setZoom(zoom);$('magnify').value=zoom;active()}
 function evolved(){
  unlocked=unlocked||s.breaths>0||s.crystalCount>0;
  $('breathLen').disabled=!unlocked||!$('lockO2').checked;
  $('minutes').textContent=(!$('lockO2').checked?4:unlocked?$('breathLen').value:19)+' 分钟';
  $('evoNote').textContent=unlocked?'已获得呼吸分支 · 开启锁存后可调至 2–30 分钟。':'完成换气或收集一枚晶体后可自调锁存时长。';
 }
 const toggles=()=>{
  $('plan').value=s.collect?'collect':s.hunt?'hunt':'cruise';$('bond').value=takeover>=0?'lead':s.follow?'follow':'observe';
  $('layer').selectedIndex=s.layer||0;$('species').selectedIndex=s.species||0;$('upside').checked=!!s.inverted;
 };
 function menu(){
  arm(false);card.clear();s.pod=true;active();toggles();evolved();roster(s);
  for(const b of document.querySelectorAll('[data-whale]')){
   const i=+b.dataset.whale,m=s.eco.pod[i];
   b.hidden=!m;if(!m)continue;
   b.textContent=describe(s,i).name+'　'+roles[code.indexOf(m.role)]+'\n'+range(m).toFixed(1)+' m　↗';
   b.setAttribute('aria-pressed',String(i===s.targetMember))
  }
  $('signalTitle').textContent=language()?'Arcaniaei Aaineae':'群体联络';
  $('linkGuide').textContent=language()?'Anemo. Cuius huius multiversi ea multias antiquatias suspensias.':'点选日常游动中的同伴，向它发送脉冲。应答后双击同一按键，可回到十秒内的先前位置。';
  wheel.refresh();open('channel');
 }
 function signal(index,point=null){
  if(s.rewind)return;
  wheel.settle();wheel.cancel();
  const m=s.eco.pod[index],origin=scene?.emitter()||{x:0,y:0,z:0};
  const dest=m||point,r=Math.hypot(dest.x-origin.x,dest.y-origin.y,dest.z-origin.z);
  const role=m?code.indexOf(m.role):0;
  const sample=coda(role,r),a=analyse(sample);
  s.signalAt=s.time;s.signalPoint=point;s.targetMember=index;
  if(m){
   card.clear();s.pod=true;answered=false;waiting=true;ack=index;decode=a;due=s.time+1.9+2*r/waterProfile(s).speed;
   s.follow=$('bond').value==='follow';takeover=$('bond').value==='lead'?index:-1;
   notice(names[index]+'　·　等待回应')
  }else{waiting=false;takeover=-1;s.follow=false;notice('定向探测　'+r.toFixed(1)+' m')}
  senses.pulse();if(!s.silent)soundCall(audio,sample,r,((m||point).z-origin.z)/Math.max(.1,r),s.lensField?.shift||0);
  const c=waterProfile(s).speed;
  $('beamName').textContent=(m?names[index]+' / '+roles[role]:'额隆 / 目标')+'　'+r.toFixed(1)+' m　'+(2*r/c*1000).toFixed(1)+' ms';
  $('callData').textContent=$('callData').dataset.source=(s.deep?'15':'50')+' kHz 模拟载频　·　'+Math.round(c)+' m/s　·　合成声谱 '+a.starts.length+' 脉冲';
  display($('bands'),a);panel.hidden=!$('readCoda').checked&&s.depth<780;
  if(m)arm(false);active();
 }
 for(const b of document.querySelectorAll('[data-whale]'))b.onclick=()=>{$('channel').close();signal(+b.dataset.whale)};
 $('linkPod').onclick=menu;$('fold').onclick=()=>panel.hidden=true;
 $('species').onchange=e=>{s.species=e.target.selectedIndex};
 $('layer').onchange=e=>{s.layer=e.target.selectedIndex;autoLayer=false};
 $('upside').onchange=e=>s.inverted=e.target.checked;
 $('lockO2').onchange=()=>{$('breathLen').value=19;evolved()};
 $('breathLen').oninput=evolved;
 $('nomoi').onchange=e=>{$('aa').checked=e.target.checked;$('aa').dispatchEvent(new Event('change'));$('signalTitle').textContent=language()?'Arcaniaei Aaineae':'群体联络';$('linkGuide').textContent=language()?'Anemo. Cuius huius multiversi ea multias antiquatias suspensias.':'点选一名同伴发出联络。'};
 $('aa').addEventListener('change',e=>$('nomoi').checked=e.target.checked);
 $('readCoda').onchange=e=>{if(!e.target.checked)panel.hidden=true};
 $('magnify').oninput=e=>chooseZoom(+e.target.value);
 $('plan').onchange=e=>{s.hunt=e.target.value==='hunt';s.collect=e.target.value==='collect';s.pod=true;wheel.refresh()};
 $('bond').onchange=e=>{s.follow=e.target.value==='follow'&&s.targetMember>=0;takeover=e.target.value==='lead'?s.targetMember:-1};
 function aim(){if(s.rewind||s.relicFocus)return;if(!scene){notice('定向探测需要三维视图');return}card.clear();arm(!aimed);notice(aimed?'点选水域或鲸体　·　定向声呐':'已取消定向探测');active()}
 $('sense').onclick=aim;
 $('relic').onclick=()=>{if(s.gates===3){s.relicFocus=!s.relicFocus;if(s.relicFocus){s.relicOrbit=[-.23,.08];arm(false);card.clear()}active();notice(s.relicFocus?'追踪化石轮廓':'回到鲸群')}else menu()};
 s.internalEcho=true;
 $('internalEcho').onchange=e=>s.internalEcho=e.target.checked;
 $('persistLight').onchange=e=>s.persistLight=e.target.checked;
 $('melt').oninput=e=>{s.melt=Number(e.target.value)<0?undefined:Number(e.target.value)/100;$('meltValue').textContent=s.melt==null?'自动':Math.round(s.melt*100)+'%'};
 $('roomScale').oninput=e=>$('relativeSize').textContent=(+e.target.value).toFixed(1)+'×';
 sea.addEventListener('wheel',e=>{if(!$('hud').hidden){e.preventDefault();chooseZoom(zoom*Math.exp(-e.deltaY*.001))}},{passive:false});
 sea.addEventListener('pointerdown',e=>{if($('hud').hidden||!e.isPrimary||e.button!==0){drag=null;return}drag=[e.clientX,e.clientY,...(s.relicFocus?s.relicOrbit:s.orbit),s.view,e.pointerId,scene?.poreScreen?.()];sea.setPointerCapture(e.pointerId)});
 sea.addEventListener('pointermove',e=>{
  if(!drag)return;
  if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>7)drag[7]=true;
  if(s.relicFocus){
   s.relicOrbit=[drag[2]+(e.clientX-drag[0])*.009,clamp(drag[3]+(e.clientY-drag[1])*.007,-1.4,1.4)];
   active();return
  }
  if(drag[4]===3||aimed)return;
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.hypot(dx,dy)<7)return;
  s.view=3;$('view').textContent='环视';s.orbit=[drag[2]+dx*.009,clamp(drag[3]+dy*.007,-1.25,1.25)];active()
 });
 sea.addEventListener('pointerup',e=>{
  const start=drag;drag=null;if(s.relicFocus||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>8||!scene)return;
  if(start[5]!==e.pointerId||start[7]||document.querySelector('dialog[open]'))return;
  const r=sea.getBoundingClientRect(),p=start[6];
  const pore=p&&Math.hypot(start[0]-p.x,start[1]-p.y)<=34;
  const center=Math.hypot(start[0]-r.left-r.width/2,start[1]-r.top-r.height/2)<=clamp(Math.min(r.width,r.height)*.083,31,66);
  if(!aimed&&(center||pore)&&requestAir){requestAir(pore?'pore':'center');return}
  const near=scene.memberScreen().map(m=>({...m,d:Math.hypot(m.x-e.clientX,m.y-e.clientY)})).sort((a,b)=>a.d-b.d)[0];
  if(near&&near.d<near.r)signal(near.index);
  else if(aimed)probe(e.clientX,e.clientY);
 });
 sea.addEventListener('pointercancel',()=>{drag=null});
 function begin(){
  card.clear();arm(false);answered=false;waiting=false;flashStart=performance.now();wasBack=true;active();
 }
 function inputs(){return {evolved:$('lockO2').checked,breathMinutes:unlocked?+$('breathLen').value:19}}
 function update(now){
  wheel.update();
  if(waiting&&!s.eco.pod[ack]){waiting=false;takeover=-1;notice('同伴已离队，请重新联络')}
  if(waiting&&s.time>=due){
   waiting=false;answered=!$('readCoda').checked||decode.role>=0;
   notice(answered?names[ack]+'　'+roles[decode.role]+' · 已应答，双击回溯':'无法辨认应答');
   if(answered){
    window.dispatchEvent(new CustomEvent('pod-answer',{detail:ack}));const count=wheel.answer(ack);remember(s,ack,notice);
    $('callData').textContent=$('callData').dataset.source.replace(/合成声谱 .+$/, '应答声谱 '+count+' 脉冲');
   }
   if(answered&&takeover===ack&&s.targetMember===ack){
    // Exchange local coordinates while retaining global chart continuity.
    const m=s.eco.pod[ack],a=s.heading,dx=m.x*Math.sin(a)+m.z*Math.cos(a),dy=m.x*Math.cos(a)-m.z*Math.sin(a);
    const pod=s.eco.pod.map((p,i)=>({...p,x:(i===ack?0:p.x)-m.x,y:(i===ack?0:p.y)-m.y,z:(i===ack?0:p.z)-m.z}));
    transferFlight(s,m,pod,ack);
    s.eco={...s.eco,pod};s.lat=clamp(s.lat+dy/111195,-89.9,89.9);s.lon=(s.lon+dx/Math.max(100,111195*Math.cos(s.lat*Math.PI/180))+540)%360-180;
    s.depth=clamp(s.depth-m.y,0,s.bottom-1);s.controlled=s.controlled===ack?-1:ack;s.targetMember=-1;s.follow=false;takeover=-1;
   }
  }
  if(s.depth>=780&&!wasDeep&&!s.rewind){
   if(autoLayer)s.layer=1;
   if(!waiting&&!s.encounter)signal(-1,{x:Math.min(90,s.bottom-s.depth),y:-Math.min(90,s.bottom-s.depth),z:0});
  }
  if(s.depth<780&&wasDeep&&autoLayer)s.layer=0;
  wasDeep=s.depth>=780;
  if(wasBack&&!s.rewind){branchTime=now;s.heading=(s.heading+Number($('future').value)*.58+Math.PI*2)%(Math.PI*2);s.turn=0}
  wasBack=s.rewind;
  if(s.relicFocus&&(!overTrench(s)||s.gates!==3||s.rewind))s.relicFocus=false;
  document.body.classList.toggle('relic-view',Boolean(s.relicFocus));
  if(now-lastStatus>150){
   const relic=$('relic'); relic.hidden=!overTrench(s);
   if(!relic.hidden){
    relic.textContent=s.relicFocus?'← 返回鲸群　·　Cynthiacetus':s.gates===3?'✧ Cynthiacetus · 3 / 3':'未知骨缘　'+(s.gates||0)+' / 3　·　联络不同同伴';
    relic.dataset.progress=String(s.gates||0);
   }
   $('reserveClock').textContent='◌ '+timeLeft(s.airSeconds)+' / '+s.breathMinutes+' min　'+(answered?'应答已连接':waiting?'信号往返中':'');
   $('strategy').textContent=(s.controlled>=0?names[s.controlled]+' · ':'')+(s.hunt?'围猎 '+s.catches:s.collect?'协作晶体 '+s.crystalCount:s.follow?'跟随 '+names[s.targetMember]:'')+(s.routeStatus?'　'+s.routeStatus:'');
   lastStatus=now;
  }
  const feedback=s.rewind||now-branchTime<1250&&branchTime>0;
  const field=$('field').checked&&s.pod&&s.targetMember>=0;
  canvas.hidden=!feedback&&!field&&!wheel.active();
  if(canvas.hidden)return;
  if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
  const w=canvas.width,h=canvas.height,t=now*.001;g.clearRect(0,0,w,h);wheel.draw(g,w,h);
  if(feedback&&!reduced.matches){
   const u=(now-flashStart)/1000;
   g.fillStyle=s.rewind?'rgba(22,72,217,.15)':'rgba(236,66,13,.10)';g.fillRect(0,0,w,h);
   if($('photo').checked&&u<.8){g.fillStyle=u<.35?'#0008':'#fff3';g.fillRect(0,0,w,h)}
   for(let i=-1;i<=1;i++){
    g.strokeStyle=i===Number($('future').value)?'#aaffec':'#6699d5aa';g.lineWidth=i===Number($('future').value)?2:1;g.beginPath();
    for(let j=0;j<100;j++){const r=j*.01;g.lineTo(w*(.5+i*.31*r*r)+13*Math.sin(5*r+t),h*(.77-.57*r))}
    g.stroke();
   }
  }
  if(field)for(const m of scene?.memberScreen()||[])if(m.index===s.targetMember){
   g.save();g.translate(m.x,m.y);
   for(let i=0;i<8;i++){g.rotate(Math.PI/8);g.beginPath();g.ellipse(0,0,m.r*(1.1+.2*Math.cos(t+i)),m.r*.34,0,0,Math.PI*2);g.strokeStyle=i%2?'#86f0bf76':'#b89aff90';g.stroke()}
   g.fillStyle='#e6fff7';g.font='12px system-ui';g.fillText(names[m.index]+' · '+range(s.eco.pod[m.index]).toFixed(1)+' m',8,-m.r-8);g.restore()
  }
 }
 return {update,inputs,menu,aim,probe,begin,ready:()=>answered&&!waiting,hide(){arm(false);card.clear();canvas.hidden=panel.hidden=true}};
}
