import { bindGlobeRelief, makeReliefRenderer, mapCamera } from './paleomap-renderer.mjs';
import { prepareTemporalModel } from './paleomap-model.mjs';
import { mapGraticule, paintGraticule } from './paleomap-geography.mjs';
import { renderWhaleSoundtrack } from './whale-feedback.mjs';
import { playBreakcoreBar } from './breakcore-music.mjs';
import { prepareAtlasTree } from './tree-supplements.mjs';
import { paintPressureScale } from './paleomap-pressure.mjs';

const copy = {
 en:{title:'Export an animation',size:'Resolution',duration:'Duration',mp4:'MP4 with music',gif:'GIF (silent)',cancel:'Cancel',credit:'Music: Evolution in Sound, Coda breakcore. Orchestrated over the selected geological span.',render:'Rendering',prepare:'Preparing source layers and soundtrack…',done:'Export downloaded.',canceled:'Export cancelled.',error:'Export could not finish.',codec:'MP4 encoding is unavailable in this browser. Try current desktop Chrome or Safari, or export GIF.',age:'Ma'},
 zh:{title:'导出古地理动画',size:'分辨率',duration:'时长',mp4:'带音乐的 MP4',gif:'GIF（静音）',cancel:'取消',credit:'配乐来自《演化声谱》的 Coda breakcore 编曲，按所选地质时段编排。',render:'正在渲染',prepare:'正在准备源图层和声轨…',done:'文件已下载。',canceled:'已取消导出。',error:'无法完成导出。',codec:'当前浏览器无法编码 MP4。请试用新版桌面 Chrome 或 Safari，或导出 GIF。',age:'Ma'},
 de:{title:'Animation exportieren',size:'Auflösung',duration:'Dauer',mp4:'MP4 mit Musik',gif:'GIF (stumm)',cancel:'Abbrechen',credit:'Musik: Evolution als Klang, Coda-Breakcore. Für den gewählten Zeitraum arrangiert.',render:'Wird gerendert',prepare:'Quelldaten und Musik werden vorbereitet…',done:'Export heruntergeladen.',canceled:'Export abgebrochen.',error:'Der Export wurde nicht abgeschlossen.',codec:'MP4 ist in diesem Browser nicht verfügbar. Versuchen Sie es mit aktuellem Chrome oder Safari für Desktop oder exportieren Sie ein GIF.',age:'Ma'},
 el:{title:'Εξαγωγή κινούμενου χάρτη',size:'Ανάλυση',duration:'Διάρκεια',mp4:'MP4 με μουσική',gif:'GIF (χωρίς ήχο)',cancel:'Ακύρωση',credit:'Μουσική από την «Η εξέλιξη σε ήχους», διασκευή Coda breakcore για το επιλεγμένο διάστημα.',render:'Γίνεται απόδοση',prepare:'Προετοιμασία δεδομένων και μουσικής…',done:'Η εξαγωγή λήφθηκε.',canceled:'Η εξαγωγή ακυρώθηκε.',error:'Η εξαγωγή δεν ολοκληρώθηκε.',codec:'Η κωδικοποίηση MP4 δεν είναι διαθέσιμη. Δοκιμάστε το πιο πρόσφατο Chrome ή Safari για υπολογιστή ή εξαγάγετε GIF.',age:'Ma'},
};
const resolutions = [[1280,720],[1920,1080],[3840,2160]];
const durations = [8,16,24,48];
// Evolution in Sound's default arrangement runs at double its 82 BPM score tempo.
const BAR_SECONDS = 240 / 164;
const waitForTurn = () => new Promise(resolve => setTimeout(resolve,0));
const finiteAge = value => Number.isFinite(value) && value >= 0;

function makeCanvas(width,height) {
 const canvas = document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 return canvas;
}

