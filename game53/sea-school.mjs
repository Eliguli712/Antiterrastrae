import {installRiverChart} from './river-network.mjs';
import {startDuel,windowAt} from './confrontation.mjs';
const $=id=>document.getElementById(id);
export function installSchool(voyage,open){
 const s=voyage.s,field=$('seaSchool');
 const chart=installRiverChart(s);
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
  if(dest==='jellies'){
   if(!voyage.relay(-145,-6,884)){$('schoolError').hidden=false;return}
   s.jellyShow=true;s.bioGlow=true;s.view=3;s.orbit=[-.04,.02];s.lensDistance=11.82;
  }
  const layer=$('inside').selectedIndex;
  if(layer!==s.layer){
   $('layer').selectedIndex=layer;$('layer').dispatchEvent(new Event('change'))
  }
  if(layer===4){$('species').selectedIndex=0;$('species').dispatchEvent(new Event('change'))}
  const mode=$('skyLab').value;
  $('weatherMode').value=mode;
  if(mode==='cyclone'&&!s.crawling&&!s.beachRun&&!s.encounter&&dest!=='vent'&&dest!=='jellies'&&(s.weatherMode!==mode||dest!=='here')){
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
 $('scanJaw').onclick=()=>{s.xrayAt=s.time;s.view=3;s.orbit=[.12,.028];s.lensDistance=6.7;field.close()};
 $('duelStart').onclick=()=>{
  if(!voyage.relay(-145,-6,4200,true)){$('schoolError').hidden=false;return}
  $('layer').selectedIndex=0;$('layer').dispatchEvent(new Event('change'));
  $('species').selectedIndex=s.spiritRig||0;$('species').dispatchEvent(new Event('change'));
  $('bond').value='observe';$('bond').dispatchEvent(new Event('change'));
  $('weatherMode').value=$('skyLab').value;
  s.flowView=Number($('scanMode').value);s.smartBreath=$('breathAI').checked;
  s.oxygen=100;s.reserve=false;s.idle=0;s.surface=false;s.burst=0;s.charge=0;s.rewind=false;
  $('acoustics').hidden=true;
  startDuel(s);s.trial=(s.trial||0)+1;field.close()
 };
 $('duelExit').onclick=()=>{s.encounter=null;s.travelScale=3600;s.epochShift=0;s.nextJump=s.time+6;s.view=0;field.close()};
 let next=0;
 return now=>{
  chart(now);const b=s.encounter;
  $('versus').hidden=!b;
  if(b){
   $('frontMark').style.left=100*b.cycle/b.period+'%';
   const [lo,hi]=windowAt(b);
   $('frontMark').parentNode.style.background='linear-gradient(90deg,#425d71 '+lo*100+'%,#7be7d6 '+lo*100+'% '+hi*100+'%,#ba7199 '+hi*100+'%)';
   const live=!b.answer&&b.cycle/b.period>=lo&&b.cycle/b.period<=hi;
   $('flank').disabled=b.order||b.answer||b.cycle/b.period>.69||b.time-b.rally<(b.style===2?4:5.6)||!!b.result;
   $('flank').classList.toggle('linked',!!b.order);
   $('counter').classList.toggle('window',live);
  }
  if(now<next)return;
  next=now+140;
  const set=(id,value)=>{if($(id).dataset.key!==value){$(id).dataset.key=value;$(id).textContent=value}};
  if(b){
   set('opponent',b.opponent||'Zygophyseter');
   const range=Math.hypot(b.x-2.6,b.z,b.y);
   set('range007',range.toFixed(1)+' m　'+Math.round(Math.atan2(b.z,b.x-2.6)*57.296)+'°　'+(range*2e3/1500).toFixed(1)+' ms　×'+b.chain+(b.evaded>.85?'　◇':''));

   set('lockCount',b.locks+' / '+b.goal);
   set('balance',Math.round(100*b.health)+' %');
   set('shiftYears','Δ '+((s.age-b.age)/1e6).toFixed(2)+' Ma');
   set('counter',b.result?(b.result==='won'?'已稳定 · 返回':'失稳 · 返回'):b.answer?'回波相遇':b.last<0?'失配 · 等待青色区':'Z · 反击');
  }
  const eye=$('eyeDot');
  eye.style.setProperty('--pupil',String(s.pupil??.4));
  eye.style.color=s.emotion==='off'?'#333':s.emotion==='rose'?'#ff88ac':'rgb('+(s.readings?.[0]?.rgb||[1,.1,.12]).map(x=>Math.round(x*255)).join(',')+')';
  set('opticName',['瞬目','明适应','暗适应','警觉'][s.irisState??1]);
  const text=[],run=s.beachRun,o=s.oceanState;
  if(run)text.push(s.crawling?'S ↓  ·  '+(s.playa+2).toFixed(1)+' m':(run.miss?'↻  ':'')+'Space  ·  '+run.left.toFixed(1)+' m');
  if(s.river)text.push('Δh '+(s.tideMetres||0).toFixed(2)+' m   ·   '+(s.riverFlow||0).toFixed(2)+' m/s');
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
