// All sample sources are local Sound recordings. The same controls and
// gain envelope drive web, packaged WebKit and offline Chromium.
export function layer(c,bus,url){
 const amp=c.createGain(),low=c.createBiquadFilter();low.type='lowpass';
 amp.gain.value=0;low.frequency.value=16000;amp.connect(low).connect(bus);
 let ready=false;
 fetch(url).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(buf=>{
  const player=c.createBufferSource();player.buffer=buf;player.loop=true;player.connect(amp);player.start();ready=true
 }).catch(e=>console.warn('Recording unavailable',e));
 return (gain,cut,attack=.24)=>{
  amp.gain.setTargetAtTime(gain,c.currentTime,attack);low.frequency.setTargetAtTime(Math.min(c.sampleRate*.46,cut),c.currentTime,.16);
  return ready
 }
}
export function acousticOutput(c,output,bus){
 const sub=c.createBiquadFilter(),hi=c.createBiquadFilter(),hp=c.createBiquadFilter(),drc=c.createDynamicsCompressor();
 hp.type='highpass';hp.Q.value=.54;sub.type=hi.type='peaking';
 sub.frequency.value=25;hi.frequency.value=Math.min(15500,c.sampleRate*.42);sub.Q.value=2.5;hi.Q.value=4.7;
 drc.attack.value=.008;drc.release.value=.23;drc.knee.value=16;
 output.connect(hp).connect(sub).connect(hi).connect(drc).connect(c.destination);
 const surf=layer(c,bus,'/game53/surf.mp3');
 let last=-1;
 return s=>{
  if(c.currentTime-last<.06)return;
  last=c.currentTime;
  const get=id=>document.getElementById(id).value;
  const [floor,threshold,ratio,treble]=({phones:[26,-20,4,-3],compact:[82,-24,6,-5],full:[17,-13,2.5,-1]})[get('deviceMix')];
  hp.frequency.setTargetAtTime(floor,last,.08);drc.threshold.setTargetAtTime(threshold,last,.08);drc.ratio.setTargetAtTime(ratio,last,.08);
  sub.gain.setTargetAtTime(Number(get('subTrim')),last,.09);
  const b=s.encounter,flash=b&&!b.result?Math.exp(-Math.max(0,b.time-b.impact)*4):0;
  hi.gain.setTargetAtTime(Math.min(1,Number(get('airTrim'))+treble+flash*2.5),last,.05);
  const o=s.oceanState||{},run=Math.hypot(o.east||0,o.north||0),h=Math.min(1,(o.height||0)/5);
  const top=Math.exp(-s.depth/4.3),shore=s.river?.52:1;
  const crest=.79+.21*Math.sin(s.swellPhase0||0);
  const gain=.083+.115*Math.min(1,run)+top*shore*(.23+.62*h)*crest;
  s.surfReady=surf(gain,205+top*(4600+8400*h)+Math.min(500,run*230),.31);
  s.soundLevel=gain
 }
}
