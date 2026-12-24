// Narrative layer. The land/water samples come from the game's loaded 15 Ma
// grid. The membrane heights, neural activity and colours are fictional.
import {elevation} from './ocean.mjs';
import {describe} from './pod.mjs';
const $=id=>document.getElementById(id),tau=Math.PI*2,D=tau/360,
 {sin,cos,abs,hypot}=Math,clamp=x=>Math.max(0,Math.min(1,x));
const colour=(h,l=72,a=1)=>'hsla('+h+',91%,'+l+'%,'+a+')';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const sphere=(x,y)=>[sin(x*D)*cos(y*D),-sin(y*D),cos(x*D)*cos(y*D)];
const stations=[['南太平洋',-145,-6],['印度洋',80,-25],['北太平洋',-168,37],['南大西洋',-16,-34],['南冰洋',123,-56]];
function relayPoints(){
 return stations.map(([name,x,y],j)=>{
  for(let k=0;k<160;k++){
   const lon=x+Math.sqrt(k)*cos(k*2.4),lat=y+Math.sqrt(k)*sin(k*2.4);
   if(elevation(lon,lat)<-1750)return {name,lon,lat,at:sphere(lon,lat),depth:[900,830,960,880,935][j]};
  }
 }).filter(Boolean)
}
function globeData(){
 const samples=[];
 for(let j=0;j<21200;j++){
  const lon=j*137.50776405%360-180,lat=Math.asin(2*(j+.5)/21200-1)/D;
  const h=elevation(lon,lat);
  if(h>0||j%5===0||h>-340)samples.push([...sphere(lon,lat),h]);
 }
 return samples;
}
function line(g,pts,c,w=1){
 g.beginPath();for(const p of pts)g.lineTo(p[0],p[1]);g.strokeStyle=c;g.lineWidth=w;g.stroke()
}
function bead(g,x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()}
function halo(g,x,y,r,h,a){
 const f=g.createRadialGradient(x,y,0,x,y,r);
 f.addColorStop(0,colour(h,80,a));f.addColorStop(.24,colour(h,59,a*.45));f.addColorStop(1,colour(h,32,0));bead(g,x,y,r,f)
}
function fit(c){
 const z=Math.min(2,devicePixelRatio),w=c.clientWidth,h=c.clientHeight;
 if(c.width!==Math.round(w*z)||c.height!==Math.round(h*z)){c.width=Math.round(w*z);c.height=Math.round(h*z)}
 const g=c.getContext('2d');g.setTransform(z,0,0,z,0,0);g.clearRect(0,0,w,h);return [g,w,h]
}
function ray(g,a,b,offset,t,h,alpha=1){
 const pts=[];for(let j=0;j<=48;j++){
  const f=j/48;pts.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])-4*f*(1-f)*offset]);
 }
 line(g,pts,colour(h,64,.42*alpha),.85);const k=Math.floor((t%1)*48);
 line(g,pts.slice(Math.max(0,k-4),k+1),colour(h,77,.85*alpha),1.6);const p=pts[k];halo(g,...p,8,h,.8*alpha);
}
export function installNoetic(voyage,open,notice,active,ping){
 const s=voyage.s,dialog=$('noetic'),canvas=$('ncField'),button=$('noeticOpen'),share=$('ncShare'),place=$('ncPlace');
 const veil=document.createElement('canvas');veil.className='ncVeil';veil.hidden=true;veil.setAttribute('aria-hidden','true');$('sea').after(veil);
 const stations=relayPoints(),tabs=[...$('ncTabs').children],colors=[...$('ncColors').children];
 const learned=new Set(),depthBand=()=>s.depth>=800&&s.depth<=1000;
 let samples,tab=0,hue=173,az=0,pitch=-.14,drag,points=[],shared=false,last=0,stamp=-1,anim=0,until=-1;
 const stage=()=>Math.min(4,1+learned.size),speed=()=>shared?1.9:1;
 for(const [i,n] of stations.entries())place.add(new Option(n.name+' · '+n.depth+' m',i));
 function sync(){
  const dest=stations[+place.value],inBand=depthBand(),n=s.eco.pod.length+1;
  $('ncDepth').textContent=s.depth.toFixed(1)+' m　/　'+Math.round(s.oxygen)+'% O₂\n'+(inBand?'黑域内':'黑域 800–1,000 m');
  $('ncLabel').textContent=['大气层神经网络　/　15 Ma','鲸体感知　/　'+describe(s,-1).name,'神经分支　/　阶段 '+stage()+' · 4'][tab];
  $('ncData').textContent=[dest.name+'　'+dest.lon.toFixed(1)+'° / '+dest.lat.toFixed(1)+'°',Math.round(s.oxygen)+'% 血氧　·　'+s.flow.toFixed(2)+' m/s 洋流',learned.size+' 位同伴已应答　·　当前 '+n+' 只'][tab];
  $('ncCaption').textContent=['拖动旋转地球　·　点亮海洋节点','体腔　→　神经　→　空间反射','中心为主控个体　·　外围为本次鲸群'][tab];
  $('ncText').textContent=['青色光带沿温跃层循环，紫色神经弧穿过大气。选择海域，进入深水或在黑域节点间转移。','选择室内光色。壁面的反光随血氧和洋流起伏。开启共享后，颜色会延续到游动视野。','返回海中按 V 联络同伴。新应答会长出分支。开启共享后，游动时能看到同伴的方位与低氧信号。'][tab];
  $('ncNodes').hidden=tab!==0;$('ncColors').hidden=tab!==1;
  $('ncGo').textContent=s.rewind?'回溯中':inBand?'传送意识':'进入黑域';$('ncGo').disabled=!!s.rewind;
  share.textContent='超频共享　'+(shared?'开':'关');share.setAttribute('aria-pressed',String(shared));
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
  colors.forEach(b=>{b.style.borderColor=colour(+b.dataset.h);b.setAttribute('aria-pressed',String(hue===+b.dataset.h))})
 }
 function focus(){const d=stations[+place.value];az=d.lon*D;pitch=d.lat*D;stamp=-1;sync()}
 place.onchange=focus;
 tabs.forEach((b,i)=>b.onclick=()=>{tab=i;stamp=-1;sync()});
 colors.forEach(b=>b.onclick=()=>{hue=+b.dataset.h;stamp=-1;sync();ping()});
 share.onclick=()=>{shared=!shared;s.sharing=shared;if(shared)s.pod=true;stamp=-1;sync();ping(shared)};
 $('ncGo').onclick=()=>{
  const d=stations[+place.value];
  if(!voyage.relay(d.lon,d.lat,d.depth)){$('ncText').textContent='节点暂时不可达。请等回溯结束，或选择另一个海域。';return}
  until=s.time+2.5;dialog.close();active();ping();notice('意识抵达　'+d.name+' · '+d.depth+' m')
 };
 button.onclick=()=>{
  if(!samples)samples=globeData();
  az=s.lon*D;pitch=s.lat*D;stamp=-1;sync();open('noetic');cancelAnimationFrame(anim);anim=requestAnimationFrame(frame)
 };
 window.addEventListener('keydown',e=>{
  if(e.code==='KeyB'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing&&!$('hud').hidden){
   if(dialog.open)dialog.close();else if(!document.querySelector('dialog[open]'))button.click();
   else return;e.stopImmediatePropagation();e.preventDefault()
  }
 },true);
 dialog.addEventListener('close',()=>{cancelAnimationFrame(anim);drag=null});
 canvas.onpointerdown=e=>{if(tab)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,pitch]};
 canvas.onpointermove=e=>{if(!drag)return;az=drag[2]-(e.clientX-drag[0])*.009;pitch=Math.max(-1.43,Math.min(1.43,drag[3]+(e.clientY-drag[1])*.008));stamp=-1};
 canvas.onpointerup=e=>{
  if(!drag)return;
  if(hypot(e.clientX-drag[0],e.clientY-drag[1])<7){
   const b=canvas.getBoundingClientRect(),i=points.findIndex(p=>p&&hypot(p[0]+b.left-e.clientX,p[1]+b.top-e.clientY)<18);
   if(i>=0){place.value=i;focus()}
  }
  drag=null
 };
 canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
 function planet(g,w,h,t){
  const r=Math.min(w*.336,h*.372),x=w/2,y=h*.477,A=az+.09*sin(t*.17),a=cos(A),b=sin(A),c=cos(pitch),d=sin(pitch);
  const project=(v,m=1)=>{const z=v[0]*b+v[2]*a;return [x+m*r*(v[0]*a-v[2]*b),y+m*r*(v[1]*c+z*d),z*c-v[1]*d]};
  halo(g,x,y,r*1.59,205,.44);bead(g,x,y,r+1,'#72deea');bead(g,x,y,r,'#031528');
  halo(g,x-r*.2,y-r*.26,r*.78,208,.15);
  for(const q of samples){
   const [u,v,z]=project(q);if(z<=0)continue;
   g.fillStyle=q[3]>0?'#a2e2d9':q[3]>-340?'#42c7d8':'#35739b';
   g.globalAlpha=(q[3]>0?.42:.31)+z*.4;g.fillRect(u,v,Math.max(.8,r*.011),Math.max(.8,r*.011))
  }
  g.globalAlpha=1;g.globalCompositeOperation='lighter';
  for(let j=0;j<9;j++){
   const pts=[];let v=0;
   for(let k=0;k<=128;k++){
    const f=k*tau/128,phi=j*.043+Math.sin(3*f+2*j+t*.35)*.058;
    const p=[x+cos(f)*r*(1.02+j*.032),y+r*(sin(f)*(.23+phi)-cos(f)*.19+.044*sin(t+j))];
    if(sin(f)<0&&hypot(p[0]-x,p[1]-y)<r*.98){if(pts.length)line(g,pts.splice(0),'#317f9a44',.65);continue}
    pts.push(p);v=(k/128-t*.083-j*.31+20)%1;if(v<.04)bead(g,...p,1.3-v*20,'#9cffed')
   }line(g,pts,colour(172+j*5,65,.4),.9)
  }
  const nodes=Array.from({length:76},(_,j)=>project(sphere(j*137.508,Math.asin((j+.5)/38-1)/D),1.24+.052*sin(j*1.3+t*.25)));
  nodes.forEach((p,i)=>{
   if(p[2]<0&&hypot(p[0]-x,p[1]-y)<r)return;
   bead(g,p[0],p[1],i%5?1:2,colour(267,76,.89));
   for(const k of [8,13,21]){
    const q=nodes[i+k];if(!q||Math.abs(p[2]-q[2])>.61||q[2]<0||hypot(p[0]-q[0],p[1]-q[1])>.68*r)continue;
    if((i+k)%5===0)ray(g,p,q,r*.09,t*.24+i*.53,260,.76);else line(g,[p,q],'#977afa64',.65)
   }
  });
  points=stations.map((n,i)=>{
   const p=project(n.at,1.014);if(p[2]<0)return null;
   const sel=i===+place.value;halo(g,p[0],p[1],sel?19:9,sel?37:173,.9);
   bead(g,p[0],p[1],sel?3.4:2.6,sel?'#ffda91':'#a8fff4');return p
  });
  const me=project(sphere(s.lon,s.lat),1.012);
  if(me[2]>0){halo(g,me[0],me[1],14,350,.72);bead(g,me[0],me[1],2.8,'#ffd2cf')}
  g.globalCompositeOperation='source-over';g.font='11px system-ui';g.fillStyle='#fcdfac';g.textAlign='center';
  const target=points[+place.value];if(target)g.fillText(stations[+place.value].name,target[0],target[1]-15)
 }
 function chamber(g,w,h,t){
  const x=w*.5,y=h*.476,u=Math.min(w,h),power=.38+.58*s.oxygen/100, v=t*(1.1+s.flow*.21);
  for(let j=0;j<38;j++){
   const k=j/38,f=.12+1.02*k**2,px=x+sin(k*4+v*.4)*u*.045,py=y+cos(5*k+v*.46)*u*.038;
   const a=w*f*.52,b=h*f*.58;
   const pts=[[px-a,py-b],[px+a,py-b],[px+a,py+b],[px-a,py+b],[px-a,py-b]];
   line(g,pts,colour(hue+40*k,55,.06+.23*(.5+.5*cos(13*k-v))),1.1);
   if(j===37)for(const p of pts)line(g,[[x,y],p],colour(hue,71,.45))
  }
  g.globalCompositeOperation='lighter';halo(g,x,y,u*.52,hue,power*.53);
  for(let j=0;j<14;j++){
   const a=j*.45+v*.11,pts=[];
   for(let k=0;k<=80;k++){
    const f=k/80,theta=a+sin(f*6+v)*.32,ds=f*(.98+.025*sin(f*31+t+j));
    pts.push([x+cos(theta)*ds*w*.52,y+sin(theta)*ds*h*.62]);
   }
   line(g,pts,colour(hue+j*3,67,.31));const p=pts[Math.floor((v*.27+j*.283)%1*80)];halo(g,...p,14,hue,.78)
  }
  for(let j=0;j<45;j++){
   const a=j*.14,pts=[];
   for(let k=0;k<=90;k++){const f=k/90,theta=f*tau,r=u*(.205+.025*sin(theta*3+v+a)+.018*sin(theta*7-v+a));pts.push([x+r*cos(theta),y+r*.79*sin(theta)+.035*u*cos(3*theta+a)])}
   line(g,pts,colour(hue+sin(a)*25,65,.24),.8)
  }g.globalCompositeOperation='source-over'
 }
 function neural(g,w,h,t){
  const x=w/2,y=h*.47,r=Math.min(w*.35,h*.325),pod=s.eco.pod;
  g.globalCompositeOperation='lighter';halo(g,x,y,r*.72,hue,.34);
  const grow=(p,a,len,level,seed,shade)=>{
   const q=[p[0]+len*cos(a),p[1]+len*sin(a)];
   line(g,[p,q],colour(shade,60,.48),.4+level*.27);if(!level){bead(g,...q,.9,colour(shade));return}
   for(const v of [-1,1])grow(q,a+v*(.62+.25*sin(seed+v+t*.28)),len*.68,level-1,seed+v*5,shade+v*9)
  };
  pod.forEach((m,i)=>{
   const a=i*tau/pod.length-1.57,p=[x+cos(a)*r,y+sin(a)*r*.9],h=learned.has(describe(s,i).name)?169:246;
   grow(p,a,r*.153,learned.has(describe(s,i).name)?4:stage()-1,i,h);
   ray(g,[x,y],p,r*.22*sin(a),t*.36+i*.347,h,learned.has(describe(s,i).name)||shared?1:.57);
   halo(g,...p,18,h,.87);bead(g,...p,3,'#ecffff');g.textAlign='center';g.font='12px system-ui';g.fillStyle='#b6d5df';
   g.fillText(describe(s,i).name,p[0],p[1]+(p[1]>y?19:-11));
  });
  halo(g,x,y,24,hue,1);bead(g,x,y,5,'#fff');g.globalCompositeOperation='source-over'
 }
 function frame(ms){
  if(!dialog.open)return;
  anim=requestAnimationFrame(frame);
  if(stamp>=0&&ms-stamp<(reduced.matches?500:32))return;stamp=ms;
  const [g,w,h]=fit(canvas),t=reduced.matches?0:ms*.001*speed();
  for(let i=0;i<260;i++){g.fillStyle=i%6?'#5a98c573':'#c2edf0';g.fillRect(w*((i*.75487766)%1),h*((i*.5698403)%1),1,1)}
  ;[planet,chamber,neural][tab](g,w,h,t)
 }
 function update(now){
  const band=depthBand(),transition=s.time<until&&s.time>until-2.6&&until>0;
  const on=band||shared||transition;veil.hidden=!on;$('noeticStatus').hidden=!on;
  if(!on||now-last<45)return;last=now;
  const [g,w,h]=fit(veil),t=reduced.matches?0:s.time*speed();
  const list=s.eco.pod,weak=list.reduce((a,m)=>Math.min(a,m.oxygen),100);
  const status=(band?'黑域　':'')+(shared?'共享 '+(list.length+1)+' 只　最低血氧 '+Math.round(Math.min(weak,s.oxygen))+'%':'800–1,000 m');
  if($('noeticStatus').textContent!==status)$('noeticStatus').textContent=status;
  if(band||transition)for(let j=0;j<18;j++){
   const pts=[];for(let k=0;k<=70;k++){
    const f=k/70;pts.push([w*f,h*(.45+.12*sin(f*4+t*.45+j*.04)+.19*cos(f*8-t*.14+j*.025)+j*.006)])
   }line(g,pts,colour(200+j*4,64,.18),1)
  }
  if(shared){
   halo(g,w*.52,h*.87,w*.43,hue,.22);
   list.forEach((m,i)=>{
    const a=Math.atan2(m.z,m.x),range=Math.min(1,Math.hypot(m.x,m.z)/21);
    const x=w*(.5+(.18+.21*range)*sin(a)),y=h*(.51-(.16+.17*range)*cos(a)-.017*m.y);
    const c=m.oxygen<25?354:m.flight?52:m.prey>=0?25:m.role==='scout'?181:m.role==='flank'?258:133;
    const next=list[(i+1)%list.length],u=Math.atan2(next.z,next.x),d=Math.min(1,Math.hypot(next.x,next.z)/21);
    ray(g,[x,y],[w*(.5+(.18+.21*d)*sin(u)),h*(.51-(.16+.17*d)*cos(u)-.017*next.y)],22*cos(i+t*.2),t*.39+i*.087,c,.57);
    const who=describe(s,i);
    g.font='11px system-ui';g.fillStyle=colour(c,78,.94);g.textAlign='center';
    g.fillText(who.name+' · '+Math.round(m.oxygen)+'% · '+(m.leapChoice||m.role),x,y-9);
    ray(g,[w*.5,h*.64],[x,y],h*.13,t*.29+i*.143,c,.76);halo(g,x,y,11,c,.74)
   })
  }
  if(transition&&!reduced.matches)halo(g,w/2,h/2,w*(.16+1-(until-s.time)/2.5),240,(until-s.time)*.17)
 }
 window.addEventListener('pod-answer',e=>learned.add(describe(s,e.detail).name));
 return update
}
