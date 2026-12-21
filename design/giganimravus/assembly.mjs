import {makeRig} from './articulation.mjs';
const $=id=>document.getElementById(id),canvas=$('asPlot'),g=canvas.getContext('2d');
const tabs=[...$('asPoses').children].slice(0,3),source=[...$('pose').querySelectorAll('button')];
const root='/design/giganimravus/',reduce=matchMedia('(prefers-reduced-motion: reduce)');
const mix=(a,b,f)=>a+(b-a)*f,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=x=>(x=clamp(x),x*x*x*(10+x*(-15+6*x)));
const txt=(a,b)=>document.documentElement.lang==='de'?b:a;
let data,rig,art,rows,parts=[],drawOrder=[],poses=[0,0],chosen=0,cycle=false,move,unfold,sep=0,spread=0,specimen=false,pivots=false;
let sel=-1,isolate=false,zoom=1,pan=[0,0],visible=false,frameId=0,deadline=0,serial=0,loading=false,mouse=-1;
const name=p=>txt(p.en,p.de),write=(id,v)=>$(id).textContent=v;
const label=(id,en,de)=>$(id).setAttribute('aria-label',txt(en,de));
const pressed=(b,v)=>b.setAttribute('aria-pressed',String(v));
function status(){
 tabs.forEach((b,i)=>pressed(b,chosen===i));pressed($('asPlay'),cycle);pressed($('asJoints'),pivots);pressed($('asTexture'),specimen);pressed($('asAlone'),isolate);
 write('asPlay',cycle?txt('Ⅱ Pause','Ⅱ Pause'):txt('▶ Cycle','▶ Ablauf'));
 write('asExplode',spread>.02?txt('Assemble','Zusammensetzen'):txt('Separate','Zerlegen'));
 $('asAlone').disabled=sel<0;
 write('asAlone',isolate?txt('In place','Im Verband'):txt('Isolate','Freistellen'));
 $('asWhich').value=sel;
 write('asCount',!art?txt('Loading plate…','Tafel wird geladen…'):isolate?'01 / 01':parts.length+txt(' REGIONS',' REGIONEN'));
 const n=mouse>=0?mouse:sel;
 write('asMarker',n<0?(sep>.92?txt('DETAILS · SCALES VARY','DETAILS · VERSCHIEDENE MASSSTÄBE'):'NMHJ1143　/　7.2 m'):String(n+1).padStart(3,'0')+'　'+name(parts[n]));
 write('asCaption',sel<0?txt('Select a visible bone','Sichtbaren Knochen wählen'):name(parts[sel]));
}
function language(){
 const t={
  articulateLink:['Articulate the skeleton ↓','Skelett bewegen ↓'],asTitle:['The skeleton in motion','Das Skelett in Bewegung'],asTag:['Articulated study','Gelenkstudie'],
  asTexture:['Specimens','Fundfarben'],asJoints:['Pivots','Gelenke'],asFit:['Fit','Einpassen'],asAll:['Show all','Alle zeigen'],asSpan:['Separation','Abstand'],
  asHint:['Choose a pose or play the sequence. Drag to pan, zoom with the wheel or two fingers, then select a bone to inspect it. Use the list for overlapping regions.','Haltung wählen oder die Folge abspielen. Durch Ziehen verschieben, mit dem Mausrad oder zwei Fingern zoomen. Verdeckte Bereiche lassen sich über die Liste auswählen.']
 };
 for(const [id,v] of Object.entries(t))write(id,txt(...v));
 tabs.forEach((b,i)=>b.textContent=source[i].textContent);
 label('asWhich','Bone or region','Knochen oder Bereich');label('asBack','Previous region','Voriger Bereich');label('asNext','Next region','Nächster Bereich');label('asMore','Zoom in','Vergrößern');label('asLess','Zoom out','Verkleinern');label('asPlot','Articulated skeleton. Use left and right to select, Enter to isolate.','Skelett. Pfeiltasten wählen einen Bereich, Eingabe stellt ihn frei.');
 $('asMethod').querySelector('summary').textContent=txt('How the joints were reconstructed','Zur Rekonstruktion der Gelenke');
 $('asMethod').querySelector('p').textContent=txt('This 2D study uses visible regions of the original 7.2 m walking plate. Each segment keeps its length as the spine bends, the shoulder blade pivots and the jaw opens. Angles follow the artist’s pose scripts. Joint centres and boundaries are estimates for a fictional animal. Overlapping bones and parts of the paws are grouped. The separate 5.1 m reaching plate above retains its own proportions.','Diese 2D-Studie verwendet die sichtbaren Bereiche der 7,2 m langen Gehfigur. Beim Beugen der Wirbelsäule, Drehen des Schulterblatts und Öffnen des Kiefers bleiben die Segmentlängen erhalten. Die Winkel folgen den Skripten des Entwurfs. Gelenkzentren und Grenzen sind für ein fiktives Tier geschätzt. Überlagerte Knochen und Teile der Pfoten sind gruppiert. Die separate 5,1-m-Tafel oben behält ihre Proportionen.');
 $('asWhich').replaceChildren(new Option(txt('Whole skeleton','Gesamtes Skelett'),-1),...parts.map((p,i)=>new Option(String(i+1).padStart(3,'0')+'   '+name(p),i)));
 status()
}
new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
function request(){if(visible&&!frameId)frameId=requestAnimationFrame(draw)}
async function texture(){
 const token=++serial,m=new Image();m.decoding='async';m.src=root+'walk-'+(specimen?'mode1':'mode3')+'-en.png';await m.decode();if(token!==serial)return;
 // Masks contain source runs, never painted or invented hidden anatomy.
 for(const p of parts){
  const c=p.c??document.createElement('canvas');c.width=p.w;c.height=p.h;
  const b=c.getContext('2d');b.fillStyle='#fff';
  for(let j=p.i;j<p.end;j+=3)b.fillRect(rows[j]-p.x,rows[j+1]-p.y,rows[j+2],1);
  b.globalCompositeOperation='source-in';b.drawImage(m,p.x,p.y,p.w,p.h,0,0,p.w,p.h);p.c=c;
 }
 art=true;status();request()
}
async function start(){
 if(loading||art)return;loading=true;
 try{
  const files=await Promise.all(['joints.json','regions.bin'].map(async n=>{const r=await fetch(root+n);if(!r.ok)throw Error(n);return r}));
  data=await files[0].json();rig=makeRig(data);rows=new Uint16Array(await files[1].arrayBuffer());
  let i=0;parts=data.parts.map(([en,de,key,x,y,w,h,count],id)=>{
   const p={id,en,de,key,x,y,w,h,i,end:i+count*3,cx:(x+w/2)/data.scale,cy:(y+h/2)/data.scale};i=p.end;return p
  });
  const layer=p=>p.key[0]==='f'?0:p.key[0]==='n'?2:1;drawOrder=[...parts].sort((a,b)=>layer(a)-layer(b));
  if(i!==rows.length)throw Error('Incomplete region table');
  await texture();language();canvas.dataset.ready=String(parts.length);$('asError').hidden=true
 }catch(e){$('asError').hidden=false;$('asError').textContent=txt('Could not load the study. Select Fit to retry.','Die Studie konnte nicht geladen werden. Mit Einpassen erneut versuchen.');console.error(e)}
 finally{loading=false}
}
function fit(){zoom=1;pan=[0,0];request()}
function select(i,alone=isolate){
 sel=i;isolate=i>=0&&alone;mouse=-1;if(isolate||sel<0)fit();status();request()
}
function pose(i,loop=false){
 if(!loop)cycle=false;chosen=i;move={from:poses.slice(),to:[+(i===1),+(i===2)],start:performance.now(),ms:reduce.matches?0:i===2?1490:1260};deadline=move.start+move.ms+1500;
 if(spread>.01&&!loop)separate(0);status();request()
}
function separate(f){
 spread=f;unfold={from:sep,start:performance.now(),ms:reduce.matches?0:1360};if(isolate)select(sel,false);
 cycle=false;fit();status();request()
}
function draw(t){
 frameId=0;if(!visible||!art)return;
 if(move){const a=move.ms?clamp((t-move.start)/move.ms):1;poses=move.to.map((v,i)=>mix(move.from[i],v,smooth(a)));if(a===1)move=null}
 if(unfold){const a=unfold.ms?clamp((t-unfold.start)/unfold.ms):1;sep=mix(unfold.from,spread,smooth(a));$('asSpread').value=Math.round(100*sep);if(a===1){unfold=null;status()}}
 if(cycle&&t>deadline)pose((chosen+1)%3,true);
 const T=rig(...poses),w=canvas.clientWidth,h=canvas.clientHeight,z=Math.min(2.5,devicePixelRatio);
 if(!w||!h)return;
 if(canvas.width!==Math.round(w*z)||canvas.height!==Math.round(h*z)){canvas.width=Math.round(w*z);canvas.height=Math.round(h*z)}
 g.setTransform(z,0,0,z,0,0);g.clearRect(0,0,w,h);
 const pad=w>650?40:20,tall=h-58;let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity;
 for(const p of parts){
  const R=T[p.key],q=R.point([p.cx,p.cy]);p.R=R;p.u=q[0];p.v=q[1];
  if(isolate&&sel!==p.id)continue;
  const ex=(Math.abs(R.c)*p.w+Math.abs(R.s)*p.h)/(2*data.scale),ey=(Math.abs(R.c)*p.h+Math.abs(R.s)*p.w)/(2*data.scale);
  lo=Math.min(lo,p.u-ex);hi=Math.max(hi,p.u+ex);top=Math.min(top,p.v-ey);bottom=Math.max(bottom,p.v+ey);
 }
 const ratio=Math.min((w-pad*2)/(hi-lo),tall/(bottom-top))*(isolate?.81:1);
 const cols=Math.ceil(Math.sqrt(parts.length*(w-20)/tall)),count=Math.ceil(parts.length/cols),dx=(w-20)/cols,dy=tall/count;
 const toX=x=>w*.5+(x-(lo+hi)/2)*ratio,toY=y=>h*.5+9+(y-(top+bottom)/2)*ratio;
 const tx=x=>w*.5+pan[0]+(x-w*.5)*zoom,ty=y=>h*.5+pan[1]+(y-h*.5)*zoom;
 for(const p of drawOrder){
  if(isolate&&sel!==p.id)continue;
  const f=isolate?0:smooth((sep-.23*(p.id/parts.length))/.77);
  const a=p.R.a*(1-f),scale=mix(ratio/data.scale,Math.min(dx*.78/p.w,dy*.74/p.h),f)*zoom;
  const x=tx(mix(toX(p.u),10+(p.id%cols+.5)*dx,f)),y=ty(mix(toY(p.v),38+(Math.floor(p.id/cols)+.5)*dy,f));
  p.hit={x,y,c:Math.cos(a),s:Math.sin(a),scale};
  const highlight=p.id===mouse||p.id===sel;
  if(f>.8){g.strokeStyle=highlight?'#f7d294':'#6da2aa35';g.strokeRect(x-dx*zoom*.48,y-dy*zoom*.48,dx*zoom*.96,dy*zoom*.96)}
  g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);
  if(highlight){g.shadowColor='#ffc46f';g.shadowBlur=14*z}
  if(sel>=0&&!highlight)g.globalAlpha=.29;
  g.drawImage(p.c,-p.w/2,-p.h/2);g.restore();
  if(highlight&&!isolate&&f<.8){
   const r=5+Math.max(p.w,p.h)*scale*.52;
   g.strokeStyle='#ffcf92ce';g.lineWidth=1;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()
  }
 }
 if(pivots&&!isolate&&sep<.03){
  const chain=pts=>{
   g.strokeStyle='#76ffe0dd';g.lineWidth=1.4;g.beginPath();
   const A=pts.map(([x,y])=>[tx(toX(x)),ty(toY(y))]);for(const p of A)g.lineTo(...p);g.stroke();
   for(const p of A){g.beginPath();g.arc(...p,2.3,0,Math.PI*2);g.fillStyle='#13504a';g.fill();g.stroke()}
  };
  for(const [key,P] of Object.entries(data.legs))chain(P.map((p,j)=>T[key+Math.min(j,3)].point(p)));
  for(const [k,P] of [['c',data.neck],['t',data.thor],['l',data.lum],['a',data.tail]])chain(P.map((p,j)=>T[k+Math.min(j,P.length-2)].point(p)));
  chain([T.jaw.point([232,193]),T.jaw.point([158,222])])
 }
 canvas.dataset.pose=['walk','reach','leap'][chosen];canvas.dataset.moving=String(!!(move||unfold));canvas.dataset.separation=sep.toFixed(3);
 if(cycle||move||unfold)request()
}
function hit(x,y){
 let best=Infinity,choice=-1;
 for(const p of parts){
  if(!p.hit||(isolate&&p.id!==sel))continue;const h=p.hit,X=x-h.x,Y=y-h.y;
  const u=(X*h.c+Y*h.s)/h.scale+p.w/2,v=(Y*h.c-X*h.s)/h.scale+p.h/2;
  const radius=(sep>.95?12:6)/h.scale;
  if(u< -radius||v< -radius||u>p.w+radius||v>p.h+radius)continue;
  for(let j=p.i;j<p.end;j+=3){
   const row=rows[j+1]-p.y;if(row<v-radius)continue;if(row>v+radius)break;
   const near=rows[j]-p.x,d=Math.hypot(Math.max(0,near-u,u-near-rows[j+2]),v-row-.5)*h.scale;
   if(d<best&&d<=radius*h.scale){best=d;choice=p.id}
  }
 }
 return choice
}
function magnify(v,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
 const k=clamp(v,.65,22),f=k/zoom;pan=[pan[0]*f+(x-canvas.clientWidth/2)*(1-f),pan[1]*f+(y-canvas.clientHeight/2)*(1-f)];zoom=k;request()
}
const touches=new Map(),xy=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
let down,travel=0;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down=xy(e);touches.set(e.pointerId,down);travel=touches.size>1?99:0;mouse=-1;request()};
canvas.onpointermove=e=>{
 const q=xy(e),p=touches.get(e.pointerId);
 if(!p){if(e.pointerType==='mouse'){const k=hit(...q);if(k!==mouse){mouse=k;status();request()}}return}
 const other=[...touches].find(([id])=>id!==e.pointerId)?.[1];
 if(other){const dist=a=>Math.hypot(a[0]-other[0],a[1]-other[1]);magnify(zoom*dist(q)/Math.max(1,dist(p)),...other)}
 else{for(let i=0;i<2;i++)pan[i]+=q[i]-p[i];travel+=Math.hypot(q[0]-p[0],q[1]-p[1])}
 touches.set(e.pointerId,q);request()
};
canvas.onpointerleave=()=>{mouse=-1;status();request()};
canvas.onpointerup=e=>{if(touches.has(e.pointerId)&&travel<6&&art){const k=hit(...xy(e));if(k>=0)select(k,true);else select(-1)}touches.delete(e.pointerId)};
canvas.onpointercancel=canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
canvas.onwheel=e=>{if(!art)return;e.preventDefault();magnify(zoom*Math.exp(-e.deltaY*.0018),...xy(e))};
const next=d=>{if(parts.length)select(sel<0?(d>0?0:parts.length-1):(sel+d+parts.length)%parts.length,true)};
canvas.onkeydown=e=>{if(e.key==='ArrowLeft')next(-1);else if(e.key==='ArrowRight')next(1);else if(e.key==='Escape')select(-1);else if(e.key==='Enter'&&sel>=0)select(sel,!isolate);else return;e.preventDefault()};
tabs.forEach((b,i)=>{b.onclick=()=>pose(i);source[i].addEventListener('click',()=>pose(i))});
$('asPlay').onclick=()=>{if(cycle){cycle=false;status()}else{if(spread>0)separate(0);select(-1);cycle=true;pose((chosen+1)%3,true)}};
$('asJoints').onclick=()=>{pivots=!pivots;status();request()};
$('asExplode').onclick=()=>separate(spread>.02?0:1);
$('asSpread').oninput=e=>{if(isolate)select(-1);cycle=false;unfold=null;sep=spread=+e.target.value/100;status();request()};
$('asTexture').onclick=async()=>{if(!art)return;specimen=!specimen;status();try{await texture()}catch{specimen=!specimen;status()}};
$('asAll').onclick=()=>select(-1);$('asFit').onclick=()=>{if(!art)start();fit()};
$('asMore').onclick=()=>magnify(zoom*1.4);$('asLess').onclick=()=>magnify(zoom/1.4);
$('asWhich').onchange=e=>select(+e.target.value,true);
$('asBack').onclick=()=>next(-1);$('asNext').onclick=()=>next(1);$('asAlone').onclick=()=>{fit();select(sel,!isolate)};
language();new ResizeObserver(request).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){start();request()}},{rootMargin:'300px'}).observe(canvas)
