// Synthesized registrations. Pipe ratios shape timbre without changing the
// score’s temperament or the timing of its coda clicks.
const organ=[[1,.57],[2,.20],[3,.13],[4,.07],[6,.03]];
const steel=[[1,.48],[2.76,.25],[5.4,.17],[8.93,.10]];
const voicesByStyle={
 organ:organ.map(([ratio,mix])=>({ratio,mix,wave:'sine',sustain:.95,attack:.045})),
 steel:steel.map(([ratio,mix],index)=>({ratio,mix,wave:'sine',sustain:.7/(1+index*.85),attack:.007})),
 symphonic:[
  {ratio:.5,mix:.19,wave:'triangle',sustain:1,attack:.18},
  {ratio:1,mix:.26,wave:'triangle',sustain:1.2,attack:.14,detune:-5},
  {ratio:1,mix:.26,wave:'triangle',sustain:1.2,attack:.16,detune:5},
  {ratio:2,mix:.18,wave:'sine',sustain:1.2,attack:.17},
  {ratio:3,mix:.11,wave:'sine',sustain:.65,attack:.08},
 ],
};

export function playScoreInstrument(audio,output,voices,{style,frequency,level,pan,length}){
 const registration=voicesByStyle[style];
 if(!registration||voices.size+registration.length>54)return;
 const panner=audio.createStereoPanner?.();
 if(panner){panner.pan.value=pan;panner.connect(output);}
 let active=0;
 const start=audio.currentTime+.013;
 for(const {ratio,mix,wave,sustain,attack,detune=0} of registration){
  if(frequency*ratio>=audio.sampleRate*.44)continue;
  const tone=audio.createOscillator(),volume=audio.createGain();
  const end=start+Math.max(attack+.06,length*sustain);
  tone.type=wave;tone.frequency.value=frequency*ratio;tone.detune.value=detune;
  volume.gain.setValueAtTime(.0001,start);
  volume.gain.exponentialRampToValueAtTime(Math.max(.0002,level*mix),start+attack);
  volume.gain.exponentialRampToValueAtTime(.0001,end);
  tone.connect(volume);volume.connect(panner??output);
  voices.add(tone);active++;
  tone.onended=()=>{
   voices.delete(tone);tone.disconnect();volume.disconnect();
   if(--active===0)panner?.disconnect();
  };
  tone.start(start);tone.stop(end+.01);
 }
 if(!active)panner?.disconnect();
}