function makeFramePainter(snapshot,width,height,language,readback=false) {
 const holder=document.createElement('div');
 const stage=makeCanvas(width,height);
 const result=makeCanvas(width,height);
 holder.append(stage);
 const relief=makeReliefRenderer(stage);
 const context=result.getContext('2d',{alpha:false,willReadFrequently:readback});
 if(!context)throw Error('Canvas 2D unavailable');
 const formatter=new Intl.NumberFormat(language,{maximumFractionDigits:3});
 const camera=mapCamera(width,height,snapshot.view);
 let grid=null,gridKey;

 async function paint(age,elapsed) {
  // Moving age windows only require a few simultaneously resident source rasters.
  if(snapshot.mode!=='modern'){
   const next=await snapshot.gridAt(age);
   const key=next?next.ages.join(',')+'/'+next.spec.width+'/'+next.spec.height:null;
   if(key!==gridKey){grid=next;gridKey=key;}
  }
  const model=grid?prepareTemporalModel(grid.ages,age,{
   method:snapshot.mode==='difference'?'learned':snapshot.method,
   blend:snapshot.blend,
   fit:grid.fit,
  }):null;
  const drawGrid=snapshot.mode==='modern'?snapshot.presentTerrain:grid;
  const drawModel=snapshot.mode==='modern'&&drawGrid?prepareTemporalModel([0,1],0):model;
  bindGlobeRelief(camera,drawGrid,drawModel,snapshot.exaggeration);
  relief.draw(camera,{grid:drawGrid,model:drawModel,modern:snapshot.modern,satellite:snapshot.satellite,ocean:snapshot.ocean,present:age===0,mode:snapshot.mode,graticule:false});
  // The WebGL view can switch to a precision or context-loss canvas.
  const source = [...holder.querySelectorAll('canvas')].find(canvas=>!canvas.hidden)??relief.canvas;
  context.setTransform(1,0,0,1,0,0);
  context.fillStyle='#071720';
  context.fillRect(0,0,width,height);
  context.drawImage(source,0,0,width,height);
  if(snapshot.graticule)paintGraticule(context,camera,mapGraticule(camera));
  context.save();
  await snapshot.paintOverlay?.(context,{camera,age,grid,model,elapsed});
  context.restore();

  const scale=height/1080;
  const caption=formatter.format(age)+' Ma';
  const margin=Math.max(12,Math.round(24*scale));
  context.font='700 '+(42*scale)+'px system-ui, sans-serif';
  context.textBaseline='top';
  const textWidth=context.measureText(caption).width;
  context.fillStyle='#0b222ddd';
  context.fillRect(margin,margin,textWidth+margin*1.35,68*scale);
  context.fillStyle='#e9f7f7';
  context.fillText(caption,margin*1.67,margin+12*scale);
  if(snapshot.pressureLabel&&grid)paintPressureScale(context,{
   x:margin*1.8,y:height-48*scale,width:Math.min(width*.48,400*scale),scale,label:snapshot.pressureLabel,language,
  });
  if(snapshot.title){
   context.font=Math.round(20*scale)+'px system-ui, sans-serif';
   context.textAlign='right';
   context.textBaseline='bottom';
   context.fillStyle='#0b222ddd';
   const labelWidth=Math.min(width-margin*2,context.measureText(snapshot.title).width+margin);
   context.fillRect(width-margin-labelWidth,height-margin-33*scale,labelWidth,33*scale);
   context.fillStyle='#e9f7f7';
   context.fillText(snapshot.title,width-margin*1.5,height-margin-5*scale,labelWidth-margin);
   context.textAlign='start';
  }
 }

 return {
  canvas:result,
  context,
  paint,
  dispose(){
   stage.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
   for(const canvas of [stage,result,...holder.querySelectorAll('canvas')])canvas.width=canvas.height=1;
  },
 };
}

function dateAt(snapshot,index,count) {
 return snapshot.older+(snapshot.younger-snapshot.older)*index/Math.max(1,count-1);
}

async function evolutionAudio(snapshot,duration,signal) {
 if(snapshot.whaleMode==='orca'||snapshot.whaleMode==='physeter'){
  const sampleRate=48000;
  const context=new OfflineAudioContext(2,Math.ceil(duration*sampleRate),sampleRate);
  const gain=context.createGain();gain.gain.value=.38;gain.connect(context.destination);
  return renderWhaleSoundtrack(context,gain,snapshot.whaleMode,duration);
 }
 const response=await fetch(new URL('./data/cetacea-time.json',import.meta.url),{signal});
 if(!response.ok)throw Error('Evolution score not available');
 const treeData=await response.json();
 const tree=prepareAtlasTree(treeData.root,treeData.meta);
 const splits=tree.nodes.filter(node=>node.children?.length>1).map(node=>node.age);
 const sampleRate=48000;
 const context=new OfflineAudioContext(2,Math.ceil(duration*sampleRate),sampleRate);
 const master=context.createGain();
 master.gain.value=.22;
 master.connect(context.destination);
 const ageSpan=snapshot.older-snapshot.younger;
 for(let bar=0;bar*BAR_SECONDS<duration;bar++){
  const offset=bar*BAR_SECONDS;
  const seconds=Math.min(BAR_SECONDS,duration-offset);
  const older=snapshot.older-ageSpan*offset/duration;
  const younger=snapshot.older-ageSpan*(offset+seconds)/duration;
  const divisions=splits.filter(age=>age<=older&&age>younger).length;
  playBreakcoreBar(context,master,{
   bar,
   barSeconds:BAR_SECONDS,
   progress:Math.max(0,Math.min(1,1-older/tree.root.age)),
   intensity:Math.min(1,Math.log1p(divisions)/Math.log(12)),
   rhythm:'varied',tuning:'original',when:offset,to:seconds,
  });
 }
 return context.startRendering();
}

