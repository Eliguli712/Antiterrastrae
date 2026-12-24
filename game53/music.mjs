// ANTITERRASTRAE • The Hull of Night — original 64-bar score.
// Seven sixteenth-triplet cells per bar. q = 147, one cell = 10/147 s.
// The form is shared by the game, printable conductor's reduction and audio mix.
// The coda gestures are fictional. See Sharma et al., doi:10.1038/s41467-024-47221-8
// and Miller et al., doi:10.1016/j.anbehav.2003.06.017 for the timing inspiration.
export const cell=60/147/6, measure=cell*7;
const chords=[
 [38,53,57,64,69],[34,53,57,60,65],[31,50,57,58,65],[36,52,55,62,69],
 [38,53,57,62,69],[41,53,57,64,72],[35,54,57,62,69],[33,52,55,62,64],
 [34,53,57,62,69],[36,52,55,62,67],[38,53,57,64,69],[33,52,57,61,67],
 [31,53,58,62,69],[34,53,57,60,65],[36,52,55,60,62],[33,52,55,61,64],
 [26,50,57,64,65],[29,53,60,64,69],[34,53,57,62,65],[36,52,55,62,67],
 [31,50,53,58,65],[27,51,55,62,69],[34,50,53,60,65],[33,52,55,61,69],
 [38,53,57,64,69],[36,52,55,62,69],[34,53,57,62,69],[31,50,57,58,65],
 [29,53,57,60,67],[36,52,55,62,69],[33,52,55,61,64],[26,50,57,62,64]
];
// Each pair is a call and an answer. Zero denotes breath. The last pitch
// of each row is the turn into the next bar, not a repeated arpeggio.
const lines=[
 [0,76,81, 77,76,74],[72,69,65, 69,72,76],[74,69,70, 77,81,79],[76,74,72, 0,67,69],
 [74,77,81, 86,84,81],[79,76,77, 81,84,88],[86,81,78, 74,71,69],[67,0,64, 69,73,76],
 [77,74,81, 89,88,86],[84,79,76, 74,76,79],[81,0,84, 86,88,89],[88,85,81, 76,73,69],
 [70,74,77, 81,77,74],[72,69,65, 72,76,77],[79,84,86, 88,86,84],[85,81,76, 73,0,69],
 [74,81,88, 89,93,88],[84,81,77, 76,77,81],[86,84,81, 77,74,72],[67,72,79, 86,88,91],
 [89,86,82, 81,79,77],[75,79,81, 86,87,91],[89,84,81, 77,74,70],[73,76,81, 85,88,91],
 [89,88,86, 81,77,76],[79,76,72, 67,69,74],[77,74,69, 65,62,65],[67,70,74, 77,79,81],
 [84,81,77, 72,67,65],[64,67,72, 76,79,74],[73,76,79, 81,76,73],[74,0,69, 64,62,0]
];
const beats=['K..h.s.','..S.h..','K.h..Ks','..S..hh','K..hK..','s.S..h.','K.K.hh.','..S.ssh',
             'K.h...K','.hS..s.','K..K.hh','s.S.h..','K.h.s.K','..S..K.','K.Kh.hs','S.sShhs'];
