import {noteFrequency} from './soundtrack.mjs';
export const SWEEP_MS=1180;
export function playLineageSweep(audio,destination,{midi=53,direction=1,paired=false,character='ocean'}={}){
 if(audio?.state!=='running')return null;
 const start=audio.currentTime,duration=SWEEP_MS/1000,gain=audio.createGain();
 const filter=audio.createBiquadFilter();
 filter.type='lowpass';filter.frequency.value=character==='ocean'?1050:1600;
 filter.connect(gain);
 if(audio.createStereoPanner){
  const stereo=audio.createStereoPanner();
  stereo.pan.setValueAtTime(-.68*direction,start);
  stereo.pan.linearRampToValueAtTime(.68*direction,start+duration);
  gain.connect(stereo).connect(destination);
 }else gain.connect(destination);
 gain.gain.setValueAtTime(.0001,start);
 gain.gain.exponentialRampToValueAtTime(paired?.069:.087,start+.31);
 gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
 const frequencies=paired?[midi,midi+7]:[midi];
 const notes=frequencies.map((pitch,index)=>{
  const note=audio.createOscillator(),mix=audio.createGain();
  mix.gain.value=index?.55:1;
  const from=noteFrequency(pitch-3*direction);
  note.type=character==='ocean'&&index===0?'triangle':'sine';
  note.frequency.setValueAtTime(from,start);
  note.frequency.exponentialRampToValueAtTime(noteFrequency(pitch+5*direction),start+duration*.8);
  note.connect(mix).connect(filter);
  note.start(start);
  note.stop(start+duration+.04);
  return note;
 });
 notes[0].onended=()=>gain.disconnect();
 return ()=>{
  try{for(const note of notes)note.stop(audio.currentTime+.02);}catch(error){}
 };
}

export function coexistingGroups(records,age){
 const groups=new Map();
 for(const {group,range,node} of records){
  if(!range||!Number.isFinite(range[0])||!Number.isFinite(range[1]))continue;
  if(age<range[0]-1e-7||age>range[1]+1e-7)continue;
  if(!groups.has(group))groups.set(group,node);
 }
 return groups;
}
