// Synthetic call alphabet for the game. These are not decoded animal messages.
const fs=44100,N=2048,H=512,tau=2*Math.PI;
const patterns=[[0,.13,.25,.53],[0,.16,.32,.43,.54],[0,.1,.24,.4,.55,.74]];
export function coda(i,metres) {
 const a=new Float32Array(fs),scale=1+Math.min(.1,metres*.001);
 for(const [j,t0] of patterns[i].entries()){
  const start=Math.round(fs*(.05+t0*scale));
  for(let k=0;k<2350&&k+start<a.length;k++){
   const t=k/fs,atk=1-Math.exp(-t*1300);
   a[start+k]+=atk*(.32*Math.sin(tau*(134+i*18)*t)*Math.exp(-t*72)
    +.45*Math.cos(tau*(850+i*330+j*32-2100*t)*t)*Math.exp(-t*290)
    +.36*Math.sin(tau*(5100+i*1250-22000*t)*t)*Math.exp(-t*650));
  }
 }
 return a;
}
function fft(x,y){
 for(let j=0,i=1;i<N;i++){
  let m=N>>1;for(;j&m;m>>=1)j^=m;j^=m;
  if(i<j)[x[i],x[j]]=[x[j],x[i]];
 }
 for(let size=2;size<=N;size*=2){
  const half=size>>1;
  for(let k=0;k<half;k++){
   const wr=Math.cos(tau*k/size),wi=-Math.sin(tau*k/size);
   for(let i=k;i<N;i+=size){
    const j=i+half,tr=wr*x[j]-wi*y[j],ti=wr*y[j]+wi*x[j];
    x[j]=x[i]-tr;y[j]=y[i]-ti;x[i]+=tr;y[i]+=ti;
   }
  }
 }
}
export function analyse(a){
 const frames=[],win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(tau*i/N));
 for(let at=0;at+N<=a.length;at+=H){
  const x=Float64Array.from(win,(w,j)=>w*a[j+at]),y=new Float64Array(N);
  fft(x,y);frames.push(x.slice(0,N/2).map((v,k)=>Math.hypot(v,y[k])*4/N));
 }
 const energy=frames.map(row=>row.reduce((n,p)=>n+p*p,0)),threshold=Math.max(...energy)*.095;
 const starts=[];let last=-10;
 energy.forEach((v,i)=>{if(v>threshold&&i-last>=6){starts.push(i*H/fs);last=i}});
 return {frames,starts,role:[4,5,6].indexOf(starts.length)};
}
export function display(canvas,analysis){
 const g=canvas.getContext('2d'),{width:w,height:h}=canvas,dh=(h-28)/3;
 g.fillStyle='#031720';g.fillRect(0,0,w,h);g.font='16px monospace';
 const bands=[[3000,20000,'3–20 kHz'],[300,3000,'0.3–3 kHz'],[20,300,'20–300 Hz']];
 const colour=u=>'hsl('+(198-u*53)+' 74% '+(7+u*69)+'%)';
 for(const [b,[lo,hi,name]] of bands.entries()){
  for(const [i,frame] of analysis.frames.entries()){
   const dx=(w-158)/analysis.frames.length;
   for(let j=0;j<dh-5;j++){
    const f=hi-(hi-lo)*j/(dh-5),k=Math.max(1,Math.round(f*N/fs));
    const u=Math.max(0,Math.min(1,(20*Math.log10(frame[k]+1e-7)+90)/90));
    g.fillStyle=colour(u);g.fillRect(100+i*dx,b*dh+j,dx+1,1.2);
   }
  }
  g.fillStyle='#bfedea';g.fillText(name,4,b*dh+dh/2);
 }
 for(let j=0;j<h-30;j++){g.fillStyle=colour(1-j/(h-30));g.fillRect(w-51,j,8,1)}
 g.fillStyle='#c8f6ed';g.fillText('0',w-38,15);g.fillText('−90',w-39,h-32);
 for(let i=0;i<5;i++)g.fillText((i*.24).toFixed(2)+'s',97+(w-169)*i/4,h-7);
}
export function soundCall(audio,a,dist,pan,shift=0,answerOnly=false){
 const [ctx,bus]=audio();if(!ctx||!bus)return;
 const buf=ctx.createBuffer(1,a.length,fs);buf.copyToChannel(a,0);
 for(const [delay,volume,dir] of answerOnly?[[0,.52/(1+dist/100),pan]]:[[0,.67,0],[.96+dist/1500,.46/(1+dist/100),pan]]){
  const src=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner();
  src.buffer=buf;src.playbackRate.value=(delay?.95:1)*(1+shift);g.gain.value=volume;p.pan.value=Math.max(-1,Math.min(1,dir));
  src.connect(p).connect(g).connect(bus);src.start(ctx.currentTime+delay);
 }
}
