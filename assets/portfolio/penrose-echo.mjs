// Scalar, damped graph wave. Absence of links outside the free rim gives a
// reflecting termination. The graph and the oscillator state rotate together.
const tau=2*Math.PI,clip=x=>Math.max(0,Math.min(1,x));
const palette=[
 ['#ffcb72','#80efff','#ce93ff','#fffadd'],
 ['#7ce5ed','#4c83f9','#b2ffff','#ddffff'],
 ['#ff94cd','#fd995e','#b088ff','#ffedd0']
];
export function plateEcho(vertices,triangles,options){
 const count=vertices.length,adj=Array.from({length:count},()=>new Set());
 for(const {u,v,w} of triangles)for(const [a,b] of [[u,v],[v,w],[w,u]]){adj[a].add(b);adj[b].add(a)}
 const links=adj.map(a=>[...a]),h=new Float32Array(count),v=new Float32Array(count);
 let step=0,src=-1,weights;
 function excite(origin){
  if(src<0){v.fill(0);h.fill(0)}
  src=origin;step=0;
  weights=links.map((row,i)=>{
   const a=vertices[i],w=row.map(j=>{const b=vertices[j];return 1/((a.x-b.x)**2+(a.y-b.y)**2+((a.z||0)-(b.z||0))**2)});
   const sum=w.reduce((t,x)=>t+x,0);return w.map(x=>x/sum)
  });
  // A zero-net-velocity impulse avoids excitation of the rigid translation mode.
  v[src]+=2.6;for(const j of links[src])v[j]-=2.6/links[src].length;
 }
 function advance(distance){
  const goal=Math.floor(distance*39);
  // Bound catch-up if a hidden tab is restored.
  step=Math.max(step,goal-12);
  const damp=1-(.002+.026*(1-options.sustain));
  while(step<goal){
   for(let i=0;i<count;i++){
    let sum=0;const row=links[i],w=weights[i];
    for(let k=0;k<row.length;k++)sum+=w[k]*h[row[k]];
    v[i]=(v[i]+.75*(sum-h[i]))*damp
   }
   for(let i=0;i<count;i++)h[i]+=v[i];
   step++;
  }
 }
 function paint(g,w,R,mode){
  const c=palette[options.color],amount=options.strength*w.envelope;
  g.save();g.globalCompositeOperation='lighter';
  // Paint in projected triangle space, leaving the background entirely untouched.
  let luminance=0;
  for(const {u,v:j,w:k} of triangles){
   const a=vertices[u],b=vertices[j],d=vertices[k];
   const value=(h[u]+h[j]+h[k])/3;
   const intensity=clip(6*Math.abs(value))*amount;
   luminance+=intensity;
   if(intensity<.03)continue;
   g.beginPath();g.moveTo(a.X,a.Y);g.lineTo(b.X,b.Y);g.lineTo(d.X,d.Y);g.closePath();
   g.fillStyle=value>0?c[0]:c[2];g.globalAlpha=intensity*(mode==='curvature'?.08:.27);g.fill();
   if(intensity>.25){g.strokeStyle=value>0?c[3]:c[1];g.lineWidth=.82;g.globalAlpha=intensity*.58;g.stroke()}
  }
  for(let i=0;i<count;i++){
   const a=vertices[i],power=clip((Math.abs(h[i])-.085)*4)*amount;
   if(power<.12)continue;
   const r=Math.min(R*.033,7)*power;g.globalAlpha=power*.83;g.fillStyle=h[i]>0?c[3]:c[1];
   g.beginPath();g.moveTo(a.X-r,a.Y);g.lineTo(a.X-.8,a.Y-.8);g.lineTo(a.X,a.Y-r*1.35);g.lineTo(a.X+.8,a.Y-.8);g.lineTo(a.X+r,a.Y);g.lineTo(a.X+.8,a.Y+.8);g.lineTo(a.X,a.Y+r*1.35);g.lineTo(a.X-.8,a.Y+.8);g.fill()
  }
  g.restore();return luminance
 }
 return {excite,advance,paint,clear(){src=-1;h.fill(0);v.fill(0)},h};
}
export function nova(g,w,x,y,r,options){
 const c=palette[options.color],d=w.head,bright=w.envelope*options.strength*clip(d*3.5)*Math.exp(-.34*Math.max(0,d-1.9));
 if(bright<.005)return;
 g.save();g.translate(x,y);g.globalCompositeOperation='lighter';
 const scale=r*(.92+Math.min(d,3)*.27);
 const rim=g.createRadialGradient(0,0,0,0,0,scale*1.58);
 rim.addColorStop(0,'#07102100');rim.addColorStop(.44,c[1]+'15');rim.addColorStop(.63,c[2]+'80');rim.addColorStop(.7,c[0]+'40');rim.addColorStop(1,c[2]+'00');
 g.globalAlpha=.72*bright;g.fillStyle=rim;g.fillRect(-2*scale,-2*scale,4*scale,4*scale);
 // Fixed azimuths and launch speeds keep filaments coherent across frames.
 for(let k=0;k<310;k++){
  const u=(k*.61803398875)%1,a=tau*u+.04*w.hand*d,seed=.5+.5*Math.sin(k*77.231);
  const q=.52+.37*Math.cos(a*5+w.hand*.45*d)+.18*Math.sin(13*a-1.4*d);
  const start=r*(.84+.28*seed),end=start+r*(.18+1.4*seed*seed)*(.18+.59*clip(d*.82))*(.74+q*.56);
  const ca=Math.cos(a),sa=Math.sin(a),bend=w.hand*(.035+seed*.08)*Math.sin(a*3+d);
  g.globalAlpha=(.085+.53*seed*seed)*bright;g.strokeStyle=c[k%3];g.lineWidth=k%13?.55:1.25;
  g.beginPath();g.moveTo(ca*start,sa*start);g.quadraticCurveTo((ca-bend*sa)*(start+end)*.5,(sa+bend*ca)*(start+end)*.5,ca*end,sa*end);g.stroke();
  if(k%3===0){const t=(seed+.12*d)%1,rr=start+(end-start)*t;g.fillStyle=c[3];g.globalAlpha=bright*Math.sin(Math.PI*t)**2;g.fillRect(rr*ca,rr*sa,1.6,1.6)}
 }
 for(let j=0;j<9;j++){
  const rr=r*(.97+.44*(d%3.7)-.019*j);
  g.globalAlpha=.28*bright*(1-j*.095)*Math.sin(Math.PI*(d%3.7)/3.7);g.strokeStyle=c[j%3];g.lineWidth=j?.7:1.5;
  g.beginPath();
  for(let k=0;k<=210;k++){
   const a=tau*k/210,v=rr*(1+.056*Math.cos(5*a+d)+.016*Math.sin(13*a-2*d)+.009*Math.sin(31*a+j*.38));
   g.lineTo(v*Math.cos(a),v*Math.sin(a))
  }g.closePath();g.stroke()
 }
 g.restore()
}
const texts={
 en:['Waves','Pulse','Wave settings','Plate resonance','Background supernova','Speed','Persistence','Intensity','Colour','Solar gold','Glacial blue','Rose nebula','Close','Echo'],
 zh:['波场','激发','波场设置','图版共振','背景超新星','波速','余振','强度','色谱','日冕金','冰川蓝','星云粉','关闭','回波'],
 de:['Wellen','Impuls','Welleneinstellungen','Plattenresonanz','Supernova im Hintergrund','Tempo','Nachhall','Intensität','Farbe','Sonnengold','Eisblau','Rosanebel','Schließen','Echo'],
 el:['Κύματα','Παλμός','Ρυθμίσεις κυμάτων','Συντονισμός πλάκας','Υπερκαινοφανής στο φόντο','Ταχύτητα','Διάρκεια','Ένταση','Χρώμα','Ηλιακό χρυσό','Γαλάζιο','Ροζ νεφέλωμα','Κλείσιμο','Ηχώ']
};
export function settings(root,options,fire,refresh){
 const t=texts[document.documentElement.lang.slice(0,2)]||texts.en;
 const bar=document.createElement('div');bar.className='echo-tools';
 bar.innerHTML='<button type="button" data-fire>'+t[1]+'</button><button type="button" aria-expanded="false" aria-controls="wave-controls" data-waves>'+t[0]+' <span aria-hidden="true">＋</span></button>';
 root.querySelector('.penrose-control').insertBefore(bar,root.querySelector('.penrose-hint'));
 const panel=document.createElement('div');panel.className='echo-panel';panel.id='wave-controls';panel.hidden=true;
 panel.innerHTML='<div><strong>'+t[2]+'</strong><button type="button" data-close aria-label="'+t[12]+'">×</button></div><label><input type="checkbox" name="plate">'+t[3]+'</label><label><input type="checkbox" name="back">'+t[4]+'</label>'+['speed','sustain','strength'].map((k,i)=>'<label class="echo-knob">'+t[5+i]+'<output></output><input name="'+k+'" type="range" min="'+[.45,0,.15][i]+'" max="'+[2.4,1,1.5][i]+'" step=".05"></label>').join('')+'<label>'+t[8]+'<select name="color">'+t.slice(9,12).map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')+'</select></label><button data-pulse type="button">'+t[1]+'</button>';
 const geo={en:['Tile density','Coarse','Classic','Fine','Spin'],zh:['铺砌密度','疏','标准','密','自转'],de:['Kacheldichte','Grob','Standard','Fein','Drehung'],el:['Πυκνότητα','Αραιή','Κλασική','Πυκνή','Περιστροφή']}[document.documentElement.lang.slice(0,2)]||['Tile density','Coarse','Classic','Fine','Spin'];
 panel.querySelector('[data-pulse]').insertAdjacentHTML('beforebegin','<label>'+geo[0]+'<select name="detail">'+geo.slice(1,4).map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+'</select></label><label class="echo-knob">'+geo[4]+'<output></output><input name="spin" type="range" min="-18" max="18" step="1"></label>');
 root.append(panel);
 const trigger=bar.querySelector('[data-waves]'),close=panel.querySelector('[data-close]'),fields=[...panel.querySelectorAll('input,select')];
 const key='liveorca.penrose.v2',defaults={...options};
 function toggle(open){panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open)close.focus({preventScroll:true});else trigger.focus({preventScroll:true})}
 const sync=()=>{for(const el of fields){
  if(el.type==='checkbox')el.checked=options[el.name];else el.value=options[el.name];
  if(el.type==='range')el.previousElementSibling.value=el.name==='spin'?el.value+'°/s':el.name==='speed'?Number(el.value).toFixed(2)+'×':Math.round(100*el.value)+'%'
 }root.dataset.plate=options.plate?'on':'off';root.dataset.background=options.back?'on':'off'};
 function save(){sync();try{localStorage.setItem(key,JSON.stringify(options))}catch{}}
 try{const stored=JSON.parse(localStorage.getItem(key));if(stored)for(const el of fields){
  const v=stored[el.name];if(el.type==='checkbox'&&typeof v==='boolean')options[el.name]=v;
  else if(el.type==='range'&&Number.isFinite(v))options[el.name]=Math.max(+el.min,Math.min(+el.max,v));
  else if((el.name==='color'||el.name==='detail')&&[0,1,2].includes(v))options[el.name]=v
 }}catch{}
 if(!options.plate&&!options.back)options.plate=true;sync();
 trigger.onclick=()=>toggle(panel.hidden);close.onclick=()=>toggle(false);bar.querySelector('[data-fire]').onclick=fire;
 panel.querySelector('[data-pulse]').onclick=()=>{toggle(false);fire()};
 panel.oninput=e=>{
  const el=e.target;options[el.name]=el.type==='checkbox'?el.checked:+el.value;
  if(!options.plate&&!options.back)options[el.name==='back'?'plate':'back']=true;
  save();refresh()
 };
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();toggle(false)}});
 root.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!bar.contains(e.target))toggle(false)});
 return ()=>{Object.assign(options,defaults);save();panel.hidden=true;trigger.setAttribute('aria-expanded','false')}
}
