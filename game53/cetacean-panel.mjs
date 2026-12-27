import {describe} from './pod.mjs';

const css=`
#sea{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
#cetacean{padding:0;width:min(434px,94vw);max-height:94dvh;overscroll-behavior:contain;border:1px solid #95d7d757;border-radius:19px;background:radial-gradient(ellipse at 48% 24%,#164755,#092838 52%,#061b2a);font:14px/1.4 system-ui;color:#effffd;font-variant-numeric:tabular-nums}
#cetacean::backdrop{background:#02121e88;backdrop-filter:blur(4px)}
#cetacean article{padding:clamp(16px,5vw,26px)}
#cetacean h2{margin:10px 0 0;letter-spacing:0;font:normal 36px/1.15 Georgia,serif;overflow-wrap:anywhere}
#cetacean .cpTag{font:11px/1.4 ui-monospace,monospace;letter-spacing:.12em;color:#9cead7;text-transform:uppercase}
#cetacean .cpBio{display:flex;align-items:end;justify-content:space-between;gap:10px}
#cetacean .cpBio div:last-child{text-align:right;color:#c0dce1;font-size:13px}
#cetacean .cpBio i{display:block;font:italic 16px/1.65 Georgia,serif;color:#d9f6f4}
#cetacean .cpPlate{display:block;width:100%;max-height:19dvh;margin:7px 0}
#cetacean .cpMetrics{margin:8px 0 16px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px 8px;padding:14px 0;border-block:1px solid #b6f5ff30}
#cetacean dt{color:#a5c9d2;font:12px/1.4 system-ui;overflow-wrap:anywhere}
#cetacean dd{font:16px/1.5 system-ui;color:#eeffff;margin:2px 0 0;font-variant-numeric:tabular-nums}
#cetacean .cpVitals,#cetacean .cpActions{display:flex;gap:16px}
#cetacean .cpVitals div{flex:1;font-size:12px;color:#c3dfe2}
#cetacean .cpVitals b{float:right;color:#f0ffff;font-weight:500}
#cetacean .cpVitals i{display:block;height:4px;margin-top:7px;border-radius:4px;background:linear-gradient(to right,var(--ink) var(--value),#cdefff1c var(--value))}
#cetacean button{font:500 14px/1.35 system-ui;min-height:44px;padding:8px 16px;border-radius:28px;border:1px solid #9fede450;color:#d0f2f4}
#cetacean button:hover{border-color:#c9fff2}
#cetacean .cpActions{margin-top:24px;gap:10px}
#cetacean .cpActions button:last-child{background:#a4efdc;color:#062934;flex:1}
#cetacean .cpActions button:last-child:hover{background:#c9fff2}
#cetacean[data-counting]{background:transparent;border:0;box-shadow:none;text-align:center}
#cetacean[data-counting]::backdrop{background:#041e30a8;animation:cpDive 3s ease-in forwards}
#cetacean .cpCount{padding:22px 15px;text-shadow:0 2px 12px #021524}
#cetacean .cpCount output{display:block;font:60px/1.45 Georgia,serif}
#cetacean .cpCount button{background:#062132a8;margin-top:18px}
#cetaceanFade{position:fixed;inset:0;z-index:100;pointer-events:none;background:#042232;animation:cpDissolve 1.15s ease-out both}
#podHoldHint{font-size:13px;color:#b3efe2;margin:0 0 12px}
@keyframes cpDive{65%{background:#041e3070;backdrop-filter:blur(0)}100%{background:#042232;backdrop-filter:blur(12px)}}
@keyframes cpDissolve{from{opacity:1;backdrop-filter:blur(12px)}to{opacity:0;backdrop-filter:blur(0)}}
@media(prefers-reduced-motion:reduce){#cetacean[data-counting]::backdrop{animation:none}#cetaceanFade{display:none}}
@media(max-height:560px){#cetacean .cpPlate{display:none}#cetacean article{padding-block:12px}#cetacean .cpMetrics{padding:6px 0;gap:5px}#cetacean .cpActions{margin-top:12px}}
`;

const strings={
 zh:['鲸类档案','体长','深度','游速','取消','切换个体','长按游动中的同伴，查看档案并切换个体。'],
 en:['Cetacean profile','Length','Depth','Speed','Cancel','Switch orca','Press and hold a swimming pod member to view its profile and switch orcas.'],
 de:['Walprofil','Länge','Tiefe','Tempo','Abbrechen','Orca wechseln','Halte ein schwimmendes Tier gedrückt, um sein Profil zu öffnen und zu wechseln.'],
 el:['Προφίλ κητώδους','Μήκος','Βάθος','Ταχύτητα','Ακύρωση','Αλλαγή όρκας','Πάτησε παρατεταμένα μια όρκα για το προφίλ της και την επιλογή της.'],
 nomoi:['Il cetaceus','Longitudo','Profondita','Velocita','Redent','Mutent il cetaceus','Tenent il socius per la scheda e mutent il cetaceus.']
};
const labels=()=>strings[document.getElementById('language').value]||strings.en;

