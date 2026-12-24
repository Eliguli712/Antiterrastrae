// Mix the supplied recording against the existing staff performance.
// Only gain and low-pass cutoff change. The playback clock stays continuous.
const clamp=x=>Math.min(1,Math.max(0,x));
import {layer} from './soundscape.mjs';
export function tideMix(c,bus){
 const encounter=layer(c,bus,'/game53/encounter.mp3');
 const part=c.createGain(),desk=c.createBiquadFilter(),bed=c.createBiquadFilter();
 desk.type=bed.type='lowpass';desk.frequency.value=16000;bed.frequency.value=3200;
 part.gain.value=0;part.connect(bed).connect(bus);desk.connect(bus);
 let last=-1,prev=0,source,ready=false;
 fetch('/game53/current.mp3').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(buf=>{
  source=c.createBufferSource();source.buffer=buf;source.loop=true;source.connect(part);source.start();ready=true
 }).catch(e=>console.warn('Percussion unavailable',e));
 return {desk,update(s,amount){
  const t=c.currentTime;
  if(!amount){if(last>=0)encounter(0,500,.045);if(last>=0)part.gain.setTargetAtTime(0,t,.045);last=-1;return}
  if(t-last<.083)return;
  const d=(s.distance||0)/Math.max(1,s.travelScale||1),dash=last<0?0:clamp((d-prev)/Math.max(.01,t-last)/14);
  last=t;prev=d;
  let crowd=0;const e=s.eco;
  if(e)for(let i=0;i<e.absent.length;i++){
   if(e.absent[i]>0)continue;
   const j=i*6,p=e.fish;crowd+=Math.exp(-.019*(p[j]**2+p[j+1]**2+p[j+2]**2))
  }
  const heat=clamp((s.ventProximity||0)*1.44),deep=clamp((s.depth-780)/100);
  const b=s.encounter,combat=b&&!b.result?1:0;
  const collision=combat?Math.exp(-(b.time-b.impact)*3):0;
  const tension=combat?clamp(.26+.54*b.load+.16*b.cycle/b.period+.32*collision):0;
  const energy=clamp(tension*.82+.28*clamp(crowd/46)+.38*dash+.25*(+!!s.dashing)+.37*heat+.16*deep);
  const blur=clamp(Math.max(s.blur||0,s.lensField?.absorb||0));
  s.duelReady=encounter(amount*tension*.73,Math.min(19000,10400+tension*7900+collision*2000)*(1-.67*blur),.18);
  const level=amount*energy*(.26+.24*deep+.18*heat+.2*tension);
  part.gain.setTargetAtTime(level,t,.32);
  bed.frequency.setTargetAtTime(680+(2400+9900*energy)*(1-.93*blur),t,.27);
  desk.frequency.setTargetAtTime(1200+(9300+4900*energy)*(1-.91*blur),t,.36);
  s.mixLevel=ready?energy:0;
 }}
}
