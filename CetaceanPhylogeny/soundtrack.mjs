export const SCORE_BPM=90;
export const noteFrequency=midi=>440*2**((midi-69)/12);

const progression=[
 [38,45,53,60], // D minor seventh
 [34,41,50,57], // B-flat major seventh
 [41,48,52,57], // F major seventh
 [36,43,50,52]  // C add ninth
];
const levels=[.096,.069,.046,.028];

export function createSoundtrack(context,destination){
 let playing;
 function update(seconds){
  if(!playing)return;
  const measure=Math.floor(Math.max(0,seconds)*SCORE_BPM/240)%progression.length;
  if(measure===playing.measure)return;
  playing.measure=measure;
  const now=context.currentTime;
  playing.notes.forEach((note,index)=>{
   const frequency=noteFrequency(progression[measure][index]);
   if(note.frequency.value===frequency)return;
   note.frequency.setTargetAtTime(frequency,now,.082);
  });
 }
 function start(seconds=0){
  if(playing){update(seconds);return;}
  const now=context.currentTime;
  const measure=Math.floor(Math.max(0,seconds)*SCORE_BPM/240)%progression.length;
  const output=context.createGain(),pulse=context.createGain();
  output.gain.setValueAtTime(0,now);
  output.gain.setTargetAtTime(1,now,.024);
  pulse.gain.value=.78;
  pulse.connect(output).connect(destination);

  // A positive gain floor keeps the harmony audible between beats.
  const clock=context.createOscillator(),depth=context.createGain();
  clock.frequency.value=SCORE_BPM/60;
  depth.gain.value=.18;
  clock.connect(depth).connect(pulse.gain);
  clock.start(now);

  const notes=progression[measure].map((midi,index)=>{
   const note=context.createOscillator(),volume=context.createGain();
   note.type=index===0?'triangle':'sine';
   note.frequency.value=noteFrequency(midi);
   volume.gain.value=levels[index];
   note.connect(volume).connect(pulse);
   note.start(now);
   return note;
  });
  playing={notes,clock,output,measure};
 }
 function stop(){
  if(!playing)return;
  const {notes,clock,output}=playing;
  playing=null;
  const now=context.currentTime;
  output.gain.cancelScheduledValues(now);
  output.gain.setTargetAtTime(0,now,.016);
  clock.onended=()=>output.disconnect();
  for(const oscillator of [...notes,clock])oscillator.stop(now+.10);
 }
 return {start,update,stop};
}
