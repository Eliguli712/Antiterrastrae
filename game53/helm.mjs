import {circle,leaveOrbit,pilot} from './patrol.mjs';
const $=id=>document.getElementById(id);
const labels=()=>document.documentElement.lang.startsWith('zh');
const say=(cn,en)=>labels()?cn:en;
const icons=[
 'M2 12h3l2-7 4 14 3-11 2 7 2-3h4',
 'M12 12l7-7M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M11 12h2',
 'M1 12Q12-3 23 12Q12 27 1 12ZM15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
 'M2 10q4-7 8 0q4-7 8 0M6 17q4-7 8 0q4-7 8 0',
 'M12 21v-6L5 8V4M12 15l7-7V4M12 10V3M3 8h4M17 8h4',
 'M12 2l9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
 'M5 12h13M12 5l7 7-7 7M4 7l5 5-5 5',
 'M4 11a8 8 0 1 1 3 7M4 4v7h7',
 'M20 11a8 8 0 1 0-3 7M20 4v7h-7',
 'M2 7c8 0 11 7 20 0M2 12c8 0 11 7 20 0M2 17c8 0 11 7 20 0',
 'M12 4a8 8 0 1 0 8 8M16 3l-4 1 2 4M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0'
];
const write=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
export function installHelm(voyage,scene,senses,active,notice){
 const s=voyage.s,ctx=$('bearingDial').getContext('2d');
 let releaseShore=false,dash=false,nearest=false,reverse,aim,stamp=0;
 const path=s=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="'+s+'" fill="none" stroke="black" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/></svg>')+'")';
 $('helm').querySelectorAll('button').forEach((b,k)=>{
  const r=k===10?0:37.3;
  b.style.left=(50+r*Math.sin(k*Math.PI/5))+'%';b.style.top=(50-r*Math.cos(k*Math.PI/5))+'%';
  b.style.setProperty('--mark',path(icons[k]));
 });
 const mode=()=>{
  active();s.flowView=((s.flowView||0)+1)%4;s.flowSense=!!s.flowView;
  if(!s.flowSense)s.reefDetail=false;
  $('scanMode').value=String(s.flowView);notice($('scanMode').selectedOptions[0].text)
 };
 function orbit(dir=1){
  active();aim=undefined;
  if(s.beachRun||s.crawling){releaseShore=true;return}
  if(s.river){reverse=s.riverDirection!==-1;return}
  if(s.encounter){if(s.encounter.result)$('counter').click();else senses.pulse();return}
  if(s.circuit){leaveOrbit(s);return}
  if(circle(s,dir,parseInt($('ringRadius').value))){
   notice(s.circuit.locked?say('环绕声呐落点','Circling sonar fix'):say('已锚定圆心','Orbit centre fixed'));
  }
 }
 $('inspectPolyp').onclick=()=>{active();s.reefDetail=!s.reefDetail;if(s.reefDetail&&!s.flowView)mode()};
 $('circling').onclick=e=>orbit(e.shiftKey?-1:1);
 $('fieldMode').onclick=mode;
 $('orbitStart').onclick=()=>{
  if(s.circuit){leaveOrbit(s);$('seaSchool').close();return}
  $('unitMode').value='team';$('trainingStart').click();
  if(!$('seaSchool').open&&!s.river&&!s.crawling&&!s.beachRun)orbit()
 };
 $('gridEscape').onclick=()=>{
  $('loomWorld').checked=true;$('loom').close();
  if(!s.encounter||s.encounter.result)$('duelStart').click();
 };
 const stop=()=>{dash=false};
 $('tactic').onpointerdown=e=>{
  if(s.beachRun&&!s.crawling||s.iceCrawl||s.encounter&&!s.encounter.result){
   $('tactic').setPointerCapture(e.pointerId);dash=true;active()
  }
 };
 $('tactic').onlostpointercapture=$('tactic').onpointercancel=$('tactic').onpointerup=stop;
 $('tactic').onclick=()=>{
  active();
  if(s.iceCrawl||s.beachRun&&!s.crawling)return;
  if(s.crawling){releaseShore=true;return}
  if(s.river){voyage.travel('strand');return}
  if(s.encounter){if(s.encounter.result)$('duelExit').click();else nearest=!nearest;return}
  if(s.circuit){const {sign,radius}=s.circuit;s.circuit={...s.circuit,radius,sign:-sign};return}
  if(s.iceField&&Math.abs(s.lat)>=60){s.pod=!s.pod;return}
  $('duelStart').click()
 };
 $('aimTurn').onclick=()=>{
  active();
  if(aim!=null){aim=undefined;return}
  const c=$('sea').getBoundingClientRect(),a=scene.screenPoint(c.x+c.width/2,c.y+c.height/2,0),b=scene.screenPoint(c.x+c.width/2,c.y+c.height/2,15);
  if(s.river){if((b.x-a.x)<0)reverse=s.riverDirection!==-1;return}
  leaveOrbit(s);s.course=null;s.shelf=false;nearest=false;
  aim=s.heading+Math.atan2(b.z-a.z,b.x-a.x);
  s.orbit=[-.5*Math.PI,.21];s.view=1;notice(say('朝镜头前方转向','Steering along view'))
 };
 function controls(manual){
  if(manual||s.follow||s.hunt||s.collect||s.course||!s.pod||s.river||s.encounter||s.crawling){
   if(s.circuit)leaveOrbit(s)
  }
  if(manual||!s.encounter||s.encounter.result)nearest=false;
  if(manual||s.river||s.circuit||s.course||s.crawling||s.rewind||s.view!==1)aim=undefined;
  const cmd={...pilot(s),dash,releaseShore,downstream:reverse};
  if(nearest&&s.encounter.bounds)cmd.heading=s.encounter.bounds.edge*Math.PI/3;
  if(aim!=null){
   cmd.heading=aim;
   if(Math.cos(aim-s.heading)>.99975)aim=undefined
  }
  reverse=undefined;releaseShore=false;return cmd
 }
 function compass(){
  ctx.clearRect(0,0,560,560);ctx.save();ctx.translate(280,280);ctx.lineWidth=2;
  for(const r of [141,149,266,278]){ctx.strokeStyle='#baffef41';ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke()}
  ctx.save();ctx.rotate(-s.heading);
  for(let i=0;i<120;i++){
   ctx.strokeStyle=i%10?'#d3fffd66':'#dbfffed9';ctx.beginPath();ctx.moveTo(0,-265);ctx.lineTo(0,i%10?-257:-250);ctx.stroke();ctx.rotate(Math.PI/60)
  }
  const d=s.encounter?.bounds;
  if(d){
   for(let i=0;i<6;i++){
    ctx.beginPath();ctx.moveTo(-63,-109);ctx.lineTo(63,-109);ctx.strokeStyle=i===d.edge?'#95ffe5':'#96b7bd';ctx.lineWidth=i===d.edge?5:2;ctx.stroke();ctx.rotate(Math.PI/3)
   }
  }
  ctx.rotate(s.crawling&&s.coast?s.coast.heading+Math.PI:s.circuit?.bearing??0);ctx.fillStyle='#97ffdd';ctx.beginPath();ctx.moveTo(0,-146);ctx.lineTo(-9,-114);ctx.lineTo(9,-114);ctx.closePath();ctx.fill();ctx.restore();
  ctx.lineWidth=4;ctx.strokeStyle=s.oxygen<24?'#ff9d76':'#adf4db';ctx.beginPath();ctx.arc(0,0,273,-Math.PI/2,Math.PI*(2*s.oxygen/100-.5));ctx.stroke();ctx.restore()
 }
 function update(now){
  if(now<stamp)return;stamp=now+72;compass();
  const b=s.encounter,c=s.circuit,d=b?.bounds,p=s.reefProbe,i=s.iceProbe,ice=s.iceCrawl;
  const polar=!!s.iceField&&Math.abs(s.lat)>=60;
  const action=ice?say('滑下','Slide'):s.crawling||s.beachRun?say('退滩','Return'):s.river?say('调头','Turn'):b?b.result?say('结算','Finish'):say('脉冲','Ping'):c?say('退出','Leave'):say('绕行','Orbit');
  write('circling',action);$('circling').setAttribute('aria-pressed',String(!!c));$('fieldMode').setAttribute('aria-pressed',String(!!s.flowView));
  write('orbitStart',c?say('退出绕行','Leave orbit'):say('鲸群绕行','Pod orbit'));
  write('tactic',ice?say('按住加速','Hold to crawl'):s.crawling?say('回水','Return'):s.beachRun?say('按住冲滩','Hold to beach'):s.river?say('冲滩','Beach'):b?b.result?say('退出','Exit'):nearest?say('手动转向','Manual'):say('最近边界','Nearest edge'):c?say('反向','Reverse'):polar?s.pod?say('集群 · 切至单鲸','Pod → solo'):say('单鲸 · 召集','Solo → pod'):say('声呐突围','Breakout'));
  $('inspectPolyp').hidden=!p;
  write('inspectPolyp',s.reefDetail?say('拉远','Wide'):say('珊瑚虫','Polyp'));
  $('aimTurn').hidden=s.crawling||!!c||!!s.reefDetail||s.view!==3&&aim==null;
  let text='';
  if(b&&d)text=b.result?b.result==='won'?say('突围成功','Escaped'):say('氧气耗尽','Out of air'):say('任一边界','Any edge')+'  ·  '+Math.max(0,d.along).toFixed(1)+' m  / O₂ '+Math.ceil(s.oxygen)+'%';
  else if(ice)text=say('承载','Load')+' '+(ice.kg/1000).toFixed(1)+' / '+(ice.capacity/1000).toFixed(1)+' t · '+ice.volume.toFixed(1)+' m³';
  else if(s.crawling&&s.coast)text=say('S ↓ 回水','S ↓ To water')+' · '+Math.max(0,s.playa+2).toFixed(1)+' m';
  else if(s.iceField?.lastBreak&&s.time-s.iceField.lastBreak.time<2.8)text=say('冰面破裂','Fracture')+' × '+s.iceField.lastBreak.count+(s.iceField.lastBreak.partners?' · '+say('合击','Pod ram')+' × '+(1+s.iceField.lastBreak.partners):'');
  else if(i)text=(i.phase==='points'?'∴  ':'')+[i.near,i.far].filter(Boolean).map(h=>(labels()?h.kind:'ICE')+' '+h.range.toFixed(1)+'m ↓'+h.depth.toFixed(1)+'m '+say('厚','t')+h.thickness.toFixed(1)+'m '+(h.strength?(h.weak?'◇ ':'')+h.strength.toFixed(1)+' m/s':'◆')).join('\n');
  else if(polar)text=say('F 探冰 · W 登冰 · 按住空格撞击','F scan · W mount · hold Space to ram');
  else if(c)text=(c.locked?'◎ ':'◌ ')+c.distance.toFixed(1)+' / '+c.radius+' m · '+(c.travelled/(Math.PI*2)).toFixed(2)+' ↻';
  else if(s.river)text=(s.riverDirection===-1?say('顺流','Downstream'):say('逆流','Upstream'))+' · '+(s.riverOffset<0?'← ':'→ ')+Math.abs(s.riverOffset).toFixed(1)+' m';
  if(p&&s.flowSense)text=p.polyp+' · '+p.distance.toFixed(1)+' m · '+p.speed.toFixed(2)+' m/s\n'+say('伸展 ','Open ')+Math.round(p.extension*100)+'%  · '+say('摄食 ','Feed ')+Math.round(p.rate*100)+'%';
  else if(s.flowView)text+= (text?'\n':'')+$('scanMode').selectedOptions[0].text+' · '+['',(s.relativeSpeed??s.speed).toFixed(1)+' m/s',(.5125*(s.relativeSpeed??s.speed)**2).toFixed(1)+' kPa',Math.round(100*s.shearProxy)+'%'][s.flowView];
  write('courseRead',text);$('courseRead').classList.toggle('gradient',!!s.flowView)
 }
 return {update,controls,orbit,mode,stop}
}
