import './glyphs.js';
import {acoustics} from './resonance.mjs';
const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const captions=['Anemo','Cuius huius multiversi','Il silentium ultimus','Ea attenuationias ineluctabilias il silentium adumbrent.'];
export function perception(voyage,scene,notice,audio,open,active){
 const {s}=voyage,canvas=$('senses'),g=canvas.getContext('2d');
 const echoRoom=acoustics(voyage,audio,notice);
 const known=new Set(),unlocked=new Set(),echoes=[],trace=[];
 let cameraDrag=null,playTime=-10,processed=-10,lastPulse=-5,deep=false,oldRewind=false,after=-10;
 let language=false,outline=false;
 function click(dt,range,pan,level){
  const [ctx,bus]=audio();if(!ctx||!bus||ctx.state!=='running')return;
  const rate=ctx.sampleRate,buf=ctx.createBuffer(1,Math.ceil(rate*.013),rate),w=buf.getChannelData(0);
  // Gaussian pulse from the original clickPulse kernel. Time expanded for
  // speakers. Modelled 15 / 50 kHz centres are never output as ultrasound.
  const freq=(s.deep?15000:50000)/13*(1+(s.lensField?.shift||0));
  for(let j=0;j<w.length;j++){
   const t=(j/rate-.006)*tau*freq/2.6;
   w[j]=Math.cos(2.6*t)*Math.exp(-t*t/1.2)*level/(1+range/180);
  }
  const n=ctx.createBufferSource(),p=ctx.createStereoPanner();p.pan.value=pan;n.buffer=buf;n.connect(p).connect(bus);n.start(ctx.currentTime+dt);
 }
 function pulse(){
  if(s.rewind)return;
  echoRoom.excite(scene?.emitter()||{x:2.61,y:.24,z:0});
  s.sonar=0;lastPulse=s.time;known.add('echo');echoes.length=0;
  const c=1449+4.6*s.envTemp-.055*s.envTemp**2+.016*s.depth;
  const add=(distance,angle,k)=>{
   const t=2*distance/c;if(t>=2.85)return;
   echoes.push({t,angle,distance,k});
   if(k<3)click(t,distance,Math.sin(angle),.68);
  };
  click(0,0,0,.86);
  add(Math.max(1,s.bottom-s.depth),Math.PI,0);
  if(s.pod)for(const p of s.eco.pod)add(Math.hypot(p.x,p.y,p.z),Math.atan2(p.z,p.x),1);
  const fish=scene?.fish||[];
  for(let i=0;i<(s.river?54:s.deep?70:fish.length);i+=4){
   const f=fish[i];if(!Number.isFinite(f?.x))continue;
   add(Math.hypot(f.x,f.y,f.z),Math.atan2(f.z,f.x),i===0?2:3);
  }
  if(s.deep)known.add('abyss');
 }
 function pod(){
  if(s.kelp>.32&&s.pod){
   if(s.time-playTime>1.8){s.crystals=Math.min(5,s.crystals+1);playTime=s.time;known.add('kelp');notice('鲸群接住了一枚海藻环　·　回声晶体 '+s.crystals);pulse()}
  }else{s.pod=!s.pod;notice(s.pod?'鲸群靠近了':'鲸群游向远处');if(s.pod)pulse()}
 }
 const views=['伴游','跟随','感知','环视 · 拖动'];
 function camera(){s.reefDetail=false;s.view=(s.view+1)%4;notice(views[s.view]);$('view').textContent=views[s.view].split(' ')[0]}
 const branches=[
  ['记忆','丝线','回溯一次','rewind','潮痕','保留上一道航迹的余光'],
  ['神经','方向','发出声呐','echo','双耳','展开回声方向与距离'],
  ['语言','呼声','在巨藻之间与鲸群传环','kelp','Anemo','在跃迁时浮现 Aaineae 原文'],
  ['循环','呼吸','完成一次水面换气','air','温跃','在内圈显示水温'],
  ['演化','深潜','在 700 米以下发出声呐','abyss','远祖','把深海环形感知带回浅水']
 ];
 function tree(){
  const root=$('branches');root.replaceChildren();
  for(const [a,b,c,k,l,help] of branches){
   const row=document.createElement('button'),found=known.has(k),on=unlocked.has(k);
   row.disabled=!found;row.setAttribute('aria-pressed',String(on));
   const text=document.createElement('span');text.textContent=a+'　─　'+b+'　─　'+(found?l:'◌');
   const sub=document.createElement('small');sub.textContent=found?(on?'已启用 · ':'开启 · ')+help:c;
   row.append(text,sub);row.onclick=()=>{on?unlocked.delete(k):unlocked.add(k);tree()};root.append(row);
  }
  $('crystal').textContent='晶体 '+s.crystals+' / 5　·　已感知 '+known.size+' / 5';
 }
 function process(){
  if(s.crystals<2){notice('先在巨藻海域传环两次');return}
  s.crystals-=2;processed=s.time;s.skin=1;pulse();notice('两枚晶体合成了透光薄膜　·　持续 30 秒');
 }
 function choose(k){
  if(k==='KeyF')pulse();
  if(k==='KeyC')camera();
  if(k==='KeyG')pod();
  if(k==='KeyX')process();
  if(k==='KeyN'){tree();open('evolution')}
 }
 for(const [id,k] of Object.entries({sense:'KeyF',view:'KeyC',kin:'KeyG',nodes:'KeyN',weave:'KeyX'}))$(id).onclick=()=>{active();choose(k)};
 $('aa').onchange=e=>{language=e.target.checked;notice(language?captions[0]:'风')};
 $('photo').disabled=reduced.matches;
 $('photo').onchange=e=>{outline=e.target.checked&&!reduced.matches};
 for(const b of document.querySelectorAll('[data-zone]'))b.onclick=()=>{
  if(voyage.travel(b.dataset.zone)){active();$('atlas').close();trace.length=0;echoes.length=0;notice(b.textContent)}
  else $('nav').textContent='暂未找到可通行海域，请在回溯结束后重试。'
 };
 const sea=$('sea');
 sea.onpointerdown=e=>{if(!s.relicFocus&&s.view===3){cameraDrag=[e.clientX,e.clientY,...s.orbit];sea.setPointerCapture(e.pointerId)}};
 sea.onpointermove=e=>{if(cameraDrag){active();s.orbit=[cameraDrag[2]+(e.clientX-cameraDrag[0])*.009,clamp(cameraDrag[3]+(e.clientY-cameraDrag[1])*.007,-1.25,1.25)]}};
 sea.onlostpointercapture=sea.onpointerup=()=>cameraDrag=null;
 let lastAge=s.age;
 function update(){
  echoRoom.draw();
  if(s.breaths)known.add('air');
  if(s.rewind){known.add('rewind');lastPulse=-5}
  if(!s.rewind&&oldRewind){after=s.time;echoes.length=0}
  oldRewind=s.rewind;
  if(s.deep&&(!deep||s.time-lastPulse>2.55))pulse();
  deep=s.deep;
  if(lastAge!==s.age&&(language||unlocked.has('kelp')))notice(captions[Math.abs(s.age/100)%captions.length]);lastAge=s.age;
  if(s.time>=processed&&s.time-processed<30)s.skin=Math.max(.82,s.skin);
  if(!s.rewind&&(!trace.length||s.time-trace.at(-1).t>.09)){
   trace.push({t:s.time,d:s.depth,a:s.heading,w:s.roll});if(trace.length>120)trace.shift()
  }
  if(!s.rewind)while(trace.at(-1)?.t>s.time)trace.pop();
  const w=innerWidth,h=innerHeight,dpr=Math.min(1.6,devicePixelRatio);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const age=s.time-after,fx=outline&&!reduced.matches&&age>=0&&age<3;
  if(fx){g.fillStyle=age<.65?'#02050a':'#f2ffff';g.globalAlpha=.14*Math.sin(Math.PI*Math.min(1,age/1.45))**2;g.fillRect(0,0,w,h)}
  g.globalAlpha=1;
  if(s.rewind||unlocked.has('rewind')||fx){
   for(let b=-1;b<=1;b++){
    g.beginPath();
    for(let i=0;i<trace.length;i++){
     const p=trace[i],u=(s.time-p.t)/10;
     const x=w*.48-w*.36*u+Math.sin(p.a-s.heading)*w*.09,y=h*.54+clamp((p.d-s.depth)*1.6,-.18*h,.18*h)+b*(4+p.w*4)+9*Math.sin(i*.1+b*.61);
     g.lineTo(x,y);
     if(fx&&i%6===0){g.fillStyle='#deffff';g.fillRect(x-1,y-1,2,2)}
    }
    g.strokeStyle=s.rewind?'#c1fffaaa':'#9afff649';g.lineWidth=b?.6:1.1;g.stroke()
   }
  }
  const full=s.deep||unlocked.has('abyss');
  if(full||s.sonar<2.5||s.rewind||fx){
   const r=Math.min(w,h)*(full?.262:.209);
   g.save();g.translate(w*.5,h*.49);g.strokeStyle='#b9f8ed';g.fillStyle='#c9fff9';g.lineWidth=.85;
   for(let k=0;k<28;k++){
    const a=tau*k/28+s.heading*.26;
    drawSeaGlyph(g,k,r*Math.sin(a),-r*Math.cos(a),Math.max(8,r*.072),a,reduced.matches?.54:.49+.24*Math.sin(2*s.time+k*1.28))
   }
   g.globalAlpha=.24;
   for(const scale of [.82,1.1]){g.beginPath();g.arc(0,0,r*scale,0,tau);g.stroke()}
   for(const e of echoes){
    const elapsed=s.sonar-e.t;if(elapsed<0||elapsed>2.05)continue;
    const rr=r*(.21+.55*Math.log1p(e.distance)/Math.log(2201)),x=Math.sin(e.angle)*rr,y=-Math.cos(e.angle)*rr;
    g.globalAlpha=.86*(1-elapsed/2.05);g.beginPath();g.arc(x,y,e.k<2?3.3:1.6,0,tau);g.fill();
    if(unlocked.has('echo')&&e.k<2)g.fillText(Math.round(e.distance)+' m',x+8,y-2)
   }
   g.restore()
  }
  const format=(x,dirs)=>Math.abs(x).toFixed(2)+'°'+dirs[+(x<0)];
  $('position').textContent=format(s.lat,'NS')+'  '+format(s.lon,'EW')+'   ·   '+s.speed.toFixed(1)+' m/s'+(s.river?'   ·   河道':s.shelf?'   ·   巨藻林':'');
  $('loop').textContent=(full?'内循环　':'')+(s.sonar<2.5||full?(s.deep?'15':'50')+' kHz　':'')+'晶体 '+s.crystals+(unlocked.has('air')?'　'+s.envTemp.toFixed(1)+' °C':'')+(s.charge?'　蓄力 '+Math.round(s.charge*100)+'%':'');
 }
 return {update,choose,pulse};
}