function mediaRecorderMime() {
 if(typeof MediaRecorder==='undefined')return '';
 return ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4']
  .find(type=>MediaRecorder.isTypeSupported(type))||'';
}

async function mp4Encoding(width,height,fps) {
 if(typeof VideoEncoder==='undefined'||typeof AudioEncoder==='undefined')return null;
 const preferred=height>1080?['avc1.640033','avc1.420033']:['avc1.640028','avc1.420028'];
 const video={
  width,height,framerate:fps,bitrate:Math.round(width*height*fps*.19),
  latencyMode:'realtime',avc:{format:'avc'},
 };
 let videoConfig;
 for(const codec of preferred){
  try{
   const check=await VideoEncoder.isConfigSupported({...video,codec});
   if(check.supported){videoConfig=check.config;break;}
  }catch{}
 }
 const audioConfig={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:128000};
 try{
  if(videoConfig&&(await AudioEncoder.isConfigSupported(audioConfig)).supported)return {videoConfig,audioConfig};
 }catch{}
 return null;
}

async function mp4ViaWebCodecs(painter,snapshot,options,audio,config){
 const {duration,fps,signal,tick}=options;
 const {Muxer,ArrayBufferTarget}=await import('./vendor/mp4-muxer-5.2.2.mjs');
 const target=new ArrayBufferTarget();
 const {width,height}=painter.canvas;
 const muxer=new Muxer({
  target,video:{codec:'avc',width,height,frameRate:fps},
  audio:{codec:'aac',sampleRate:48000,numberOfChannels:2},
  fastStart:'in-memory',
 });
 let failure=null;
 let startAudioTimestamp;
 const fail=error=>{failure=error;};
 const videoEncoder=new VideoEncoder({
  output:(chunk,meta)=>{try{muxer.addVideoChunk(chunk,meta);}catch(error){fail(error);}},error:fail,
 });
 const audioEncoder=new AudioEncoder({
  output:(chunk,meta)=>{
   try{
    startAudioTimestamp??=chunk.timestamp;
    const timestamp=chunk.timestamp-startAudioTimestamp;
    const remaining=Math.round(duration*1e6)-timestamp;
    if(remaining<=0)return;
    const data=new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    muxer.addAudioChunkRaw(data,chunk.type,timestamp,Math.min(chunk.duration,remaining),meta);
   }catch(error){fail(error);}
  },error:fail,
 });
 try{
  videoEncoder.configure(config.videoConfig);
  audioEncoder.configure(config.audioConfig);
  const frameCount=Math.round(duration*fps);
  for(let i=0;i<frameCount;i++){
   signal?.throwIfAborted();
   if(failure)throw failure;
   await painter.paint(dateAt(snapshot,i,frameCount),i/fps);
   const stamp=Math.round(i*1e6/fps);
   const frame=new VideoFrame(painter.canvas,{timestamp:stamp,duration:Math.round((i+1)*1e6/fps)-stamp});
   try{videoEncoder.encode(frame,{keyFrame:i%(fps*2)===0});}finally{frame.close();}
   while(videoEncoder.encodeQueueSize>8&&!failure){signal?.throwIfAborted();await waitForTurn();}
   tick?.((i+1)/frameCount*.95);
   if(i%3===0)await waitForTurn();
  }
  for(let index=0;index<audio.length;index+=1024){
   signal?.throwIfAborted();
   if(failure)throw failure;
   const end=Math.min(audio.length,index+1024),frames=end-index;
   const data=new Float32Array(frames*2);
   data.set(audio.getChannelData(0).subarray(index,end),0);
   data.set(audio.getChannelData(1).subarray(index,end),frames);
   const sample=new AudioData({data,format:'f32-planar',numberOfChannels:2,numberOfFrames:frames,
    timestamp:Math.round(1e6*index/audio.sampleRate),sampleRate:audio.sampleRate});
   try{audioEncoder.encode(sample);}finally{sample.close();}
   while(audioEncoder.encodeQueueSize>12&&!failure){signal?.throwIfAborted();await waitForTurn();}
  }
  await Promise.all([videoEncoder.flush(),audioEncoder.flush()]);
  if(failure)throw failure;
  muxer.finalize();
  return new Blob([target.buffer],{type:'video/mp4'});
 }finally{
  if(videoEncoder.state!=='closed')videoEncoder.close();
  if(audioEncoder.state!=='closed')audioEncoder.close();
 }
}

