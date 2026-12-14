import {polytonicGreek} from './greek-polytonic.mjs';
export const whaleFeedbackSources = [
 ['Ford (1991) · Orcinus orca', 'https://doi.org/10.1139/z91-206'],
 ['Sharma et al. (2024) · Project CETI', 'https://doi.org/10.1038/s41467-024-47221-8'],
 ['Kim et al. (2024) · audio-to-touch', 'https://doi.org/10.1109/TOH.2023.3338224'],
];

const copy = {
 en:['Whale soundtrack and haptics','Soundtrack mapping','Default soundtrack','Orca pulsed calls','Sperm whale codas','Sound','Vibration',
  'Synthesized calls follow the score. Vibration follows the same timing and envelopes on supported hardware. The browser can play pulses with gaps.',
  'Vibration is unavailable in this browser.','Audio-to-touch method','Vocalization research'],
 zh:['鲸类声轨与触觉','声轨映射','默认声轨','虎鲸脉冲叫声','抹香鲸点击序列','声音','振动',
  '合成叫声按声谱播放。支持振动的设备使用相同的节奏和声音包络，浏览器以脉冲和间隔表达。',
  '此浏览器不支持振动。','声音到触觉的映射方法','叫声研究'],
 de:['Wal-Klangspur und Haptik','Klangabbildung','Standardklangspur','Orca-Pulsrufe','Pottwal-Codas','Klang','Vibration',
  'Synthetische Rufe folgen der Partitur. Auf geeigneten Geräten nutzt die Vibration dieselben Zeitpunkte und Hüllkurven als Impulse und Pausen.',
  'Vibration ist in diesem Browser nicht verfügbar.','Methode der Klang-Tast-Abbildung','Rufforschung'],
 el:['Ήχος φαλαινών και απτική ανάδραση','Αντιστοίχιση ήχου','Προεπιλεγμένος ήχος','Παλμικές κλήσεις όρκας','Κώδικες κλικ φυσητήρα','Ήχος','Δόνηση',
  'Οι συνθετικές κλήσεις ακολουθούν την παρτιτούρα. Στις υποστηριζόμενες συσκευές οι δονήσεις ακολουθούν τους ίδιους χρονισμούς και περιβάλλουσες με παλμούς και παύσεις.',
  'Η δόνηση δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης.','Μέθοδος αντιστοίχισης ήχου και αφής','Έρευνα φωνημάτων'],
};

const polytonicCopy=copy.el.map(polytonicGreek);
function fingerprint(key) {
 let value=2166136261;
 for(const character of String(key))value=Math.imul(value^character.codePointAt(0),16777619);
 return value>>>0;
}

/** Feature-inspired composition. Durations are musical parameters in seconds. */
export function whaleCue(mode,key,{kind='branch',midi=55,rhythm,tuning=12}={}){
 const hash=fingerprint(key);
 const register=tuning===47?2**(Math.round((midi-55)*47/32)/47):2**((midi-55)/32);
 if(mode==='physeter'){
  const rhythms=[[0,.28,.403,.516,.636,.747],[0,.128,.267,.401,.548],[0,.16,.314,.452],[0,.225,.36,.485,.618]];
  const offsets=rhythms[kind==='split'||rhythm==='one-five'?0:hash%rhythms.length];
  const tempo=.86+((hash>>>9)%13)/40;
  const rubato=((hash>>>13)%11-5)*.0015;
  const ornament=kind==='split'&&rhythm!=='one-five'&&hash%4===0?[offsets.at(-1)+.12]:[];
  return [...offsets,...ornament].map((offset,i)=>({
   offset:offset*tempo+rubato*i,duration:.023+(i%3)*.006,
   frequency:(410+(hash%140))*register,level:i===0?.82:.53+(i%3)*.09,
  }));
 }
 if(mode==='orca'){
  const movement=(hash&1)?1:-1;
  const root=490*register;
  return [0, .14+(hash%5)*.014, .36+((hash>>>5)%7)*.015].map((offset,i)=>({
   offset,duration:[.095,.117,.18][i],frequency:root*(1+.2*i*movement),endRatio:1+movement*(.26-.035*i),level:[.58,.73,.89][i],
  }));
 }
 return [];
}

