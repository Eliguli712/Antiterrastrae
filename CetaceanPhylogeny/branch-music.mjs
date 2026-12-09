import {noteFrequency} from './soundtrack.mjs';

const voices={
 archaeocetes:['triangle',.28,.07,2],basilosaurids:['sine',.39,.07,3],kekenodontids:['sine',.22,.18,2],
 mysticetes:['sine',.35,.14,2],odontocetes:['triangle',.16,.14,3],physeteroids:['sine',.28,.14,4],
 delphinoids:['triangle',.14,.14,2],ziphiids:['triangle',.21,.14,2],other:['sine',.18,.07,2],
};
const motifs={
 branch:[0],split:[0,4,7],early:[0,2,7],late:[0,-3,-7],living:[0,7,12],
};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));

export function branchPitch(anchor,depth,sibling){
 const steps=[0,2,3,5,7,9];
 return clamp(anchor+steps[(depth*2+sibling)%steps.length]-3+(sibling%2)*2,35,88);
}

export function playBranchMotif(context,output,{midi,kind,group,duration,pan=0,start=context.currentTime},active){
 const notes=motifs[kind]||motifs.branch;
 const [wave,attack,overtoneGain,harmonic]=voices[group]||voices.other;
 const span=clamp(duration,.18,1.7);
 const level=(kind==='branch'?.19:.15)/Math.sqrt(notes.length);
 for(let index=0;index<notes.length&&active.size<24;index++){
  const onset=start+index*(kind==='split'?.045:.085), t=index?span*.73:span;
  const envelope=context.createGain();
  const oscillator=context.createOscillator(), overt=context.createOscillator(), overGain=context.createGain();
  const target=context.createStereoPanner?.();
  const base=noteFrequency(midi+notes[index]);
  oscillator.type=wave;
  oscillator.frequency.value=base;
  overt.type='sine';
  overt.frequency.value=base*harmonic;
  overGain.gain.value=overtoneGain;
  if(kind==='branch'){
   oscillator.frequency.setValueAtTime(base*.972,onset);
   oscillator.frequency.exponentialRampToValueAtTime(base,onset+t*.62);
  }
  envelope.gain.setValueAtTime(.0001,onset);
  envelope.gain.exponentialRampToValueAtTime(level,onset+Math.min(.10,t*attack));
  envelope.gain.exponentialRampToValueAtTime(.0001,onset+t);
  oscillator.connect(envelope);
  overt.connect(overGain).connect(envelope);
  if(target){target.pan.value=clamp(pan,-.72,.72);envelope.connect(target).connect(output);}
  else envelope.connect(output);
  active.add(oscillator);
  oscillator.start(onset);overt.start(onset);
  oscillator.stop(onset+t+.012);overt.stop(onset+t+.012);
  oscillator.onended=()=>{active.delete(oscillator);oscillator.disconnect();overt.disconnect();overGain.disconnect();envelope.disconnect();target?.disconnect();};
 }
}
