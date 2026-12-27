import {installRiverChart} from './river-network.mjs';
import {startDuel} from './confrontation.mjs';
import {duelMeter} from './duel-meter.mjs';
const $=id=>document.getElementById(id);
export function installSchool(voyage,open){
 const s=voyage.s,field=$('seaSchool');
 const chart=installRiverChart(s),meter=duelMeter();
 const destinations=['davies','fuvahmulah','amazon','yangtze','nile','shelf','strand','vent','nursery','crossota'];
 function show(){
  $('orbitStart').hidden=!!s.encounter;
  $('duelExit').hidden=!s.encounter;$('duelStart').hidden=!!s.encounter&&!s.encounter.result;
  $('duelLens').checked=!!s.duelLens;
  $('duelFoe').disabled=!!s.encounter&&!s.encounter.result;
  $('unitMode').value=s.pod?'team':'solo';
  $('scanMode').value=String(s.flowView||0);
  $('breathAI').checked=s.smartBreath!==false;
  $('bed').checked=!!s.bedPilot;
  $('inside').selectedIndex=s.layer||0;
  $('framing').value=s.cameraMode||'auto';
  $('trainingSea').value='here';
  $('skyLab').value=$('weatherMode').value;
  $('schoolError').hidden=true;
  open('seaSchool');
 }
 $('trainingOpen').onclick=show;
 $('trainingStart').onclick=()=>{
  const dest=$('trainingSea').value;
  const visitor={shelfPod:'shelf',icePod:'arctic',passagePod:'ocean'}[dest];
  if(s.rewind||(visitor&&!voyage.travel(visitor))||(destinations.includes(dest)&&!voyage.travel(dest))){
   $('schoolError').hidden=false;return;
  }
  if(visitor){
   if(dest==='icePod'){s.depth=4.3;s.breathing=false;s.breathTimer=0}
   s.visitStart=s.seconds;s.travelScale=1;$('framing').value='wide'
  }else if(dest!=='here')s.visitStart=-100;
  if($('framing').value!==s.cameraMode||$('inside').selectedIndex!==s.layer)s.view=0;
  s.cameraMode=$('framing').value;
  s.duelLens=$('duelLens').checked;
  if(dest!=='here'){s.returned=false;s.polarNightStart=-999;s.view=0;s.hunt=false;s.collect=false;s.follow=false;s.relicFocus=false}
  const exhibit=['jellies','tube','nursery','crossota'].includes(dest);
  if(dest==='here')s.jellyShow=false;
  if(exhibit){
   if((dest==='jellies'||dest==='tube')&&!voyage.relay(-145,-6,884)){$('schoolError').hidden=false;return}
   s.jellyShow=dest;s.bioGlow=true;s.view=3;s.orbit=[-.04,.02];s.lensDistance=11.82;
   if(dest==='tube'){s.lensDistance=17.2;s.orbit=[-.21,.31]}
   s.jellyStart=s.seconds;
  }
  const layer=$('inside').selectedIndex;
  if(layer!==s.layer){
   $('layer').selectedIndex=layer;$('layer').dispatchEvent(new Event('change'))
  }
  if(layer===4){$('species').selectedIndex=0;$('species').dispatchEvent(new Event('change'))}
  const mode=$('skyLab').value;
  $('weatherMode').value=mode;
  if(mode==='cyclone'&&!s.crawling&&!s.beachRun&&!s.encounter&&dest!=='vent'&&!exhibit&&(s.weatherMode!==mode||dest!=='here')){
   s.depth=.18;s.pitch=0;s.deep=false;s.pressure=1.018;s.stormAnchor=null
  }
  s.pod=$('unitMode').value==='team';
  if(!s.pod){
   s.hunt=false;s.follow=false;s.collect=false;s.targetMember=-1;
   $('plan').value='cruise';$('bond').value='observe';$('bond').dispatchEvent(new Event('change'));
  }
  s.leafMode=$('leafMode').value;s.ringRadius=parseInt($('ringRadius').value);
  s.flowView=Number($('scanMode').value);s.flowSense=!!s.flowView;s.reefDetail=false;s.bedPilot=$('bed').checked;s.smartBreath=$('breathAI').checked;
  if(s.circuit){
   if(!s.pod){s.travelScale=s.circuit.pace;s.circuit=null}
   else s.circuit={...s.circuit,radius:s.ringRadius}
  }
  field.close();
 };
 for(const [id,label] of [['airTrim','airDb'],['subTrim','subDb']]){
  $(id).oninput=()=>$(label).textContent=$(id).value+' dB';
 }
 $('finWake').onchange=()=>s.finWake=$('finWake').checked;
 $('scanJaw').onclick=()=>{s.xrayAt=s.time;s.view=0;s.cameraMode='auto';field.close()};
 $('duelStart').onclick=()=>{
  // The lineage shortcut also launches this button with the lab closed.
  const opponent=field.open?$('duelFoe').value:'auto';
  if(!voyage.relay(-145,-6,4200,true)){$('schoolError').hidden=false;return}
  $('layer').selectedIndex=0;$('layer').dispatchEvent(new Event('change'));
  $('species').selectedIndex=s.spiritRig||0;$('species').dispatchEvent(new Event('change'));
  $('bond').value='observe';$('bond').dispatchEvent(new Event('change'));
  $('weatherMode').value=$('skyLab').value;
  s.leafMode=$('leafMode').value;s.ringRadius=parseInt($('ringRadius').value);
  s.flowView=Number($('scanMode').value);s.flowSense=!!s.flowView;s.reefDetail=false;s.smartBreath=$('breathAI').checked;
  s.oxygen=100;s.reserve=false;s.idle=0;s.surface=false;s.burst=0;s.charge=0;s.rewind=false;
  $('acoustics').hidden=true;
  s.duelLens=$('duelLens').checked;
  startDuel(s,opponent);s.trial=(s.trial||0)+1;field.close()
 };
 $('duelExit').onclick=()=>{s.encounter=null;s.travelScale=s.pace;s.epochShift=0;s.nextJump=s.time+6;s.view=0;field.close()};
 let next=0;
 return now=>{
  chart(now);meter(s,now);
  if(now<next)return;
  next=now+140;
  const set=(id,value)=>{if($(id).dataset.key!==value){$(id).dataset.key=value;$(id).textContent=value}};
  const eye=$('eyeDot');
  eye.style.setProperty('--pupil',String(s.pupil??.4));
  eye.style.color=s.emotion==='off'?'#333':s.emotion==='rose'?'#ff88ac':'rgb('+(s.readings?.[0]?.rgb||[1,.1,.12]).map(x=>Math.round(x*255)).join(',')+')';
  set('opticName',['瞬目','明适应','暗适应','警觉'][s.irisState??1]);
  const text=[],run=s.beachRun,o=s.oceanState;
  if(run)text.push(s.crawling?'S ↓  ·  '+(s.playa+2).toFixed(1)+' m':(run.miss?'↻  ':'')+'Space  ·  '+run.left.toFixed(1)+' m');
  if(s.river)text.push('Δh '+(s.tideMetres||0).toFixed(2)+' m   ·   '+(s.riverFlow||0).toFixed(2)+' m/s');
  if(s.river)text.push(['Amazon','Yangtze','Nile'][s.riverIndex]+'  /  '+(s.pod?'Pod':'Solo')+'  ·  '+(s.bedPilot?'↧ ':'')+(s.bottom-s.depth).toFixed(1)+' m');
  if(s.landClimate&&(s.river||s.beachRun||s.crawling)){
   const c=s.landClimate;
   text.push(['春','夏','秋','冬','常绿'][c.season]+'  /  '+c.month+'   '+c.temperature.toFixed(1)+' °C  ·  '+c.dayLength.toFixed(1)+' h')
  }
  if(s.layer===4)text.push('O₂  /  '+Math.round(s.oxygen)+'%');
  if(s.smartBreath!==false&&(s.smartVent||s.breathing))text.push('O₂  ↑');
  if(o&&(s.flowView||s.weatherMode==='cyclone')){
   const rel=Math.hypot(s.speed-o.east*Math.sin(s.heading)-o.north*Math.cos(s.heading),o.east*Math.cos(s.heading)-o.north*Math.sin(s.heading));
   text.push('H '+o.height.toFixed(1)+' m   ·   '+o.wind.toFixed(1)+' m/s');
   if(s.flowView)text.push(['','v  '+rel.toFixed(2)+' m/s','q  '+(.5125*rel**2).toFixed(2)+' kPa','I*  '+Math.round(100*s.shearProxy)+'%'][s.flowView]);
  }
  $('labReadout').textContent=text.join('\n')
 }
}