/** Preserve onset and convert each marked envelope to a binary actuator pulse. */
export function whaleVibrationPattern(events){
 const pattern=[];
 let end=0;
 for(const {offset,duration,level} of events){
  const start=Math.round(offset*1000);
  const length=Math.max(22,Math.round(duration*1000*(.54+.46*level)));
  if(pattern.length&&start<=end){
   const extension=Math.max(0,start+length-end);
   pattern[pattern.length-1]+=extension;
   end+=extension;
  }else{
   if(pattern.length||start>0)pattern.push(...(pattern.length?[start-end]:[0,start]));
   pattern.push(length);
   end=start+length;
  }
 }
 return pattern;
}

function soundEvent(context,destination,event,mode,level,pan,voices,observer,start=context.currentTime){
 const now=start+.01+event.offset;
 const end=now+event.duration;
 const main=context.createGain();
 const stereo=context.createStereoPanner?.();
 if(stereo){
  stereo.pan.value=pan;
  main.connect(stereo).connect(destination);
 }else main.connect(destination);
 const amplitude=event.level*level*(mode==='orca'?.23:.27);
 main.gain.setValueAtTime(.0001,now);
 main.gain.exponentialRampToValueAtTime(amplitude,now+(mode==='orca'?.018:.002));
 main.gain.exponentialRampToValueAtTime(.0001,end);
 const count=mode==='orca'?3:2;
 for(let part=0;part<count;part++){
  const oscillator=context.createOscillator(),gain=context.createGain();
  const multiplier=[1,mode==='orca'?2.68:2.87,1][part];
  oscillator.type=mode==='orca'&&part===2?'square':part===1?'triangle':'sine';
  oscillator.frequency.setValueAtTime(event.frequency*multiplier*(part===2?.113:1),now);
  oscillator.frequency.exponentialRampToValueAtTime(event.frequency*multiplier*(event.endRatio??.35)*(part===2?.113:1),end);
  gain.gain.value=[.67,.29,.04][part];
  oscillator.connect(gain).connect(main);
  voices.add(oscillator);
  observer?.add(oscillator);
  oscillator.onended=()=>{
   voices.delete(oscillator);
   observer?.delete(oscillator);
   oscillator.disconnect();gain.disconnect();
   if(part===count-1){main.disconnect();stereo?.disconnect();}
  };
  oscillator.start(now);oscillator.stop(end+.005);
 }
}

function timelineCue(beat){
 return {key:'timeline-'+beat,midi:[43,47,50,52,55,50,45,48][beat%8],level:.63,pan:beat%2?.24:-.24};
}

export function renderWhaleSoundtrack(context,destination,mode,duration){
 const voices=new Set();
 for(let beat=0;beat*2.25<duration;beat++){
  const {key,midi,level,pan}=timelineCue(beat);
  for(const event of whaleCue(mode,key,{midi})){
   soundEvent(context,destination,event,mode,level,pan,voices,undefined,beat*2.25);
  }
 }
 return context.startRendering();
}

const element=(name,attributes={})=>Object.assign(document.createElement(name),attributes);

