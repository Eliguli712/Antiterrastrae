import {sites,rings,cell} from './recurrence.mjs';
import {drawDrift,drawMembers} from './prime-pod.mjs';
const tau=Math.PI*2,polar=(a,r)=>[r*Math.cos(a),r*Math.sin(a)],hue=n=>265-293*Math.sqrt(n/121);
const ink=['#51737e','#75ffe4','#ff9c73'];
const byPhase=sites.slice().sort((a,b)=>Math.atan2(a.y,a.x)-Math.atan2(b.y,b.x));
const ages=rings.map(n=>sites.filter(q=>q.n===n&&q.p));
function line(c,x,y,r,shade,width=.9){
 c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=shade;c.lineWidth=width;c.stroke()
}
function dot(c,x,y,r,col){
 c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()
}
function hex(c,x,y,r,col,edge){
 c.beginPath();for(let j=0;j<=6;j++){const [a,b]=polar((j+.5)*tau/6,r);c.lineTo(x+a,y+b)}
 c.closePath();if(col){c.fillStyle=col;c.fill()}c.strokeStyle=edge;c.lineWidth=.77;c.stroke()
}
// The drawing works in a 600-unit field. Return hit coordinates in precisely
// that frame, so touch and mouse select the same shell on a HiDPI screen.
// Dry brush rings and wet pigment live on a fixed sheet. Only the cells
// and cursor animate, so the grain stays attached to its world coordinates.
let sheet,key;
function wash(c,m,u){
 const water=m.tone||[.04,.18,.22],luma=water[0]*.22+water[1]*.66+water[2]*.12;
 const peak=Math.max(.08,...water),tone=water.map(v=>Math.round(255*v/peak));
 const tint=(alpha)=>'rgba('+tone.join(',')+','+alpha+')';
 const palette=[[154,140,243],[86,168,226],[84,221,211],[132,202,134],[240,181,88],[233,121,116],[222,102,170]];
 const pigment=(f,alpha)=>{
  const tintMix=.21+.18*Math.min(1,luma*2),v=Math.min(5.999,6*f),k=Math.floor(v);
  const rgb=palette[k].map((a,j)=>Math.round((1-tintMix)*(a+(palette[k+1][j]-a)*(v-k))+tone[j]*tintMix));
  return 'rgba('+rgb.join(',')+','+alpha+')'
 };
 let seed=7517;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const haze=c.createRadialGradient(-24,-34,18,0,0,267);
 haze.addColorStop(0,tint(.12));haze.addColorStop(.71,tint(.15));haze.addColorStop(1,tint(0));
 dot(c,0,0,268,haze);
 for(let j=0;j<6;j++){
  c.beginPath();c.moveTo(0,0);c.lineTo(...polar(tau*j/6,261));c.strokeStyle='#8ad1f644';c.stroke()
 }
 for(const n of rings){
  const r=Math.sqrt(n)*u;if(r>230)break;
  for(let k=0;k<3;k++){
   c.beginPath();
   for(let j=0;j<=225;j++){
    const theta=tau*j/225;
    c.lineTo(...polar(theta,r+Math.sin(theta*4+n)*.55+(rand()-.5)*1.5))
   }
   c.strokeStyle=pigment(r/230,.24-.06*k);c.lineWidth=k?.56:1.13;c.stroke()
  }
 }
 for(const {a,b,x,y,i,n,p} of sites){
  if(!m.active[i])continue;
  seed=(((m.origin[0]+a)*9973)^((m.origin[1]+b)*7213)^117015)>>>0;
  const depth=Math.sqrt(n)/m.radius,X=u*x,Y=u*y;
  hex(c,X,Y,u*.568,null,tint(.22-.099*depth));
  if(!p)continue;
  const f=Math.min(1,depth),alpha=1-.52*f**5;
  const g=c.createRadialGradient(X-u*.10,Y+u*.06,0,X,Y,u*.79);
  g.addColorStop(0,pigment(f,alpha));g.addColorStop(.54,pigment(f,alpha*.78));
  g.addColorStop(.68,pigment(f,alpha*.30));g.addColorStop(1,pigment(f,0));
  dot(c,X,Y,u*.8,g);
  for(let k=0;k<4;k++){
   c.beginPath();
   for(let j=0;j<6;j++){
    const v=polar((j+.5)*tau/6,u*.56),w=polar((j+1.5)*tau/6,u*.56);
    for(let q=0;q<7;q++){
     const t=q/7;
     c.lineTo(X+v[0]*(1-t)+w[0]*t+(rand()-.5)*u*.105,Y+v[1]*(1-t)+w[1]*t+(rand()-.5)*u*.114)
    }
   }
   c.closePath();c.fillStyle=pigment(f,.123*alpha);c.fill();
   c.strokeStyle=pigment(f,.26*alpha);c.lineWidth=.62;c.stroke()
  }
  for(let k=0;k<35;k++){
   const [dx,dy]=polar(rand()*tau,u*(rand()**.6)*.7);
   dot(c,X+dx,Y+dy,rand()*.78,k%2?'#effeff3a':'#09233434')
  }
 }
 for(let j=0;j<5;j++){
  c.beginPath();
  for(let k=0;k<=6;k++)for(const [o,r] of [[-.055,246],[0,262],[.055,246]]){
   c.lineTo(...polar(k*tau/6+o,r+rand()*2))
  }
  c.closePath();c.strokeStyle=j?'#8ad9fa20':'#c2f4ff99';c.lineWidth=j?1:1.5;c.stroke()
 }
}
function hexaring(c,m,t,hits){
 const u=228.8/m.radius;
 const stamp=m.coords.join('/')+'·'+m.radius+'·'+m.tone?.map(v=>Math.round(v*50)).join('/');
 if(stamp!==key){
  sheet??=document.createElement('canvas');sheet.width=sheet.height=1200;
  const ctx=sheet.getContext('2d');ctx.setTransform(2,0,0,2,600,600);
  wash(ctx,m,u);key=stamp
 }
 c.drawImage(sheet,-300,-300,600,600);
 drawDrift(c,m,sites,u,t);
 const r=Math.sqrt(rings[m.lane])*u;
 if(r<=230)line(c,0,0,r,'#d8fdff94',1.35);
 const seq=rings.map(()=>0);
 for(const site of byPhase){
  const {x,y,i,n,p}=site;
  if(!m.active[i])continue;
  const v=m.board[i],j=rings.indexOf(n),f=Math.sqrt(n)/m.radius;
  c.globalAlpha=1-.44*f**4;
  if(v||m.trail[i])dot(c,x*u,y*u,v?.167*u:1.35,v?ink[v]:'#c6faff88');
  if(p){
   if(j===m.lane||i===m.address)line(c,u*x,u*y,i===m.address?u*.49:u*.26,'#fcffff',1.17);
   hits.push([u*x,u*y,j,(seq[j]++ + .1)/ages[j].filter(s=>m.active[s.i]).length])
  }
 }
 c.globalAlpha=1;
 if(!m.board[cell(0,0)])dot(c,0,0,3.5,'#e5f7ff');
 drawMembers(c,m,u)
}
function shell(c,m,t,hits){
 // Successive turns just meet. A chamber spans two acoustically coupled
 // lamellae, with a swept septum at either end and a luminous siphuncle.
 const M=63,R=263,k=.113,shrink=Math.exp(-k*tau),inc=tau/16;
 const pos=(i,v)=>{const a=(i-M)*inc;
  const radius=R*Math.exp(k*a)*(shrink+(1-shrink)*v);
  const bend=.136*Math.sin(v*Math.PI)+.058*v;
  return polar(a-.77+bend,radius)
 };
 c.translate(-24,18);
 for(let i=0;i<M;i++){
  const j=i%16,node=ages[j][Math.floor(i/16)%ages[j].length];
  const [x,y]=pos(i+.5,.51),[x0,y0]=pos(i+.5,0),[x1,y1]=pos(i+.5,1);
  const level=m.board[node.i],chosen=j===m.lane;
  const g=c.createLinearGradient(x0,y0,x1,y1);
  g.addColorStop(0,'#144f7c');g.addColorStop(.23,'#338db6');g.addColorStop(.42,level===1?'#cefff7':'#7fe6e1');
  g.addColorStop(.51,'#d2deca');g.addColorStop(.69,level===2?'#ffbf99':'#ed945e');g.addColorStop(1,'#883954');
  c.beginPath();
  for(let z=0;z<=14;z++)c.lineTo(...pos(i,z/14));
  for(let z=1;z<=8;z++)c.lineTo(...pos(i+z/8,1));
  for(let z=14;z>=0;z--)c.lineTo(...pos(i+1,z/14));
  for(let z=8;z>=0;z--)c.lineTo(...pos(i+z/8,0));
  c.closePath();c.fillStyle=g;
  c.globalAlpha=chosen?1:.69+.09*Math.cos(i*.37-t*1.46)+.14*(level>0);
  c.fill();c.lineWidth=chosen?2.4:1.05;c.strokeStyle=chosen?'#fffefa':'#ffefde';c.stroke();c.globalAlpha=1;
  if(level||chosen)dot(c,x,y,1.25+i*.031,chosen?'white':ink[level]);
  hits.push([x-24,y+18,j,(i+.5)/M])
 }
 for(const v of [.01,.42,.51,.59,.995]){
  c.beginPath();for(let h=0;h<=M*8;h++)c.lineTo(...pos(h/8,v));
  c.strokeStyle=v===.01?'#98f7a9':v>.9?'#c3e8ff':'#ffffff93';c.lineWidth=v>.9?1.93:.94;c.stroke()
 }
 for(let j=0;j<34;j++)dot(c,...pos((t*2.2+j*1.917)%M,.51),1+j%3*.35,'white');
 c.translate(24,-18)
}
// A Clifford configuration via equal-length generators. Even subsets are
// points, odd subsets are centres. Toggling one vector preserves incidence.
// Show the terminal star of each n. Circle radii are in diagram units.
function strings(c,m,t,hits){
 const unit=48;
 for(let n=3;n<=10;n++){
  const j=n-3,col=12+44*j,sel=(m.lane%8)===j;
  const theta=2.4+j*.71+t*.061;
  const [x,y]=polar(theta,87+30*Math.cos(j*1.95));
  const css=(a)=>`hsla(${col},95%,70%,${a})`;
  if(n%2)line(c,x,y,unit,css(sel?1:.76),sel?3.1:1.78);
  const r=n%2?unit:unit*(1.28+.46*j/7+.26*Math.cos(t*.23+n));
  for(let k=0;k<n;k++){
   const f=(k+.07*Math.sin(k*7+n))*tau/n+t*.12*(j%2?1:-1);
   const [dx,dy]=polar(f,r);
   if(n%2){
    const [a,b]=polar(f+tau/n+.06*Math.sin(n+k),r);
    line(c,x+dx+a,y+dy+b,r,css(.31+sel*.30));
   }else line(c,x+dx,y+dy,r,css(.55+sel*.40),sel?1.74:1.12);
   const point=cell(k-5,j-4),live=m.board[point];
   dot(c,x+dx,y+dy,live?3.5:1.86,live?ink[live]:css(.94));
   if(n%2===0){
    const [hx,hy]=polar(f+t*.92,r);
    dot(c,x+dx+hx,y+dy+hy,sel?2.66:1.52,css(.92))
   }
   hits.push([x+dx,y+dy,j+(k%2)*8,k/n])
  }
  dot(c,x,y,sel?6:3,css(1));hits.push([x,y,j,0]);
  c.font='bold 13px monospace';c.fillStyle='#edffff';c.fillText('n'+n,x+7,y-7)
 }
}
export function drawGlyph(canvas,m,time){
 const c=canvas.getContext('2d'),k=canvas.width/600;
 c.setTransform(k,0,0,k,300*k,300*k);c.clearRect(-300,-300,600,600);
 const hits=[];
 c.save();
 for(let i=0;i<180;i++){
  const a=tau*i/180;
  c.beginPath();c.moveTo(...polar(a,277));c.lineTo(...polar(a,i%15?280:287));
  c.lineWidth=i%15?.86:1.36;c.strokeStyle=i%15?'#699ca180':'#93fff4';c.stroke()
 }
 line(c,0,0,272,'#5798a528');line(c,0,0,289,'#5798a544');
 const phase=(m.g%64)/64;
 c.beginPath();c.arc(0,0,289,-tau/4,tau*(phase-.25));c.strokeStyle='#abf8e4';c.lineWidth=1.55;c.stroke();
 ;[shell,hexaring,strings][m.mode](c,m,time,hits);
 c.restore();return hits
}
