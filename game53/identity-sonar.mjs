// Two pulse sources and rising motes, adapted from the original volumetric sonar opening.
export function installSonar(){
 const opening=document.getElementById('opening'),c=document.getElementById('veilCv'),g=c.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),tau=2*Math.PI;
 let w,h,frame,now=0,last=0,radius=0,hover;
 const particles=Array.from({length:190},()=>[Math.random(),Math.random(),Math.random(),Math.random()*tau]);
 function fit(){
  const scale=Math.min(2,devicePixelRatio||1);
  w=opening.clientWidth;h=opening.clientHeight;radius=Math.min(650,Math.max(285,Math.min(w*.54,h*.69)));
  c.width=Math.round(w*scale);c.height=Math.round(h*scale);g.setTransform(scale,0,0,scale,0,0);
  schedule();
 }
 function schedule(){
  if(frame)cancelAnimationFrame(frame);
  last=0;frame=0;if(!opening.hidden&&!document.hidden)frame=requestAnimationFrame(draw);
 }
 function ring(x,y,size,seed,a,color){
  g.beginPath();
  for(let j=0;j<=164;j++){
   const d=tau*j/164, r=size*(1+.063*Math.sin(3*d+seed)+.042*Math.sin(5*d+seed*1.7)+.032*Math.sin(8*d-now*.47+seed*2.3));
   g.lineTo(x+Math.cos(d)*r,y+Math.sin(d)*r*.92);
  }
  g.globalAlpha=a;g.strokeStyle=color;g.lineWidth=.87;g.closePath();g.stroke();
 }
 function draw(time){
  frame=0;if(opening.hidden||document.hidden)return;
  if(last&&!reduced.matches)now+=Math.min(.06,(time-last)/1000);
  last=time;g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,w,h);
  g.globalCompositeOperation='lighter';
  for(const [u,v,f,p] of particles){
   const y=(1+(v-now*(6+f*15)/h)%1)%1*h,x=u*w+Math.sin(y*.021+p+now*.3)*10;
   const r=.55+f*f*1.85,light=(.65+.35*Math.sin(now*1.2+p))*(.44+.56*(1-y/h));
   g.fillStyle=f>.78?'#cebbfd':'#97e9fa';g.globalAlpha=.105*light;g.beginPath();g.arc(x,y,r*2.6,0,tau);g.fill();
   g.globalAlpha=light*.52;g.beginPath();g.arc(x,y,r*.68,0,tau);g.fill();
  }
  const cy=h*.45,cx=w*.5,grad=g.createLinearGradient(cx-radius,0,cx+radius,cy*.5);
  ['#498aa6','#68e0dc','#97bbff','#ba9be9','#ffb7df'].forEach((v,i)=>grad.addColorStop(i/4,v));
  for(let j=0;j<5;j++){
   const t=(now*.093+j*.2+.13)%1;
   for(const side of [-1,1]){
    const seed=side*.67+now*.17+t*2.4,x=cx+side*radius*.136,y=cy-t*11;
    for(let i=0;i<3;i++)ring(x,y,Math.max(0,t*radius-i*5.7),seed+i*.026,(.195-.054*i)*Math.sin(t*Math.PI)**1.6,grad);
   }
  }
  if(hover){
   const age=now-hover.time;
   if(age>2.4)hover=null;
   else for(let i=0;i<3;i++)ring(hover.x,hover.y,Math.max(1,age*83-9*i),.15,(1-age/2.4)*.25,grad);
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  if(!reduced.matches)frame=requestAnimationFrame(draw);
 }
 opening.addEventListener('pointermove',e=>{if(!reduced.matches&&(!hover||now-hover.time>.65))hover={x:e.clientX,y:e.clientY,time:now}});
 opening.addEventListener('click',e=>{
  if(e.target.closest('button,a,select,label,input,.mast,footer')||opening.classList.contains('leaving')||opening.scrollHeight>opening.clientHeight+1)return;
  document.getElementById('dive').click();
 });
 new MutationObserver(schedule).observe(opening,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',schedule);
 window.addEventListener('resize',fit);fit();
}
