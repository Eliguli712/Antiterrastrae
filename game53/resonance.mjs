// Audible analogue of a damped rectangular cavity. Positions are fractions of
// the room dimensions. No real ultrasonic signal is sent to the speakers.
import {waterProfile} from './vent-field.mjs';
const pi=Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), $=id=>document.getElementById(id);
export function modes(length,width,height,c=343){
 const out=[];
 for(let i=0;i<5;i++)for(let j=0;j<4;j++)for(let k=0;k<3;k++){
  if(!i&&!j&&!k)continue;
  const hz=c*.5*Math.hypot(i/length,j/width,k/height);
  out.push({hz,shape:(x,y,z)=>Math.cos(i*pi*x)*Math.cos(j*pi*y)*Math.cos(k*pi*z)});
 }
 return out.sort((a,b)=>a.hz-b.hz).slice(0,18);
}
export function layers(s,origin){
 const profile=waterProfile(s),lens=s.lensField||{},lobes=[];
 function add(name,dx,dy,dz,rho,phase){
  const r=Math.max(.25,Math.hypot(dx,dy,dz)),z=s.depth-dy*.5;
  const between=waterProfile({...s,depth:Math.max(0,z),envTemp:undefined});
  const c=2/(1/profile.speed+1/between.speed),delay=2*r/c;
  const Z=profile.density*profile.speed,reflect=(rho-Z)/(rho+Z),cos=Math.abs(dy)/r;
  const a=reflect*(.55+.45*cos)*Math.exp(-r*(.00036+.00052*profile.silt))/(1+r/114);
  const hit=lens.active&&((dx*(lens.x-origin.x)+dy*(lens.y-origin.y)+dz*(lens.z-origin.z))/r>0);
  const gain=a*(1-(hit?lens.absorb:0));
  const hue=(phase+Math.min(80,14*Math.log1p(r))+Math.atan2(dz,dx)*27+(s.flow||0)*8+360)%360;
  lobes.push({name,r,delay,c,dx:dx/r,dy:dy/r,dz:dz/r,gain,hue});
 }
 add('底床',0,-Math.max(.4,s.bottom-s.depth+origin.y),0,6.2e6,155);
 if(!s.crawling)add('海面',0,Math.max(.25,s.depth-origin.y),0,415,267);
 const p=s.signalPoint||s.eco?.pod?.[s.targetMember];
 // A directed return uses the same delay and amplitude as the readout.
 // A residual beam can remain visible without injecting false future echoes.
 if(s.directedEcho){
  const {range:r,delay,speed:c,dx,dy,dz,gain,kind}=s.directedEcho;
  lobes.push({name:kind==='bed'?'底向':kind==='surface'?'面向':'散射',r,delay,c,dx,dy,dz,gain,hue:184});
 }else if(p&&(s.targetMember>=0||s.signalAt===s.time)){
  add('目标',p.x-origin.x,p.y-origin.y,p.z-origin.z,s.targetMember>=0?1.72e6:4.6e6,11);
 }
 if(s.pod)for(const m of s.eco.pod)add('同伴',m.x-origin.x,m.y-origin.y,m.z-origin.z,1.73e6,186);
 return lobes.sort((a,b)=>a.delay-b.delay);
}
export function acoustics(voyage,audio,notice){
 const s=voyage.s,chart=$('axes'),g=chart.getContext('2d'),screen=$('acoustics');
 let field=[],start=-20,lastUpdate=-10,shaft=0;
 function excite(origin){
  const [ctx,bus]=audio(),lens=s.lensField||{},profile=waterProfile(s);
  field=layers(s,origin);start=s.time;s.returns=field;
  const z=profile.density*profile.speed/1.5e6;
  const force=field.reduce((a,l)=>a+Math.abs(l.gain)*Math.exp(-l.delay*.85),0);
  const energy=clamp(Math.tanh(z*(.29+force*1.9+Math.abs(s.flow)*.33)*(.87+.19*Math.log1p(s.pressure)))*(1-(lens.absorb||0)),0,1);
  s.shock={time:start,energy,hue:field.reduce((v,a)=>v+Math.abs(a.gain)*a.hue,0)/(field.reduce((v,a)=>v+Math.abs(a.gain),0)||1),
    burst:energy>.67&&Math.random()<energy**2,origin:{...origin}};
  if(s.shock.burst)notice('彩色冲击波　·　'+Math.round(energy*100)+'%');
  const volume=+$('roomScale').value,table=modes(7.2*volume,4.8*volume,3.6*volume);
  shaft=table[0].hz;
  if(!ctx||!bus)return;
  const shift=1+(lens.shift||0),t=ctx.currentTime;
  if($('room').checked){
   const seconds=2.6,n=Math.floor(ctx.sampleRate*seconds),buffer=ctx.createBuffer(2,n,ctx.sampleRate);
   const L=buffer.getChannelData(0),R=buffer.getChannelData(1),src=clamp(.5+origin.z*.09,.08,.92);
   for(const {hz,shape} of table){
    const f=hz*shift,omega=2*pi*f,k=Math.exp(-(.0031+f*.000005)*omega/ctx.sampleRate);
    const phi=omega/ctx.sampleRate,cs=2*Math.cos(phi)*k,k2=k*k;
    const weight=.047*shape(.73,.36,src)/Math.sqrt(1+hz/140);
    const left=weight*shape(.3,.51,.39),right=weight*shape(.31,.51,.61);
    let p=1,q0=Math.cos(phi)/k;
    for(let i=0;i<n;i++){const x=p; p=cs*p-k2*q0;q0=x;L[i]+=left*x;R[i]+=right*x}
   }
   const player=ctx.createBufferSource(),gain=ctx.createGain();player.buffer=buffer;
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.86,t+.009);gain.gain.exponentialRampToValueAtTime(.0001,t+seconds);
   player.connect(gain).connect(bus);player.start(t)
  }
  for(const l of field){
   if(l.delay>8||Math.abs(l.gain)<.004)continue;
   const out=ctx.createPanner();out.panningModel='equalpower';out.distanceModel='inverse';out.refDistance=1;
   out.positionX.value=l.dz;out.positionY.value=l.dy;out.positionZ.value=-l.dx;
   const osc=ctx.createOscillator(),env=ctx.createGain(),when=t+l.delay+.004;
   const f=(s.shock.burst?145:510)*shift*(1+l.dy*.16);
   osc.frequency.setValueAtTime(f,when);osc.frequency.exponentialRampToValueAtTime(f*.47,when+.32);
   env.gain.setValueAtTime(.0001,when);env.gain.linearRampToValueAtTime(.22*Math.abs(l.gain),when+.007);env.gain.exponentialRampToValueAtTime(.0001,when+.41);
   osc.connect(env).connect(out).connect(bus);osc.start(when);osc.stop(when+.43)
  }
 }
 function draw(){
  if(screen.hidden||!field.length||s.time-lastUpdate<.045)return;
  lastUpdate=s.time;const t=s.time-start;
  const A=[0,0,0];g.clearRect(0,0,600,98);g.font='19px monospace';
  for(const l of field){
   const u=t-l.delay;if(u<0)continue;
   const impulse=Math.abs(l.gain)*Math.exp(-u*1.35)*Math.cos(u*21);
   A[0]+=impulse*l.dx;A[1]+=impulse*l.dy;A[2]+=impulse*l.dz;
  }
  for(let i=0;i<3;i++){
   const x=i*200;g.fillStyle='#689698';g.fillText('XYZ'[i],x+2,23);
   g.fillStyle='#305355';g.fillRect(x+31,14,150,2);g.fillStyle='hsl('+(field[i%field.length].hue|0)+' 85% 73%)';g.fillRect(x+106,9,73*Math.tanh(A[i]*4),12);
  }
  const order=field.filter(l=>l.name!=='同伴');
  order.forEach((l,i)=>{const x=200*i;g.fillStyle='hsl('+l.hue+' 74% 78%)';g.fillText(l.name+' '+(1e3*l.delay).toFixed(1)+' ms',x,55)});
  const h=s.lensField||{};g.fillStyle='#acd8e9';g.fillText(($('room').checked?'基模 '+shaft.toFixed(1)+' Hz':'直达声')+'　吸收 '+Math.round((h.absorb||0)*100)+'%　频移 '+((h.shift||0)*100).toFixed(1)+'%',1,87);
 }
 return {excite,draw};
}
