// The field is an angular diagram. Rendering on its own backing store keeps
// the large, registered CT mesh still while the travelling mode is visible.
const labels={
 en:['Wave field','Unfold','Orbit','Pause','Play','Phase','A travelling wave around the jaw. Illustrative only.','Off'],
 zh:['环向波场','展开','环绕','暂停','播放','相位','颌骨周围的行波示意，与实测应力分开显示。','关闭'],
 de:['Wellenfeld','Abrollen','Umlauf','Pause','Start','Phase','Schematische Wanderwelle um den Kiefer.','Aus'],
 it:['Onde','Sviluppo','Orbita','Pausa','Avvia','Fase','Onda progressiva illustrativa attorno alla mascella.','Off'],
 el:['Κύμα','Ανάπτυξη','Τροχιά','Παύση','Έναρξη','Φάση','Σχηματική απεικόνιση κύματος γύρω από τη γνάθο.','Εκτός']
};
const tau=Math.PI*2;
export function jawField(host,orbit){
 const panel=document.createElement('div'),canvas=document.createElement('canvas'),info=document.createElement('div');
 canvas.className='jaw-field-plot';canvas.setAttribute('aria-hidden','true');
 host.prepend(canvas);panel.className='jaw-field-controls';info.className='jaw-field-readout';
 panel.innerHTML='<button type="button" data-mode></button><button type="button" data-pause></button><label><span></span><input type="range" min="0" max="100" value="0" step="1"></label><button type="button" data-orbit></button>';
 info.innerHTML='<span></span><output></output>';
 host.append(info,panel);
 const q=k=>panel.querySelector(k),g=canvas.getContext('2d'),mode=q('[data-mode]'),pause=q('[data-pause]'),flat=q('input'),spin=q('[data-orbit]');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let on=true,playing=!reduce.matches,rotating=false,active=false,archive=false,phase=.4,prior=0,frame=0;
 let pulse=null,drag=null;
 // Only the model canvas can launch this illustrative mode. Form controls,
 // zoom gestures, the registration plate and measured stress stay independent.
 host.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){drag=null;return}
  if(e.target.tagName==='CANVAS'&&e.target!==canvas&&e.button===0&&!archive)
   drag={x:e.clientX,y:e.clientY,id:e.pointerId,length:0};
 },true);
 host.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  drag.length+=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY
 },true);
 host.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const length=drag.length;drag=null;
  if(length<6||!on||archive||!playing||reduce.matches)return;
  const rect=host.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  pulse={t:0,azimuth:Math.atan2(x-width*.5,height*.465-y),power:Math.min(1,.48+length/(width*.7))};
  host.dataset.waveReleases=String(Number(host.dataset.waveReleases||0)+1);queue()
 },true);
 for(const event of ['lostpointercapture','pointercancel'])host.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null},true);
 let label=labels.en,width=0,height=0,energy=.65;
 const angular=(a,t)=>Math.sin(a*5-t)+.46*Math.sin(9*a+t*2)+.22*Math.cos(13*a-3*t);
 function paint(){
  if(!on||archive||!width||!height)return;
  const swell=pulse?Math.sin(Math.PI*pulse.t/2.75)**2*pulse.power:0;
  const w=width,h=height,s=Math.min(w,h),cx=.5*w,f=flat.valueAsNumber/100;
  const spreadFraction=f+(1-f)*swell*.52,cy=(.465+.298*spreadFraction**3)*h;
  const bend=(1-spreadFraction)*Math.PI,rad=.37*s,n=w<500?232:380;
  const wavePhase=phase*3,rotation=phase*.5;
  g.clearRect(0,0,w,h);g.lineJoin='round';
  // Develop a circular arc onto a straight line, keeping equal angular samples.
  // sinc and the half-angle form remain well-conditioned throughout unrolling.
  function pos(t,q){
   const a=t*bend,theta=t*Math.PI,k=Math.abs(a)<.0001?1:Math.sin(a)/a;
   const spread=rad*(1-spreadFraction)+w*.465*spreadFraction/Math.PI;
   // Bound the developed arc to the viewport while its ends spread laterally.
   const halfSpan=bend<.0001?spread*Math.PI:Math.PI*spread*Math.sin(Math.min(bend,Math.PI/2))/bend;
   const scale=Math.min(1,(w*.485-s*.115*(1-f*f))/halfSpan);
   const v=angular(theta,wavePhase+q*.33);
   let motion=0;
   if(pulse){
    const offset=theta-pulse.azimuth;
    const d=Math.abs(Math.atan2(Math.sin(offset),Math.cos(offset)))-pulse.t*1.84+.017*q;
    motion=.077*s*pulse.power*Math.exp(-4.8*d*d)*Math.cos(9*d)*Math.min(1,8*pulse.t);
   }
   const delta=motion+q*s*(.0078-.0014*f)+v*energy*s*(.017+.020*f);
   const x=t*Math.PI*spread*k*scale;
   const y=bend<.0001?0:2*Math.PI*spread*Math.sin(.5*a)**2/bend;
   return [cx+x+delta*Math.sin(a),cy+y-rad*(1-spreadFraction)-delta*Math.cos(a)];
  }
  for(let j=-10;j<=10;j++){
   g.beginPath();
   for(let i=0;i<=n;i++){const [x,y]=pos(2*i/n-1,j);if(i)g.lineTo(x,y);else g.moveTo(x,y)}
   g.strokeStyle=j===0?'#8bf6ed99':'rgba(96,203,203,'+(.22-.014*Math.abs(j))+')';
   g.lineWidth=j===0?1.15:.72;g.stroke()
  }
  for(let j=0;j<144;j++){
   const t=2*j/144-1,[x,y]=pos(t,12),[u,v]=pos(t,j%12?12.32:13.4);
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=j%12?1:1.35;g.strokeStyle=j%12?'#96e3dd5c':'#ffdb82c9';g.stroke();
  }
  for(let j=0;j<6;j++){
   const t=((rotation/tau+j/6)%1)*2-1;
   const [x,y]=pos(t,0),r=j===0?4:2.2;
   g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=j===0?'#ffca68':'#a9fff1';
   g.shadowColor=g.fillStyle;g.shadowBlur=9;g.fill();g.shadowBlur=0
  }
  info.lastChild.textContent=label[5]+'  '+String(Math.floor(phase*180/Math.PI)%360).padStart(3,'0')+'°';
  host.dataset.fieldPhase=String(Math.floor(phase*180/Math.PI)%360);
 }
 function sync(){
  label=labels[document.documentElement.lang.split('-')[0]]||labels.en;
  mode.textContent=label[0]+(on?'':' · '+label[7]);mode.setAttribute('aria-pressed',String(on));
  pause.textContent=label[playing?3:4];pause.disabled=!on&&!rotating;
  q('label span').textContent=label[1];flat.disabled=!on;
  spin.textContent=label[2];spin.setAttribute('aria-pressed',String(rotating));
  info.firstChild.textContent=label[6];info.hidden=canvas.hidden=!on||archive;
  panel.hidden=archive;paint();queue();
 }
 function queue(){
  if(frame||!active||archive||!playing||document.hidden||(!on&&!rotating))return;
  frame=requestAnimationFrame(t=>{
   frame=0;if(!active||archive||!playing||document.hidden)return;
   if(t-prior>32){
    const dt=prior?Math.min(.07,(t-prior)*.001):0;prior=t;phase=(phase+.82*dt)%(tau*2);
    if(pulse&&(pulse.t+=dt)>2.75)pulse=null;
    if(rotating)orbit(dt*.27);paint()
   }
   queue()
  });
 }
 function size(){
  width=host.clientWidth;height=host.clientHeight;
  const d=Math.min(2,window.devicePixelRatio||1.5);
  canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);g.setTransform(d,0,0,d,0,0);paint()
 }
 mode.onclick=()=>{on=!on;pulse=null;sync()};
 spin.onclick=()=>{rotating=!rotating;if(rotating)playing=true;sync()};
 pause.onclick=()=>{playing=!playing;sync()};
 flat.oninput=()=>{host.dataset.unfold=flat.value;paint()};
 panel.addEventListener('keydown',e=>e.stopPropagation());
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new ResizeObserver(size).observe(host);
 new IntersectionObserver(([e])=>{active=e.isIntersecting;prior=0;queue()}).observe(host);
 document.addEventListener('visibilitychange',()=>{prior=0;queue()});
 reduce.addEventListener('change',()=>{if(reduce.matches){rotating=playing=false;sync()}});
 sync();size();
 return {
  lock(v){if(archive===v)return;archive=v;if(v){rotating=false;pulse=null;drag=null}sync()},
  stop(){rotating=false;sync()},
  energy(value){energy=.42+.42*Math.max(0,Math.min(1,value));paint()}
 };
}