// Distance to the projected spine. Lock at pointer-down so a swimming animal
// cannot slip out from under a stationary finger during the hold.
export function memberAt(members,x,y,touch=false){
 let best=null,score=Infinity;
 for(const m of members){
  const a=m.tail||{x:m.x-m.r*1.45,y:m.y},b=m.nose||{x:m.x+m.r*1.35,y:m.y};
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.min(1,Math.max(0,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
  const width=Math.max(touch?18:11,m.r*(.32+.28*Math.sin(t*2.6)));
  const distance=Math.hypot(x-a.x-t*dx,y-a.y-t*dy)/width;
  const rank=distance+.09*Math.log1p(m.d||0);
  if(distance<=1&&rank<score){best=m;score=rank}
 }
 return best;
}

// Side profile scaled against the same metre ticks for every individual.
// The dorsal silhouette reflects the member's fin height and body length.
function plate(p){
 const scale=p.length/8.3,fin=35*p.fin/scale;
 return `<svg class="cpPlate" viewBox="0 0 330 126" aria-hidden="true">
  <defs><linearGradient id="cpBack" x2="0" y2="1"><stop stop-color="#23596b"/><stop offset="1" stop-color="#00121f"/></linearGradient></defs>
  <g transform="translate(165 83) scale(${scale})">
   <path d="M-133 2 Q-135 -3 -149 -11 Q-143 -12 -125 -4 C-86 -5 -68 -14 -33 -19 Q-25 -20 -31 ${-18-fin} Q-22 ${-20-fin} -6 -21 C42 -26 116 -29 132 -3 Q139 10 116 14 Q49 39 -38 14 Q-75 2 -124 1 Q-140 8 -145 7 Z" fill="url(#cpBack)" stroke="#93cbd4" stroke-width="1.1"/>
   <path d="M130 5 Q85 12 26 11 Q-12 6 -35 -2 Q-14 10 -15 17 Q49 36 116 14 Q128 12 130 5 M73 -2 C83 -12 98 -12 102 -10 Q92 0 73 -2" fill="#d1eeea"/>
   <path d="M50 10 Q32 36 2 32 Q-4 30 17 9" fill="#071b28" stroke="#7ba8b8" stroke-width=".75"/>
   <path d="M-36 -15 Q-16 -23 0 -17 Q-24 -16 -28 -8 Z" fill="#92afbe" opacity=".5"/>
  </g>
  <path d="M25 118H305 ${Array.from({length:9},(_,i)=>'M'+(25+35*i)+' 114v8').join(' ')}" stroke="#94c5cf" opacity=".45"/>
  <path d="M${165-p.length*17.5} 118h${p.length*35}" stroke="#9deddb" stroke-width="2"/>
 </svg>`;
}

export function createCetaceanPanel(s,open,commit){
 const style=document.createElement('style');style.textContent=css;document.head.append(style);
 const hint=document.createElement('p');hint.id='podHoldHint';document.getElementById('linkGuide').after(hint);
 const dialog=document.createElement('dialog');dialog.id='cetacean';dialog.setAttribute('aria-labelledby','cpName');
 document.body.append(dialog);
 let timer;
 const cancel=()=>{clearTimeout(timer);dialog.close()};
 dialog.addEventListener('cancel',cancel);
 dialog.addEventListener('close',()=>{if(!dialog.open)clearTimeout(timer)});
 function show(index,role){
  const m=s.eco.pod[index],p=describe(s,index);
  if(!m||!p||s.rewind||dialog.open)return;
  const [heading,length,depth,speed,back,choose]=labels();
  const stats=[
   [length,p.length.toFixed(1)+' m'],['背鳍',p.fin.toFixed(2)+' m'],['距离',Math.hypot(m.x,m.y,m.z).toFixed(1)+' m'],
   [depth,Math.max(0,s.depth-m.y-m.leap).toFixed(1)+' m'],[speed,m.speed.toFixed(1)+' m/s'],['跃出',m.launches||0]
  ];
  const vital=(label,value,color)=>`<div><b>${Math.round(value)}%</b>${label}<i style="--ink:${color};--value:${value}%"></i></div>`;
  delete dialog.dataset.counting;
  dialog.dataset.member=index;
  dialog.innerHTML=`<article>
    <div class="cpTag">${heading}</div>
    <div class="cpBio"><div><h2 id="cpName">${p.name}</h2><i>Orcinus orca</i></div>
    <div>${p.sex} · ${p.age} 岁<br>${role} · ${m.activity}</div></div>
    ${plate(p)}
    <dl class="cpMetrics">${stats.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="cpVitals">${vital('氧气',m.oxygen,'#8bf0d8')}${vital('体能',m.energy,'#ffc590')}</div>
    <div class="cpActions"><button type="button" autofocus>${back}</button><button type="button" id="cpSwitch">${choose}　→</button></div>
   </article>`;
  dialog.querySelector('button').onclick=cancel;
  dialog.querySelector('#cpSwitch').onclick=()=>{
   dialog.dataset.counting='';
   dialog.innerHTML=`<div class="cpCount"><div class="cpTag" id="cpName">${p.name}</div><output aria-live="polite">3</output><button type="button">${back}</button></div>`;
   const button=dialog.querySelector('button');button.onclick=cancel;button.focus();
   const end=performance.now()+3000;
   function tick(){
    if(!dialog.open||document.hidden||s.rewind||s.eco.pod[index]!==m){cancel();return}
    const left=end-performance.now();
    if(left>0){
     dialog.querySelector('output').textContent=Math.ceil(left/1000);
     timer=setTimeout(tick,Math.min(1000,left));return
    }
    commit(index);
    const veil=document.createElement('div');veil.id='cetaceanFade';document.body.append(veil);
    setTimeout(()=>veil.remove(),1250);dialog.close();
   }
   timer=setTimeout(tick,1000);
  };
  open(dialog.id);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open&&dialog.hasAttribute('data-counting'))cancel()});
 return {show,cancel,hint(){hint.textContent=labels()[6]}};
}
