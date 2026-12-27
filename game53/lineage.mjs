import {describe} from './pod.mjs';
const $=id=>document.getElementById(id);
const key='antiterrastrae.arch.7';
const text=(zh,en)=>document.documentElement.lang.startsWith('zh')?zh:en;
const spirits=['Orcinus orca','Zygophyseter','Squalodon','Pseudomacrosqualodelphis','Coronodon'];
const rigs=[0,1,2,2,1];
const names=['Orcinus','Zygophyseter','Squalodon','Pseudomacrosq. *','Coronodon'];
const tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
function members(s){
 const host=$('members007');host.replaceChildren();
 const group=[null,...s.eco.pod].map((p,i)=>({p,a:describe(s,i-1),r:s.readings?.[i]}));
 const custom=s.emotion==='rose'||s.emotion==='off';
 for(const sex of ['雄','雌']){
  const list=group.filter(m=>m.a.sex===sex),vals=list.filter(m=>m.r&&!custom).map(m=>m.r.red);
  const heading=document.createElement('h4');heading.textContent=(sex==='雄'?text('雄','Male'):text('雌','Female'))+'  ·  '+list.length+'    /    '+text('均值','Mean')+' '+(vals.length?Math.round(vals.reduce((a,v)=>a+v,0)/vals.length):'—');host.append(heading);
  for(const {p,a,r} of list){
   const row=document.createElement('div'),dot=document.createElement('i');
   row.className='profile007';row.append(dot);
   dot.style.background=custom||!r?'#586573':'rgb('+r.rgb.map(x=>Math.round(x*255)).join(',')+')';
   row.append(a.name+'　'+a.age+' y　'+a.length+' m　'+(p?.role||text('主控','Pilot'))+'　'+(p?.leapChoice||p?.activity||'')+'　R '+(r&&!custom?r.red:'—'));host.append(row);
  }
 }
}
function draw(s,selected,offset){
 const c=$('ring007'),g=c.getContext('2d'),pts=[];
 const ray=(r,a)=>[r*Math.cos(a+offset),r*Math.sin(a+offset)];
 g.save();g.clearRect(0,0,920,720);g.translate(460,360);
 const haze=g.createRadialGradient(0,0,0,0,0,353);haze.addColorStop(0,'#164661');haze.addColorStop(1,'#06203200');
 g.fillStyle=haze;g.fillRect(-460,-360,920,720);
 for(const r of [74,144,218,282,322]){
  g.strokeStyle='#5797b64d';g.lineWidth=1.4;g.beginPath();g.arc(0,0,r,0,tau);g.stroke()
 }
 for(let n=0;n<120;n++){
  g.beginPath();g.moveTo(...ray(n%5?316:309,n*tau/120));g.lineTo(...ray(322,n*tau/120));g.stroke()
 }
 function line(a,b,r0,r1,color,dash=false){
  g.beginPath();g.moveTo(...ray(r0,a));g.bezierCurveTo(...ray((r0+r1)/2,a),...ray((r0+r1)/2,b),...ray(r1,b));
  g.lineWidth=dash?2:3;g.setLineDash(dash?[5,7]:[]);g.strokeStyle=color;g.stroke();g.setLineDash([]);
 }
 function label(name,x,y,size,col){
  g.textAlign='center';g.font=size+'px Georgia,serif';g.lineWidth=6;g.strokeStyle='#062132';g.strokeText(name,x,y+6);g.fillStyle=col;g.fillText(name,x,y+6)
 }
 const angles=[-2.61,-1.48,-.36,.78,2.09];
 const od=-.96, my=2.14;
 line(od,od,52,115,'#99e2ef');line(my,my,52,115,'#b1b5ef');
 const habitat=[.55,.87,.31,.15,.68],depth=clamp(s.depth/4300);
 const epoch=Math.floor(s.time/60)+s.rank;
 const scores=angles.map((a,i)=>{
  const branch=i===4?my:od,chosen=i===selected,col=chosen?'#ffda89':i===4?'#cec4ff':'#87e4ed';
  line(branch,a,115,214,col);
  const pt=ray(214,a);pts.push(pt);
  const affinity=1-Math.abs(habitat[i]-depth);
  const score=clamp(.56*affinity+.21*(s.river?1-habitat[i]:habitat[i])+.18*Math.sin(epoch*.7+s.lat*.06+i)+.08*Math.min(2,s.crystals));
  for(let j=-1;j<=1;j++){
   const out=a+j*.21,live=score>.28+.12*j;
   line(a,out,214,live?298:255,live?col:'#c97280',true);
   if(live){line(out,out+.062,298,315,col,true);line(out,out-.062,298,315,col,true)}
   else label('×',...ray(255,out),23,'#ffaaa8');
  }
  g.beginPath();g.arc(...pt,chosen?10:6,0,tau);g.fillStyle=col;g.shadowColor=col;g.shadowBlur=15;g.fill();g.shadowBlur=0;
  label(names[i],...ray(272,a),chosen?28:24,col);
  return score;
 });
 label('Neoceti',0,0,26,'#fff');label('Odontoceti',...ray(103,od),22,'#cdf9ff');label('Mysticeti',...ray(103,my),22,'#e2dcff');g.restore();
 $('forecast007').textContent=text('拖动环线选择。虚线为虚构分化，× 为局部消失。深度、纬度、河流与历程影响适配度。* 架空谱系。后三种使用近似骨架。','Drag the ring to select. Dots show imagined branches, × regional loss. Habitat fit varies with depth, latitude, rivers and play history. * Fictional lineage. The last three use proxy rigs.')+'  '+spirits[selected]+'  ·  '+Math.round(scores[selected]*100)+'%';
 return pts
}
export function installArch(voyage,open){
 const s=voyage.s,dialog=$('arch007'),ring=$('ring007'),picker=$('spirit007'),route=$('route007');
 const prefs=['tips007','pectoralTrace','dorsalTrace','turbulent','ancientSkin'];
 let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 s.rank=Number.isSafeInteger(saved.rank)?Math.max(0,saved.rank):0;
 let choice=s.rank>=3&&spirits[saved.spirit]?Number(saved.spirit):0;
 let angle=0,points=[],drag=null,last=-1;
 spirits.forEach((v,i)=>picker.add(new Option(v,String(i))));
 route.value=['guided','free','battle'].includes(saved.route)?saved.route:'guided';
 function save(){
  try{localStorage.setItem(key,JSON.stringify({rank:s.rank,spirit:choice,route:route.value,...Object.fromEntries(prefs.map(k=>[k,$(k).checked]))}))}catch{}
 }
 function sync(){
  s.guidance=$('tips007').checked;$('showTips').checked=s.guidance;
  for(const id of prefs.slice(1))s[id]=$(id).checked;
  document.body.dataset.guidance=s.guidance&&route.value!=='free'&&s.rank<3?'on':'off';
 }
 function setSpirit(i){
  choice=i;s.spirit=i;s.spiritRig=rigs[i];$('species').selectedIndex=rigs[i];s.species=rigs[i];
  $('species').dispatchEvent(new Event('change'));save()
 }
 for(const id of prefs){$(id).checked=saved[id]??(id!=='ancientSkin');$(id).onchange=()=>{sync();save()}}
 $('showTips').onchange=()=>{$('tips007').checked=$('showTips').checked;sync();save()};
 route.onchange=()=>{sync();save()};sync();
 function redraw(){points=draw(s,+picker.value,angle)}
 function show(){
  if($('seaSchool').open)$('seaSchool').close();
  $('hint007').textContent=(s.rank>=3?text('已解锁。选择古鲸后可再次挑战，或回到虎鲸。','Unlocked. Choose a spirit for another encounter or return to Orcinus.'):text('完成三次深渊对决，解锁古鲸。','Complete three abyssal duels to unlock spirits.'))+'  '+Math.min(3,s.rank)+' / 3';
  $('codes007').textContent=text('青 前探 · 紫 侧翼 · 绿 合围 · 橙 追逐 · 金 离水 · 红 低氧。两性共用游戏眼缘红色权重 R，0–33 蓝，34–66 紫，67–100 红。破折号表示未采样或手动覆盖。','Cyan scout · violet flank · green herd · orange pursuit · gold leap · red low oxygen. Both sexes use the same game eye tint R. 0–33 blue, 34–66 violet, 67–100 red. Dashes indicate no sample or override.');
  $('become007').disabled=s.rank<3||!!s.encounter;
  picker.value=String(choice);members(s);redraw();open('arch007')
 }
 $('preOpen').onclick=$('archOpen').onclick=show;
 picker.onchange=redraw;
 function pointer(e){
  const r=ring.getBoundingClientRect(),x=(e.clientX-r.left)*920/r.width-460,y=(e.clientY-r.top)*720/r.height-360;
  return {x,y,a:Math.atan2(y,x)}
 }
 ring.onpointerdown=e=>{drag=pointer(e);ring.setPointerCapture(e.pointerId)};
 ring.onpointermove=e=>{
  if(!drag)return;
  const p=pointer(e);angle+=p.a-drag.a;drag=p;
  redraw();picker.value=String(points.map((_,i)=>i).sort((a,b)=>points[a][1]-points[b][1])[0]);redraw()
 };
 ring.onpointerup=e=>{
  if(!drag)return;
  const p=pointer(e);drag=null;
  const ds=points.map(([x,y])=>Math.hypot(p.x-x,p.y-y));if(Math.min(...ds)<111)picker.value=String(ds.indexOf(Math.min(...ds)));redraw()
 };
 ring.onpointercancel=()=>drag=null;
 ring.onwheel=e=>{if(!e.deltaY)return;e.preventDefault();const d=Math.sign(e.deltaY);angle-=d*tau/5;picker.value=String((+picker.value+d+5)%5);redraw()};
 $('become007').onclick=()=>{if(s.rank>=3&&!s.encounter){setSpirit(+picker.value);dialog.close()}};
 const launch=()=>{if(!s.encounter)$('duelStart').click()};
 $('apply007').onclick=()=>{
  sync();save();dialog.close();
  if(!$('hud').hidden){
   if(route.value==='battle')launch();
   else if(route.value==='free'&&s.encounter)$('duelExit').click()
  }
 };
 $('tip007').onclick=launch;
 return {
  enter(){if(s.rank>=3&&s.spirit===undefined)setSpirit(choice);if(route.value==='battle')launch()},
  finish(){
   const b=s.encounter;if(!b?.result)return;
   if(b.result==='won'){s.rank++;save()}
   $('duelExit').click();s.travelScale=s.pace;sync();
   if(s.rank===3&&b.result==='won'){route.value='free';setSpirit(1);show()}
  },
  tick(now){
   if(now-last<155&&last>=0)return;last=now;
   const tip=$('tip007'),b=s.encounter;
   tip.hidden=!s.guidance||route.value==='free'||s.rank>=3||!!b?.result||!$('acoustics').hidden;
   if(tip.hidden)return;
   const msg=!b?text('潮间实习  ·  进入深渊','Practice  ·  Enter the abyss'):b.bounds&&!b.answer&&b.time<7?text('越过任一边界 · 长按空格冲刺','Cross any edge · hold Space'):b.answer?text('等待波前相遇','Wait for the fronts to meet'):b.order?text('进入青色区后按 Z','Press Z in the cyan zone'):s.rank===2?text('冲刺转向躲避 · Z 回击','Dash and turn to evade · Z to reply'):text('X 召集侧翼 · 青色区按 Z','X to flank · Z inside cyan');
   const t=(s.rank+1)+' / 3　'+msg;if(tip.textContent!==t)tip.textContent=t;
  }
 }
}
