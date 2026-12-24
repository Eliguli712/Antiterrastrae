import {startDuel} from './confrontation.mjs';
const $=id=>document.getElementById(id);
export function installSchool(voyage,open){
 const s=voyage.s,field=$('seaSchool');
 const destinations=['amazon','yangtze','nile','shelf','strand','vent'];
 function show(){
  $('duelExit').hidden=!s.encounter;$('duelStart').hidden=!!s.encounter&&!s.encounter.result;
  $('unitMode').value=s.pod?'team':'solo';
  $('scanMode').value=String(s.flowView||0);
  $('breathAI').checked=s.smartBreath!==false;
  $('bed').checked=!!s.bedPilot;
  $('inside').selectedIndex=s.layer||0;
  $('trainingSea').value='here';
  $('skyLab').value=$('weatherMode').value;
  $('schoolError').hidden=true;
  open('seaSchool');
 }
 $('trainingOpen').onclick=show;
 $('trainingStart').onclick=()=>{
  const dest=$('trainingSea').value;
  if(s.rewind||(destinations.includes(dest)&&!voyage.travel(dest))){
   $('schoolError').hidden=false;return;
  }
  if(dest!=='here'){s.returned=false;s.polarNightStart=-999;s.view=0;s.hunt=false;s.collect=false;s.follow=false;s.relicFocus=false}
  const layer=$('inside').selectedIndex;
  if(layer!==s.layer){
   $('layer').selectedIndex=layer;$('layer').dispatchEvent(new Event('change'))
  }
  if(layer===4){$('species').selectedIndex=0;$('species').dispatchEvent(new Event('change'))}
  const mode=$('skyLab').value;
  $('weatherMode').value=mode;
  if(mode==='cyclone'&&!s.crawling&&!s.beachRun&&dest!=='vent'&&(s.weatherMode!==mode||dest!=='here')){
   s.depth=.18;s.pitch=0;s.deep=false;s.pressure=1.018;s.stormAnchor=null
  }
  s.pod=$('unitMode').value==='team';
  if(!s.pod){
   s.hunt=false;s.follow=false;s.collect=false;s.targetMember=-1;
   $('plan').value='cruise';$('bond').value='observe';$('bond').dispatchEvent(new Event('change'));
  }
  s.flowView=Number($('scanMode').value);s.bedPilot=$('bed').checked;s.smartBreath=$('breathAI').checked;
  field.close();
 };
 for(const [id,label] of [['airTrim','airDb'],['subTrim','subDb']]){
  $(id).oninput=()=>$(label).textContent=$(id).value+' dB';
 }
 $('finWake').onchange=()=>s.finWake=$('finWake').checked;
 $('duelStart').onclick=()=>{
  if(!voyage.relay(-145,-6,884)){$('schoolError').hidden=false;return}
  $('layer').selectedIndex=0;$('layer').dispatchEvent(new Event('change'));
  $('species').selectedIndex=0;$('species').dispatchEvent(new Event('change'));
  $('bond').value='observe';$('bond').dispatchEvent(new Event('change'));
  $('weatherMode').value=$('skyLab').value;
  s.flowView=Number($('scanMode').value);s.smartBreath=$('breathAI').checked;
  s.oxygen=100;s.reserve=false;s.idle=0;s.surface=false;s.burst=0;s.charge=0;s.rewind=false;
  $('acoustics').hidden=true;
  startDuel(s);field.close()
 };
 $('duelExit').onclick=()=>{s.encounter=null;s.epochShift=0;s.nextJump=s.time+6;s.view=0;field.close()};
 let next=0;
 return now=>{
  const b=s.encounter;
  $('versus').hidden=!b;
  if(b){
   $('frontMark').style.left=100*b.cycle/b.period+'%';
   const live=!b.answer&&b.cycle/b.period>=.49&&b.cycle/b.period<=.87;
   $('counter').classList.toggle('window',live);
  }
  if(now<next)return;
  next=now+140;
  const set=(id,value)=>{if($(id).dataset.key!==value){$(id).dataset.key=value;$(id).textContent=value}};
  if(b){
   set('opponent',['Zygophyseter','意识实体','时间锚'][b.stage]);
   set('lockCount',b.locks+' / 6');
   set('balance',Math.round(100*b.health)+' %');
   set('shiftYears','Δ '+((s.age-b.age)/1e6).toFixed(2)+' Ma');
   set('counter',b.result?(b.result==='won'?'已稳定 · 返回':'失稳 · 返回'):b.answer?'回波相遇':b.last<0?'失配 · 等待青色区':'Z · 反击');
  }
  const eye=$('eyeDot');
  eye.style.setProperty('--pupil',String(s.pupil??.4));
  eye.style.color=s.irisState===3?'#ff88ac':s.irisState===2?'#6fcfff':'#8eead7';
  set('opticName',['瞬目','明适应','暗适应','警觉'][s.irisState??1]);
  const text=[],run=s.beachRun,o=s.oceanState;
  if(run)text.push(s.crawling?'S ↓  ·  '+(s.playa+2).toFixed(1)+' m':(run.miss?'↻  ':'')+'Space  ·  '+run.left.toFixed(1)+' m');
  if(s.river)text.push(['Amazon','Yangtze','Nile'][s.riverIndex]+'  /  '+(s.pod?'Pod':'Solo')+'  ·  '+(s.bedPilot?'↧ ':'')+(s.bottom-s.depth).toFixed(1)+' m');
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