async function mp4ViaMediaRecorder(painter,snapshot,options,buffer,mime,audio){
 const {duration,fps,signal,tick}=options;
 const source=audio.createBufferSource();
 const output=audio.createMediaStreamDestination();
 source.buffer=buffer;source.connect(output);
 const stream=painter.canvas.captureStream(fps);
 for(const track of output.stream.getAudioTracks())stream.addTrack(track);
 const chunks=[];
 let recorder;
 try{
  recorder=new MediaRecorder(stream,{mimeType:mime,
   videoBitsPerSecond:Math.round(painter.canvas.width*painter.canvas.height*fps*.19)});
  let recordingError;
  const finished=new Promise((resolve,reject)=>{
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/mp4'}));
   recorder.onerror=event=>reject(event.error);
  }).catch(error=>{recordingError=error;});
  // Start once the first real raster is ready; elapsed recording time follows audio.
  await painter.paint(snapshot.older,0);
  await audio.resume();
  signal?.throwIfAborted();
  recorder.start();
  const start=audio.currentTime;
  source.start(start);
  let last=-1;
  while(audio.currentTime-start<duration){
   signal?.throwIfAborted();
   if(recordingError)throw recordingError;
   const seconds=Math.max(0,audio.currentTime-start);
   const i=Math.floor(seconds*fps);
   if(i!==last){
    last=i;
    await painter.paint(snapshot.older+(snapshot.younger-snapshot.older)*seconds/duration,seconds);
    tick?.(seconds/duration*.95);
   }
   await new Promise(resolve=>setTimeout(resolve,1000/fps/2));
  }
  await painter.paint(snapshot.younger,duration);
  recorder.stop();
  const result=await finished;
  if(recordingError)throw recordingError;
  return result;
 }finally{
  if(recorder?.state==='recording')recorder.stop();
  for(const track of stream.getTracks())track.stop();
  try{source.stop();}catch{}
 }
}

async function silentGif(painter,snapshot,{duration,fps,signal,tick}){
 const {GIFEncoder,quantize,applyPalette}=await import('./vendor/gifenc-1.0.3.mjs');
 const encoder=GIFEncoder();
 const {width,height}=painter.canvas;
 const frames=Math.round(duration*fps);
 // Derive colours from a spatial sample, preserving labels and scalar ramps.
 const stride=Math.max(1,Math.floor(width*height/36000));
 const sample=new Uint8Array(4*Math.ceil(width*height/stride));
 for(let index=0;index<frames;index++){
  signal?.throwIfAborted();
  await painter.paint(dateAt(snapshot,index,frames),index/fps);
  const {data}=painter.context.getImageData(0,0,width,height);
  for(let src=0,dst=0;src<data.length;src+=4*stride,dst+=4){
   sample[dst]=data[src];sample[dst+1]=data[src+1];sample[dst+2]=data[src+2];sample[dst+3]=255;
  }
  const palette=quantize(sample,256,{format:'rgb565'});
  const indices=applyPalette(data,palette,'rgb565');
  const delay=10*(Math.round((index+1)*100/fps)-Math.round(index*100/fps));
  encoder.writeFrame(indices,width,height,{palette,repeat:0,delay});
  tick?.((index+1)/frames);
  if(index%2===0)await waitForTurn();
 }
 encoder.finish();
 return new Blob([encoder.bytesView()],{type:'image/gif'});
}

export async function exportPaleomap(snapshot,{format='mp4',width=1920,height=1080,
 duration=16,language='en',signal,tick,audioContext}={}){
 if(!['mp4','gif'].includes(format)||!finiteAge(snapshot.older)||!finiteAge(snapshot.younger)||
    !Number.isFinite(duration)||duration<=0||snapshot.older<snapshot.younger)throw Error('Invalid animation range');
 const fps=format==='gif'?(height>=2160?8:12):24;
 const options={duration,fps,signal,tick};
 signal?.throwIfAborted();
 if(format==='gif'){
  const painter=makeFramePainter(snapshot,width,height,language,true);
  try{return await silentGif(painter,snapshot,options);}
  finally{painter.dispose();}
 }
 const config=await mp4Encoding(width,height,fps);
 const mime=mediaRecorderMime();
 if(!config&&!mime)throw Error('MP4_UNSUPPORTED');
 const audio=await evolutionAudio(snapshot,duration,signal);
 signal?.throwIfAborted();
 const painter=makeFramePainter(snapshot,width,height,language);
 try{
  if(config){
   try{return await mp4ViaWebCodecs(painter,snapshot,options,audio,config);}
   catch(error){
    if(!mime||signal?.aborted)throw error;
    console.debug('WebCodecs MP4 unavailable; using MediaRecorder.',error);
   }
  }
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio)throw Error('MP4_UNSUPPORTED');
  const context=audioContext||new Audio();
  try{return await mp4ViaMediaRecorder(painter,snapshot,options,audio,mime,context);}
  finally{if(!audioContext)await context.close();}
 }finally{painter.dispose();}
}