export function mountWhaleFeedback(host,{language=()=> 'en',externalAudio,enabledAudio,onChange}={}){
 const voices=new Set();
 const summary=element('summary');
 const mode=element('select');
 for(const id of ['default','orca','physeter'])mode.add(new Option('',id));
 const audio=element('input',{type:'checkbox',checked:true});
 const haptics=element('input',{type:'checkbox'});
 const available=typeof globalThis.navigator?.vibrate==='function';
 const modeLabel=element('span'),audioLabel=element('span'),hapticsLabel=element('span');
 haptics.disabled=!available;
 function labeled(input,label){
  const field=element('label',{className:input.type==='checkbox'?'check':''});
  if(input.type==='checkbox')field.append(input,label);
  else field.append(label,input);
  return field;
 }
 const details=element('details',{className:'whale-feedback',open:true});
 const options=element('div',{className:'whale-feedback-options'});
 const explanation=element('p',{className:'fine'});
 const unsupported=element('p',{className:'fine'});
 unsupported.hidden=available;
 const links=element('div',{className:'whale-feedback-links'});
 const anchors=whaleFeedbackSources.map(([text,href])=>element('a',{textContent:text,href,target:'_blank',rel:'noopener'}));
 links.append(...anchors);
 options.append(labeled(mode,modeLabel));
 if(!enabledAudio)options.append(labeled(audio,audioLabel));
 options.append(labeled(haptics,hapticsLabel));
 details.append(summary,options,explanation,unsupported,links);
 host.replaceChildren(details);
 let audioContext,output,lastTime=-Infinity,lastBeat,lastVibration=-Infinity,vibrating=false;

 function updateLanguage(){
  const [heading,label,...words]=language()==='el'?polytonicCopy:copy[language()]??copy.en;
  summary.textContent=heading;
  modeLabel.textContent=label;
  for(const [i,option] of [...mode.options].entries())option.textContent=words[i];
  audioLabel.textContent=words[3];hapticsLabel.textContent=words[4];
  explanation.textContent=words[5];unsupported.textContent=words[6];
  anchors[2].textContent=words[7]+' · Kim et al. (2024)';
  for(const anchor of anchors.slice(0,2))anchor.setAttribute('aria-label',words[8]+' · '+anchor.textContent);
 }

 function active(){return mode.value!=='default';}
 const hasAudio=()=>enabledAudio?enabledAudio():audio.checked;
 async function arm(){
  if(!active()||!hasAudio()||externalAudio)return;
  const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
  if(!Audio)return;
  try{
   if(!audioContext){
    audioContext=new Audio();
    output=audioContext.createGain();
    output.gain.value=.24;
    output.connect(audioContext.destination);
   }
   await audioContext.resume();
  }catch{/* Touch remains available if audio initialization fails. */}
 }

 function emit(key,{focused=false,pan=0,midi=55,kind='branch',level=1,rhythm,tuning}={}){
  if(!active()||(!hasAudio()&&!haptics.checked))return;
  const now=performance.now();
  if(!focused&&now-lastTime<145)return;
  lastTime=now;
  const events=whaleCue(mode.value,key,{midi,kind,rhythm,tuning});
  const target=externalAudio?externalAudio():{context:audioContext,destination:output};
  if(hasAudio()&&target?.context?.state==='running'&&voices.size<40){
   for(const event of events)soundEvent(target.context,target.destination,event,mode.value,level,pan,voices,target.voices);
  }
  if(haptics.checked&&available&&(focused||now>=lastVibration)){
   const pattern=whaleVibrationPattern(events);
   vibrating=navigator.vibrate(pattern);
   lastVibration=now+pattern.reduce((total,duration)=>total+duration,0);
  }
 }

 function tick(seconds){
  if(!active()||!Number.isFinite(seconds))return;
  const beat=Math.floor(seconds/2.25);
  if(lastBeat===beat)return;
  lastBeat=beat;
  const {key,midi,level,pan}=timelineCue(beat);
  emit(key,{midi,level,pan});
 }

 function stop(){
  for(const voice of voices)try{voice.stop();}catch{/* Ended voice. */}
  if(vibrating)navigator.vibrate(0);
  vibrating=false;lastBeat=undefined;lastTime=lastVibration=-Infinity;
 }
 details.addEventListener('change',()=>{
  stop();
  void arm();
  onChange?.();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 updateLanguage();
 function setMode(value,{preview=false}={}){
  if(![...mode.options].some(option=>option.value===value))return;
  stop();
  mode.value=value;
  if(value!=='default')details.open=true;
  onChange?.();
  if(preview)void arm().then(()=>emit('map-scene-'+value,{focused:true}));
 }
 return {active,arm,emit,tick,stop,updateLanguage,setMode,selectedMode:()=>mode.value};
}
