// Keep the same controls, voyage and echo targets even on a WebGL-free device.
// The chart is a separate dialog. Never replace the swimming viewport with it.
import {fishPose,fishWater} from './ecology.mjs';
import {describe} from './pod.mjs';
import {spine} from './motion.mjs';
function coast(canvas){
 const c=document.createElement('canvas');canvas.after(c);c.id='coast';c.setAttribute('aria-hidden','true');
 const g=c.getContext('2d'),fish=[],spots=[];
 let zoom=1,pixel=1,cx,cy,origin,pore,t=0;
 const stroke=(color,w)=>{g.lineWidth=w;g.strokeStyle=color;g.stroke()};
 function whale(x,y,k,a,fin,s,far){
  g.save();g.translate(x,y);g.scale(k,k);g.rotate(-a);
  const r=spine(s,.92),q=spine(s,.77),tail=-7.8*r.y;
  g.globalAlpha=far?.57:1;g.fillStyle=far?'#0b313f':'#071a27';
  g.beginPath();g.moveTo(3.34,.14);g.bezierCurveTo(3.33,-.67,1.82,-.82,.29,-.8);
  g.quadraticCurveTo(-.29,-.98,-.62,-.65-fin);
  g.quadraticCurveTo(-.82,-.72-fin,-.66,-.64);
  g.bezierCurveTo(-2.1,-.47,-2.9,-7*q.y-.15,-3.98,tail-.08);
  g.lineTo(-4.69,tail-.28);g.lineTo(-4.18,tail+.12);
  g.quadraticCurveTo(-2.9,.09-6*q.y,-2.16,.34);
  g.bezierCurveTo(-.31,.93,2.96,1.06,3.34,.14);g.fill();stroke('#91d9e577',.022);
  g.fillStyle='#d7f6f2';g.beginPath();g.moveTo(3.31,.16);
  g.bezierCurveTo(2.7,.23,1.2,.67,-1.7,.42);g.bezierCurveTo(-.32,.89,2.82,1.04,3.31,.16);g.fill();
  g.beginPath();g.ellipse(2.13,-.13,.37,.124,.27,0,7);g.fill();
  g.fillStyle='#0a1f2d';g.beginPath();g.moveTo(1.56,.34);g.quadraticCurveTo(.46,1.92,.10,1.38);g.lineTo(.73,.35);g.fill();
  if(!far&&s.emotion!=='off'&&(s.hunt||s.evolved||s.airHeight||s.charge||s.burst||['rose','alert'].includes(s.emotion))){
   g.fillStyle=s.emotion==='rose'?'#ffa4d9':'#ff4958';g.beginPath();g.arc(2.61,.02,.054,0,7);g.fill()
  }
  g.restore();
 }
 function render(s){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,d=Math.min(2,devicePixelRatio||1);
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  g.setTransform(d,0,0,d,0,0);t=s.seconds;
  pixel=Math.min(w/13,h/8.3)*zoom;cx=.48*w;cy=.56*h+pixel*s.airHeight*.53;
  const line=Math.max(-50,cy-(s.depth+.78)*pixel),light=Math.exp(-s.depth/320);
  const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,light>.42?'#197897':'#0b334d');grad.addColorStop(.62,light>.42?'#064261':'#04172e');grad.addColorStop(1,'#010e1c');g.fillStyle=grad;g.fillRect(0,0,w,h);
  if(line>0){g.fillStyle='#83b6c4';g.fillRect(0,0,w,line)}
  for(let j=0;j<12;j++){
   const x=w*((j*.163+t*.003)%1.3)-.15*w;
   g.beginPath();g.moveTo(x,Math.max(line,0));g.lineTo(x-w*.2,h);g.lineTo(x+w*.016,h);g.closePath();g.fillStyle='rgba(115,234,241,'+.043*light+')';g.fill()
  }
  for(let j=0;j<340;j++){
   const x=(j*1731.23-t*(4+s.speed)*(1+j%6)+w*100000)%w,y=(j*421.37%h)+5*Math.sin(t+j);
   if(y<line)continue;g.fillStyle=s.bioGlow!==false&&j%7===0?'#8ffae8ac':'#c4fbff58';g.fillRect(x,y,1+j%2,1+j%2)
  }
  const wet=fishWater(s);fish.length=spots.length=0;
  for(let i=0;i<s.eco.absent.length;i++){
   const f=fishPose(s.eco,i,wet);if(!f)continue;fish.push(f);
   const x=cx+f.x*pixel*.57,y=cy-f.y*pixel*.55+f.z*pixel*.13;
   if(y<line+6)continue;g.fillStyle='#b0dfeb97';g.beginPath();g.ellipse(x,y,Math.max(3,pixel*.09),1.6,Math.atan2(-f.vy,f.vx),0,7);g.fill()
  }
  if(s.pod&&!s.crawling)s.eco.pod.forEach((p,j)=>{
   const a=describe(s,j),x=cx+pixel*(p.x*.51+p.z*.12),y=p.flight?line-(p.leap-s.depth+p.y)*pixel*.56:Math.max(line+pixel*.61,cy-p.y*pixel*.56+p.z*pixel*.145);
   const k=pixel*.58*a.length/7.8;whale(x,y,k,p.arc||p.vy*.09,a.fin*7.8/a.length,s,true);spots.push({x,y,index:j,r:Math.max(16,2*k)});
  });
  const a=describe(s,-1),tilt=.67*s.pitch+s.flightPitch,y=cy-s.airHeight*pixel;
  whale(cx,y,pixel*a.length/7.8,tilt,a.fin*7.8/a.length,s,false);
  const k=pixel*a.length/7.8;
  pore={x:cx+k*(1.8*Math.cos(tilt)-.72*Math.sin(tilt)),y:y-k*(1.8*Math.sin(tilt)+.72*Math.cos(tilt))};
  origin={x:2.61*Math.cos(tilt),y:s.airHeight+.24+2.61*Math.sin(tilt),z:0};
  if(s.sonar<2.3){g.beginPath();g.arc(cx+origin.x*pixel,cy-origin.y*pixel,s.sonar*pixel*4,0,7);stroke('#a7fff7aa',1.7)}
  canvas.dataset.pod=String(1+s.eco.pod.length);
 }
 return {fish,render,poreScreen:()=>pore,memberScreen:()=>spots,emitter:()=>origin,setZoom:v=>zoom=v,
  screenPoint:(x,y,r)=>({x:(x-cx)/pixel*r/10,y:(cy-y)/pixel*r/10,z:10-r}),dispose:()=>c.remove()};
}
export async function seaWindow(canvas,s,load,notice){
 let current,zoom=1,retry=document.getElementById('retry3d'),g,trying=false;
 function fallback(error){
  if(canvas.dataset.renderer==='2d')return;
  console.warn('Using contour renderer',error);current?.dispose?.();
  current=coast(canvas);canvas.dataset.renderer='2d';retry.hidden=false;current.setZoom(zoom);current.render(s)
 }
 async function resume(){
  if(trying)return;trying=true;retry.disabled=true;
  let next;
  try{
   g=await load();if(!g)throw Error('3D module unavailable');
   next=g.createScene(canvas);next.setZoom(zoom);next.render(s,.016,s.trail);
   current?.dispose?.();current=next;canvas.dataset.renderer='webgl';retry.hidden=true
  }catch(err){next?.dispose?.();fallback(err);if(!retry.hidden)notice('已切换到轻量游动视图')}
  finally{trying=false;retry.disabled=false}
 }
 retry.onclick=resume;
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('context lost')});
 canvas.addEventListener('webglcontextrestored',()=>{if(!retry.hidden)requestAnimationFrame(resume)});
 await resume();
 return {get fish(){return current.fish},render(...a){try{current.render(...a)}catch(e){fallback(e)}},
  setZoom:v=>current.setZoom(zoom=v),poreScreen:()=>current.poreScreen?.(),memberScreen:()=>current.memberScreen(),emitter:()=>current.emitter(),screenPoint:(...a)=>current.screenPoint(...a)};
}
