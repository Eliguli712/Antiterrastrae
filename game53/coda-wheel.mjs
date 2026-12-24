import {describe} from './pod.mjs';
import {calls,bladderReturns,assessReply,beginReply,options} from './pod-learning.mjs';
import {coda,analyse,display,soundCall} from './coda.mjs';
import {waterProfile} from './vent-field.mjs';
const tau=2*Math.PI,angles=[-tau/3,0,tau/3],flavours=['#98dcff','#99ffe0','#ffc288'];
const $=id=>document.getElementById(id),compact=matchMedia('(prefers-reduced-motion: reduce)');
const css=`
#podRing{display:grid;grid-template-columns:178px minmax(0,1fr);gap:16px;align-items:center;margin:16px 0;padding:11px 12px;border-block:1px solid #b2e7ec2c;background:radial-gradient(ellipse 150px 100px at 17% 50%,#08747e32,transparent);color:#c1e8ee}
#podRing canvas{width:100%;height:auto;touch-action:manipulation;cursor:pointer}
#podRing h3{font-size:13px;font-weight:500;letter-spacing:.1em;margin:0 0 7px;color:#c7fff2}
#podRing output{display:block;font:12px/1.65 system-ui;font-variant-numeric:tabular-nums;min-height:2.7em}
#podRing nav{display:flex;gap:4px;flex-wrap:wrap;margin:7px 0}
#podRing button{font:12px system-ui;color:#d7f4f6;border:1px solid #517281;padding:7px 10px;border-radius:20px}
#podRing button[aria-pressed=true]{background:#aff5e2;color:#043032;border-color:#aff5e2}
#voicePeaks{display:flex;flex-wrap:wrap;gap:3px 10px;font:11px/1.5 ui-monospace,monospace}
#voicePeaks span{white-space:nowrap}
#voicePeaks span::before{content:"";display:inline-block;margin-right:4px;width:5px;height:5px;border-radius:50%;background:currentColor;vertical-align:2px}
#podRing small{display:block;color:#92b3bc;font:11px/1.5 system-ui}
#podRing + .members{margin-top:8px}
#beamName::before{content:'TX  ';color:#8fffe1}#replyData:not(:empty)::before{content:'RX  ';color:#ffc27d}
#replyData{display:block;color:#ffd6a7;font-size:inherit;line-height:1.5}
@media(max-width:540px){#podRing{grid-template-columns:126px minmax(0,1fr);padding:10px 1px;gap:9px}
#podRing h3{letter-spacing:.02em;font-size:12px;margin-bottom:3px}
#podRing output{font-size:11px;line-height:1.55}
#podRing button{font-size:11px;padding:6px 8px}
#podRing small{font-size:10px}}
@media(max-width:760px) and (orientation:portrait){#acoustics:not([hidden]){top:18%;max-height:30dvh;left:6%;width:65vw;line-height:1.22}#acoustics:not([hidden]) #axes{max-height:4dvh}}
`;
const echoText=f=>f?'鱼鳔 #'+(f.id+1)+'　'+Math.round(f.bearing)%360+'° · '+f.range.toFixed(1)+' m · '+(1000*f.delay).toFixed(1)+' ms':'当前波束内无鱼鳔回波';
const readout=(m,names)=>names[m.member]+' · '+calls[m.action]+'　'+m.result+'　Q '+m.after.toFixed(2);
// Read the three bands in the existing spectrogram. Angle measures call time,
// radius follows each band peak and luminance encodes level relative to the
// strongest frame. This is a signal display for the game's fictional calls.
const bands=[[20,300,'#69fbd9'],[300,3000,'#7dcfff'],[3000,20000,'#eeacff']];
const sampleRate=44100,hop=512;
const fmt=hz=>hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
function analysisMap(a,rate=1){
 const width=sampleRate/(2*a.frames[0].length),maxima=[],rings=[];
 for(const [lo,hi,colour] of bands){
  let maximum=0,freq=0;
  const rows=a.frames.map(f=>{
   const end=Math.min(f.length,Math.ceil(hi/width));
   let k=Math.ceil(lo/width);
   for(let i=k+1;i<end;i++)if(f[i]>f[k])k=i;
   const left=f[k-1],mid=f[k],right=f[k+1];
   const delta=mid>left&&mid>right ? .5*(left-right)/(left-2*mid+right):0;
   const hz=(k+delta)*width*rate;
   if(mid>maximum){maximum=mid;freq=hz}
   return {hz,level:mid}
  });
  maxima.push(freq);rings.push({colour,rows,maximum})
 }
 const ref=Math.max(1e-10,...rings.map(r=>r.maximum));
 for(const ring of rings)for(const row of ring.rows){
  row.weight=Math.max(0,1+20*Math.log10(row.level/ref+1e-10)/50);
 }
 return {maxima,rings,rate,starts:a.starts.map(x=>x/rate)};
}
// Rasterise once per contact. Isolate the spectral artwork from the animated
// cursor so the game loop never recalculates an FFT or repaints hundreds of bins.
function wreath(map,mini){
 const image=document.createElement('canvas');image.width=image.height=mini?384:880;
 const extent=mini?1.32:1.56,scale=image.width/(extent*2);
 const g=image.getContext('2d');g.setTransform(scale,0,0,scale,image.width/2,image.height/2);
 g.lineCap='round';
 for(const [i,{rows,colour}] of map.rings.entries()){
  const r=1.03+i*(mini?.092:.135);
  g.strokeStyle=colour;g.fillStyle=colour;
  g.lineWidth=.005;g.globalAlpha=.31;g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
  for(const [j,{weight,hz}] of rows.entries()){
   if(!weight)continue;
   const a=tau*(j*hop+1024)/sampleRate-Math.PI/2;
   const height=Math.min(1,Math.max(0,Math.log(hz/bands[i][0])/Math.log(bands[i][1]/bands[i][0])));
   const tip=r+(mini?.067:.12)*(.15+.85*height);
   g.globalAlpha=.16+.84*weight;
   g.lineWidth=.007+.02*weight;
   g.beginPath();g.arc(0,0,tip,a-.03,a+.03);g.stroke();
   g.globalAlpha*=.72;g.lineWidth=.0065;
   g.beginPath();g.moveTo(r*Math.cos(a),r*Math.sin(a));g.lineTo(tip*Math.cos(a),tip*Math.sin(a));g.stroke();
  }
 }
 g.globalAlpha=.9;g.strokeStyle='#d8f9ff';g.lineWidth=.007;
 for(const onset of map.starts){
  const a=tau*onset*map.rate-Math.PI/2;
  g.beginPath();g.moveTo(Math.cos(a)*.98,Math.sin(a)*.98);g.lineTo(Math.cos(a)*extent*.977,Math.sin(a)*extent*.977);g.stroke();
 }
 return {image,extent}
}
function paint(g,r,angle,alpha,t,echoes,showLetters,art){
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
   g.fillText(calls[i],r*.7*Math.cos(a),r*.7*Math.sin(a),r*.49);
  }
 }
 const edge=art.extent*r;
 g.drawImage(art.image,-edge,-edge,2*edge,2*edge);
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
 root.innerHTML='<canvas id="callCompass" width="320" height="320" aria-label="以鲸首为前方的鱼鳔方位图"></canvas><div><h3>应答转盘　/　模拟鱼鳔</h3><output></output><div id="voicePeaks"></div><nav aria-label="协作方向"></nav><small></small></div>';
 $('channel').querySelector('.members').before(root);
 const dial=root.querySelector('canvas'),out=root.querySelector('output'),note=root.querySelector('small');
 const status=document.createElement('span');status.id='replyData';status.setAttribute('aria-live','polite');$('callData').after(status);
 let override=-1,reply=null,at=-1000;
 const previews=[];
 const peaks=$('voicePeaks');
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
  // The action preview uses a fixed 8 m call. Replies below use the real
  // contact range, timing and playback shift, including in silent mode.
  if(!previews[action]){
   const data=analysisMap(analyse(coda(action,8)));
   previews[action]={art:wreath(data,true),maxima:data.maxima};
  }
  const preview=previews[action];
  peaks.replaceChildren(...preview.maxima.map((hz,i)=>{
   const span=document.createElement('span');span.style.color=bands[i][2];span.textContent=fmt(hz);return span
  }));
  const g=dial.getContext('2d');g.setTransform(2,0,0,2,160,160);g.clearRect(-80,-80,160,160);paint(g,59,action,1,0,echo.slice(0,40),true,preview.art);
  g.fillStyle='#e3fff8';g.textAlign='center';g.textBaseline='middle';g.font='500 11px system-ui';g.fillText(override<0?'自选':calls[action],0,-7,40);
  g.font='10px monospace';g.fillStyle='#a1c9d3';g.fillText('Q '+o.values[action].toFixed(2),0,9)
 }
 function answer(member){
  const echoes=soundings(),m=s.eco.pod[member],source=scene?.emitter()||{x:0,y:0,z:0};
  const x=m.x-source.x,y=m.y-source.y,z=m.z-source.z,r=Math.hypot(x,y,z);
  const plan=beginReply(s,member,echoes,override);
  const a=coda(plan.action,r),decoded=analyse(a);
  if(!s.silent)soundCall(audio,a,r,z/Math.max(.1,r),s.lensField?.shift||0,true);
  const target=echoes.find(e=>e.id===plan.prey);
  const data=analysisMap(decoded,1+(s.lensField?.shift||0));
  const profile=describe(s,member),bearing=Math.atan2(z,x);
  reply={...data,art:wreath(data,false),range:r,echoMs:2000*r/waterProfile(s).speed,bearing,profile,
    oxygen:m.oxygen,member,action:plan.action,echoes:echoes.slice(0,36)};at=s.time;
  status.textContent=profile.name+' 应答 · '+calls[decoded.role]+'　'+(s.collect?'协作采集':echoText(target))+
   '　峰值 '+data.maxima.map(fmt).join(' · ');
  status.dataset.bandPeaks=data.maxima.map(Math.round).join(',');
  status.dataset.bearing=(bearing*360/tau).toFixed(1);status.dataset.delay=reply.echoMs.toFixed(1);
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
  const narrow=w<=760&&h>=w&&!$('acoustics').hidden;
  const r=narrow?Math.min(w*.192,h*.102):Math.min(w,h)*.205;
  const phase=compact.matches?0:elapsed*2.6,pulse=reply.starts.reduce((v,d)=>elapsed<d?v:Math.max(v,Math.exp((d-elapsed)*12)),0);
  const radius=r*(1+(compact.matches?0:.045*pulse)),alpha=Math.min(1,(2.9-elapsed)*1.6);
  g.save();g.translate(w*(narrow?.435:.5),(narrow?.638:.49)*h);
  paint(g,radius,reply.action,alpha,phase,reply.echoes,false,reply.art);
  g.globalAlpha=alpha;
  // A white sweep follows the reply once. A gold diamond marks the
  // responding whale's bearing relative to the transmitting melon.
  const progress=elapsed*reply.rate;
  if(!compact.matches&&progress<1){
   g.save();g.rotate(progress*tau);g.strokeStyle='#e4fdff';g.shadowBlur=7;g.shadowColor='#68f4ff';
   g.lineWidth=1.5;g.beginPath();g.moveTo(0,-radius*.91);g.lineTo(0,-radius*1.47);g.stroke();
   for(const [i,ring] of reply.rings.entries()){
    const row=ring.rows[Math.round((progress*sampleRate-1024)/hop)];
    if(!row?.weight)continue;
    g.fillStyle=ring.colour;g.beginPath();g.arc(0,-radius*(1.06+i*.135),1.2+row.weight*2.8,0,tau);g.fill();
   }
   g.restore();
  }
  g.save();g.rotate(reply.bearing);g.fillStyle='#ffdc98';
  g.beginPath();g.moveTo(0,-radius*.95);g.lineTo(4,-radius*.83);g.lineTo(0,-radius*.77);g.lineTo(-4,-radius*.83);g.closePath();g.fill();g.restore();
  const label=reply.profile,large=r>=115;
  g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#03101bdc';g.beginPath();g.arc(0,0,r*.59,0,tau);g.fill();
  g.fillStyle='#defbf7';g.font='500 '+(large?14:11)+'px system-ui';
  g.fillText(label.name+' · '+calls[reply.action],0,large?-29:-18,r*.93);
  g.fillStyle='#ffdc98';g.font=(large?12:10)+'px monospace';
  const degrees=Math.round(reply.bearing*360/tau);
  g.fillText((degrees>0?'+':'')+degrees+'°  '+reply.range.toFixed(1)+' m',0,large?-9:0,r*1.02);
  g.fillStyle='#a0eadc';
  g.fillText('↔ '+reply.echoMs.toFixed(1)+' ms',0,large?10:16,r*.95);
  if(large)g.fillText(label.sex+' '+label.age+' 岁  O₂ '+Math.round(reply.oxygen)+'%',0,30,r*.94);
  // Frequency labels are paired with the ring colours, from inside out.
  g.font=(large?12:10)+'px monospace';
  reply.maxima.forEach((hz,i)=>{
   const x=(i-1)*Math.min(86,r*.95),y=radius*1.59;
   g.fillStyle='#020c17c9';g.fillRect(x-Math.min(42,r*.46),y-9,Math.min(84,r*.92),18);
   g.fillStyle=bands[i][2];g.fillText(fmt(hz),x,y,Math.min(80,r*.89));
  });
  g.restore();
 }
 return {refresh,answer,update,draw,active:()=>!!reply&&s.time-at>=0&&s.time-at<2.9,
  directed(ray){const echo=soundings(ray);return echo.length?echoText(echo[0]):''},
  cancel(){reply=null;status.textContent='';delete status.dataset.reply},
  settle(){if(s.eco.order)assessReply(s,soundings(),true)}};
}