export function mountPaleomapExport(host,{language,snapshot}){
 if(!host)return;
 const form=document.createElement('fieldset');
 form.className='paleomap-export';
 const legend=document.createElement('legend');
 const title=key=>()=> (copy[language()]??copy.en)[key];
 const bindings=[[legend,title('title')]];
 const settings=(name,list,selected,display)=>{
  const label=document.createElement('label'),labelText=document.createElement('span'),select=document.createElement('select');
  bindings.push([labelText,title(name)]);
  list.forEach(value=>{
   const option=new Option(display(value),String(value));
   option.selected=String(value)===String(selected);
   select.append(option);
  });
  label.append(labelText,select);
  form.append(label);
  return select;
 };
 form.append(legend);
 const sizes=settings('size',resolutions.map(([width,height])=>width+'×'+height),'1920×1080',value=>value);
 const times=settings('duration',durations,16,value=>value+' s');
 const addButton=(key,id)=>{
  const button=document.createElement('button');
  button.type='button';button.id=id;
  form.append(button);bindings.push([button,title(key)]);
  return button;
 };
 const mp4=addButton('mp4','export-paleomap-mp4'),gif=addButton('gif','export-paleomap-gif');
 const cancel=addButton('cancel','cancel-paleomap-export');
 cancel.hidden=true;
 const credit=document.createElement('p');
 credit.className='paleomap-export-credit';bindings.push([credit,title('credit')]);form.append(credit);
 const progress=document.createElement('progress');
 progress.max=1;progress.hidden=true;form.append(progress);
 const status=document.createElement('output');
 status.className='paleomap-export-status';status.setAttribute('role','status');form.append(status);
 host.append(form);
 let running;
 const updateLanguage=()=>bindings.forEach(([node,value])=>{node.textContent=value();});
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
 async function run(format){
  if(running)return;
  const controller=new AbortController();
  running=controller;
  progress.value=0;progress.hidden=false;
  status.textContent=title('prepare')();
  mp4.disabled=gif.disabled=sizes.disabled=times.disabled=true;
  cancel.hidden=false;
  let audioContext;
  try{
   // Unlock native MediaRecorder fallback from the user's click; WebCodecs needs no live audio.
   if(format==='mp4'&&Audio&&mediaRecorderMime()){
    audioContext=new Audio();
    await audioContext.resume();
   }
   const [width,height]=sizes.value.split('×').map(Number);
   const view=await snapshot();
   const asset=await exportPaleomap(view,{format,width,height,language:language(),duration:Number(times.value),
    signal:controller.signal,audioContext,
    tick:fraction=>{
     progress.value=fraction;
     status.textContent=title('render')()+' '+Math.floor(fraction*100)+'%';
    },
   });
   const href=URL.createObjectURL(asset);
   const download=document.createElement('a');
   download.href=href;
   download.download='liveorca-paleomap-'+width+'x'+height+'.'+format;
   download.click();
   setTimeout(()=>URL.revokeObjectURL(href),30000);
   status.textContent=title('done')();
  }catch(error){
   status.textContent=controller.signal.aborted?title('canceled')():
    error.message==='MP4_UNSUPPORTED'?title('codec')():title('error')();
   if(!controller.signal.aborted)console.warn('Paleomap export:',error);
  }finally{
   running=null;
   if(audioContext)void audioContext.close().catch(()=>{});
   cancel.hidden=true;
   progress.hidden=true;
   mp4.disabled=gif.disabled=sizes.disabled=times.disabled=false;
  }
 }
 mp4.addEventListener('click',()=>void run('mp4'));
 gif.addEventListener('click',()=>void run('gif'));
 cancel.addEventListener('click',()=>running?.abort());
 updateLanguage();
 return {updateLanguage};
}
