import {settings} from './penrose-echo.mjs';
import {territory} from './penrose-wave.mjs';
// Port of the artist's penrose_tiling.py. Five sets of equally spaced lines
// are dualised to a rhombus mesh, then cropped by the centres of the tiles.
const tau=2*Math.PI,clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export function pentagrid(radius=1.36){
 const D=5,L=31,G=.25,es=1/D;
 const axes=Array.from({length:D},(_,i)=>[Math.cos(tau/4+i*tau/D),Math.sin(tau/4+i*tau/D)]);
 const vertices=[],index=new Map(),triangles=[],rhombi=[];
 function add(x,y){
  const key=Math.round(x*1e7)+','+Math.round(y*1e7);
  if(index.has(key))return index.get(key);
  const n=vertices.length;
  vertices.push({x:x/radius,y:y/radius});
  index.set(key,n);return n;
 }
 for(let a=0;a<D;a++)for(let b=a+1;b<D;b++){
  const [ax,ay]=axes[a],[bx,by]=axes[b],det=ax*by-ay*bx;
  for(let i=-(L>>1);i<=(L>>1);i++)for(let j=-(L>>1);j<=(L>>1);j++){
   const la=(i+es)*G,lb=(j+es)*G;
   const px=(la*by-lb*ay)/det,py=(lb*ax-la*bx)/det;
   if(Math.hypot(px,py)>radius+.4)continue;
   let x=0,y=0;
   for(let k=0;k<D;k++){
    const [u,v]=axes[k],n=k===a?i:k===b?j:Math.floor((u*px+v*py)/G-es);
    x+=u*n*G*2/D;y+=v*n*G*2/D;
   }
   const s=G*2/D,mx=x-(ax+bx)*s/2,my=y-(ay+by)*s/2;
   if(Math.hypot(mx,my)>radius)continue;
   const A=add(x-ax*s,y-ay*s),B=add(x-(ax+bx)*s,y-(ay+by)*s),C=add(x-bx*s,y-by*s),E=add(x,y);
   const thin=Math.min(b-a,D+a-b)===2;
   rhombi.push([A,B,C,E,thin]);
   for(const [u,v,w] of [[A,B,E],[B,C,E]]){
    const p=vertices[u],q=vertices[v],r=vertices[w];
    triangles.push({u,v,w,thin,x:(p.x+q.x+r.x)/3,y:(p.y+q.y+r.y)/3,direction:Math.atan2(q.y-p.y,q.x-p.x)});
   }
  }
 }
 return {vertices,triangles,rhombi,radius};
}
// Analytic fundamental forms of an upward-oriented Monge patch.
// z = a (exp(-2.6 r²) + 0.32(x² - y²)). Coordinates use the crop radius as unit.
export function differential(x,y,a){
 const r=x*x+y*y,e=Math.exp(-2.6*r),z=a*(e+.32*(x*x-y*y));
 const p=a*x*(.64-5.2*e),q=a*y*(-.64-5.2*e);
 const xx=a*(.64+e*(27.04*x*x-5.2)),xy=27.04*a*x*y*e,yy=a*(-.64+e*(27.04*y*y-5.2));
 const n=1+p*p+q*q;
 return {z,p,q,K:(xx*yy-xy*xy)/(n*n),H:((1+q*q)*xx-2*p*q*xy+(1+p*p)*yy)/(2*n**1.5)};
}
const rgb=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
const lerp=(a,b,t)=>a+(b-a)*t;
function star(g,x,y,r,col){
 g.fillStyle=col;g.beginPath();g.moveTo(x-r,y);g.lineTo(x-.12*r,y-.12*r);g.lineTo(x,y-1.25*r);g.lineTo(x+.12*r,y-.12*r);g.lineTo(x+r,y);g.lineTo(x+.12*r,y+.12*r);g.lineTo(x,y+1.25*r);g.lineTo(x-.12*r,y+.12*r);g.closePath();g.fill();
}
function init(root){
 const $=sel=>root.querySelector(sel),canvas=$('canvas'),g=canvas.getContext('2d',{alpha:true});
 if(!g)return;
 let {vertices,triangles,rhombi}=pentagrid(),detail=1;
 const options={plate:true,back:true,speed:1,sustain:.65,strength:1,color:0,detail:1,spin:0};
 let front=territory(g,root,vertices,triangles,options);
 // Catch touch rotation over the disc. Leave the surrounding page scrollable.
 const disk=document.createElement('div');disk.className='penrose-gesture';
 disk.setAttribute('aria-hidden','true');canvas.after(disk);
 front.clear();
 // Two unobtrusive caustic fans occupy the gutters only. They are non-interactive
 // and never sit above controls. Real displacement is confined to the projection.
 const gutter=document.createElement('div');gutter.className='penrose-gutter';gutter.setAttribute('aria-hidden','true');
 const bundle=Array.from({length:15},(_,i)=>{
  const u=i/14;
  return '<path d="M-8 '+(-30+u*132)+' Q'+(11+u*42)+' 170 '+(8+u*8)+' 314 T'+(41+u*48)+' 531 T'+(4+u*26)+' 762 T'+(6+u*11)+' 1040" stroke="'+(i%4?'#427d9b':'#b1906a')+'" stroke-opacity="'+(.075+.058*(1-u))+'" vector-effect="non-scaling-stroke" fill="none"/>';
 }).join('');
 const fan='<svg viewBox="0 0 128 1000" preserveAspectRatio="none">'+bundle+'</svg>';
 gutter.innerHTML=fan+fan;document.body.prepend(gutter);
 const controls=$('.penrose-control'),slider=$('input'),measure=$('.penrose-measure'),tools=$('.penrose-tools');
 const reduce=matchMedia('(prefers-reduced-motion:reduce)');
 const modeButtons=[...root.querySelectorAll('[data-view]')];
 for(const el of [tools,measure,controls])el.hidden=false;
 const paused=$('[data-pause]'),zoom=$('[data-zoom]'),reset=$('[data-reset]');
 const playIcon='<svg viewBox="0 0 20 20" fill="currentColor"><path d="M5 3v14l12-7z"/></svg>',pauseIcon=paused.innerHTML;
 const closeIcon='<svg viewBox="0 0 20 20" fill="none"><path d="M5 5l10 10M5 15L15 5" stroke="currentColor" stroke-width="1.6"/></svg>',expandIcon=zoom.innerHTML;
 let mode='relief',rotation=-.11,tilt=.29,clock=0,lightX=.29,lightY=-.48,scale=1,down=null;
 let width=0,height=0,cx=0,cy=0,r=0,run=!reduce.matches,visible=true,large=false,scheduled=0,last=0;
 let picked={x:.12,y:-.22},a=0,prevOverflow='',frame,priorFocus,waveStart=-10,waveFrom=1;
 function refract(from){if(run){waveStart=clock;waveFrom=from<.5?-1:1}}
 root.dataset.tiles=rhombi.length;root.dataset.triangles=triangles.length;
 const sky=document.createElement('canvas'),sky2=sky.getContext('2d');
 // Each orbit is a projected ellipse. Seeded dust remains steady on zoom.
 function backdrop(dpr){
  sky.width=canvas.width;sky.height=canvas.height;const s=sky2;s.setTransform(dpr,0,0,dpr,0,0);
  let seed=1257;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const aura=s.createRadialGradient(cx,cy,.45*r,cx,cy,1.6*r);
  aura.addColorStop(0,'#169d9e50');aura.addColorStop(.55,'#169d9e20');aura.addColorStop(1,'#0e374500');
  s.fillStyle=aura;s.fillRect(0,0,width,height);
  for(let i=0;i<Math.min(width*height/700,1350);i++){
   const x=rand()*width,y=rand()*height;
   if(width>660&&x<width*.39&&rand()<.8)continue;
   const size=.28+rand()**5*1.04;
   s.fillStyle='rgba(196,234,247,'+(.09+rand()*.42)+')';s.beginPath();s.arc(x,y,size,0,tau);s.fill();
   if(size>1.2)star(s,x,y,size*2.7,'#cfebef88');
  }
  for(let j=0;j<18;j++){
   s.beginPath();s.strokeStyle=j%5===0?'#91d4da38':'#75b3c11e';s.lineWidth=j%5===0?.7:.46;
   s.ellipse(cx,cy,r*(1.25+.047*j),r*(.56+.026*j),-.45+j*.008,0,tau);
   s.stroke();
  }
  for(let k=0;k<3;k++){
   s.beginPath();s.arc(cx,cy,r*(1.10+.055*k),0,tau);
   s.strokeStyle=k===1?'#bfdfdc37':'#b5d6da22';s.lineWidth=.72;s.stroke();
  }
  for(let i=0;i<140;i++){
   const t=tau*i/140,major=i%14===0,f=1.153,o=f+(major?.047:.013);
   s.beginPath();s.moveTo(cx+r*f*Math.cos(t),cy+r*f*Math.sin(t));s.lineTo(cx+r*o*Math.cos(t),cy+r*o*Math.sin(t));
   s.strokeStyle=major?'#e7c082ac':'#bbeef760';s.lineWidth=major?1:.52;s.stroke();
  }
 }
 function size(){
  width=canvas.clientWidth;height=canvas.clientHeight;
  if(!width||!height)return;
  const small=width<=660,dpr=Math.min(2,devicePixelRatio,Math.sqrt(2400000/(width*height)));
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);g.setTransform(dpr,0,0,dpr,0,0);
  if(small){
   const top=large?56:$('.penrose-bio').getBoundingClientRect().bottom-root.getBoundingClientRect().top;
   const bottom=$('.penrose-caption').getBoundingClientRect().top-root.getBoundingClientRect().top;
   const available=bottom-top;
   cx=width*.5;cy=top+available*.46;r=Math.max(52,Math.min(width*.385,(available-34)*.42));
   measure.style.bottom=Math.max(0,height-bottom+9)+'px';
  }else{
   cx=width*(large?.657:.718);cy=height*.492;r=Math.min(width*(large?.293:.237),height*.424);
   measure.style.removeProperty('bottom');
  }
  disk.style.left=cx+'px';disk.style.top=cy+'px';
  disk.style.width=disk.style.height=(r*2.35)+'px';
  backdrop(dpr);draw();
 }
 function field(){
  if(detail!==options.detail){
   detail=options.detail;
   ({vertices,triangles,rhombi}=pentagrid([.95,1.36,1.78][detail]));
   front=territory(g,root,vertices,triangles,options);
   root.dataset.tiles=rhombi.length;root.dataset.triangles=triangles.length
  }
  front.clear();
  a=mode==='plane'?0:+slider.value*.0057;
  for(const p of vertices)p.z=differential(p.x,p.y,a).z;
  for(const t of triangles){
   const d=differential(t.x,t.y,a);Object.assign(t,d);
   const len=Math.hypot(d.p,d.q,1);t.nx=-d.p/len;t.ny=-d.q/len;t.nz=1/len;
   t.r=Math.hypot(t.x,t.y);
   // Preserve the two tile classes, encoding curvature with a separate ramp.
   const m=Math.tanh(Math.sqrt(Math.abs(d.K))*1.25);
   t.ramp=d.K>=0?[lerp(202,242,m),lerp(236,159,m),lerp(225,56,m)]:[lerp(202,38,m),lerp(236,114,m),lerp(225,232,m)];
  }
  slider.disabled=mode==='plane';$('output').textContent=mode==='plane'?'0%':slider.value+'%';
  reflect();
 }
 function reflect(){
  const d=differential(picked.x,picked.y,a);
  const fmt=v=>Math.abs(v)<.0005?'0.000':(v>0?'+':'−')+Math.abs(v).toFixed(3);
  $('[data-k]').textContent='K  '+fmt(d.K);$('[data-h]').textContent='H  '+fmt(d.H);
 }
 function draw(){
  if(!width||!height)return;
  g.clearRect(0,0,width,height);g.drawImage(sky,0,0,width,height);
  const beta=rotation+(mode==='plane'?0:.07*Math.sin(clock*.21)),c=Math.cos(beta),s=Math.sin(beta);
  const alpha=mode==='plane'?0:tilt+.032*Math.sin(clock*.27),ct=Math.cos(alpha),st=Math.sin(alpha),R=r*scale;
  const pulse=front.advance(clock);
  const age=clock-waveStart,activeWave=age>=0&&age<1.65&&mode!=='plane';
  const beam=cx+waveFrom*r*(1.4-age*1.55);
  if(activeWave&&options.back){
   const glow=g.createLinearGradient(beam-r*.33,0,beam+r*.33,0);
   glow.addColorStop(0,'#6df6ed00');glow.addColorStop(.5,'rgba(109,246,237,'+(.13*Math.sin(Math.PI*age/1.65))+')');glow.addColorStop(1,'#6df6ed00');
   g.fillStyle=glow;g.fillRect(beam-r*.33,0,r*.66,height);
  }
  const project=p=>{
   const y=p.x*s+p.y*c,z=p.z-a*.25;
   p.X=cx+R*(p.x*c-p.y*s);p.Y=cy-R*(y*ct+z*st);p.depth=z*ct-y*st;
   if(activeWave){
    const u=(p.X-beam)/r+.095*Math.sin(5*y-age*3);
    const displacement=.035*r*Math.exp(-18*u*u)*Math.sin(9*u)*Math.sin(Math.PI*age/1.65);
    p.X+=displacement;p.Y+=.46*displacement*Math.cos(4*y);
   }
  };
  for(let i=0;i<vertices.length;i++){
   const p=vertices[i];project(p);
   if(pulse&&options.plate&&mode==='relief'&&run){
    p.Y-=R*.026*Math.tanh(pulse.h[i]*2)*pulse.envelope*options.strength;
    const u=pulse.head-pulse.dist[i];
    // A damped transverse displacement in projection only. The analytic
    // surface and its K/H sample remain in undeformed material coordinates.
    if(u>0&&u<.58)p.Y-=R*.022*pulse.energy*Math.sin(24*u)*Math.exp(-5.8*u);
   }
  }
  if(pulse)front.unfold(pulse,cx,cy,R,width,height);
  const lx=lightX+.28*Math.cos(clock*.61),ly=lightY+.17*Math.sin(clock*.72),lz=.8,ln=Math.hypot(lx,ly,lz);
  const X=lx/ln,Y=ly/ln,Z=lz/ln;
  for(const t of triangles)t.depth=vertices[t.u].depth+vertices[t.v].depth+vertices[t.w].depth;
  if(Math.abs(alpha)>.65)triangles.sort((p,q)=>p.depth-q.depth);
  g.lineWidth=.67;g.lineJoin='round';g.strokeStyle='#0318258c';
  for(const t of triangles){
   const A=vertices[t.u],B=vertices[t.v],C=vertices[t.w];
   const nx=t.nx*c-t.ny*s,ny=(t.nx*s+t.ny*c)*ct+t.nz*st,nz=t.nz*ct-(t.nx*s+t.ny*c)*st;
   const dot=Math.max(0,nx*X+ny*Y+nz*Z),shine=dot**22;
   const tilt=.5+.5*Math.cos(2*(t.direction+beta)+.38*clock);
   const brightness=.61+.37*dot+.17*tilt-.19*t.r;
   const spec=shine*58+Math.max(0,nz)**8*11;
   if(mode==='plane')g.fillStyle=t.thin?'#4dcc67':'#66a6ff';
   else if(mode==='curvature'){const [red,green,blue]=t.ramp;g.fillStyle=rgb(red,green,blue)}
   else if(t.thin)g.fillStyle=rgb(20+brightness*25+spec,210*brightness+spec,137*brightness+spec);
   else g.fillStyle=rgb(9+62*brightness+spec,166*brightness+spec,242*brightness+spec);
   g.beginPath();g.moveTo(A.X,A.Y);g.lineTo(B.X,B.Y);g.lineTo(C.X,C.Y);g.closePath();g.fill();g.stroke();
  }
  if(mode==='relief'){
   g.globalCompositeOperation='lighter';
   for(const [i,p] of vertices.entries()){
    const flash=Math.max(0,Math.sin(p.x*4+p.y*2.3+clock*.8))**12;
    if(i%9===0&&flash>.22)star(g,p.X,p.Y,(1.8+flash*2.3)*clamp(r/160,.72,1.4),'rgba(255,215,127,'+flash*.83+')');
   }
   g.globalCompositeOperation='source-over';
  }
  for(let j=0;j<5;j++){
   const th=j*tau/5-.2+clock*.071,xx=cx+1.155*r*Math.cos(th),yy=cy+1.155*r*Math.sin(th);
   star(g,xx,yy,3.3+j%3,'#ffdf97');
  }
  if(pulse)front.surface(pulse,R,mode!=='relief');
  const anchor={...picked,z:differential(picked.x,picked.y,a).z};project(anchor);
  g.strokeStyle='#071c33';g.lineWidth=2;g.beginPath();g.arc(anchor.X,anchor.Y,4.8,0,tau);g.stroke();
  g.strokeStyle='#fff2bd';g.lineWidth=1.2;g.beginPath();g.arc(anchor.X,anchor.Y,4.8,0,tau);g.stroke();star(g,anchor.X,anchor.Y,2.2,'#fffcdd');
  frame={c,s,ct,st,R};
 }
 function sample(ev){
  if(!frame)return;
  const box=canvas.getBoundingClientRect(),px=ev.clientX-box.left,py=ev.clientY-box.top;
  const x=(px-cx)/frame.R,y=(cy-py)/frame.R;
  lightX=clamp(x,-1,1);lightY=clamp(y,-1,1);
  root.style.setProperty('--edge-x',100*px/width+'%');root.style.setProperty('--edge-y',100*py/height+'%');
  for(let i=triangles.length-1;i>=0;i--){
   const t=triangles[i],a=vertices[t.u],b=vertices[t.v],c=vertices[t.w];
   const d=(b.Y-c.Y)*(a.X-c.X)+(c.X-b.X)*(a.Y-c.Y);
   if(Math.abs(d)<1e-9)continue;
   const u=((b.Y-c.Y)*(px-c.X)+(c.X-b.X)*(py-c.Y))/d,v=((c.Y-a.Y)*(px-c.X)+(a.X-c.X)*(py-c.Y))/d;
   if(u<0||v<0||u+v>1)continue;
   picked={x:u*a.x+v*b.x+(1-u-v)*c.x,y:u*a.y+v*b.y+(1-u-v)*c.y};reflect();break;
  }
 }
 function choose(v){
  mode=root.dataset.mode=v;
  for(const b of modeButtons)b.setAttribute('aria-pressed',String(v===b.dataset.view));
  field();size();
 }
 for(const b of modeButtons)b.onclick=()=>{refract(0);choose(b.dataset.view)};
 slider.oninput=()=>{field();draw()};
 function pointer(e){
  const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  return {x,y,angle:Math.atan2(cy-y,x-cx),radius:Math.hypot(x-cx,y-cy)};
 }
 function release(x,y,turn){
  const src=front.launch(x,y,clock,turn,run);
  picked={x:src.x,y:src.y};reflect();draw();schedule();
 }
 root.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||down||!(e.target===canvas||e.target===disk))return;
  const p=pointer(e);
  down={...p,lastX:p.x,lastY:p.y,angle:p.angle,turn:0,motion:0,rotation,tilt,id:e.pointerId,ring:p.radius>.56*r*scale&&p.radius<1.32*r*scale};
  canvas.setPointerCapture(e.pointerId);sample(e);draw();
 });
 root.addEventListener('pointermove',e=>{
  if(!e.isPrimary||!(e.target===canvas||e.target===disk))return;
  if(down&&e.pointerId===down.id){
   const p=pointer(e);
   down.motion+=Math.hypot(p.x-down.lastX,p.y-down.lastY);
   down.lastX=p.x;down.lastY=p.y;
   if(down.ring){
    const d=p.angle-down.angle;
    // Unwrap at ±π, keeping full turns and either direction of travel.
    if(p.radius>.15*r)down.turn+=Math.atan2(Math.sin(d),Math.cos(d));
    rotation=down.rotation+down.turn;down.angle=p.angle;
    tilt=clamp(down.tilt+(down.radius-p.radius)*.003,-1.19,1.19);
   }else{
    rotation=down.rotation+(p.x-down.x)*.009;tilt=clamp(down.tilt+(p.y-down.y)*.006,-1.19,1.19);
   }
  }
  sample(e);draw();
 });
 canvas.addEventListener('pointerup',e=>{
  if(!down||e.pointerId!==down.id)return;
  const drag=down,p=pointer(e);down=null;
  if(drag.motion>=6||Math.hypot(p.x-drag.x,p.y-drag.y)>=6)release(p.x,p.y,rotation-drag.rotation);
  else {sample(e);release(p.x,p.y,.65)}
 });
 for(const k of ['lostpointercapture','pointercancel'])canvas.addEventListener(k,e=>{if(down?.id===e.pointerId)down=null});
 window.addEventListener('blur',()=>{down=null});
 canvas.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){
   e.preventDefault();if(e.repeat)return;
   const p=vertices.reduce((best,v)=>Math.hypot(v.x-picked.x,v.y-picked.y)<Math.hypot(best.x-picked.x,best.y-picked.y)?v:best);
   release(p.X,p.Y,1);return;
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','0'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='0')return reset.click();
  if(e.key==='+'||e.key==='-')scale=clamp(scale*(e.key==='+'?1.15:1/1.15),.5,2.6);
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotation+=e.key==='ArrowLeft'?-.12:.12;
  else if(e.key.startsWith('Arrow'))tilt=clamp(tilt+(e.key==='ArrowUp'?-.095:.095),-1.19,1.19);
  draw();
 };
 const resetEcho=settings(root,options,()=>{
  const p=vertices.reduce((best,v)=>Math.hypot(v.x-picked.x,v.y-picked.y)<Math.hypot(best.x-picked.x,best.y-picked.y)?v:best);
  release(p.X,p.Y,1.3)
 },()=>{if(detail!==options.detail)field();draw()});
 reset.onclick=()=>{resetEcho();down=null;clock=0;waveStart=-10;rotation=-.11;tilt=.29;lightX=.29;lightY=-.48;scale=1;picked={x:.12,y:-.22};slider.value=66;choose('relief')};
 function label(el,isOn,active,inactive){el.title=isOn?el.dataset.on:el.dataset.off;el.setAttribute('aria-label',el.title);el.innerHTML=isOn?active:inactive}
 function animate(now){
  scheduled=0;if(!visible||!run||document.hidden)return;
  if(now-last>=1000/(root.dataset.wave==='idle'?24:45)){if(!down){const dt=Math.min(.09,(now-last)/1000);clock+=dt;rotation+=options.spin*dt*Math.PI/180;draw()}last=now}
  schedule();
 }
 function schedule(){if(!scheduled&&visible&&run&&!document.hidden)scheduled=requestAnimationFrame(animate)}
 function playback(yes){run=yes;last=performance.now();gutter.classList.toggle('is-quiet',!yes);label(paused,!run,playIcon,pauseIcon);schedule()}
 paused.onclick=()=>playback(!run);
 reduce.addEventListener?.('change',e=>playback(!e.matches));
 document.addEventListener('visibilitychange',schedule);
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule()}).observe(root);
 new ResizeObserver(size).observe(root);
 zoom.onclick=()=>{
  large=!large;root.classList.toggle('is-large',large);label(zoom,large,closeIcon,expandIcon);
  if(large){
   priorFocus=document.activeElement;prevOverflow=document.documentElement.style.overflow;
   document.documentElement.style.overflow='hidden';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');zoom.focus({preventScroll:true});
  }else{
   document.documentElement.style.overflow=prevOverflow;root.setAttribute('role','region');root.removeAttribute('aria-modal');priorFocus?.focus({preventScroll:true});
  }
  size()
 };
 document.addEventListener('keydown',e=>{
  if(!large)return;
  if(e.key==='Escape'){e.preventDefault();zoom.click()}
  if(e.key==='Tab'){const order=[canvas,...modeButtons,...(slider.disabled?[]:[slider]),...root.querySelectorAll('.echo-tools button'),paused,reset,zoom,...root.querySelectorAll('.echo-panel:not([hidden]) :is(button,input,select)')],i=order.indexOf(document.activeElement);
   if(i<0||(!e.shiftKey&&i===order.length-1)||(e.shiftKey&&i===0)){e.preventDefault();order[e.shiftKey?order.length-1:0].focus()}}
 });
 field();size();playback(run);
 root.dataset.ready='true';
}
if(typeof document!=='undefined'){const el=document.getElementById('penrose');if(el)init(el)}