export function scoreBar(n){
 const i=n%64,j=i>>1,answer=i%2;
 const notes=lines[j].slice(answer*3,answer*3+3),durations=[[3,2,2],[2,2,3],[2,3,2],[4,2,1]][(i+(i>>3))%4];
 const [bass,...organ]=chords[j];let pos=0;
 const lead=notes.map((pitch,k)=>{const start=pos;pos+=durations[k];return {pitch,start,length:durations[k]}});
 return {lead,bass,organ,beat:beats[i%16],attack:!answer};
}
const hz=n=>440*2**((n-69)/12),clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const gain=(c,level,to)=>{const g=c.createGain();g.gain.value=level;g.connect(to);return g};
function table(c,amps){
 const a=Float32Array.from([0,...amps]);return c.createPeriodicWave(new Float32Array(a.length),a)
}
function filter(c,kind,freq,q,to){
 const f=c.createBiquadFilter();f.type=kind;f.frequency.value=freq;f.Q.value=q;f.connect(to);return f
}
// A single bounded pair of crossed taps, no bank of long-lived oscillators.
// Each source has a stop time. The audio clock, rather than rAF, owns the beat.
export function ensemble(c,out){
 const limiter=c.createDynamicsCompressor();limiter.threshold.value=-15;limiter.knee.value=9;limiter.ratio.value=5;limiter.attack.value=.009;limiter.release.value=.26;
 const volume=gain(c,0,out);limiter.connect(volume);
 const master=filter(c,'highpass',24,.64,limiter),room=gain(c,.8,master),abyss=gain(c,0,master),verb=gain(c,1,room);
 const organ=table(c,[1,.47,.18,.23,.055,.076,.031,.021,.009]);
 const bell=table(c,[1,.065,.19,.06,.008,.02,.09]),bow=table(c,[1,.42,.38,.2,.095,.14,.06,.023]);
 const bass=table(c,[1,.66,.52,.17,.29,.24,.07,.13,.045,.034,.045,.02,.02,.009]);
 const noise=c.createBuffer(1,Math.ceil(c.sampleRate*.25),c.sampleRate),a=noise.getChannelData(0);
 let seed=15678;for(let j=0;j<a.length;j++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;a[j]=seed/2147483648-1}
 function stereo(to,v){
  if(!c.createStereoPanner)return to;
  const p=c.createStereoPanner();p.pan.value=clamp(v,-1,1);p.connect(to);return p
 }
 for(const [t,gain0,x] of [[3.45,.16,-.79],[5.16,.14,.77],[9.12,.09,-.28],[14.8,.06,.32]]){
  const d=c.createDelay(1.4);d.delayTime.value=t*cell;verb.connect(d);
  d.connect(filter(c,'lowpass',3160,.3,gain(c,gain0,stereo(master,x))))
 }
 function env(to,t,a,d,r,level){
  const g=gain(c,0,to),p=g.gain;
  p.setValueAtTime(0,t);p.linearRampToValueAtTime(level,t+a);
  p.exponentialRampToValueAtTime(level*.62,t+Math.max(a+.001,d));p.exponentialRampToValueAtTime(.00002,t+d+r);
  p.linearRampToValueAtTime(0,t+d+r+.006);return g
 }
 function tone(wave,f,t,a,d,r,level,to,pan=0,end=f){
  const osc=c.createOscillator();if(wave)osc.setPeriodicWave(wave);
  osc.frequency.setValueAtTime(f,t);if(end!==f)osc.frequency.exponentialRampToValueAtTime(end,t+d);
  osc.connect(env(pan===0?to:stereo(to,pan),t,a,d,r,level));osc.start(t);osc.stop(t+d+r+.012);return osc
 }
 function hiss(t,to,f,level,decay,pan){
  const o=c.createBufferSource();o.buffer=noise;
  o.connect(filter(c,'bandpass',f,.76,env(stereo(to,pan),t,.001,.009,decay,level)));o.start(t);o.stop(t+decay+.024)
 }
 // Pitch sweeps, pause and antiphonal ornaments drawn from a shared pitch cell.
 function call(t,n,pan,answer,amount){
  const dur=answer?.54:.72,f=hz(n),base=answer?f*.749:f*.997;
  const osc=tone(bow,base*.7,t,.12,dur,.58,.11*amount,verb,pan);
  const k=osc.frequency;k.exponentialRampToValueAtTime(base*1.08,t+dur*.45);
  k.exponentialRampToValueAtTime(base*(answer?.71:.9),t+dur);
  const upper=tone(null,base*1.4,t+.03,.08,dur,.42,.039*amount,verb,pan*.68);
  upper.frequency.exponentialRampToValueAtTime(base*2.19,t+.03+dur*.45);
  upper.frequency.exponentialRampToValueAtTime(base*(answer?1.41:1.8),t+.03+dur);
  const lag=answer?.019:.0;
  for(const [j,b] of (answer?[0,1.2,2.12,4.3,4.69]:[0,1.15,2.19,4.14]).entries()){
   const when=t+cell*b+lag*(j/5);hiss(when,verb,2150+j*154,.057*amount,.027,pan);
   tone(null,1580+j*98,when,.0009,.005,.022,.036*amount,verb,pan,681)
  }
 }
 function schedule(bar,t,state={}){
  const b=scoreBar(bar),k=bar%64,j=bar>>1,phase=(bar>>6)%4;
  const side=.58*Math.sin(j*2.39996),swell=.78+.22*Math.sin(Math.PI*(k%16)/16),turn=clamp((state.turn||0)*.3,-.28,.28);
  if(b.attack){
   const d=measure*2;
   b.organ.forEach((m,i)=>{
    const f=hz(m);
    tone(organ,f,t+i*.009,.092+i*.022,d*.86,.61,.071*swell,verb,(i-1.5)*.28+turn);
    tone(bow,f*(i%2?1.002:.998),t+.032,.23,d*.94,.75,.027*swell,verb,(1.5-i)*.41);
   });
   tone(organ,hz(b.bass),t,.05,d*.91,.5,.14*swell,room);
   tone(null,hz(b.bass)/2,t,.09,d*.78,.48,.084,room);
   if(k%8===0)call(t+cell*.25,b.organ[1],-.69+turn,false,.76);
  }
  if(k%8===3)call(t+cell*.35,b.organ[1],.74+turn,true,.71);
  // A bell sweeps across the pod. Thin the upper line once every fourth cycle.
  b.lead.forEach(({pitch,start,length},i)=>{
   if(!pitch||phase===3&&i===1&&k<16)return;
   const when=t+start*cell,level=(i===0?.088:.062)*swell;
   tone(bell,hz(pitch),when,.007,cell*length*.58,.39,level,verb,side+turn);
   tone(null,hz(pitch)*2.002,when+.001,.006,.035,.19,level*.35,verb,-side);
   if((k>=8&&k<16||k>=32&&k<48||state.hunt)&&i!==1)tone(bow,hz(pitch-12),when,.029,cell*length*.82,.22,.044,verb,-side);
  });
  // Dry broken beat. Its quiet pulse at the surface is answered below 780 m.
  const active=k>=8&&k<60;
  for(let i=0;i<7;i++){
   const sym=b.beat[i],when=t+i*cell;
   if(sym==='K'){
    tone(null,142,when,.002,.09,.14,.32,abyss,0,46);
    if(active&&i===0)tone(null,109,when,.003,.082,.106,.073,room,0,55);
    hiss(when,abyss,1500,.086,.038,-.03);
   }else if(sym==='S'||sym==='s'){
    const force=sym==='S'?1:.37;
    tone(null,245,when,.002,.067,.073,.116*force,abyss,0,146);
    hiss(when,abyss,1820,.245*force,.142,.09);
    if(active&&force===1)hiss(when,verb,3230,.07,.081,.35);
   }else if(sym==='h'){
    hiss(when,abyss,6700,.102,.045,i%2?.63:-.52);
    if(active&&i%2)hiss(when,room,6140,.042,.031,-.56)
   }
  }
  const base=hz(b.bass),cut=filter(c,'lowpass',165,2.6,abyss);
  const span=cell*(k%4===3?3.6:6.62),peak=k%8===7?1620:k%2?570:1040;
  cut.frequency.setValueAtTime(130,t);cut.frequency.exponentialRampToValueAtTime(peak,t+span*.35);cut.frequency.exponentialRampToValueAtTime(135,t+span);
  tone(bass,base*.985,t+.016,.03,span,.083,.107,cut,-.27,base*1.012);
  tone(bass,base*1.012,t+.016,.026,span,.074,.093,cut,.27,base*.978);
  tone(null,base,t+.015,.021,span,.087,.104,abyss);
  if(k%8===7)for(let i=0;i<5;i++)hiss(t+cell*(4+i*.5),abyss,1710+310*i,.11-i*.014,.038,i*.26-.55);
  if(k%16===0){
   for(const [i,m] of b.organ.entries())tone(organ,hz(m+12),t,.087,measure*2,.95,.055,abyss,side*(i-1.5));
   hiss(t,abyss,5900,.14,.214,.19)
  }
 }
 function level(t,depth,amount){
  const u=clamp((depth-780)/55);
  // The registration opens from silence only below the threshold.
  abyss.gain.setTargetAtTime(depth>780?.48+.47*u*u*(3-2*u):0,t,.29);
  room.gain.setTargetAtTime(.92-.19*u,t,.19);
  volume.gain.setTargetAtTime(clamp(amount)*.89,t,.086)
 }
 return {schedule,level,call}
}
import {tideMix} from './tidal-mix.mjs';
export function installMusic(){
 const enabled=document.getElementById('scoreEnabled'),slider=document.getElementById('scoreLevel');
 const read=(k,d)=>{try{return localStorage.getItem('ant.score.'+k)??d}catch{return d}};
 if(enabled)enabled.checked=read('on','1')==='1';
 if(slider)slider.value=read('level','68');
 let duelOn=false,mix,ctx,band,state,clock=0,next=0,count=0,lastLevel=-1,lastBand=-1,active=false,answer=-1,last=0;
 function stop(){
  mix?.update(state,0);
  if(clock){clearInterval(clock);clock=0;band.level(ctx.currentTime,0,0);lastLevel=lastBand=-1}
 }
 function schedule(){
  if(!active||!band||document.hidden||ctx.state==='closed'||enabled&&!enabled.checked){stop();return}
  const now=ctx.currentTime;
  if(next<now-.012)next=now+.026;
  if(next<=now+.265){band.schedule(count++,Math.max(now+.004,next),state);next+=measure}
 }
 function sync(){
  if(!active||!ctx||document.hidden||enabled&&!enabled.checked){stop();return}
  const level=Number(slider?.value??68)/100,z=Math.min(840,Math.round(state?.depth||0));
  mix?.update(state,level);
  const duel=!!state?.encounter&&!state.encounter.result;
  if(level!==lastLevel||z!==lastBand||duelOn!==duel){duelOn=duel;band.level(ctx.currentTime,state?.depth||0,level*(duel?.29:1));lastLevel=level;lastBand=z}
  if(!clock){next=ctx.currentTime+.03;clock=setInterval(schedule,60);schedule()}
 }
 for(const el of [enabled,slider])if(el)el.addEventListener('input',()=>{
  try{localStorage.setItem('ant.score.'+(el===enabled?'on':'level'),el===enabled?String(+el.checked):el.value)}catch{}
  sync()
 });
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('pod-answer',e=>{answer=+e.detail});
 return (c,bus,s,on)=>{
  active=!!(c&&bus&&s&&on);state=s;
  if(active&&!band){ctx=c;mix=tideMix(c,bus);band=ensemble(c,mix.desk)}
  sync();
  if(clock&&answer>=0&&ctx.currentTime-last>.42){
   const m=state.eco?.pod?.[answer];
   band.call(ctx.currentTime+.14,scoreBar(Math.max(0,count-1)).organ[1],clamp((m?.z??4)/14,-.8,.8),true,.8);
   answer=-1;last=ctx.currentTime
  }else if(!clock)answer=-1
 }
}
